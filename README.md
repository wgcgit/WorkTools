# WorkTools 办公常用工具箱

办公小工具：首页是一个应用矩阵，点进去是各自的应用页。
默认按 Windows 本机模式运行（文件全程留在本机）；也可以部署到 Linux 服务器，行为会自动切换（详见「服务器部署模式」）。

当前三块工具：

| 工具 | 说明 | 产出（本机 / 服务器） |
|---|---|---|
| PDF 加水印 | 为 PDF 文档添加文字水印 | 下载新的 PDF |
| 视频转音频 | 转码成 mp3，两档音质 | 源文件同目录的 `.mp3` / 服务器目录 + 下载链接 |
| 音视频文案提取 | 语音识别，输出一份纯文稿 | 源文件同目录的 `.txt` / 服务器目录 + 下载链接 |


## 运行

```bash
npm install          # 安装依赖（含 ffmpeg 静态二进制）
npm run dev:server   # 终端 1：本地 Node 服务（:8787）
npm run dev          # 终端 2：前端开发服务器（:5173，已代理 /api）
```

生产模式（一个进程，前端由服务托管）：

```bash
npm start            # = vite build && node server/index.js
```

打开 <http://127.0.0.1:8787>。

> ffmpeg 来自 `ffmpeg-static`，安装时会从 GitHub Release 下载二进制（约 80 MB，网络慢时需要几分钟）。
> 如果下载失败，可手动放置：`node_modules/ffmpeg-static/ffmpeg.exe`。

## 本地识别模型（文案提取用）

识别全程在本机跑，模型放在 `~/.worktools/models`：

```bash
pip install funasr modelscope      # Python 侧依赖（torch 用 CPU 版，见下）
python scripts/fetch_models.py     # 下载 SenseVoice-Small + FSMN-VAD（约 940 MB）
```

模型来源 ModelScope（`iic/SenseVoiceSmall`），下载脚本直接走 ModelScope 的 HTTP 接口，不需要额外的下载器。

torch 装 CPU 版（本机若已装 CUDA 版会冲突）：

```bash
pip install torch==2.11.0+cpu torchaudio==2.11.0+cpu --index-url https://download.pytorch.org/whl/cpu
```

模型首次加载较慢，之后常驻进程复用。

### 备选：ONNX 路线（更快，体积更小，服务器首选）

`sherpa-onnx` 官方在 HuggingFace 镜像上有预转换的 int8 模型，本机可下载（HF 本体不通，走 hf-mirror.com）：

```bash
curl -L -o ~/.worktools/models/sense-voice/model.onnx "https://hf-mirror.com/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/model.int8.onnx"
curl -L -o ~/.worktools/models/sense-voice/tokens.txt  "https://hf-mirror.com/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/tokens.txt"
npm i sherpa-onnx
```

模型文件到位后，服务会自动切到 sherpa-onnx 引擎，业务代码不用改。
实测同一段 7 秒中文语音：funasr/PyTorch 约 78 秒（首次含模型加载），ONNX 约 4.5 秒，常驻内存约 300 MB。

Silero VAD（ONNX，v5 接口）：

```bash
curl -L -o ~/.worktools/models/silero_vad.onnx \
  "https://github.com/snakers4/silero-vad/releases/download/v5.1/silero_vad_v5.onnx"
```

> 注意版本：必须是 `silero_vad_v5.onnx`（约 2.3 MB，输入 `input/state/sr`）。
> 旧版 `silero_vad.onnx`（约 640 KB，输入 `x/h/c`）与当前实现不兼容，会报 `input 'x' is missing in 'feeds'`。

引擎选择顺序（`server/lib/transcribe/asr.js`）：

1. `sherpa-onnx`（ONNX int8，快、省内存）——模型齐全时默认走这条；
2. `funasr`/PyTorch——sherpa 不可用时的兜底；
3. 可用环境变量强制：`WORKTOOLS_ENGINE=sherpa|python|auto`。


## 服务器部署模式（Linux）

同一套代码可以跑在 Linux 服务器上，行为按运行平台自动切换：

| 环节 | Windows 本机 | Linux 服务器 |
|---|---|---|
| 选文件 | 服务弹原生 PowerShell 对话框 | 浏览器 `<input type=file>` 上传到服务器（带上传进度条） |
| 处理 | 本机 ffmpeg / ONNX | 同一套（服务器自带 ffmpeg 二进制） |
| 产物 | 源文件同目录 | 服务器固定输出目录，前端给「下载」链接 |
| 目录选择 | 原生对话框 | 不显示（`GET /api/fs/info` 返回 `picker:false`） |

环境变量：

```bash
PORT=8787                     # 服务端口
WORKTOOLS_HOME=/opt/worktools/home          # 设置文件目录（settings.json）
WORKTOOLS_MODELS_DIR=/opt/worktools/models  # 模型目录
WORKTOOLS_ENGINE=sherpa       # 识别引擎：sherpa | python | auto
FFMPEG_PATH=/opt/worktools/bin/ffmpeg       # ffmpeg 二进制
```

前端构建要带上 base 路径（服务器挂在子路径下时）：

```bash
MSYS_NO_PATHCONV=1 BASE_PATH=/tools/ npx vite build --outDir dist-server
```

