# Android 系统精读 · 第 02 至 51 课

本工程收录 50 集、500 个章节，时长 4 小时 24 分 52.667 秒。画面为 1920 × 1080、30 帧/秒。讲解以仓库《Android 系统精读笔记》为线索，从实际问题出发，结合原图、推演、源码入口和排查步骤，最后留一个带答案的思考题。旧版和新版系统的实现有差异，每集分镜稿列出了相关版本提示。

## 观看和取用素材

- 视频包每五集一个 ZIP。完整解压后，用浏览器打开包里的“课程目录”页面，点选课程和章节。也可以用播放器直接打开 MP4。内嵌字幕默认可见，若播放器再次加载了同名 SRT，可关闭播放器的外挂字幕。
- 要合并十个包，把各包的 02、03 等两位数目录放在同一层，把工程包里的 `课程目录.html` 放在这些目录旁边。原项目里可直接打开 `out/课程目录.html`。目录支持搜索章节、术语、旁白和课程标题。有些应用的预览窗口无法访问同目录的媒体，遇到这种情况可在本地系统浏览器中打开。
- 每集给出 H.264 / AAC 成片、分章标记、MP3、24 kHz 单声道 PCM WAV、SRT 和带时间码的 Markdown 文稿。语音为本机合成的普通话男声，只有人声，没有背景音乐。
- 工程包中的 `public/voice` 含独立 MP3，单独解压工程就能预览和再导出。若想使用原始 WAV，可把各集的两位数 WAV 拷到 `public/voice`，补齐全套后运行 `python tools/timeline.py`。原项目默认使用 WAV。

## 剪辑和预览

使用 Node.js 22 和 npm。在有中文字体的环境运行，推荐微软雅黑、Consolas 或 Noto Sans SC。工程包省略了 node_modules。首次安装依赖需要联网。

```sh
npm ci
npm run check
npm run studio
```

在 Studio 左侧选择 Android02 至 Android51 的任一合成。每集有一条独立人声轨和十个可定位的章节。图解、手机、节点、动效和字幕由 Canvas 绘制。要关闭画面字幕，在合成属性中把 captions 设为 false，保留 episode 字段不变。下面以第 29 集为例。

```sh
npm run render -- Android29 out/Android29-edit.mp4
```

标准渲染使用 Remotion 支持的浏览器。首次渲染可能需要下载 Chrome Headless Shell。批量交付使用下面的本机合成流程，因此两种导出的字形、亮度指示和转场可能略有差别。标准导出后可以借助 FFmpeg 把章节写回视频。

```sh
python tools/companions.py
ffmpeg -i out/Android29-edit.mp4 -f ffmetadata -i out/29/chapters.ffmeta -map 0:v -map 0:a -map_metadata 1 -map_chapters 1 -c copy out/Android29-chapters.mp4
```

## 如何修改

| 路径 | 内容 |
| --- | --- |
| lessons/NN.txt | 每集 1 行标题、副题和 10 行小节。用竖线分隔节名、3 个画面节点和旁白。 |
| src/data/NN.json | 章节、旁白、句级字幕和总帧数。offset 是全片帧偏移，captions 的始末时间是本节内的秒数。 |
| src/index.tsx | 注册各集合成、音轨和章节。 |
| src/film.js、src/topics.js | 图形、动效、章节版式和每集术语。 |
| public/diagrams | 仓库图解及 SystemUI、Launcher3 插图。 |
| tools/timeline.py | 汇总可用课程、音轨格式和音量指示数据。 |
| tools/companions.py、tools/guide.py | 根据课程数据生成分镜稿、SRT、章节和播放目录。 |
| tools/plates.mjs、tools/encode.py | 用相同画面逻辑批量生成图层、合成逐帧动画并封装音轨。 |
| tools/verify.py | 完整解码成片和 MP3，检查章节、音频、字幕、帧数与稿件一致性。 |

只改界面用语时，编辑 JSON 的 name、nodes、title 或 sub 即可。旁白、字幕或片长变动时，需要同步调整声音和时间轴。请先备份手工编辑的文件，再运行生成脚本。命令行中的 NN 用实际两位数课号替换。

## 批处理和重配

批量流程另需 Python 3.12、NumPy、OpenCV、PyAV 16、FFmpeg 和 ffprobe。视频编码默认使用 h264_nvenc。没有 NVIDIA 显卡时，可以在 PowerShell 中设置 `$env:SERIES_ENCODER='libx264'`。批处理输入为对应的 WAV 与时间轴。示例只生成第 29 和 30 集，修改画面或字幕后选用新的临时目录，避免旧图层缓存。

```powershell
$env:SERIES_WORK = Join-Path $env:TEMP 'AndroidSeries-NewRender'
python tools/companions.py
python tools/encode.py 29 30
python tools/verify.py 29 30
python tools/guide.py 29 30
```

重配为可选步骤。原配音使用 [Kokoro v1.1 中文模型](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 的 zm_010 男声，使用 [sherpa-onnx 词表](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_1.tar.bz2)。预览、剪辑和再导出均无需语音模型。模型权重、词典和推理环境未打包。

重配需准备兼容的 PyTorch、kokoro、loguru 和 NumPy。设置 KOKORO_DIR 指向含 config.json、kokoro-v1_1-zh.pth 和 zm_010.pt 的目录，ANDROID_TTS 指向含 lexicon-zh.txt 的目录。在工程副本里运行 `python tools/voice.py`，它会补齐缺失 WAV 或为改动过的课程重建语音和 JSON。只改一集时，先把其余各集的原始 WAV 放回 public/voice。脚本通过中文读法合成，英文术语可保留在画面节点，口播文字中需使用经核对的中文读法。重配后运行 timeline.py 和 companions.py，并重新导出相关课程。

## 版本和来源

本系列沿用 Android-System-Framework 仓库原图。第 29、30 集以 Android 14 的 SystemUI 与 Quickstep 为例，第 33 至 42 集跟读 Android 4.2 时期的 CyanogenMod 10.1。第 45 集分析历史授权实现。最后四集回到 Android 14 的 Launcher3。不同系统分支、产品配置和设备形态会影响结果。各课的具体适用范围和原图位置请见配套分镜稿。
