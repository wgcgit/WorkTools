# 视频压缩工具 实施计划（WorkTools）

日期：2026-12-19
依据：`docs/superpowers/specs/2026-12-19-video-compress-design.md`（第 5 稿，spec review ✅ Approved）
形态：沿用现有 **Vite 网页 + 本地 Node 服务**（不是 Electron）

## 1. 本轮交付

| 项 | 内容 |
|---|---|
| 首页 | 2×2 卡片矩阵加第 4 张「视频压缩」 |
| 参数页 | 选视频 → 原视频/压缩后两栏对照 → 分辨率滑杆 → 比特率滑杆 → 输出目录 → 开始压缩 |
| 进度弹窗 | 实时百分比、已处理时长、预计剩余、后台运行、取消 |
| 结果页 | 截图 + 文件名/分辨率/比特率/大小/时长 + 打开文件夹/下载/再压一个 |
| 失败态 | 就地在参数页顶部显示原因 + 重试 |
| 产物 | mp4（H.264+AAC+yuv420p），`<原名>_压缩.mp4`，默认落源视频目录 |

## 2. 架构

复用现有外壳，**不引入新依赖**：

```
浏览器 (Vite React)
   │  fetch /api/*
   ▼
Node 服务 (Express :8787)
   ├─ ffmpeg-static         压缩 / 抽帧 / 探测（扩展 probe 的流块解析）
   ├─ 任务队列（全局串行，跨应用也串行）
   └─ 原生对话框（PowerShell）取真实路径
```

**唯一的新东西是 `shared/compress.js`**：把单位换算、分辨率换算、体积估算写成纯函数，
前后端 import **同一份**。这是本轮最重要的架构决定 —— 前端要实时显示「压缩后」的
分辨率/比特率/大小，服务端要按同一套规则真正编码，两边一旦各写一份就会漂。

## 3. 目录

```
shared/
  compress.js              单位/分辨率/体积换算（前后端共用，纯函数）
server/
  index.js                 挂 /api/thumbs；启动清 30 天前的缩略图
  lib/ffmpeg.js            probe 扩展流块解析；compressVideo()；extractThumb()
  lib/paths.js             thumbsDir()；thumbsCleanup()
  lib/picker.js            命名 filter（video / media / audio）
  routes/thumbs.js         GET /api/thumbs/:jobId
  routes/media.js          extAllowedVideo()；probe 接受视频扩展名
  routes/jobs.js           POST /api/jobs/compress
src/
  lib/api.js               startCompress / getThumbUrl / getJobs
  components/common/MediaPicker.jsx   filter 属性（'video'）
  apps/VideoCompress/      参数页 / 进度弹窗 / 结果页
```

## 4. 关键规则落点

| 规则 | 落点 | 为什么这么定 |
|---|---|---|
| 比特率单位 KB/s（用户要求） | `shared/compress.js#kbpsToKBps` | ffmpeg 的 `k` 是千比特，K=8.192；内部 float、展示取整，往返闭合 |
| 音频单独走 kbps 口径 | `#audioBitrateFor` | 界面不展示音频码率，别让两套单位混进一个公式；上限 128k 且不超源音频 |
| 分辨率保持原宽高比 | `#targetWidth` / `#targetHeight` | 宽高**一律偶数**：libx264 遇奇数直接 `Nothing was written` |
| 尺寸用「旋转摆正后的显示尺寸」 | `#displayDimensions` | 竖拍手机编码 1920×1080、显示 1080×1920；界面、滑杆、ffmpeg 三处统一 |
| 解析 ffprobe 输出 | `server/lib/ffmpeg.js#probe` | 分辨率/码率在折行续行上，且要跳过 `(attached pic)` 封面流 |
| 产物 mp4（H.264+AAC） | `#compressVideo` | 强制 `-pix_fmt yuv420p`（源是 4:4:4 时很多播放器放不开） |
| 缩略图 | `#extractThumb` | 从**最终产物**抽帧（临时文件 finally 会删），`-update 1` 消警告 |
| 命名 `<原名>_压缩.mp4` | `uniqueOutputPath(path.join(dir, \`${stem}_压缩.mp4\`), '.mp4')` | 扩展名要一起传，否则带点的源名被截成 `v1.mp4` |
| 输出目录四级优先级 | `outputTargetDir(src, outputDir, settings)` | 复用现有函数，别叠层 |
| 失败/取消不留半成品 | 临时目录 `finally` 清理；EXDEV 时 copy 包 try/finally | 跨卷 rename 会抛 EXDEV |
| 「再压一个」不弹回结果页 | 参数页 `?new=1` 跳过恢复检查 | 自动跳转会形成死循环 |

## 5. 实施顺序

1. `shared/compress.js` + 两侧单测（先把换算钉死，后面都靠它）
2. `server/lib/ffmpeg.js`：probe 扩展 + `compressVideo()` + `extractThumb()`
3. `server/lib/paths.js` / `picker.js` / `routes/media.js` / `routes/thumbs.js`
4. `server/routes/jobs.js`：`POST /api/jobs/compress`
5. `server/index.js`：挂路由 + 启动清理
6. 前端：`api.js` → `MediaPicker` → `tools.js` / `Home.jsx` → `App.jsx`
7. 前端页面：`VideoCompress` / `CompressModal` / `Result` + 样式
8. 测试：接口 e2e + 前端交互
9. README + 提交推送

## 6. 验收

- 首页出现第 4 张卡 → 参数页 → 选视频 → 显示原视频三项 + 压缩后估算
- 两条滑杆连续可调、保持宽高比、宽高为偶数；拖到 0 分别落到 160px / 64 KB/s 下限
- 压缩中弹进度窗，可取消，取消后源目录无半截文件
- 成功 → 结果页有截图和五项参数，数值是**实测**（不是回显请求值）
- 失败 → 当前页面显示原因与「重试」
- 产物是 mp4（yuv420p + AAC），落在源视频目录，名字 `<原名>_压缩.mp4`
- 既有 105 个用例不回归；新增用例全绿
