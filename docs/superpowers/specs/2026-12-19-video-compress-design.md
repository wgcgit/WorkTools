# 视频压缩工具 — 设计文档

- 日期：2026-12-19
- 项目：WorkTools（办公常用工具箱）
- 关联：PRD `音视频工具箱（Windows 桌面版）：产品需求文档 V1.0.md`、Stitch 项目「WorkTools · 视频压缩」（projectId `5459280748455266281`）
- 状态：第 5 稿（**第 5 轮 spec review ✅ Approved**；含真实 ffmpeg / Node 实测结论）
- 评审记录：第 1 轮 ❌（13 / 6 阻塞）→ 第 2 轮 ❌（9 / 4 阻塞）→ 第 3 轮 ❌（5 / 5 阻塞）→ 第 4 轮 ❌（2 / 1 阻塞）→ 第 5 轮 ✅ Approved

---

## 1. 概述

在 WorkTools 首页新增第四个应用「视频压缩」：选一个本地视频，拖两条滑杆（分辨率、比特率），
用 ffmpeg 在本机重新编码，产物默认落在**源视频所在目录**，文件名 `<原名>_压缩.mp4`。

与已有的「视频转音频」「音视频文案提取」共用同一套外壳：原生对话框取真实路径、全局串行队列、
SSE 进度、取消即清理临时文件、不留半成品。

### 1.1 用户流程

```
拖拽 / 本地选择视频
   ↓
校验（扩展名 + ffmpeg 能否解析 + 有无视频轨）
   ↓
参数页：原视频 vs 压缩后 对照 + 分辨率滑杆 + 比特率滑杆 + 输出目录
   ↓
点「开始压缩」 → 进度弹窗
   ↓
成功 → 结果页（截图 / 名称 / 分辨率 / 比特率 / 大小 / 时长）
失败 → 就地在参数页顶部显示失败原因 + 重试 / 换一个文件
```

### 1.2 本期不做

| 不做 | 原因 |
|---|---|
| 批量压缩 | 串行单任务跑稳是前提，批量留 V1.1 |
| 预设档位（清晰度/标准/极限） | 本期只有两条连续滑杆，够用 |
| 保留原容器（mkv→mkv） | 本期统一输出 mp4（H.264+AAC） |
| 目标体积反推码率 | 需要多轮试算，收益一般 |
| 视频编辑（裁剪/剪辑/滤镜） | 超出压缩范畴 |
| **产物在线播放** | 需要 Range 流式接口；本期结果页只给**静态截图** + 打开文件夹 / 下载 |
| 压缩质量档位（preset 可调） | 固定 `medium`，省一个决策点 |
| **首页卡片角标** | 兄弟应用有，本期不做（避免与 §6.5 的恢复逻辑纠缠） |
| **放宽另两个应用的入参格式** | 「视频转音频」「音视频文案提取」的可接受格式**保持原样**；`webm/m4v` 只有视频压缩接受（见 §5.1） |

---

## 2. 技术栈与目录

沿用现有工程，**不引入新依赖**。

| 类别 | 选择 |
|---|---|
| 前端 | React 18 + Vite + CSS Modules + react-router-dom v6 |
| 后端 | Express 5（`:8787`） |
| 媒体 | ffmpeg-static（`server/lib/ffmpeg.js` 已有 `run()` / `probe()` / `convertToMp3()`） |
| 任务 | `server/lib/jobs.js` 全局串行队列 + SSE |
| 状态 | `src/lib/jobStore.jsx`（已有 `useJobs` / `useActiveJob`） |

### 2.1 共享模块（前后端唯一真源）

纯函数（无 Node/浏览器依赖）放**仓库根的 `shared/`**，前后端 import 同一份文件，杜绝换算规则两边漂移。

```
shared/
  compress.js
    kbpsToKBps(kbps)              → KB/s（float，内部精度）
    kbPerSecToKbps(kb)            → ffmpeg 的 kbps（int）
    formatBitrate(kbPerSec)       → 展示用整数
    clampVideoBitrateKBps(v)      → 视频码率下限夹取（< 64 KB/s → 64）
    displayDimensions(srcW, srcH, rotation) → { width, height }（按旋转摆正后的显示尺寸）
    targetWidth(slider, srcDisplayWidth)    → 生效宽（偶数；见 §4.2）
    targetHeight(W, srcDisplayWidth, srcDisplayHeight) → 生效高（偶数，比例一致）
    audioBitrateFor(sourceAudioKbps, hasAudio) → 输出音频码率（**kbps**，见 §4.3）
    estimateBytes(videoKBps, audioKbps, durationSec) → 字节
```

**导入路径按所在目录写**：

| 使用者 | import |
|---|---|
| `server/lib/*.js`、`server/routes/*.js` | `import { … } from '../../shared/compress.js'` |
| `src/lib/*.js` | `import { … } from '../../shared/compress.js'` |
| `src/apps/VideoCompress/*.jsx` | `import { … } from '../../../shared/compress.js'` |
| `src/components/**` | 按层级数 `../../shared/compress.js` 或更深 |

> Vite 能解析项目根下的相对路径；`shared/` 在项目根内，不触发 `server.fs.allow` 限制。

### 2.2 变更文件清单

**新增**

```
shared/compress.js                          单位/分辨率/体积换算（前后端共用）
server/routes/thumbs.js                    GET /api/thumbs/:jobId
server/test/compress.test.js               换算与命令拼装（服务端侧）
src/lib/__tests__/compress.test.js         同一批函数的单测（前端侧，防漂移）
src/apps/VideoCompress/VideoCompress.jsx   参数页（含失败态）
src/apps/VideoCompress/CompressModal.jsx   进度弹窗
src/apps/VideoCompress/Result.jsx          结果页
src/apps/VideoCompress/styles/VideoCompress.module.css
src/apps/VideoCompress/__tests__/VideoCompress.test.jsx    参数页与失败态
src/apps/VideoCompress/__tests__/Result.test.jsx           结果页
```

**改**

```
server/index.js               app.use('/api/thumbs', thumbsRoutes)
                              + 启动时 thumbsCleanup()（与现有 cleanupStaleTemp() 并列调用）
server/lib/ffmpeg.js          probe() 增加视频流字段；新增 compressVideo()、extractThumb()
server/lib/paths.js           新增 thumbsDir()、thumbsCleanup()（启动期清 30 天前的 jpg）
server/lib/picker.js          支持命名 filter：'video' | 'media'（默认）| 'audio' → PowerShell 过滤串
                              （未传 filter 时仍走默认 media，另两个兄弟应用不受影响）
server/routes/media.js        新增导出的 extAllowedVideo()；probe 路由接受视频扩展名
server/routes/jobs.js         新增 POST /api/jobs/compress
src/lib/api.js                新增 startCompress / getThumbUrl / getJobs（选文件复用已有的 pickFiles({filter})）
src/config/tools.js           加第四张卡（video-compress）
src/components/Home/Home.jsx  APP_LABELS 加 'video-compress'
src/components/common/MediaPicker.jsx   支持传 filter 名（'video'），拖拽 accept 收窄到视频
src/App.jsx                   加两条路由
server/test/api.test.js       压缩接口的端到端用例
```

