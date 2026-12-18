# 圣诞老人一万年

历代场景、动画合成与配乐脚本。

## 使用方法

直接打开 `output/圣诞老人一万年/圣诞老人一万年.html`。在同目录以 Node.js 20+ 运行 `npm ci` 和 `npm run build`，可从 `src/`、`src/eras/` 重建网页。`docs/` 内保留早期设计稿。

配乐输入在 `audio/`，由 `python3 scripts/make_music.py` 合成，需要 NumPy。录制脚本 `node scripts/capture.mjs` 还需 Chrome、Playwright 和 PATH 中的 FFmpeg。重建会写入同名文件，宜在副本中进行。

## 归档范围

早期设计稿与现版时长、画幅可能不同。不含视频、渲染帧序列、日志、虚拟环境、已安装的包和可再生缓存。
