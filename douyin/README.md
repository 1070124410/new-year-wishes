# 新年心愿墙 · 原生抖音小游戏

一局 20 秒。左右拖动孔明灯，接住金星，连续 3 颗点亮一束烟花。结算可重试或去许愿。个人最佳只保存在本机。

在心愿墙上点纸签阅读原文，上下拖动浏览，底栏选择暂停、慢速、常速或快速。点「写下心愿」输入昵称与正文，提交前会提示公开展示。昵称可留空。点「邀好友」调用抖音好友分享面板。扫码邀请使用 [网页心愿墙](https://1070124410.github.io/new-year-wishes/) 上的「扫码分享」。

新留言优先展示。心愿较少时，客户端用预置心愿补足滚动内容，详情会标明「预置心愿」。与真实留言重复的预置文案会跳过。预置内容仅在本地展示，不写入公开数据库，不计入真实参与数。

## 本地体验与测试

在此目录运行以下命令，需要 Node.js 22 或更新版本，无需安装依赖。

```sh
npm test
npm start
```

浏览器打开 [竖屏试玩](http://127.0.0.1:4391/)。使用同一份 Canvas 核心。两个标签页可在本机互相留言，前台墙面每 15 秒刷新。这里的留言服务仅监听回环地址，数据仅在内存中，停止进程即清空。浏览器用文本框模拟键盘，分享只提示平台差异。测试包含持续触摸、误触防护、低帧率、切后台和抖音接口模拟。

## 导入抖音开发者工具

运行 `sh dev/package.sh /绝对路径/新年心愿墙.zip`，选择不存在的目标文件。将压缩包解压到独立目录，以「小游戏」导入其根目录。包内保留 `game.js`、`game.json`、`project.config.json`、`config.js`、`core.js`、`wishes.js`、`sky.jpg`、`ma.woff` 和 `OFL.txt`。标题字体取自网页版的 Ma Shan Zheng 子集，许可随包附带。

- `project.config.json` 已设 `compileType: game`，`appid` 留空。使用为本项目注册的小游戏 AppID。`game.json` 指定竖屏。详见[小游戏开发指南](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/dev-guide/bytedance-mini-game)。
- `config.js` 配置共享接口根地址。把对应 HTTPS 域名加入[小游戏 request 合法域名](https://developer.open-douyin.com/docs/resource/zh-cn/mini-game/develop/guide/basic-function/network)。原生版从接口读取与提交真实公开心愿，测试请改用隔离的 HTTPS 服务。读取失败会提示轻触重试，仍能阅读已有心愿。写入失败时保留草稿。
- 细查[小游戏必接能力](https://developer.open-douyin.com/forum/share/post/6a71672e46f5633e22516410)，补齐对应账号的内容安全、客服、侧边栏与隐私配置，按[转发说明](https://developer.open-douyin.com/docs/resource/zh-CN/mini-game/develop/guide/open-ability/game-share/forward)配置和审核分享素材。客户端输入长度和网页通用校验不能替代正式的内容审核。
- 提审前在手机核验胶囊与安全区、中文输入法切换、好友分享、联网失败保留草稿、双端同步、切后台与接星星。开发包本身不代表平台已审核或上架。