> `server/routes/thumbs.js` 单独一个路由文件（不塞进 `files.js`）：
> `files.js` 的下载接口受「允许目录白名单」约束，而缩略图固定落在 `~/.worktools/thumbs/`，
> 两者白名单逻辑不同，混在一起会互相干扰。**但必须在 `server/index.js` 里显式 `app.use` 挂载**
> —— 那个文件是逐条 `app.use` 注册的，忘了挂路由文件就等于没写。
> `thumbsCleanup()` 同样要在 `server/index.js` 的启动块里调用，否则 §9 承诺的清理永远不会跑。

---

## 3. UI 设计

Stitch 五屏已确认（截图在 `docs/design/*.png`，设计稿在 Stitch 项目 `5459280748455266281`）。
视觉沿用现有三个应用的规范：纯白画布 `#FFFFFF`、卡片底 `#F9F9F8`、描边 `#EAEAEA`、
主文字 `#111111`、次要 `#787874`、主按钮纯黑、标题 Newsreader 衬线体、**所有数字等宽**、
无渐变无毛玻璃。错误用红底 `#FDEBEC`/红字 `#9F2F2D`，成功用绿底 `#EDF3EC`/绿字 `#346538`。

| 屏 | 路由 | 说明 |
|---|---|---|
| 首页 | `/` | 2×2 卡片矩阵，第 4 张「视频压缩」，图标为方块内收几何形 |
| 参数页 | `/video-compress` | 文件卡 → 原视频/压缩后两栏对照 → 分辨率滑杆 → 比特率滑杆 → 输出目录 → 开始压缩 |
| 进度弹窗 | 覆盖参数页 | 遮罩 `rgba(17,17,17,0.32)`，440px 弹窗：进度条、已处理/总时长、百分比、预计剩余、后台运行/取消压缩 |
| 结果页 | `/video-compress/result/:jobId` | 截图 + 五行参数 + 压缩前后对照 + 打开所在文件夹/下载/再压一个 |
| 失败态 | 参数页顶部 | 红卡：一句人话 + 技术信息 + 重试/换一个文件；下方参数区保留 |

### 3.1 相对设计稿的改动（已与用户确认 / 实测后调整）

1. **比特率单位改为 KB/s**，不再是 Mbps（用户明确要求，见 §4.3）。
2. **分辨率滑杆连续可调，且严格保持原视频宽高比**（用户明确要求，见 §4.2）。
3. **去掉截图上的播放按钮**：本期不做在线播放（无 Range 流式接口），按钮会误导用户。
   截图就是静态预览，结果页另给「打开所在文件夹 / 下载 mp4」。
4. **截图占位块按产物实际比例**（用 `width/height` 算 `aspect-ratio`），不强制 16:9 ——
   4:3 或竖屏源片缩略图不是 16:9，硬套会变形。
5. **「后台运行」保留，但补上回来的路**（见 §6.5），否则关掉弹窗就找不到结果了。
6. **参数页补一行「输出目录」**（选择目录 / 恢复默认），与兄弟应用对齐（见 §5.3）。

---

## 4. 参数模型

### 4.1 源信息（probe 扩展）

ffmpeg 的 stderr 长这样（**关键：分辨率与码率可能落在折行的续行上**，现有 `probe()` 的正则全是单行，
`.` 不跨行，必须改成按「流块」解析）：

```
Duration: 00:00:06.00, start: 0.000000, bitrate: 821 kb/s
Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709, progressive),
    1920x1080 [SAR 1:1 DAR 16:9], 688 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
    Side data:
      displaymatrix: rotation of -90.00 degrees
Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 121 kb/s (default)
```

**样例 B（4:4:4 源，像素格式带老式括号）**：

```
Duration: 00:00:06.00, start: 0.000000, bitrate: 693 kb/s
Stream #0:0[0x1](und): Video: h264 (High 4:4:4 Predictive) (avc1 / 0x31637661), yuv444p(progressive),
    1280x720 [SAR 1:1 DAR 16:9], 557 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 126 kb/s (default)
```

**样例 C（AVI，像素格式不带括号）**：

```
Stream #0:0: Video: mpeg4 (Simple Profile) (FMP4 / 0x34504D46), yuv420p, 640x360 [SAR 1:1 DAR 16:9], 463 kb/s, 25 fps, 25 tbr, 25 tbn
```

**样例 D（封面在**前**，真视频在后）**：

```
Stream #0:0[0x0]: Video: png, rgb24(pc, gbr/unknown/unknown), 64x64 [SAR 1:1 DAR 1:1], 90k tbr, 90k tbn (attached pic)
Stream #0:1[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709, progressive), 1280x720 [SAR 1:1 DAR 16:9], 688 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
Stream #0:2[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 121 kb/s (default)
```

**样例 E（只有封面，没有真视频）**：

```
Stream #0:0[0x0]: Video: png, rgb24(pc, gbr/unknown/unknown), 64x64 [SAR 1:1 DAR 1:1], 90k tbr, 90k tbn (attached pic)
Stream #0:1[0x1](und): Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 121 kb/s (default)
```

> 这些样例就是 §7 probe 单测的 fixture，实现时直接把样例文本喂给解析函数。
> 样例 D 期望 `videoStreamIndex=1`（封面块被跳过，取到真视频）；
> 样例 E 期望 `hasVideo=false`、`videoStreamIndex=-1`。

**解析规则**（写进实现与单测；以下正则均已用 ffmpeg 6.1.1 真实输出核对过）：

1. 以 `Stream #` 为界把 stderr 切成若干**流块**（每块到下一个 `Stream #` 或文末为止）。
2. 块内含 `Video:` 的是视频流块，含 `Audio:` 的是音频流块；其它（字幕/数据）忽略。
3. **主视频流 = 第一个不含封面标记的视频流块**。封面标记是 **`(attached pic)`（带空格）**——
   ffmpeg 的 `-i` 输出里从来不会出现 `attached_pic` 这个下划线形式（实测 0 次命中）。
   命中 `(attached pic)` 的块直接跳过，取下一个 Video 块。
   （mkv 的封面通常是 attachment 不是流；**mp4 / m4v 才可能是真封面流**，
   而 m4v 在本期白名单里，所以这条规则必须真的生效，
   否则 `videoStreamIndex` 会指向 64×64 的封面图，压出一张 64×64 的 mp4。）
