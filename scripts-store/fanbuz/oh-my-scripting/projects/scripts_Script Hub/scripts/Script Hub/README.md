# Script Hub | 脚本集市

Browse scripts from Scripting’s official registry and your own subscriptions. Compare them with installed versions and review the source before importing an update.

浏览 Scripting 官方注册表和自定义订阅源，对比已安装的版本，并在导入更新前查看来源。

![Discover, script details, and Installed | 发现、脚本详情与已安装](../../images/script-hub/app.webp)

> Images are rendered from the script's own code with sample data. Scripts, authors, and numbers are made up.<br>图片由脚本代码配合示例数据生成。其中的脚本、作者与数字均为虚构。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Fdownload%2Fscript-hub-v1.1.3%2Fscript-hub.scripting%22%5D)** | [Download package · 下载安装包](https://github.com/fanbuz/oh-my-scripting/releases/download/script-hub-v1.1.3/script-hub.scripting)

## Features | 功能

- Discover featured scripts, recent updates, popular downloads, and widgets. Browse by category or source, or search by script name, author, and tag.<br>浏览精选脚本、最近更新、热门下载和桌面小组件。按分类或来源浏览，或按脚本名、作者和标签搜索。
- See release history, package sizes, and permission changes in script details, alongside the README.<br>在详情页查看版本记录、安装包体积、新增权限和 README。
- **GitHub ★** is the star count of the script's GitHub repository, so scripts in one repository share the same number. It is not a count of favorites. Your own favorites use a bookmark and stay on your device.<br>**GitHub ★** 是脚本所在 GitHub 仓库的 Star 数，同一仓库的脚本数字相同，并非收藏人数。您自己的收藏用书签图标表示，只保存在本机。
- Review recent imports in Installed. Local version checks can verify the import after it finishes.<br>在「已安装」查看近期导入记录。启用版本检测后，可在导入完成后核对结果。
- Add a public GitHub repository or an HTTPS registry link. Preview its scripts before saving the subscription.<br>添加公开 GitHub 仓库或 HTTPS 注册表链接，先预览脚本，再保存订阅。
- Check local versions, confirm uncertain matches, and open Scripting’s import screen for updates.<br>检测本机版本，手动确认疑似匹配，并在 Scripting 的导入页面完成更新。

## Local version checks | 本地版本检测

Script Hub requests `fileSystem` when you tap **Enable Version Checks** in **Installed**. It reads each installed script’s `script.json` to check its version and source. If access is denied, you can enable File System under **Scripting Settings → Script Permissions**.

脚本集市在您进入「已安装」并点「启用版本检测」后请求 `fileSystem` 权限，用于读取已安装脚本的 `script.json`，核对版本和来源。如果先前拒绝了权限，可在「Scripting 设置 → 脚本权限」中重新开启文件权限。

Script Hub has its own `script-hub-v<version>` release channel. Its import link points to a specific release.

脚本集市使用独立的 `script-hub-v<version>` 发行版通道，导入链接指向具体版本。
