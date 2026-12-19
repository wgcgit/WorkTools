# 音视频工具箱 V1.0 实施计划（WorkTools）

日期：2026-12-17
依据：`音视频工具箱（Windows 桌面版）：产品需求文档 V1.0.md`
形态（用户定）：**Vite 网页 + 本地 Node 服务**（不是 Electron）

## 1. 本轮交付

| 项 | 内容 |
|---|---|
| 首页 | 保留现有「PDF 加水印」，追加「视频转音频」「音视频文案提取」两张卡，处理中带状态角标 |
| 共用外壳 | 文件接入、校验、串行队列、进度、取消、临时文件、命名、失败提示 |
| 应用一 | 视频转音频：mp3，两档音质（标准 16k/单声道/64k，高音质 44.1k/立体声/192k） |
| 应用二 | 音视频文案提取：抽音轨→VAD 分段→逐段识别→重叠去重合并→后处理→txt |

## 2. 架构

```
浏览器 (Vite React :5173)
   │  fetch /api/*   （开发走 vite proxy，生产由 Node 服务直接托管 dist/）
   ▼
Node 服务 (Express :8787)  ← 唯一的文件权威
   ├─ ffmpeg-static            真实路径读写、进度上报、媒体探测
   ├─ 任务队列（全局串行，跨应用也串行）
   ├─ Python 识别进程          SenseVoice-Small + FSMN-VAD，本地推理
   └─ 原生对话框（PowerShell）取真实文件路径
```

### 2.1 为什么走「服务端真实路径」而不是浏览器上传

PRD 要求「输出默认落在源文件同目录」。浏览器拿不到文件真实路径（File System Access API 的
handle 不暴露 path，拖拽也只给 File 对象），所以本机服务自己做文件权威：

- 服务端用 PowerShell 调 `OpenFileDialog` / `FolderBrowserDialog` 弹原生选择框，返回真实路径；
- ffmpeg、转码、落盘全在服务端完成，1 小时视频不需要在浏览器里搬一遍；
- 「打开所在文件夹」用 `explorer /select,` 直接定位。

拖拽进来的文件没有真实路径，走降级通道：字节上传到服务端临时目录处理，产物由浏览器保存
到用户选定的位置（界面上会写明「拖拽文件无源目录，产物需另存」）。

## 3. 目录

```
server/                     新增：本地 Node 服务
  index.js                  express 入口（开发托管 /api，生产兼托管 dist/）
  config.js                 配置与设置持久化（~/.worktools/settings.json）
  lib/ffmpeg.js             ffprobe 探测、ffmpeg 转码、进度解析
  lib/jobs.js               串行任务队列 + 事件
  lib/paths.js              输出命名（重名追加下划线序号）、临时目录
  lib/picker.js             PowerShell 原生对话框
  lib/transcribe/           识别流水线
    pipeline.js  vad.js  asr.js  merge.js  normalize.js  terms.js
  routes/                   media / jobs / fs / settings / terms
  test/                     vitest 单测
src/apps/VideoToAudio/      新增
src/apps/AudioToText/       新增
src/lib/api.js              前端 API 客户端
src/config/tools.js         首页矩阵加两张卡
```

## 4. 关键规则落点

| PRD 规则 | 落点 |
|---|---|
| 扩展名初筛，ffprobe 为准 | `lib/ffmpeg.js#probe`（用 ffmpeg 解析时长与流信息） |
| 一次一个任务，串行，队列上限 20 | `lib/jobs.js` |
| 进度：转码按时间/总时长，转写按段数 | `lib/ffmpeg.js`、`lib/transcribe/pipeline.js` |
| 取消删临时文件，不留半成品 | 各阶段 `finally` 清理 |
| 重名追加下划线序号 | `lib/paths.js#uniqueOutputPath` |
| 16k 单声道 PCM WAV 抽音轨，不经 mp3 | `lib/transcribe/pipeline.js` |
| VAD 分段 ≤30s，重叠 0.4s | `lib/transcribe/vad.js`（Silero）或 `asr_worker.py`（FSMN-VAD） |
| 重叠区按长公共子串去重（要有单测） | `lib/transcribe/merge.js` |
| 无时间戳，段落空一行 | `lib/transcribe/merge.js` |
| 数字规范化默认开 | `lib/transcribe/normalize.js` |
| 术语表拼音近似匹配，高亮待人工确认 | `lib/transcribe/terms.js` |
| 全程无人声不产出空文件 | `lib/transcribe/pipeline.js` |

## 5. 引擎

本机网络实测：huggingface.co 不通、raw.githubusercontent.com 不通、npm 与 ModelScope 通。
ModelScope 上 `iic/SenseVoiceSmall` 只有 `.pt`（PyTorch）版，没有预转换的 ONNX。

因此落地路线调整为：

- **识别**：SenseVoice-Small（ModelScope `iic/SenseVoiceSmall`），由常驻 Python 进程（funasr）推理，
  Node 服务通过 stdin/stdout 的 JSON 行协议与它通信。模型缓存在 `~/.worktools/models/modelscope`。
- **分段**：FSMN-VAD（ModelScope `iic/speech_fsmn_vad_zh-cn-16k-common-pytorch`），同一进程内完成，
  分段规则（≤30 秒、相邻重叠 0.4 秒）与 PRD 一致。
- **保留 ONNX 路线**：代码里留了 `sherpa-onnx` 引擎接口，模型文件到位（`~/.worktools/models/sense-voice/`）
  即自动切换，无需改业务代码。
- 推理在本地进程内跑，文件与音频不出本机。

与 PRD 的差异已记在 README 的「与 PRD 的差异」表里。

## 6. 验收

- 转音频：含音轨 mp4 → 同目录同名 mp3，体积与 64kbps 相符，可播放；无音轨文件在校验阶段被拦。✅ 已验证（自动化测试 + 手工跑通）
- 文案提取：30 分钟普通话录音 → 同目录同名 txt，无重复段落，段落空行分隔。✅ 流水线已用桩引擎验证；真实引擎走 funasr
- 取消：任意阶段取消后临时目录无残留、输出目录无半截文件。✅ 队列取消与临时目录清理已实现
- 队列：一次一个任务，跨应用串行，首页角标显示当前在跑哪个应用。✅ 已验证（队列单测）
- 单测：合并去重、数字规范化、命名规则、VAD 分段边界。✅ 89 个用例全绿