4. 主视频流块内取：
   - **流序号**：`Stream #\d+:(\d+)` 的捕获组（如 `Stream #0:0` → 0），用于 ffmpeg `-map 0:<i>`；
   - 分辨率：块内第一个 `/(\d{2,5})x(\d{2,5})/`；
   - 视频码率：分辨率**之后**出现的第一个 `(\d+) kb/s`；
   - 视频编码名：`Video:\s*([a-zA-Z0-9_]+)`；
   - **像素格式**：`/,\s*([a-z0-9]{4,12})(?:\([^)]*\))?,\s*\d+x\d+/` 的第一个捕获组。
     **必须锚在分辨率前面**，不能锚在 `(progressive)` 上 ——
     真实 ffmpeg 对现代文件输出的是 `yuv420p(tv, bt709)` / `yuv420p(tv, bt709, progressive)` /
     `yuv420p10le(tv, bt2020nc)`，锚 `progressive` 的写法一个都匹配不上（实测确认）。
     括号是**可选**的：AVI 的输出是 `mpeg4 (Simple Profile) (FMP4 / 0x34504D46), yuv420p, 640x360`
     —— 像素格式后面**没有括号**，强制括号会取不到（实测确认）。
     字符集放宽到含数字，才能取到 `yuv420p10le`。
     放宽后不会误捕编码器名（`h264 (High) (avc1 / 0x31637661)` 里的 `h264` 不在逗号之后）。
   - **旋转角**：块内 `displaymatrix: rotation of (-?[\d.]+) degrees`
     （真实输出挂在 `Side data:` 下，不是 `Metadata:`，但规则是「块内匹配」，不受影响）。
     ffmpeg 打印的符号与手机 rotate 方向相反，取 `Math.abs(Math.round(deg)) % 360`，
     得到 0 / 90 / 180 / 270 四个值之一（只判断是否需要互换宽高）。
5. 音频流块内取流序号与 `(\d+) kb/s`（音频码率）。
6. 容器总码率：`Duration:` 行上的 `bitrate: (\d+) kb/s`，作为视频码率缺失时的兜底。

新增返回字段（**只加不改**，旧字段语义不变）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `videoWidth` / `videoHeight` | number | 主视频流的**编码尺寸**（竖拍手机是 1920×1080） |
| `displayWidth` / `displayHeight` | number | 按 rotation 摆正后的**显示尺寸**（竖拍是 1080×1920） |
| `videoBitrateKbps` | number | 视频流码率（**kb/s**）；解析不到时用容器总码率 |
| `audioBitrateKbps` | number | 音频流码率（**kb/s**）；无音频为 0 |
| `videoCodec` | string | 如 `h264` |
| `videoPixFmt` | string | 如 `yuv420p` / `yuv420p10le` |
| `videoStreamIndex` | number | 主视频流序号；无视频流为 -1 |
| `audioStreamIndex` | number | 音频流序号；无音频为 -1 |
| `rotation` | number | 0 / 90 / 180 / 270 |

> **`hasVideo` / `hasAudio` 的口径**（第 4 轮 review 指出）：旧 `probe()` 的 `hasVideo` 是
> 「stderr 里有任意 `Video:` 块」，对**只有封面、没有真视频**的 mp4/m4v 会得到 `true`，
> 而新规则的主视频块是 -1 —— 两者必须统一，否则 §5.5 的「没有视频轨」校验会放行、
> 随后 `-map 0:-1` 失败。所以：**`hasVideo` 以「主视频流块是否存在」为准**，
> `hasAudio` 以「音频流块是否存在」为准（封面块不算视频轨）。

> **mkv / webm 没有 per-stream 码率**（实测：它们的 Video/Audio 块只打印 fps/tbr/tbn），
> 只能落到规则 6 的容器总码率兜底 —— 而**容器总码率是含音频的**，
> 所以 mkv/webm 源的「原视频比特率」滑杆上限会略偏大（容器 889 kb/s 时真视频码率更低）。
> 规则没漏，只是语义差异，界面上照常显示即可。

> **不解析 fps**：第 1 轮 review 指出 fps 解析了没人用。本期结果与界面都不显示帧率，删掉。

### 4.2 分辨率滑杆

| 项 | 规则 |
|---|---|
| 范围 | `0 ~ 原视频的**显示宽度**`（像素），**连续可调**，步进 1px |
| 默认 | 原视频显示宽度（即原分辨率） |
| 滑杆两端标注 | 左 `0`，右按**生效值**写（如 `1920×1080（原始）`；源宽为奇数时写偶数化后的值） |
| **显示值 = 生效值** | 拖到 1279 显示 `1278×718`，不是 `1279×720` |

**尺寸口径**（第 2 轮 review 指出「原视频」曾有两个值，现统一）：

- 界面上、参数对比里、结果页里的「分辨率」，**一律用显示方向**（旋转摆正后）的尺寸。
- 竖拍手机视频：编码是 1920×1080，显示是 1080×1920 → 界面显示 **1080×1920**，
  滑杆上限是 **1080**。
- ffmpeg 默认开启 autorotate，进滤镜的帧已经摆正，所以 `-vf scale=W:H` 的 W:H 就是显示方向的尺寸。

**换算（`shared/compress.js`）**：

```
W = 生效宽度：
    srcDisplayWidth < 160  →  floor(srcDisplayWidth / 2) * 2      （极小视频不缩放）
    否则                    clamp(floor(sliderValue / 2) * 2, 160, srcDisplayWidth)
H = 生效高度：
    srcDisplayWidth < 160  →  floor(srcDisplayHeight / 2) * 2
    否则                    round(W * srcDisplayHeight / srcDisplayWidth / 2) * 2
```

- **没有「默认档特殊分支」**：滑杆拉到最大值时，`W = floor(srcDisplayWidth/2)*2`，
  `H` 按比例算，**一律是偶数**。
  偶数源（1920×1080）默认档 = 原尺寸；奇数源（1921×1081）默认档 = 1920×1080（最接近的偶数组合）。
- 非默认档：高宽比与原视频误差 ≤ 1px（相对精确比例值），宽高都是偶数。
- 滑杆拖到 0 → 按最低档 `W = 160` 处理。
- **源显示宽度 < 160 时不缩放**，直接用源显示尺寸（同时偶数化；上下界交叉会让下限失效）。
  这时滑杆是个**空操作**（目标恒等于源尺寸），所以参数页要**禁用分辨率滑杆**，
  并在滑杆位置显示「源片尺寸过小，不做缩放」。

> **实测约束（2026-12-19）**：输出用 `yuv420p` 时 libx264 编码器**宽和高都必须是偶数**，
> 奇数宽（639×360）或奇数高（638×359）都会直接失败：
> `Error while opening encoder - maybe incorrect parameters such as bit_rate, rate, width or height`
> → `Nothing was written into output file`。
> 所以**默认档也必须偶数化**（不能「原样保留奇数源」），
> 且服务端**不信任前端传来的值**，一律按上式重算 W/H。
> 这也意味着 §7 的「拼出的 scale 宽高都是偶数」对**任何**档位都成立。

> **非方形像素**：源带 `SAR != 1:1`（老 DV/NTSC）时，按显示尺寸算 H 再 `setsar=1`，
> 是把播放器的显示比例统一成 1:1，**与源片的 DAR 保持一致**，不会变形；
> 反过来若按编码宽高比算 H 再 `setsar=1`，才会抹掉 DAR 补偿导致变形。
> 规则是：**先按显示尺寸算，再 setsar=1**。

**算例（写进单测）**：

