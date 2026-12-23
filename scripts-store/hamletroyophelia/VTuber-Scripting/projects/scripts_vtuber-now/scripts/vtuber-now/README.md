# VTuber Now

[English](README.en.md) · [安装](../../README.md#install) · [截图](#gallery) · [项目与组件](../../README.md#credits)

VTuber Now 汇集直播、预告、回放、投稿视频与多语切片，支持站内播放、成员关注及频道排行。选择 Hololive 即可查看官方日程。其他团体请在「首页右上角齿轮」连接 Holodex。

## 第一次使用

1. 在首页选团体，点击直播卡片上的爱心关注主播。
2. 打开「关注」，在「直播中」和「预告」之间切换。首页也会优先显示已关注的场次。
3. 打开铃铛并允许 Scripting 发送通知。首次加载不会补发旧预告。最近 24 场关注直播的预定提醒由 iOS 按时发送，关闭脚本后仍可收到。将 VTuber Now 小组件添加到主屏幕，系统刷新时还会检查当前团体的新预告和临时开播。刷新可能延迟或错过短直播。

## 页面说明

### 首页 / 直播动态
浏览直播与即将开始的场次，按状态、成员或关注筛选。点击条目打开详情。支持刷新及切换组织数据源。

### 成员
搜索和筛选成员（全部、关注、直播中、已停更）。打开成员主页查看资料、频道及相关视频，并可关注或取消关注。频道排行可按订阅数或视频播放数查看，趋势取决于已有观测数据，缺失数据不会补零。

### 成员排行
在「成员」进入增长或直播排行，点击行展开趋势，点击头像打开成员主页。首页还提供热门和烤肉入口，可浏览相关视频与切片。

### 关注
查看当前团体已关注成员的直播与预告，按栏目浏览回放、视频及切片。

### Mac 菜单栏
可选菜单栏状态入口显示直播动态。点击打开紧凑列表及场次详情。主脚本仍可独立运行。

### 小组件
小、中、大组件最多显示 1、2、5 项本机直播，优先显示已关注成员。数据同步超过 30 分钟的场次不再列为直播。点击条目进入详情，更新时机取决于系统刷新。

## 播放

在 iPhone 上拖动画面或工具栏上下切换小窗和展开模式。弹幕、关联列表可以独立滚动。缩略图、头像、频道横幅以及近期视频标题、作者频道和切片关联会在本机复用。图片缓存上限为 240 张、24 MiB，不包含视频文件。

收起后点视频标题即可重新展开。YouTube 在站内无外框播放。有 HTTPS 视频直链 MP4、M4V、MOV 或 M3U8 时使用系统播放器。「更多」菜单支持添加直链、切回 YouTube 和重新加载。仅在用户选择时外跳 YouTube。

## 直播弹幕

直播下方默认显示 YouTube 独立聊天室，可切换查看关联切片，并跟随系统外观。聊天室可用性取决于直播和网络。已在 Mac 实测，iPhone 待验证。

## 说明
数据及服务可用性取决于 Holodex 与相关视频平台。关注与统计保存在本机。

## 项目与组件

频道、直播和视频数据来自 [Holodex](https://holodex.net/) · [HolodexNet/Holodex](https://github.com/HolodexNet/Holodex) · [API 条款与免责声明](https://docs.holodex.net/)。本项目由个人独立维护。

[Spool](https://github.com/emoonadev/Spool) · [YoutubeVideoPlayer](https://github.com/SwiftLogic/YoutubeVideoPlayer) · [youtube-clone-swiftui](https://github.com/agisrh/youtube-clone-swiftui)

[组件用途和数据来源](../../README.md#credits) · [许可与署名](../../THIRD_PARTY_NOTICES.md)

<a id="gallery"></a>
## 截图

截图来自 Mac 预览，部分使用示例数据，播放器仅展示布局。

| 首页 | 正在直播 | 直播预告 |
|:---:|:---:|:---:|
| <a href="screenshots/0.jpg"><img src="screenshots/0.jpg" width="256" alt="首页"></a> | <a href="screenshots/1.jpg"><img src="screenshots/1.jpg" width="256" alt="正在直播"></a> | <a href="screenshots/2.jpg"><img src="screenshots/2.jpg" width="256" alt="直播预告"></a> |

| 热门作品 | 直播回放 | 投稿视频 |
|:---:|:---:|:---:|
| <a href="screenshots/3.jpg"><img src="screenshots/3.jpg" width="256" alt="热门作品"></a> | <a href="screenshots/4.jpg"><img src="screenshots/4.jpg" width="256" alt="直播回放"></a> | <a href="screenshots/5.jpg"><img src="screenshots/5.jpg" width="256" alt="投稿视频"></a> |

| 中文烤肉 | 搜索 | 直播详情 |
|:---:|:---:|:---:|
| <a href="screenshots/6.jpg"><img src="screenshots/6.jpg" width="256" alt="中文烤肉"></a> | <a href="screenshots/7.jpg"><img src="screenshots/7.jpg" width="256" alt="搜索"></a> | <a href="screenshots/8.jpg"><img src="screenshots/8.jpg" width="256" alt="直播详情"></a> |

| 我的关注 | 成员名单 | 成员主页 |
|:---:|:---:|:---:|
| <a href="screenshots/9.jpg"><img src="screenshots/9.jpg" width="256" alt="我的关注"></a> | <a href="screenshots/10.jpg"><img src="screenshots/10.jpg" width="256" alt="成员名单"></a> | <a href="screenshots/11.jpg"><img src="screenshots/11.jpg" width="256" alt="成员主页"></a> |

| 订阅总榜 | 个人趋势 | 视频播放榜 |
|:---:|:---:|:---:|
| <a href="screenshots/12.jpg"><img src="screenshots/12.jpg" width="256" alt="订阅总榜"></a> | <a href="screenshots/13.jpg"><img src="screenshots/13.jpg" width="256" alt="个人趋势"></a> | <a href="screenshots/14.jpg"><img src="screenshots/14.jpg" width="256" alt="视频播放榜"></a> |

| 播放增量 | 直播场次 | 直播时长 |
|:---:|:---:|:---:|
| <a href="screenshots/15.jpg"><img src="screenshots/15.jpg" width="256" alt="播放增量"></a> | <a href="screenshots/16.jpg"><img src="screenshots/16.jpg" width="256" alt="直播场次"></a> | <a href="screenshots/17.jpg"><img src="screenshots/17.jpg" width="256" alt="直播时长"></a> |
