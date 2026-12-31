# Script Hub | 脚本集市

[![Downloads · 下载次数](https://img.shields.io/github/downloads/fanbuz/oh-my-scripting/script-hub.scripting?label=downloads&color=6236FF)](https://github.com/fanbuz/oh-my-scripting/releases)

Browse scripts from Scripting’s official registry and your own subscriptions. Compare them with installed versions and review the source before importing an update.

浏览 Scripting 官方注册表和自定义订阅源，对比已安装的版本，并在导入更新前查看来源。

![Discover, script details, and Installed | 发现、脚本详情与已安装](../../images/script-hub/app.webp)

> Images are rendered from the script's own code with sample data. Scripts, authors, and numbers are made up.<br>图片由脚本代码配合示例数据生成。其中的脚本、作者与数字均为虚构。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Flatest%2Fdownload%2Fscript-hub.scripting%22%5D)** | [All scripts · 全部脚本](../../README.md)

## Features | 功能

- Discover a new set of featured scripts every day, recent updates, popular downloads, and widgets. Browse by category or source, or search by script name, author, and tag.<br>浏览每日更换的推荐脚本、最近更新、热门下载和桌面小组件。按分类或来源浏览，或按脚本名、作者和标签搜索。
- See release history, package sizes, and permission changes in script details, alongside the README.<br>在详情页查看版本记录、安装包体积、新增权限和 README。
- **Downloads** show the most downloaded of a script's last 20 GitHub releases. Adding them all up would count people again with every update.<br>**下载次数**取脚本最近 20 个 GitHub 发行版中下载最多的一版。全部相加会把同一用户的每次更新都重复计入。
- **GitHub ★** is the star count of the script's GitHub repository, so scripts in one repository share the same number. It is not a count of favorites. Your own favorites use a bookmark and stay on your device.<br>**GitHub ★** 是脚本所在 GitHub 仓库的 Star 数，同一仓库的脚本数字相同，并非收藏人数。您自己的收藏用书签图标表示，只保存在本机。
- Review recent imports in Installed. With local version checks enabled, Script Hub confirms each import by itself after it finishes.<br>在「已安装」查看近期导入记录。启用版本检测后，导入完成会自动确认结果。
- Add a public GitHub repository or an HTTPS registry link. Preview its scripts before saving the subscription.<br>添加公开 GitHub 仓库或 HTTPS 注册表链接，先预览脚本，再保存订阅。
- Check local versions, confirm uncertain matches, and open Scripting’s import screen for updates.<br>检测本机版本，手动确认疑似匹配，并在 Scripting 的导入页面完成更新。
- Pin Script Hub as Scripting’s Home tab (requires Scripting PRO and version 3.2.1+): enable **Show Home Tab** in Scripting Settings and pick Script Hub. Discover stays at the root with quick toolbar access to Installed and Settings. Everything else works in the free version.<br>支持固定为 Scripting 首页标签页（需 Scripting PRO，版本 3.2.1+）：在 Scripting 设置中开启「显示 Home 标签页」并选择脚本集市，首页常驻发现页，右上角直达「已安装」和「设置」。其他功能用免费版即可。

## Local version checks | 本地版本检测

Script Hub requests `fileSystem` when you tap **Enable Version Checks** in **Installed**. It reads each installed script’s `script.json` to check its version and source. If access is denied, you can enable File System under **Scripting Settings → Script Permissions**.

脚本集市在您进入「已安装」并点「启用版本检测」后请求 `fileSystem` 权限，用于读取已安装脚本的 `script.json`，核对版本和来源。如果先前拒绝了权限，可在「Scripting 设置 → 脚本权限」中重新开启文件权限。

Scripting doesn’t notify Script Hub when it finishes importing a script. With version checks enabled, Script Hub automatically reads the installed version after import to confirm the update succeeded.

脚本由 Scripting 导入，完成后不会通知脚本集市。您启用版本检测后，集市会在导入后自动读取本机版本，确认是否更新成功。