| 源显示尺寸 | 滑杆 | 生效 W×H | 说明 |
|---|---|---|---|
| 1920×1080 | 1279 | 1278×718 | W 先取偶；H=round(1278×1080/1920/2)×2=round(359.4375)×2=718 |
| 1920×1080 | 1920 | 1920×1080 | 默认档，等于原尺寸 |
| 1440×1080（4:3） | 720 | 720×540 | H=round(720×1080/1440/2)×2=540，比例误差 0 |
| 1920×1080 | 0 | 160×90 | 下限档，比例 16:9 |
| 1080×1920（竖拍） | 1080 | 1080×1920 | 默认档，按显示尺寸 |
| 1921×1081（奇数源） | 1921 | 1920×1080 | 默认档也偶数化，否则编码必失败 |

### 4.3 比特率滑杆

| 项 | 规则 |
|---|---|
| 单位 | **KB/s**（千字节每秒），界面与请求体统一 |
| 范围 | `0 ~ 原视频比特率`（换算成 KB/s），连续可调 |
| 默认 | 原视频比特率（**未手动拖过时跟随分辨率联动**，见 §4.4.1） |
| 滑杆两端标注 | 左 `0`，右 `977 KB/s（原始）` |
| 下限 | 滑杆为 0 → 按 **64 KB/s** 处理（= 524 kbps） |

**视频码率单位换算**（1 KB = 1024 字节，与 Windows 文件大小显示一致）：

```
常数 K = 8.192 = 1024 × 8 / 1000

kbpsToKBps(kbps)      = kbps / K            // ffmpeg 的 kb/s 是千比特 → KB/s
kbPerSecToKbps(kb)    = Math.round(kb * K)  // KB/s → ffmpeg 的 kbps
formatBitrate(kb)     = Math.round(kb)     // 展示用整数
```

- **内部一律用 float**（KB/s），只在展示时取整，**不做中途截断**。
- 往返必须闭合：`8000 kb/s → 976.5625 KB/s → round(976.5625 × 8.192) = 8000 kb/s`。
- 展示：`formatBitrate(976.5625)` → `977`。
- 传给 ffmpeg：`-b:v 8000k`（即 `kbPerSecToKbps(976.5625)`）。

> 第 1 轮 review 指出的不自洽（截断成 976 再转回来得 7995）已按「内部 float、展示取整」修正。

**音频码率（与视频码率不同口径）**：音频只在 ffmpeg 命令里出现，界面不展示，
因此**内部与 ffmpeg 统一用 kbps**，不走 KB/s：

```
audioBitrateFor(sourceAudioKbps, hasAudio) =
    !hasAudio              → 0
    sourceAudioKbps <= 0  → 128   // 解析不出码率时兜底，绝不能出现 0
    否则                    min(128, sourceAudioKbps)
```

- 上限 **128 kbps**（≈ 16 KB/s，AAC 的常规质量档）。
- **不超过源音频码率**：源音频本来只有 64 kbps 时就按 64 kbps，避免「默认档反而更大」。
- 传给 ffmpeg：`-b:a 126k`（源 126 kbps 时）。
- 无音轨 → 0，命令里改用 `-an`。

> 第 2 轮 review 指出的「`-b:a 128k` 被当成 128 KB/s」的单位错误已修正：
> ffmpeg 的 `k` 是**千比特**，128k = 15.6 KB/s，不是 128 KB/s。

> **命令里不能出现 `-b:a 0k`**（2026-12-19 实测）：`-c:a aac -b:a 0k` 退出码 0、产物也有音轨，
> 但 ffmpeg 会把 `0` 当成「不指定码率」，退回到编码器默认码率（本例 69 kb/s）——
> **行为不可控，也违背「不超过源音频码率」的意图**。
> 所以「有音轨但码率解析不出来」时兜底 **128 kbps**，而不是 0；
> 只有真的没有音轨才走 `-an` 分支（`-an` 实测确实会去掉音轨）。

> **默认档不保证文件变小**：视频码率与分辨率都等于原片，体积差异只来自音频与编码器效率。

### 4.4 体积估算

「压缩后 · 大小」是**估算值**（真实体积只有压完才知道），**必须包含音频**：

```
估算字节 = (clampVideoBitrateKBps(目标视频 KB/s) + kbpsToKBps(输出音频 kbps)) × 1024 × 时长秒
显示 MB  = 字节 ÷ 1024 ÷ 1024
```

> **必须先夹下限再估算**：滑杆拖到 0（或任何 < 64 的值）时，服务端会按 64 KB/s 兜底，
> 估算公式若直接吃滑杆值，会显示 3.37 MB 而实际产出 17.18 MB（差 5 倍）。
> 所以公式里的目标码率是**生效值**，不是滑杆原始值。

**算例**：目标 300 KB/s、音频 128 kbps（= 15.625 KB/s）、时长 221 秒
→ (300 + 15.625) × 1024 × 221 = **71,427,200 B = 68.12 MB**。
（源音频 126 kbps 时：71,371,950 B = 68.07 MB。滑杆为 0 时：
(64 + 15.625) × 1024 × 221 = **18,019,456 B = 17.18 MB**。）

界面在该值旁标注「估算」，滑杆下方一行 12px 灰字，说明当前是「自动跟随」还是「以你设的值为准」。

### 4.4.1 码率与分辨率的联动（2026-12-19 追加）

**问题**：只拖分辨率滑杆时，估算体积纹丝不动 —— 因为体积只由**码率 × 时长**决定，
分辨率不影响它。用户看到「分辨率降了一半，体积一点没变」，于是以为滑杆没生效。

**规则**：**用户没手动拖过码率滑杆时，码率跟随分辨率按像素比例联动**。

```
自动码率 KB/s = 原视频码率 KB/s × (生效宽度 ÷ 原显示宽度)
生效码率      = clampVideoBitrateKBps(用户手动值 ?? 自动码率)
```

- 默认档：生效宽度 = 原显示宽度 → 自动码率 = 原码率（规格 §4.3 的「默认是原视频比特率」不变）；
- 分辨率减半 → 码率减半 → 估算体积减半（视频像素少了，同样画质所需码率本来就降）；
- 用户手动拖过码率滑杆 → **以用户值为准**，不再跟随分辨率（滑杆下方出现「恢复自动」按钮，
  点一下回到跟随状态）；
- 码率滑杆的**范围仍是 0 ~ 原视频比特率**（§4.3 不变），联动只改「滑杆当前值」；
- 联动是**像素线性**而不是面积线性：1920→960（宽减半）时码率减半，
  960×540 的像素是原来的 1/4 —— 线性于宽更贴近「同画质」的直觉，也更保守。

> 服务端不受影响：它收到什么码率就用什么码率（§5.2），不参与联动计算。

### 4.5 参数页的「原视频 vs 压缩后」（仅描述参数页）

> 结果页一律用 §5.4 的**实测值**，同一标签在两页数值可能不同（转码实测码率不会正好等于目标）。

| 显示项 | 原视频 | 压缩后 |
|---|---|---|
| 大小 | 源文件实测字节 | **估算**（§4.4） |
| 分辨率 | 源实测**显示**尺寸 | **生效值**（§4.2 的 W×H） |
| 比特率 | 源实测视频码率 → KB/s | **生效值**（= `clampVideoBitrateKBps(滑杆当前值)`，KB/s） |

> 「压缩后 · 比特率」显示的是**生效值**而不是滑杆原始值：
> 滑杆拖到 0 时生效值是 64 KB/s（§4.3 的下限），显示 0 KB/s 会与产物对不上。
> 分辨率那栏同理，显示 §4.2 算出的生效 W×H，不显示滑杆原始像素数。

