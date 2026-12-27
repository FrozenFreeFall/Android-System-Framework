# Android 系统精读 · 第一集

《Android 系统是如何工作的？》从按下播放键讲到耳机出声。时长 6 分 36.9 秒，1920 × 1080，30 fps，共 11,907 帧。手机、海面封面、耳机、音轨和图解由代码绘制。片中用波形演示导航和音乐的关系，音轨只含普通话讲解。

## 编辑与导出

使用 Node.js 22 或更高版本，在本目录下安装锁定版本的依赖。Windows 上优先使用微软雅黑和 Consolas，其他平台建议安装 Noto Sans SC。

```sh
npm ci
npm run check
npm run studio
```

打开 Studio 后选择 Android01。17 段时间线分别对应 17 个镜头。段内图形、波形和字幕由 Canvas 逐帧生成，修改对应源文件即可调整。图形内部的按钮、线条和文字不会单独出现在 Studio 时间线上。

- `src/index.tsx` 注册合成、镜头和旁白。合成属性 `captions` 设为 false 可去掉内嵌字幕。
- `src/story.json` 是台词和时间轴。每行按起始秒、结束秒、台词的顺序记录，时间相对当前场景。
- `src/film.js` 包含主画面、图解、动效和字幕。每句旁白对应一段连续的动画进度。
- `src/devices.js` 绘制手机和耳机，`src/samples.js` 绘制采样和缓冲区。
- `public/narration.wav` 是完整旁白，使用 24 kHz 单声道 PCM。调整台词后需同步换音。
- `Android01.md` 提供分镜、台词和参考链接，`Android01.srt` 为独立字幕。MP4 已带字幕，通常无需重复加载 SRT。

标准导出使用 `npm run render`，首次运行时可能需要下载渲染浏览器。也可安装包含 libx264 的 FFmpeg 后运行 `npm run fast`。此脚本使用同一个画面函数离屏渲染。支持 NVENC 的 Windows 电脑可以在 PowerShell 中设置 `$env:ENCODER='nvenc'` 后运行 `npm run fast`。使用 `npm run fast -- --no-captions` 可导出无字幕版。默认输出到 out 文件夹。交付版另行封装了 17 个章节，重新导出后可用 `tools/chapters.txt` 再封装。若更改时长，需要一并更新时间码。

```sh
ffmpeg -i out/Android01.mp4 -f ffmetadata -i tools/chapters.txt -map 0:v -map 0:a -map_metadata 1 -map_chapters 1 -c copy -movflags +faststart out/Android01-chapters.mp4
```

## 选用本机合成新旁白

普通预览和导出不需要语音模型。若需重配，使用 Python 3.12、NumPy 2.3.5 和 sherpa-onnx 2.0.4。将[官方模型包](https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-int8-multi-lang-v1_1.tar.bz2)解压到工程外，以下命令假定解压目录与本工程平级。使用 [Kokoro v1.1 中文模型](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 的普通话男声 zm_010，SID 59，语速 0.92。工程包不包含模型权重。保留原始旁白和时间轴的备份再重配。

```sh
python -m pip install numpy==2.3.5 sherpa-onnx==2.0.4
python tools/speak.py ../kokoro-int8-multi-lang-v1_1 out/lines
python tools/align.py out/lines
```

合成脚本按行产生 WAV。已生成全部句子之后，可以通过 `--only s0_4,s1_0` 指定重配的句子。对齐脚本将刷新旁白、时间轴和 SRT。交付版另做了 65 Hz 高通、4.5 dB 增益和峰值限制。不同机器的字体、语音推理与编码器会带来细微差异。

## 素材与来源

成片使用本机合成的普通话男声，没有背景音乐。音频主题和讲解结构来自当前项目的《Android 系统精读笔记》。代码示例摘自 Android Open Source Project 的 AudioTrack.java，保留原始调用并为视频换行。参见分镜稿附录与 Apache 2.0 许可文本。
