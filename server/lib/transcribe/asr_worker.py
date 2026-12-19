"""本地识别工作进程（Python 路线）。

Node 服务按行发 JSON，请求体形如：
    {"id": 1, "op": "asr", "sampleRate": 16000, "pcm": "<base64 的 int16 单声道 PCM>"}
    {"id": 2, "op": "vad", "sampleRate": 16000, "pcm": "..."}

回一行 JSON：
    {"id": 1, "text": "识别结果"}
    {"id": 2, "segments": [{"startMs": 0, "endMs": 32000}]}

模型全部本地推理：SenseVoice-Small（funasr），模型文件缓存在 ~/.worktools/models 下。
"""

import base64
import json
import os
import re
import sys

# Windows 下 stdout 默认是 GBK，中文会被转成乱码，这里强制 UTF-8
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:  # noqa: BLE001
        pass

CACHE_DIR = os.path.join(os.path.expanduser("~"), ".worktools", "models", "modelscope")
os.environ.setdefault("MODELSCOPE_CACHE", CACHE_DIR)
os.environ.setdefault("HF_HUB_OFFLINE", "1")

MODELS_DIR = os.path.join(os.path.expanduser("~"), ".worktools", "models")


def _local_or_id(local_name, model_id):
    """优先用本地已下载好的模型目录，没有再退回 ModelScope 的模型 id"""
    local = os.path.join(MODELS_DIR, local_name)
    if os.path.isdir(local) and os.path.exists(os.path.join(local, "model.pt")):
        return local
    return model_id


ASR_MODEL_ID = _local_or_id("SenseVoiceSmall", os.environ.get("WORKTOOLS_ASR_MODEL", "iic/SenseVoiceSmall"))
VAD_MODEL_ID = _local_or_id(
    "fsmn-vad", os.environ.get("WORKTOOLS_VAD_MODEL", "iic/speech_fsmn_vad_zh-cn-16k-common-pytorch")
)

_asr_model = None
_vad_model = None


def log(msg):
    sys.stderr.write(str(msg) + "\n")
    sys.stderr.flush()


def pcm_to_float_array(pcm_b64):
    import numpy as np

    raw = base64.b64decode(pcm_b64)
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def _load_quietly(loader):
    """模型加载期间的第三方打印全部转到 stderr，避免污染 stdout 的 JSON 协议"""
    import contextlib
    import io

    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        result = loader()
    if buf.getvalue():
        sys.stderr.write(buf.getvalue())
        sys.stderr.flush()
    return result


def _import_automodel():
    """导入 funasr 时它会往 stdout 打提示（ffmpeg 未安装等），会污染 JSON 协议，这里转到 stderr"""
    import contextlib
    import io

    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        from funasr import AutoModel
    if buf.getvalue():
        sys.stderr.write(buf.getvalue())
        sys.stderr.flush()
    return AutoModel


def get_asr_model():
    global _asr_model
    if _asr_model is None:
        AutoModel = _import_automodel()

        log("正在加载识别模型 %s ..." % ASR_MODEL_ID)
        _asr_model = _load_quietly(
            lambda: AutoModel(
                model=ASR_MODEL_ID,
                disable_update=True,
                trust_remote_code=False,
                device="cpu",
            )
        )
        log("识别模型加载完成")
    return _asr_model


def get_vad_model():
    global _vad_model
    if _vad_model is None:
        AutoModel = _import_automodel()

        log("正在加载 VAD 模型 %s ..." % VAD_MODEL_ID)
        _vad_model = _load_quietly(
            lambda: AutoModel(
                model=VAD_MODEL_ID,
                disable_update=True,
                trust_remote_code=False,
                device="cpu",
            )
        )
        log("VAD 模型加载完成")
    return _vad_model


def do_asr(samples, sample_rate):
    model = get_asr_model()
    res = _load_quietly(
        lambda: model.generate(
            input=samples,
            cache={},
            language="auto",
            use_itn=True,
            batch_size_s=60,
        )
    )
    text = ""
    if res:
        text = res[0].get("text", "") if isinstance(res[0], dict) else str(res[0])
    # 去掉 SenseVoice 的语言/情绪/ITN 标签，例如 <|zh|><|NEUTRAL|><|withitn|>
    text = re.sub(r"<\|[^|]*\|>", "", text)
    return text.strip()


def do_vad(samples, sample_rate, max_seg_sec=30, overlap_sec=0.4):
    import numpy as np

    model = get_vad_model()
    res = _load_quietly(lambda: model.generate(input=samples))
    segments = []
    if res:
        value = res[0].get("value", []) if isinstance(res[0], dict) else []
        # funasr 的 FSMN-VAD 返回的是毫秒
        for start, end in value:
            segments.append({"startMs": int(float(start)), "endMs": int(float(end))})

    # 切太长的段
    out = []
    for seg in segments:
        span = seg["endMs"] - seg["startMs"]
        if span > max_seg_sec * 1000:
            cursor = seg["startMs"]
            while cursor + max_seg_sec * 1000 < seg["endMs"]:
                out.append({"startMs": cursor, "endMs": cursor + max_seg_sec * 1000})
                cursor += max_seg_sec * 1000
            out.append({"startMs": cursor, "endMs": seg["endMs"]})
        else:
            out.append(seg)

    # 相邻段重叠 0.4 秒
    for i in range(len(out) - 1):
        out[i]["endMs"] = min(out[i]["endMs"], out[i + 1]["startMs"] + overlap_sec * 1000)
    return out


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            req = json.loads(line)
        except Exception:
            continue
        rid = req.get("id")
        op = req.get("op", "asr")
        try:
            samples = pcm_to_float_array(req["pcm"]) if req.get("pcm") else []
            sample_rate = int(req.get("sampleRate", 16000))
            if op == "vad":
                segments = do_vad(
                    samples,
                    sample_rate,
                    max_seg_sec=req.get("maxSegmentSec", 30),
                    overlap_sec=req.get("overlapSec", 0.4),
                )
                payload = {"id": rid, "segments": segments}
            else:
                payload = {"id": rid, "text": do_asr(samples, sample_rate)}
        except Exception as exc:  # noqa: BLE001
            log("处理失败: %r" % (exc,))
            payload = {"id": rid, "error": str(exc)}
        sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