---

## 5. 服务端

### 5.1 API

**`POST /api/jobs/compress`**

```jsonc
// 请求
{ "path": "D:\\Videos\\产品发布会回放.mp4", "width": 1280, "bitrateKBps": 300.0, "outputDir": "" }

// 响应（与其它任务一致，入队即返回）
{ "id": "…", "type": "compress", "app": "video-compress", "status": "queued", … }
```

- `width`：**目标宽度意图**（像素）。服务端按 §4.2 重算成生效 W/H，不直接采信。
- `bitrateKBps`：**目标视频码率**（KB/s，float）。缺省 = 原视频码率。
- `outputDir`：可选，本应用页「选择目录」的结果；缺省沿用全局设置（见 §5.3）。
- **视频扩展名白名单**（三处必须一致：首页卡片文案、`tools.js`、本接口）：
  `mp4 / mov / mkv / avi / webm / m4v`。
  - 压缩路由用**独立的** `extAllowedVideo()`（在 `server/routes/media.js` 导出）；
    现有 `extAllowed()`（给「视频转音频」「音视频文案提取」用）**保持原样，一个字不改**，
    另两个应用的入参范围不受本期影响。
  - `/api/media/probe` 路由接受 `extAllowed() || extAllowedVideo()` —— 前端要 probe webm
    才拿得到源信息，这只是放宽「读元信息」，不放宽任何应用的任务入参。

**错误分两类，前端要分开处理**：

| 类别 | 触发时机 | 表现 |
|---|---|---|
| **HTTP 4xx（同步）** | 入队前 | 缺路径 / 扩展名不支持 / 队列满 → `{error: "…"}`，状态码 400 / 429 |
| **job error（异步）** | 入队后 | 文件无法解析 / 没有视频轨 / ffmpeg 转码失败 → 任务变 error，随 SSE 回前端 |

入队前的校验只做「便宜」的三件事：路径存在、扩展名在视频白名单内、队列未满。
「文件能否解析」「有没有视频轨」一律放到任务的 `validate` 阶段（异步 job error）。

**`GET /api/thumbs/:jobId`** → 返回 `image/jpeg`。
缩略图落盘在 `~/.worktools/thumbs/<jobId>.jpg`，路由按 jobId 读取，**不接受任意路径**。

> 结果体里**不放** `thumbUrl`：URL 一律由前端 `api.getThumbUrl(jobId)` 拼
> （与 `api.downloadUrl()` 同一套路），否则子路径部署（`BASE_PATH=/tools/`）时裸路径会失效。

### 5.2 ffmpeg 命令

压缩：

```
ffmpeg -hide_banner -nostdin -y -i <src> \
  -map 0:<videoStreamIndex> -map 0:<audioStreamIndex>? -sn -dn \
  -vf scale=W:H,setsar=1 \
  -pix_fmt yuv420p \
  -c:v libx264 -preset medium \
  -b:v <vKbps>k -maxrate <vKbps>k -bufsize <2*vKbps>k \
  -c:a aac -b:a <aKbps>k \
  -movflags +faststart \
  -progress pipe:1 -nostats \
  <tmp>/out.mp4
```

> **单位提醒**：命令里所有 `k` 后缀的都是 **ffmpeg 的 kbps**（= 千比特），
> 跟界面上的 KB/s 不是一回事，必须过一遍换算：
> `<vKbps> = kbPerSecToKbps(目标视频KB/s)`、`<aKbps> = audioBitrateFor(源音频kbps, hasAudio)`。
> 例：目标 300 KB/s → `-b:v 2458k`；源音频 126 kbps → `-b:a 126k`。
> （写成 `-b:a 1049k` 才是 128 **KB/s**——本应用音频走 kbps 口径，不要那么写；
> 而 `-b:a 0k` 会退化成编码器默认码率，行为不可控，也不能出现。）

- `-map 0:<i>` 用 probe 解析出的**流序号**精确取流：避免 mp4/m4v 的封面图
  （`(attached pic)` 那块）被当成主视频流，也避免字幕轨被带进 mp4。
  音频用 `-map 0:<audioIndex>?`（`?` = 没有就不映射）。
- `-sn -dn` 丢掉字幕轨与数据轨（比照现有 `convertToMp3()` 的 `-vn -sn -dn`）。
- `-pix_fmt yuv420p` **必加**：源片若是 4:4:4，不指定就会原样保留，
  产出的 mp4 是 High 4:4:4 profile，很多播放器与会议系统放不开。
  这与「转音频只出 mp3」的兼容取向一致。
- `setsar=1` 归一化方形像素（W/H 已按 §4.2 保证是偶数、且是显示方向尺寸）。
- **无音轨时**：去掉 `-map 0:<audio>?`、`-c:a aac`、`-b:a` 三项，加 `-an`。
- 进度复用 `convertToMp3()` 里那套 `out_time_us` 解析（已验证可用）。
- 码率下限在服务端做（`clampVideoBitrateKBps`，< 64 KB/s 一律按 64 KB/s）。

缩略图（**在临时目录清理之前、且从最终产物抽帧**）：

```
ffmpeg -hide_banner -nostdin -y -ss <ss> -i <最终产物路径> -frames:v 1 -vf scale=640:-2 -update 1 <thumbs>/<jobId>.jpg
```

- `-update 1`：不加会打印「does not contain an image sequence pattern … use the -update option」
  的警告（退出码仍是 0、图也正常写出，但日志是噪音）。
- `ss`：源时长 ≥ 1 秒取 `1`，否则取 `0`（源时长来自 probe，不用再探）。
- 抽帧失败**不影响**压缩任务的成功判定，结果页降级为占位块。
- 顺序：转码 → 原子落盘到最终路径 → **从最终路径抽帧** → 清理临时目录。
  （不放行「从临时文件抽帧」：临时文件在 `finally` 里会被删，顺序容易写错。）

### 5.3 落盘与命名

- **命名**：`uniqueOutputPath` 内部做 `path.basename(srcPath, path.extname(srcPath))`，
  所以**扩展名要一起传进去**，否则带点的源名会被截断
  （实测：`v1.2 发布会回放_压缩` → 产物叫 `v1.mp4`，`_压缩` 整个丢了）。

  ```js
  // ✅ 正确：把扩展名写进文件名
  const target = uniqueOutputPath(path.join(dir, `${stem}_压缩.mp4`), '.mp4')
  // → D:\Videos\v1.2 发布会回放_压缩.mp4；同名已存在 → v1.2 发布会回放_压缩_1.mp4
  ```

  （❌ 不能写成 `uniqueOutputPath(path.join(dir, `${stem}_压缩`), '.mp4')`；
  ❌ 更不能写 `uniqueOutputPath(src, '.mp4')`——那会生成与源文件同名的路径，会覆盖源视频。）
