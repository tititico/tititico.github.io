# 圣诞网页 / Christmas Page

打开方式：直接双击 `index.html`，或在本目录运行 `python -m http.server 8765` 后访问 http://localhost:8765/

- `js/data.js` — 歌曲、图片列表（含中/英/日歌名与版权信息）
- `js/i18n.js` — 界面文字（英 / 中 / 日）
- `js/fire-audio.js` — 用 Web Audio 实时合成的壁炉噼啪声
- `assets/` — 音乐（美国空军乐队录音，公有领域）、图片与壁炉视频（Wikimedia Commons，CC 许可，署名见页面底部）

添加歌曲：把 mp3 放进 `assets/music/`，在 `js/data.js` 的 `SONGS` 里加一项即可。
