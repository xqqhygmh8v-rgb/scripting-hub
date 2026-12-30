# Wall Gallery | 壁纸画廊

[![Downloads · 下载次数](https://img.shields.io/github/downloads/fanbuz/oh-my-scripting/wall-gallery.scripting?label=downloads&color=6236FF)](https://github.com/fanbuz/oh-my-scripting/releases)

Daily Bing photography and Wallhaven wallpapers for iPhone and iPad. Browse the gallery, swipe through a deck, or preview a photo on a simulated Lock Screen or Home Screen.

适用于 iPhone 和 iPad 的必应每日摄影与 Wallhaven 壁纸画廊。您可以浏览画廊、左右翻牌，或用拟真锁屏与桌面查看壁纸效果。

![Today, Lock Screen preview, and widgets | 今日、锁屏预览与小组件](../../images/wall-gallery/app.webp)

> Images are rendered from the script's own code. The pictures shown are generated samples, not Bing or Wallhaven images.<br>图片由脚本代码生成。图中画面为生成的示例，并非必应或 Wallhaven 的图片。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Flatest%2Fdownload%2Fwall-gallery.scripting%22%5D)** | [All scripts · 全部脚本](../../README.md)

## Gallery and widget | 画廊与小组件

- In Today, swipe through up to 15 days of Bing photography or use Deck. Swipe right to favorite and left to skip. Tap a card to open the viewer.<br>「今日」可横滑浏览最近最多 15 天的必应摄影，也可切到「翻牌」。右滑收藏，左滑跳过，轻点卡片打开全屏。
- In the viewer, tap once to hide controls and double-tap to favorite. Hold the eye button for a temporary Lock Screen preview, or tap it to keep the preview on. The adjacent menu also offers Home Screen preview.<br>全屏单击隐藏操作栏，双击收藏。按住眼睛按钮临时预览锁屏，轻点可锁定预览。旁边的菜单也可预览桌面。
- Add a Scripting widget, select Wall Gallery, and choose a size. Use `bing` or `favorites` as the optional widget parameter to select a collection. Small widgets can advance the queue. Medium and Large also offer a favorite button. Tap the photo to open it in the app.<br>添加 Scripting 小组件后，选择 Wall Gallery 与尺寸。可填写参数 `bing` 或 `favorites` 指定图集。小号可换图，中号和大号还可收藏。轻点照片可在 App 中打开该作品。

## Shortcuts automation | 快捷指令自动换壁纸

In Shortcuts, choose Scripting’s Run Script action, select Wall Gallery, and pass one of these text values. Connect the returned file to Set Wallpaper Photo. For automatic changes, run the shortcut with a Time of Day automation.

在「快捷指令」里添加 Scripting 的「运行脚本」，选择 Wall Gallery，传入下表的任一文本参数，再把返回文件交给「设定墙纸照片」。可用「特定时间」自动化定时运行。

| Value · 参数 | Wallpaper · 壁纸 |
| --- | --- |
| `bing` / `bing-uhd` | Bing 4K landscape · 必应 4K 横版 |
| `bing-portrait` | Bing portrait, with smaller portrait or centered crop fallback · 必应竖版，支持低分辨率竖版或居中裁切降级 |
| `wallhaven` | Random Wallhaven image for your default canvas · 按默认画布随机选择 Wallhaven 图片 |
| `wallhaven-portrait` | Random portrait · 随机竖版 |
| `wallhaven-desktop` | Random 16:9 desktop wallpaper · 随机 16:9 桌面壁纸 |
| `favorites` | Random favorite · 随机收藏 |

When offline, the shortcut can reuse a recent successful export. Sharing text into Wall Gallery opens the browser.

离线时可回用最近成功导出的图片。通过分享菜单发送文本会打开壁纸浏览界面。

## Photos and image rights | 相册权限与图片版权

Saving from the viewer requests permission to add photos. If access was denied, use iOS Settings → Apps → Scripting → Photos to allow adding photos.

从全屏预览保存时会申请添加照片权限。若已拒绝，请在系统「设置 → App → Scripting → 照片」中允许添加照片。

Bing and Wallhaven images retain their original rights and attribution. The script is for personal wallpaper use. Check the rights on the source page before any redistribution or commercial use.

必应及 Wallhaven 图片的版权与署名归原权利人。脚本用于个人壁纸使用。转载或商用前，请在来源页面核对授权。