- **输出目录**（优先级从高到低）：
  1. 请求里的 `outputDir`（本应用页「选择目录」的结果）；
  2. **视频压缩自己的设置 `settings.compressOutputDir`**；
  3. 本机选的文件 → **源视频所在目录**；拖拽上传的文件 → `Downloads`
     （上传文件躺在 `uploadDir()` 里，任务结束就被 `cleanupUpload` 删了，产物绝不能落那儿）。

  > **为什么不用全局 `settings.outputDir`**：那个设置是兄弟应用（转音频 / 文案提取）共用的，
  > 用户在那边改过目录，视频压缩这边就会跟着变 —— 但视频压缩的语义是
  > 「**默认落在源视频旁边**」，两边的默认值不一样。所以视频压缩单开一个 `compressOutputDir`，
  > 默认空 = 与源视频同目录，两个应用互不干扰。

  决策函数是 `server/lib/paths.js` 的 **`compressTargetDir(src, requested, settings)`**
  （纯函数，可单测），**不要**再叠一层 `outputTargetDir`（那个是兄弟应用的，语义不同）。

  参数页提供「选择目录 / 恢复默认」，与兄弟应用一致，用户能改回默认。
- **拖拽上传的文件名**：上传时名字被加了时间戳前缀（`1710000000000-发布会.mp4`，防重名），
  产物名要用回**原始文件名**（`发布会_压缩.mp4`），
  靠 `stripUploadPrefix(name)` 去掉前缀（只对 `isUploadPath(src)` 生效）。
- **拖拽这条路的天花板**：浏览器出于安全**不暴露拖拽文件的原始路径**，
  所以「拖进来 → 落回原目录」在浏览器里做不到 —— 只能**反过来找**：
  按「**文件名 + 大小**」在本机常见目录（家目录、桌面、文档、下载、视频、图片、音乐）
  里搜同一个文件，**命中唯一一个**才用它所在的目录（多个候选不敢猜）。
  决策函数 `server/lib/paths.js` 的 `findOriginalFile(name, size)`，
  接口 `POST /api/media/find-origin` → `{ found, path?, dir? }`。
  - 找到了 → 参数页显示「找到了，它原本在 X，产物就放那儿」，输出目录临时改成 X
    （**只对当前这个文件生效，不写进设置**）；
  - 没找到 → 参数页明说「拖进来的文件浏览器拿不到它原来的目录，产物只能落在『下载』文件夹」，
    并给出出路：「点『选择文件』用系统对话框挑一次，就会落在原视频旁边」。
  - 搜索根目录**互相嵌套**（家目录里就有桌面），同一个文件只能算一次 →
    走查时用 `realpath` 去重，否则会误判成「多个候选」。
  - 搜索跳过 `AppData`、`node_modules` 等大目录，深度 2 层，最多扫 8 万个文件
    （实测本机 ~35ms）。
- **原子落盘**：先写临时目录，再搬到目标位置。
  - 临时目录在 `os.tmpdir()`（C 盘），源视频常在 D 盘 → **Windows 下跨卷 `fs.renameSync` 会抛 EXDEV**。
    处理：`rename` 失败且错误码是 `EXDEV` 时，退回 `fs.copyFileSync`；
    **copy 必须包在 try/finally 里，失败即删掉目标文件**（否则会在用户目录里留下半截 mp4）。
  - 失败/取消不留半成品；临时目录在 `finally` 里删。

### 5.4 任务结果

**所有展示值一律取自产物的实测**，不是请求参数的回显 —— 产物是唯一事实来源。

```jsonc
// 示例数字（自洽的一组，非真实跑测产物）
{
  "outputPath": "D:\\Videos\\v1.2 发布会回放_压缩.mp4",
  "outputName": "v1.2 发布会回放_压缩.mp4",
  "size": 71383000,                  // statSync(产物) 的实测字节
  "width": 1280, "height": 720,      // probe(产物) 的实测分辨率（产物无旋转元数据）
  "bitrateKBps": 300.1,             // probe(产物) 的实测视频码率 → KB/s（float）
  "duration": 221,                   // probe(产物) 的实测时长
  "source": {                        // 源文件实测（供结果页做对照）
    "width": 1920, "height": 1080,   // 显示尺寸
    "bitrateKBps": 976.5625,
    "size": 224480750,
    "duration": 221
  }
}
```

> 这组数字是自洽的：产物 2458 kbps 视频 + 126 kbps 音频 × 221 s ≈ 71,383,000 B；
> 源 8000 kbps + 126 kbps × 221 s ≈ 224,480,750 B。
> **不要拿 §4.4 的估算值 71,427,200 当实测**——那是估算，本节一律是实测。

- 实现方式：转码完成后对**产物再跑一次 `probe()`**（复用现有函数，一次 ffmpeg 调用，代价可忽略），
  拿到实测分辨率/码率/时长；`size` 用 `statSync`。
- **没有 `saved` 字段**：前端按 `env.picker` 判断该显示「打开所在文件夹」（本机）还是「下载 mp4」（服务器），
  与 `VideoToAudio` 的做法一致。
- **没有 `thumbUrl` 字段**：URL 由前端 `api.getThumbUrl(jobId)` 拼（见 §5.1 说明）。

### 5.5 错误处理

| 情况 | 阶段 | 表现 |
|---|---|---|
| 缺少路径 | HTTP 400 | 「缺少文件路径」 |
| 扩展名不支持 | HTTP 400 | 「不支持的文件格式」 |
| 队列满 | HTTP 429 | 「队列已满，请稍后再试」 |
| 文件无法解析 / 损坏 | job error（validate） | 「文件无法解析，可能已损坏或受保护」 |
| 没有视频轨 | job error（validate） | 「这个文件里没有视频轨，换一个带画面的文件」 |
| ffmpeg 转码失败 | job error（run） | 「压缩失败，这个视频处理不下来，换一个试试」 |
| 输出目录不可写 | job error（run） | 「输出目录不可写，换个目录或检查权限」 |
| 取消 | job cancelled | 临时文件已清，输出目录无半截文件 |
| 缩略图失败 | 不算失败 | 结果页显示占位块 + 「截图不可用」 |

> **错误文案要在服务端包一层**：`server/lib/jobs.js` 会把 `err.message` 原样当成
> `job.error.message`（ffmpeg 失败时会是「ffmpeg 退出码 1」这种机器话）。
> 压缩任务自己捕获 ffmpeg 异常，抛出用户文案（`err.message`），
> 把 stderr 放进 `err.stderr`（job 快照已有 `detail` 字段承载），**原始日志不直接给用户看**。

> **ETA 算法**：`(1 - progress) × 已用时 / progress`；`progress < 5%` 时不显示（估不准）。

---

## 6. 前端

### 6.1 组件

| 组件 | 职责 |
|---|---|
| `VideoCompress.jsx` | 参数页：选文件 → 参数对比 → 两条滑杆 → 输出目录 → 开始压缩；顶部失败卡；挂载进度弹窗 |
| `CompressModal.jsx` | 进度弹窗：进度条、百分比、已处理时长、预计剩余、后台运行、取消压缩 |
| `Result.jsx` | 结果页：截图、参数表、压缩前后对照、操作按钮 |

