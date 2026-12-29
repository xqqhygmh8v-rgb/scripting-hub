# Script Hub | 脚本集市

Browse scripts from Scripting’s official registry and your own subscriptions. Compare them with installed versions and review the source before importing an update.

浏览 Scripting 官方注册表和自定义订阅源，对比已安装的版本，并在导入更新前查看来源。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Fdownload%2Fscript-hub-v1.0.0%2Fscript-hub.scripting%22%5D)** | [Download package · 下载安装包](https://github.com/fanbuz/oh-my-scripting/releases/download/script-hub-v1.0.0/script-hub.scripting)

## Features | 功能

- Search by script name, author, or tag. Filter by source or favorites and read script READMEs in the app.<br>按脚本名、作者或标签搜索，按来源或收藏筛选，并在 App 内读取 README。
- Add a public GitHub repository or an HTTPS registry link. Preview its scripts before saving the subscription.<br>添加公开 GitHub 仓库或 HTTPS 注册表链接，先预览脚本，再保存订阅。
- Check local versions, confirm uncertain matches, and open Scripting’s import screen for updates.<br>检测本机版本，手动确认疑似匹配，并在 Scripting 的导入页面完成更新。

## Local version checks | 本地版本检测

Script Hub requests `fileSystem` when you tap **Enable Version Checks** in **Installed**. It reads each installed script’s `script.json` to check its version and source. If access is denied, you can enable File System under **Scripting Settings → Script Permissions**.

脚本集市在您进入「已安装」并点「启用版本检测」后请求 `fileSystem` 权限，用于读取已安装脚本的 `script.json`，核对版本和来源。如果先前拒绝了权限，可在「Scripting 设置 → 脚本权限」中重新开启文件权限。

Script Hub has its own `script-hub-v<version>` release channel. Its import link points to a specific release.

脚本集市使用独立的 `script-hub-v<version>` 发行版通道，导入链接指向具体版本。