> Windows 的 Git Bash 里 `BASE_PATH=/tools/` 会被 MSYS 改写成 `D:/Software/Git/tools`，
> 必须加 `MSYS_NO_PATHCONV=1`（或用 cmd/PowerShell）。

### 已部署实例：http://47.99.75.62/tools

服务器目录结构：

```
/opt/worktools/
  backend/        Node 服务源码 + node_modules + ecosystem.config.cjs
  tools/          前端构建产物（nginx 直接托管）
  bin/ffmpeg      静态 ffmpeg 二进制
  models/         sense-voice/{model.onnx,tokens.txt} + silero_vad.onnx
  home/           settings.json（outputDir=/opt/worktools/outputs）
  outputs/        产物落盘目录
```

启动 / 重启：

```bash
cd /opt/worktools/backend && pm2 restart worktools && pm2 save
```

nginx（并入站点已有配置，不另起 server 块，避免 `conflicting server name "_"`）：

```nginx
location = /tools { return 301 /tools/; }

location /tools/ {
    root /opt/worktools;
    index index.html;
    try_files $uri $uri/ /tools/index.html;
}

location /tools/assets/ {
    root /opt/worktools;
    add_header Cache-Control "public, max-age=31536000, immutable" always;
    try_files $uri =404;
}

location = /tools/index.html {
    root /opt/worktools;
    add_header Cache-Control "no-cache, no-store, must-revalidate" always;
}

location /tools/api/ {
    client_max_body_size 2048m;
    proxy_pass http://127.0.0.1:8787/api/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_connect_timeout 60s;
    proxy_send_timeout 900s;
    proxy_read_timeout 900s;
    proxy_request_buffering off;
    proxy_buffering off;
}
```

> `location /tools/assets/` 与 `location = /tools/index.html` 必须显式写 `root /opt/worktools;`，
> 否则会继承站点默认 root，导致 404。

## 目录

```
server/                 本地 Node 服务（本机文件的唯一权威）
  index.js              express 入口，生产环境兼托管 dist/
  config.js             配置与设置持久化（~/.worktools/settings.json）
  lib/ffmpeg.js         媒体探测、转码、抽音轨
  lib/jobs.js           全局串行任务队列 + SSE 事件
  lib/paths.js          输出命名、临时目录
  lib/picker.js         PowerShell 原生文件/目录对话框
  lib/transcribe/       识别流水线（VAD → 逐段识别 → 合并 → 后处理）
src/
  components/Home       首页应用矩阵（带状态角标）
  components/common/    外壳、文件接入、进度条等共用实现
  apps/VideoToAudio/   视频转音频
  apps/AudioToText/    音视频文案提取
```

## 为什么文件由服务端选

浏览器拿不到文件的真实路径（拖拽只给 `File` 对象），所以「输出默认落在源文件同目录」这条只能由本机服务实现：
点击选择文件时，服务端弹 Windows 原生对话框拿到真实路径，ffmpeg 与落盘都在服务端完成。

拖拽进来的文件没有源目录，走降级通道：字节先落到本机临时工作区处理，产物写到设置里指定的输出目录（默认「下载」）。

## 任务队列

同一时间只跑一个任务，跨应用也串行；队列上限 20。首页卡片在任务运行时显示状态角标。
任务状态通过 SSE（`GET /api/jobs/stream`）推给前端。

## 临时文件与残留清理

临时工作区在系统临时目录下的 `worktools-tasks/`：每个任务一个子目录，任务结束、取消或异常时整目录删除。

进程被强杀（关窗口、断电）时目录会留下，服务**下次启动时清一次**：

- 清理范围是 `worktools-tasks/` 下的全部子目录；
- 60 秒内刚被改动过的目录跳过，避免多实例并行时误删别的实例正在跑的任务；
- 清理只会删临时工作区，不会碰源文件与已产出的 mp3 / txt。

## 静音轨提示

转音频时用 ffmpeg 的 `volumedetect` 过滤器顺带量一下整条音轨的峰值音量（不改音频，零额外开销），
再叠加「输出小于 1 KB」这一条。任一成立就判定为静音轨：

- 文件照常产出、照常留在源目录；
- 界面明确提示「这个文件的音轨是静音，输出里没有有效声音」。

判定阈值：峰值音量 ≤ -50 dBFS。

## 与 PRD 的差异

| PRD | 实际 | 原因 |
|---|---|---|
| SenseVoice-Small ONNX int8 + Silero VAD ONNX | SenseVoice-Small ONNX int8（sherpa-onnx）+ Silero VAD v5 ONNX | 走 hf-mirror.com / 本地上传拿到 ONNX 模型；funasr + FSMN-VAD 作为兜底 |
| 内置 ffprobe 判定文件有效性 | 用 ffmpeg 自己探测（解析时长与流信息） | `ffprobe-static` 的预编译二进制在本机不可用 |
| Windows 桌面端打包 | Vite 网页 + 本地 Node 服务 | 按你的选择 |
| 输出默认落在源文件同目录 | 选文件走原生对话框 → 满足；拖拽上传的文件落到输出目录 | 浏览器无法获知拖拽文件的目录 |

## 测试

```bash
npm run test:run
```

覆盖：命名规则、重叠去重、数字规范化、术语拼音匹配、临时目录残留清理、静音轨判定、媒体页交互。