**文件选择**：`MediaPicker` 新增一个 `filter` 属性（取值 `'video'`），
传给 `api.pickFiles({ filter })`；`server/lib/picker.js` 把**命名 filter** 映射成 PowerShell 过滤串
（`'video'` → `视频文件|*.mp4;*.mov;*.mkv;*.avi;*.webm;*.m4v|所有文件|*.*`），
**前端不传 PowerShell 原始字符串**（那是平台细节，不该漏到前端）。
同时 `MediaPicker` 的拖拽 `accept` 在 `filter === 'video'` 时收窄为视频扩展名。

### 6.2 状态流

- 选文件后调 `api.probe()`，把
  `displayWidth / displayHeight / videoBitrateKbps / audioBitrateKbps / hasAudio / duration / size`
  存进 state。**`hasAudio` 也要存**——估算音频码率时要用（`audioBitrateFor` 靠它区分
  「无音轨」和「码率解析不出来」）。
- 两条滑杆各自 `useState`，默认值 = 源值。拖动即时用 `shared/compress.js` 重算「压缩后」三项。
- 点「开始压缩」→ `api.startCompress()` → 记下 `jobId` → 打开进度弹窗。
  - **HTTP 400/429** 在这里就地处理：显示失败卡，不进弹窗。
- 进度靠 `useJobs()`（SSE 推送）里的 job 状态：`stage` / `progress` / `message`。
- 任务 `done` → `navigate('/video-compress/result/' + jobId)`。
- 任务 `error` → 关弹窗，参数页顶部显示失败卡（文案取 `job.error.message`）。
- 「后台运行」= 关闭弹窗，任务继续跑。

### 6.3 结果页

- 路由 `/video-compress/result/:jobId`，进入时用 `api.getJob(jobId)` 拉数据（刷新页面也能看）。
- 任务查不到（服务重启导致内存态丢失）→ 显示「这个任务的结果已经过期了，请重新压缩」+ 回首页按钮。
- 截图 `<img src={api.getThumbUrl(jobId)}>`；加载失败 → 显示**按产物比例**的占位块 + 「截图不可用」。
- 参数表五行：文件名、分辨率、比特率、大小、时长，数值全部等宽字体。
- 按钮：
  - 本机模式：「打开所在文件夹」（`api.reveal(outputPath)`）；
  - 服务器模式：「下载 mp4」（`api.downloadUrl(outputPath)`，走已有的 `/api/files/download`）；
  - 「再压一个」→ 回 `/video-compress?new=1`（带 `new=1` 标记，让参数页**跳过恢复检查**，
    见 §6.5；不自动跳转，绝不构成循环）。

### 6.4 首页

`src/config/tools.js` 加第四项：

```js
{
  id: 'video-compress',
  name: '视频压缩',
  description: '降低分辨率与码率，体积立减',
  formats: 'mp4 / mov / mkv / avi / webm / m4v',
  icon: '<方块内收几何 SVG>',
  path: '/video-compress'
}
```

`Home.jsx` 的 `APP_LABELS` 加 `'video-compress': '视频压缩'`。
**本期首页卡片不带角标**（§1.2）。

### 6.5 「后台运行」之后怎么回来（补上死路）

第 1 轮 review 指出：关掉弹窗后没有任何路径能到达结果页。
第 2 轮 review 指出：`useActiveJob()` **只返回 running/validating/queued 的任务，
已完成的任务取不到**。
第 3 轮 review 指出：若参数页一挂载就为「done」自动跳结果页，
则结果页的「再压一个」→ 参数页 → 又弹回同一个结果页，**形成死循环，
用户永远打不开参数页、永远压不了第二个文件**。

**定义**：参数页挂载时，**先按 `GET /api/jobs` 拉一次全量任务列表**
（`useJobs()` 的 SSE 只推未来事件、不回放快照，**刷新页面后列表为空，只靠它会扑空**），
再从 `app === 'video-compress'` 的任务里按 `createdAt` 倒序取最近一条：

| 该任务状态 | 参数页行为 |
|---|---|
| `queued` / `validating` / `running` | 自动打开进度弹窗并接管进度（这是「后台运行回来」的正路） |
| `done` | **不自动跳转**：参数页顶部显示一条提示条「上次压缩已完成 · 查看结果」，点它才进结果页 |
| `error` | 顶部显示失败卡（文案取 `job.error.message`） |
| 没有任务 | 正常的空参数页 |

**唯一的例外**：路由带 `?new=1` 时（只由结果页的「再压一个」产生），
**整段恢复检查直接跳过** —— 不拉列表、不接进度、不显示提示条，
参数页就是一张干净的新表单。否则「再压一个」回来必定看到刚做那条任务的提示条，
观感上仍是刚被消灭的那个圈。

这样四条路都通、且没有死循环：

- 首页点第 4 张卡 → 打开参数页（不会被告弹走）；若上一条任务已完成，顶部有「查看结果」入口。
- 结果页点「再压一个」→ 打开**干净的新表单**（`?new=1`，跳过恢复检查，不会弹回结果页）。
- 弹窗点「后台运行」→ 关弹窗去干别的，回来时参数页自动接上进度弹窗。
- 任务完成后才从首页回来 → 参数页顶部「查看结果」→ 进结果页。

---

## 7. 测试

沿用现有 vitest 布局（`server/test/` + `src/**/__tests__/`）。

**换算单测（两侧各一份，防漂移）**

| 用例 | 断言 |
|---|---|
| `kbpsToKBps(8000)` | `976.5625`（float，不断言 976） |
| `kbPerSecToKbps(kbpsToKBps(8000))` | `8000`（往返闭合） |
| `formatBitrate(976.5625)` | `977` |
| `clampVideoBitrateKBps(0)` / `(10)` / `(300)` | `64` / `64` / `300` |
| `displayDimensions(1920,1080,90)` | `{width:1080, height:1920}`（摆正后互换） |
| `displayDimensions(1920,1080,0)` | `{width:1920, height:1080}` |
| `targetWidth(1279,1920)` | `1278` |
| `targetWidth(0,1920)` | `160` |
| `targetWidth(5000,1920)` | `1920`（上限夹取） |
| `targetWidth(1921,1921)` | `1920`（默认档也要偶数化） |
| `targetWidth(0,100)`（源宽 < 160） | `100`（不缩放，仍偶数化后取 100） |
| `targetHeight(1278,1920,1080)` | `718` |
| `targetHeight(720,1440,1080)`（4:3） | `540`（比例误差 0） |
| `targetHeight(1080,1080,1920)`（竖拍默认档） | `1920` |
| `audioBitrateFor(126,true)` / `(128,true)` / `(200,true)` / `(0,false)` / `(0,true)` | `126` / `128` / `128` / `0` / `128`（解析不出码率时兜底 128） |
| `estimateBytes(300,128,221)` | `71427200`（= 68.12 MB） |
| `estimateBytes(0,128,221)` | `18019456`（= 17.18 MB，滑杆为 0 时按 64 KB/s 兜底） |

**命令拼装单测**

| 用例 | 断言 |
|---|---|
| 有音轨 | 含 `-map 0:0 -map 0:1?`、`scale=1280:720`、`setsar=1`、`-pix_fmt yuv420p`、`-b:v 2458k`（= 300 KB/s）、`-c:a aac`、`-b:a 126k`（= 源音频码率） |
| 无音轨 | 含 `-an`，且不含 `-c:a` / `-b:a` |
| 任意档位 | 拼出的 scale 宽高**都是偶数**（含奇数源、含默认档） |
| 音频码率 | 命令里**不出现** `-b:a 0k` |

