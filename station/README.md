# 新年心愿墙 · 接星星

这是单独的抖音小站竖屏互动内容包。玩法在本机运行，32 条心愿和署名均为创作示例。推荐流、心愿墙、纸签详情和结算页均标明「预置心愿」。它不会收集留言、访问网页数据库、展示导流二维码或跳转站外。多人留言与扫码分享使用网页版。抖音原生小游戏工程在同级的 `douyin/`。

小站允许同一玩家保存个人进度，范围限本玩家和本作品。游戏只把最高接星数 `{best}` 交给小站存档。CLI 模拟器将存档保存在本地，真机上的云存档没有验证。

## 玩法

- 在推荐流轻触纸签，按顺序切换 32 条心愿，再点下方「接星星点亮心愿」进入心愿墙。
- 纸签缓缓向上飘。可以暂停、继续或在常速、快速和慢速之间切换。点纸签可看全文和署名，也能直接为这条心愿接星星。
- 进入游戏后左右拖动孔明灯，用灯口接住金星。每局 12 秒，每集齐 3 颗点亮一束烟花。结算后可再玩一次或回到心愿墙。

## 本机试玩

已安装并开通抖音小站 CLI 时，在本目录执行以下命令，在浏览器打开模拟器输出的完整本机地址。这个地址只在预览进程运行时有效。结束预览可按 Ctrl-C。

```sh
douyin-interact-bridge-cli preview "$PWD/wish-station.zip" --scene feed --no-open
```

## 从源码生成

需要 Node.js、ImageMagick 7 和抖音小站 CLI 1.3.3。生成脚本从 CLI 官方模板取运行库和布局辅助文件，将 `../douyin/wishes.js` 转成小站模块，将 `../web/sky.webp` 缩放转码，生成 `.local/project`。发布包仅包含所需运行文件、图片和字体资源。不要把 `.local/` 中的预览日志、模拟器会话或临时文件公开。

```sh
set -e
node build.mjs
project="$PWD/.local/project"
douyin-interact-bridge-cli check "$project" --json
douyin-interact-bridge-cli pack "$project" --json
cp "$project/.douyin-interact-bridge-cli/douyin-interact-content.zip" wish-station.zip
```

背景取自网页项目，孔明灯、烟花、纸签与星星实时绘制。内嵌中文字体是 [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) 的字形子集，许可见 [SIL Open Font License 1.1](src/fonts/OFL-NotoSansSC.txt)。此版本内嵌字体有 349 个字符映射，覆盖全部心愿和署名需要的 295 个不同字符。更改预置内容后，要同步检查字体映射和断行，必要时更新字形子集。

## 本机验证

从 ZIP 中提取脚本和字体，逐条核对了 32 组文案和署名。排版检查覆盖推荐流卡片、心愿墙卡片、纸签详情和成绩页的四种常用内容宽度。各条心愿均能完整排入两行，单行最长 11 字。模拟器截图抽查了推荐流首条、下一条、纸签详情、成绩页和独立冷启动。

本次验收使用 CLI 1.3.3 内置无头 Chrome 模拟器。这次完整验收重新运行全部三套触控用例，每档 DPR 28 步，双档合计 56 步，实际触控事件 208 次。三个流程分别运行于全新会话。顶层 `ok`、启动、操作、场景往返均通过，无报告错误。独立详情冷启动只验证 DPR 1。

| 用例 | 范围 | 本地报告 |
| --- | --- | --- |
| `actions.json` | 换签、入墙、暂停、读签、为选中心愿开始、持续左右拖动、结算、回墙、重进 | `.local/verify32/selftest-report.json` |
| `more.json` | 暂停和继续、三档切速、从墙直接开局、拖动、结算、再玩、重进 | `.local/extra32/selftest-report.json` |
| `back.json` | 从纸签详情直接返回心愿墙、返回推荐流后重进 | `.local/return32/selftest-report.json` |
| `--scene detail` | 独立启动详情、首帧与安全区截图 | `.local/direct32/selftest-report.json` |

生成包已分包，共 343824 字节。SHA-256 为 `d51127d88884dab3c825a39881acf9957d20f310466fdc6744b412b9d489949b`。测试截图和原始报告保留在本机，重新打包后应重新验证。

```sh
set -e
verify_station() {
  output="$1"
  shift
  douyin-interact-bridge-cli preview "$PWD/wish-station.zip" \
    --json --no-open --port 0 --selftest-browser auto "$@" \
    --evidence "$PWD/.local/$output" > ".local/$output.json"
}
mkdir -p .local
verify_station verify32 --actions "$PWD/actions.json" --dpr both
verify_station extra32 --actions "$PWD/more.json" --dpr both
verify_station return32 --actions "$PWD/back.json" --dpr both
verify_station direct32 --scene detail
```

本机模拟器结果仅供参考，实际效果以抖音真机为准。尚未检验真机震动、弱网分包加载、前后台切换、云档跨设备恢复和低端设备帧率。没有上传、投稿或发布小站。
