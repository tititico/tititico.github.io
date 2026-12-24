# tititico 的小项目

一些随手做的网页小玩意儿，点开就能玩。

主页：https://tititico.github.io/

首页支持[中文](https://tititico.github.io/?lang=zh)、[日本語](https://tititico.github.io/?lang=ja)和 [English](https://tititico.github.io/?lang=en)。首次打开时会根据浏览器语言选择，之后会记住手动选择的语言。带 `?lang=zh`、`?lang=ja` 或 `?lang=en` 的链接优先使用指定语言。

从首页进入作品集、生命灵数和圣诞快乐时，会沿用首页语言。其他项目目前仅提供中文界面。

## 项目

| 项目 | 简介 | 地址 |
|---|---|---|
| Annie MU · 个人作品集 | AI 产品、业务系统和自建基础设施，支持中英日三语。 | [/portfolio/](https://tititico.github.io/portfolio/) |
| 生命灵数 | 输入出生日期，算出生命灵数、九宫格连线和今年的流年运势。主题色会跟着算出来的灵数变。支持中文 / 日本語 / English。 | [/number/](https://tititico.github.io/number/) |
| 抓小猪 | 3D 三消小游戏：在 1 分钟内消掉桌上堆成小山的甜点，找到藏在最底下的小猪。 | [/piggy/](https://tititico.github.io/piggy/) |
| 三消小游戏 | 经典 8×8 三消，可以换成自己的照片当方块。有无尽模式和限时 60 秒模式，支持手机滑动。 | [/match3/](https://tititico.github.io/match3/) |
| 暗规则 | 推理小游戏：点卡片侦查，猜出藏起来的规则，再通过 8 题考试。每天一条新规则，也可以无限练习。 | [/hidden-rule/](https://tititico.github.io/hidden-rule/) |
| 圣诞快乐 | 圣诞小网页：飘雪、圣诞照片轮播和圣诞节倒计时，11 首圣诞歌曲播放器（可建自己的播放列表，也能上传自己的音乐），壁炉视频、柴火噼啪声和温馨模式，还能上传照片做成戴圣诞帽、跟着音乐跳舞的「圣诞小伙伴」（照片和音乐只存在自己的浏览器里）。支持中文 / 日本語 / English。 | [/christmas/](https://tititico.github.io/christmas/) |
| 静海 · 水族箱 | 3D 网页水族箱：9 种共 32 条热带鱼，点击投喂会游过来抢食，偶尔有鱼冒出一句关于海的小感悟。 | [/aquarium/](https://tititico.github.io/aquarium/) |
| 星块 | 像素风方块消除：点击相连的同色方块消除，闪电清一整行、炸弹炸一圈、倍率块让得分翻倍。有马拉松和 90 秒竞速两种模式，画面和音乐都用代码实时生成。 | [/starblocks/](https://tititico.github.io/starblocks/) |
| 星海突击 | 竖版像素射击：三关战役打首领，通关后可挑战二周目；无限模式里敌人越来越多，看能坚持多久。手机摇杆、键盘都能玩，有联网排行榜。 | [/plane/](https://tititico.github.io/plane/) |
| 二维码生成器 | 输入链接或文字实时生成二维码，可调颜色、纠错等级，下载 PNG / SVG。 | [/qrcode/](https://tititico.github.io/qrcode/) |

## 说明
- 全部是纯静态网页（HTML / CSS / JavaScript），不需要构建，用 GitHub Pages 直接发布。
- 游戏都在浏览器里运行，成绩、设置之类的保存在玩家自己的浏览器里。只有星块和星海突击的联网排行榜例外：设置昵称参榜后，成绩会提交到 Cloudflare Worker，存进 Cloudflare D1。后端代码在各自文件夹的 `_worker/` 里。
- 抓小猪和水族箱用到的 3D 库（three.js）分别从 jsDelivr 和 unpkg 加载，暗规则、圣诞快乐等页面的字体从 Google Fonts 加载，所以这些需要联网；字体加载不了时会换成系统字体，不影响使用。

## 目录结构
```
index.html      首页（项目导航）
number/         生命灵数
piggy/          抓小猪
match3/         三消小游戏
hidden-rule/    暗规则
christmas/      圣诞快乐
aquarium/       静海 · 水族箱
starblocks/     星块
plane/          星海突击
qrcode/         二维码生成器
```

部分项目文件夹里有各自的 README，写了更详细的玩法说明。

## 本地运行
把仓库下载下来，直接用浏览器打开对应文件夹里的 `index.html` 即可。