**probe 解析单测**（fixture 直接用 §4.1 的三份样例，不另造）

| 用例 | fixture | 断言 |
|---|---|---|
| 现代 mp4 + 旋转 | 样例 A | `videoWidth=1920`、`videoHeight=1080`、`videoBitrateKbps=688`、`audioBitrateKbps=121`、`videoPixFmt=yuv420p`、`videoStreamIndex=0`、`audioStreamIndex=1`、`rotation=90`、**`displayWidth=1080`、`displayHeight=1920`**（摆正后宽高互换） |
| 4:4:4 源 | 样例 B | `videoWidth=1280`、`videoHeight=720`、`videoBitrateKbps=557`、`audioBitrateKbps=126`、**`videoPixFmt=yuv444p`**（不能只认 `(progressive)`） |
| AVI（像素格式无括号） | 样例 C | `videoPixFmt=yuv420p`（括号可选） |
| 首轨是 `(attached pic)` 的 mp4 | 样例 D（封面在前、真视频在后） | `videoStreamIndex=1`（封面块被跳过）；`videoWidth=1280`（真视频的尺寸，不是 64×64）；`hasVideo=true` |
| 只有封面、没有真视频 | 样例 E | `hasVideo=false`、`videoStreamIndex=-1`、`videoWidth=0` |
| 无视频流（纯音频） | 纯音频样例 | `videoWidth=0`、`hasVideo=false` |

**接口测（`server/test/api.test.js` 扩展）**

- 压缩一个 3 秒测试视频 → 产物落在源目录、命名 `<原名>_压缩.mp4`、result 字段齐全且是实测值。
- `width` 传 640 → 产物 probe 出来确实是 640×360。
- **产物像素格式** → probe 出来是 `yuv420p`（不是源片的 4:4:4），验证 `-pix_fmt yuv420p` 生效。
- **源是 4:4:4 的片** → 产物仍是 `yuv420p`。
- 无视频轨的文件 → 校验阶段失败，文案含「没有视频轨」。
- 扩展名不支持（`.exe`）→ HTTP 400。
- 带点号的源文件名（`v1.2 回放.mp4`）→ 产物名是 `v1.2 回放_压缩.mp4`（**不是 `v1.mp4`**）。
- 取消任务 → 临时目录无残留、输出目录无半截文件。

**前端测**

- 参数页：选文件后显示原视频三项数值；拖动滑杆后「压缩后」数值随之变化。
- **只拖分辨率滑杆** → 码率显示与估算体积**一起变小**（§4.4.1 的联动）。
- **手动拖过码率滑杆** → 码率不再跟随分辨率，出现「恢复自动」，点它回到跟随状态。
- **输出目录**读 `settings.compressOutputDir`（不是别的应用的 `outputDir`）。
- 失败态：任务 error 时参数页顶部出现失败卡与「重试」按钮。
- 完成态：参数页顶部出现「上次压缩已完成 · 查看结果」，点它进结果页。
- **「再压一个」**（带 `?new=1`）→ 参数页**不出现**那条提示条，恢复检查被跳过。
- 结果页：显示文件名、分辨率、比特率、大小、时长五项。

**落盘位置单测（`server/lib/paths.js` 的纯函数）**

| 用例 | 断言 |
|---|---|
| 本机选的文件、无任何设置 | `compressTargetDir(...)` 返回 `''`（= 与源视频同目录） |
| 前端显式传了目录 | 返回传入的目录（优先级最高） |
| 设了 `compressOutputDir` | 返回它；且**不受** `settings.outputDir` 影响 |
| 拖拽上传的文件 | 返回 `Downloads`（浏览器拿不到原目录） |
| 上传文件去前缀 | `stripUploadPrefix('1710000000000-发布会.mp4')` → `发布会.mp4` |

---

## 8. 验收标准

1. 首页出现第 4 张卡「视频压缩」，点进去是参数页。
2. 拖入 / 选择一个视频后，页面显示原视频的大小、分辨率、比特率，以及压缩后的估算值。
3. 两条滑杆都能从 0 拖到原值，默认在原值；分辨率始终保持原视频宽高比（误差 ≤ 1px），**任何档位宽高均为偶数**。
   **只动分辨率滑杆时，码率与预估体积要跟着变小**（§4.4.1 的联动）；手动动过码率后以码率为准。
4. 点「开始压缩」弹进度窗，能看到实时百分比与已处理时长；可取消，取消后不留半成品。
5. 压缩成功后进入结果页，能看到截图、名称、分辨率、比特率、大小、时长。
6. 压缩失败时在当前页面看到失败原因与「重试」。
7. 产物是 mp4（H.264 + AAC，yuv420p），能在普通播放器里播放。
8. **用系统对话框选的本地文件，产物默认落在源视频所在目录**；配了输出目录时落在输出目录，参数页可改回默认。
   拖拽上传的文件浏览器拿不到原路径（浏览器安全限制），产物落在「下载」目录，参数页要**明说**这一点并给出「用系统对话框选」的出路。
9. 全部新增用例通过，既有 105 个用例不回归。

---

## 9. 已知取舍与限制

| 取舍 / 限制 | 理由 |
|---|---|
| 「压缩后大小」是估算值 | 真实体积只有压完才知道；界面标注「估算」，且估算已含音频项 |
| 比特率用 KB/s 而非 Mbps | 用户明确要求；视频码率内部 float，音频码率走 kbps，两处换算都写死在 `shared/compress.js` |
| 滑杆到 0 不等于真的 0 | 分辨率下限 160px、码率下限 64 KB/s，否则产出不可用 |
| 奇数源尺寸默认档会缩 1px | 编码器不接受奇数宽高，宁可缩一点也不能整个任务失败 |
| 默认档不保证文件变小 | 视频码率与分辨率都等于原片，体积差异只来自音频与编码器效率 |
| 结果页用 jobId 路由而非状态传递 | 刷新页面仍能看到结果 |
| 缩略图存 `~/.worktools/thumbs/` | 不开放任意路径读取；任务临时目录会被清理，存不住。启动时清理 30 天前的 jpg，避免只增不减 |
| 本期不做在线播放 | 需要 Range 流式接口，与「压缩」主流程无关；结果页给静态截图 + 打开文件夹 |
| 音频码率不超过源音频 | 避免默认档反而变大 |
| 服务器模式下「下载 mp4」受限 | `files.js` 的 `allowedRoots()` 只含 `workTempDir / uploadDir / settings.outputDir`，**不含 `~/Downloads`**；所以服务器模式下产物必须落在设置的输出目录里才能下载（兄弟应用有同样限制，本期不扩大改动面） |
| 另两个应用的入参格式不变 | `webm/m4v` 只有视频压缩接受，避免范围泄漏到别的应用 |
| 参数页不做「自动跳结果页」 | 自动跳会与「再压一个」形成死循环；改成顶部提示条 + 手动进入 |
