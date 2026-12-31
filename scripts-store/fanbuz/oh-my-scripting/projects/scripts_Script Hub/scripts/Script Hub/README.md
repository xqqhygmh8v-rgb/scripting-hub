# Script Hub | 脚本集市

[![Downloads · 下载次数](https://img.shields.io/github/downloads/fanbuz/oh-my-scripting/script-hub.scripting?label=downloads&color=6236FF)](https://github.com/fanbuz/oh-my-scripting/releases)

Browse scripts from Scripting’s official registry and your own subscriptions. Compare them with installed versions and review the source before installing an update.

浏览 Scripting 官方注册表和自定义订阅源，对比已安装的版本，并在更新前查看来源。

![Discover, script details, and Installed | 发现、脚本详情与已安装](../../images/script-hub/app.webp)

> Images are rendered from the script's own code with sample data. Scripts, authors, and numbers are made up.<br>图片由脚本代码配合示例数据生成。其中的脚本、作者与数字均为虚构。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Flatest%2Fdownload%2Fscript-hub.scripting%22%5D)** | [All scripts · 全部脚本](../../README.md)

## Features | 功能

- Discover a new set of featured scripts every day, recent updates, popular downloads, and widgets. Browse by category or source, or search by script name, author, and tag.<br>浏览每日更换的推荐脚本、最近更新、热门下载和桌面小组件。按分类或来源浏览，或按脚本名、作者和标签搜索。
- See release history, package sizes, and permission changes in script details, alongside the README.<br>在详情页查看版本记录、安装包体积、新增权限和 README。
- **Downloads** show the highest count for a single release among the last 20 GitHub releases when available. Script Hub loads a daily summary with the registry and keeps the highest count from the summary, registry, and cached releases. Pull down to check GitHub directly.<br>**下载次数**优先显示最近 20 个 GitHub 发行版中的「单版最高」。集市自动读取每日汇总，与注册表和本机发行版缓存中的次数取最大值。下拉刷新可直接向 GitHub 查询。
- **GitHub ★** is the star count of the script's GitHub repository, so scripts in one repository share the same number. It is not a count of favorites. Your own favorites use a bookmark and stay on your device.<br>**GitHub ★** 是脚本所在 GitHub 仓库的 Star 数，同一仓库的脚本数字相同，并非收藏人数。您自己的收藏用书签图标表示，只保存在本机。
- Review recent installations and updates in Installed.<br>在「已安装」查看近期安装和更新记录。
- Add a public GitHub repository or an HTTPS registry link. Preview its scripts before saving the subscription.<br>添加公开 GitHub 仓库或 HTTPS 注册表链接，先预览脚本，再保存订阅。
- With file access, Script Hub automatically compares installed versions. When you tap **Get** or **Update**, it verifies the download and writes the files directly to your scripts folder. Without access, it opens Scripting’s import screen and confirms the result once file access is available.<br>允许文件访问后，集市会自动比对本机版本。您点「获取」或「更新」后，集市会校验下载的文件，再直接写入脚本目录。未授权时会打开 Scripting 的导入页面，获得权限后自动核对结果。
- To uninstall a script, use **…** in its details or touch and hold it in **Installed**. Uninstalling permanently deletes the folder and its data, including on other devices if the folder is in iCloud. Remove Home Screen widgets manually.<br>在详情页点「…」，或在「已安装」中长按脚本，即可卸载。卸载会永久删除脚本文件夹和其中的数据，iCloud 中的脚本也会从您的其他设备上删除。请您手动移除主屏幕上的小组件。
- Pin Script Hub as Scripting’s Home tab (requires Scripting PRO and version 3.2.1+): enable **Show Home Tab** in Scripting Settings and pick Script Hub. Discover stays at the root with quick toolbar access to Installed and Settings. Everything else works in the free version.<br>支持固定为 Scripting 首页标签页（需 Scripting PRO，版本 3.2.1+）：在 Scripting 设置中开启「显示 Home 标签页」并选择脚本集市，首页常驻发现页，右上角直达「已安装」和「设置」。其他功能用免费版即可。

## Local version checks | 本地版本检测

The first time you open Script Hub, it requests file access (`fileSystem`). If access is already granted, there’s no extra prompt. Once allowed, Script Hub automatically reads each installed script’s `script.json` to compare versions and sources. When you install or update a script from the official registry, Script Hub verifies the package or source files against the registry’s checksums before writing them to your scripts folder.

首次打开集市时会请求文件访问权限（`fileSystem`）。如果您已授权，集市会直接读取本机脚本的 `script.json`，自动比对版本和来源，无需再到「已安装」中手动开启。安装或更新官方注册表中的脚本时，集市会先按注册表提供的校验值核对安装包或源码，再写入您的脚本目录。

Script Hub asks before a new install, the first update without a matching file record, a folder-and-author match, or an update that adds permissions. It lists conflicts if an update would replace or remove locally modified files, including personal files that share a name with a new file. Updates keep your remote update address. Other settings in `script.json` may be replaced.

新装脚本、缺少匹配的安装记录、仅按目录名和作者匹配，或新版新增权限时，集市会请您确认。如果更新会覆盖或删除改过的文件，或新版文件与个人文件同名且内容不一致，集市会列出冲突。更新会保留您的远程更新地址，`script.json` 中的其他设置可能被替换。

For a possible match, check the author and source before tapping **Link**. Linking sets the source for version checks and leaves the script’s update URL alone. Direct updates keep the local name and folder of a renamed copy. In **Installed**, touch and hold a script to uninstall it. Local-only scripts also have a **Run** action.

遇到疑似匹配时，请先核对作者和来源再点「关联」。关联只设置版本检测来源，不会替换脚本的更新地址。集市直接更新改名后的副本时，会保留本机名称和目录。在「已安装」中长按脚本可卸载，仅本机脚本还可以直接运行。

If a package fails verification, only independently verified source files can be installed. Otherwise refresh the index and retry. After an interrupted update, Script Hub shows a reminder once at startup. Check the files before running the script. You can review the backup location in **Installed**. Dismissing the reminder leaves the backup intact.

安装包未通过校验时，集市只会改用校验通过的源码。两者都无法通过校验时，请刷新索引后重试。更新中断后，集市会在启动时提醒一次。请先核对文件再运行脚本。您可在「已安装」中查看备份位置，关闭提醒会保留备份。

Open a GitHub subscription to get a version newer than the registry’s. Check **Version source** in the script details. When a matching release is unavailable, Script Hub passes the source directory to Scripting’s importer. Script Hub also uses the importer when file access or direct installation is unavailable. With file access, it checks the version and source after import. If you deny access, you can still browse. Script Hub won’t ask again automatically. To enable version checks later, turn on **File System** for Script Hub in **Scripting Settings → Script Permissions**, then tap **Check Access Again** in **Installed**.

GitHub 订阅源有比注册表更新的版本时，可在该来源中导入新版，在详情页「版本来源」查看实际采用的来源。找不到对应版本的发行包时，集市会将源码目录交给 Scripting 导入。未授权文件访问或无法直接安装时，集市也会打开 Scripting 的导入页面。获得文件权限后，集市会自动核对导入后的版本和来源。如果您拒绝授权，仍可继续浏览，集市不会再次自动询问。之后如需比对版本，请在「Scripting 设置 → 脚本权限」中为脚本集市开启「文件系统」，再到「已安装」点「重新检查权限」。
