# 圣诞网页 / Christmas Page

双击 `index.html` 即可离线使用，无需安装 Python 或启动服务器。添加照片并播放音乐后，小人会跟着音乐跳舞。系统开启“减少动态效果”时仅轻微摇摆。

内置歌曲读取 `js/beats.js`。自己添加的音乐在本次打开页面后首次播放时由浏览器本地分析，分析期间或解码失败时小人轻轻摇摆。音乐和照片不会上传到服务器。

- `js/data.js` — 歌曲、图片列表（含中/英/日歌名与版权信息）
- `js/i18n.js` — 界面文字（英 / 中 / 日）
- `js/fire-audio.js` — 用 Web Audio 实时合成的壁炉噼啪声
- `assets/` — 音乐（美国空军乐队录音，公有领域）、图片与壁炉视频（Wikimedia Commons，CC 许可，署名见页面底部）

维护内置曲库时，把 MP3 放进 `assets/music/`，更新 `js/data.js` 的 `SONGS`。双击 `tools/beats.html`，选择全部内置 MP3，用生成的文件替换 `js/beats.js`。通过网页添加自己的音乐无需这一步。
