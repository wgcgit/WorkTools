"""把本地识别模型下载到 ~/.worktools/models 下（不依赖 modelscope 也能下）。

用法：
    python scripts/fetch_models.py            # 两个模型都下
    python scripts/fetch_models.py asr        # 只下识别模型
    python scripts/fetch_models.py vad        # 只下 VAD 模型

模型仓库（ModelScope）：
    iic/SenseVoiceSmall
    iic/speech_fsmn_vad_zh-cn-16k-common-pytorch
"""

import json
import os
import sys
import urllib.request

APP_DIR = os.path.join(os.path.expanduser("~"), ".worktools")
MODELS_DIR = os.path.join(APP_DIR, "models")
API = "https://www.modelscope.cn/api/v1/models"

MODELS = {
    "asr": {
        "repo": "iic/SenseVoiceSmall",
        "dir": "SenseVoiceSmall",
        "files": [
            "model.pt",
            "config.yaml",
            "configuration.json",
            "tokens.json",
            "chn_jpn_yue_eng_ko_spectok.bpe.model",
            "am.mvn",
        ],
    },
    "vad": {
        "repo": "iic/speech_fsmn_vad_zh-cn-16k-common-pytorch",
        "dir": "fsmn-vad",
        "files": ["model.pt", "config.yaml", "configuration.json", "am.mvn"],
    },
}


def download(url, target):
    print("  下载 %s" % url)
    with urllib.request.urlopen(url, timeout=120) as resp, open(target, "wb") as f:
        total = 0
        while True:
            chunk = resp.read(1024 * 256)
            if not chunk:
                break
            f.write(chunk)
            total += len(chunk)
    return total


def fetch(spec):
    target_dir = os.path.join(MODELS_DIR, spec["dir"])
    os.makedirs(target_dir, exist_ok=True)
    for name in spec["files"]:
        target = os.path.join(target_dir, name)
        if os.path.exists(target) and os.path.getsize(target) > 0:
            print("  已存在，跳过 %s" % name)
            continue
        url = "%s/%s/repo?Revision=master&FilePath=%s" % (API, spec["repo"], name)
        size = download(url, target)
        print("  -> %s (%d bytes)" % (target, size))
    print("%s 完成：%s" % (spec["repo"], target_dir))
    return target_dir


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    os.makedirs(MODELS_DIR, exist_ok=True)
    keys = ["asr", "vad"] if which == "all" else [which]
    for key in keys:
        if key not in MODELS:
            print("未知目标：%s" % key)
            continue
        print("=== %s ===" % MODELS[key]["repo"])
        fetch(MODELS[key])
    print("模型准备完成，位于 %s" % MODELS_DIR)


if __name__ == "__main__":
    main()
