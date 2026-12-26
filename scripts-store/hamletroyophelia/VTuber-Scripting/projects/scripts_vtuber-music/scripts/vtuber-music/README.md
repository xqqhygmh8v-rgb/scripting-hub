# VTuber Music

[English](README.en.md) · [安装](../../README.md#install) · [截图](#gallery) · [项目与组件](../../README.md#credits)

## 第一次使用

1. 在「主页」选择团体。如果看到「连接 Musicdex」，点击该入口按提示配置数据源，或切换到 Hololive 浏览公开发行信息。
2. 在「艺人」选择一位歌手，或到「搜索」输入艺人名或曲名。
3. 打开发行详情，选择可用的播放入口或音乐平台。收藏后可在「资料库」找到该条目。

## 页面说明

### 主页

切换团体，点新发行作品或推荐曲目查看详情。

### 艺人

按团体浏览艺人名册与个人页面，查看艺人发行作品。音乐排行区可查看每月听众或原创曲播放趋势（数据源可用时）。

### 资料库

查看已保存的音乐条目并继续播放。资料库数据保存在本机 Scripting 存储中。

### 搜索

搜索艺人、歌曲与发行内容，打开匹配条目查看详情或播放。部分详情与平台链接依赖在线数据源。

### 播放器

上滑迷你播放器展开，下拉歌曲封面收起。上滑封面打开待播队列，从队列上方的播放器工具栏下拉返回。图片会保存在本机，最多 240 张、合计 24 MiB。再次打开时可复用艺人作品、专辑曲目、平台链接和已匹配的演唱信息。音视频仍需联网播放。

播放支持的歌回、MV、歌曲或电台。可查看曲目信息及发行平台链接。实际播放能力取决于内容来源和网络可用性。

受 Google 的 [YouTube 嵌入式播放器政策](https://developers.google.com/youtube/terms/developer-policies#i.-additional-prohibitions)限制，VTuber Music 内嵌播放仅支持前台。切换到其他应用、返回桌面或锁屏后无法继续后台播放。

### 音乐动态排行与趋势

按可用数据呈现艺人听众数或原创曲播放走势。图表数据可能异步加载并缓存，来源暂不可用时页面会显示提示。

## 数据来源与隐私

应用从公开网页及服务获取目录、艺人资料和音乐链接。使用者的网络连接可能会向相关服务发送请求。请勿在截图或公开反馈中包含个人密钥。播放和部分功能需要联网。

待播队列只用于当前播放，个人歌单保存在资料库。

## 小组件

小、中、大组件最多显示 1、5、5 首最近播放。中号以主封面搭配最多四张小封面。没有播放记录时显示收藏。点击歌曲打开播放器，更新时机取决于系统刷新。锁屏支持行内、圆形和矩形三种布局。

使用 Scripting 原生组件实现，分尺寸排版与条目跳转参考 [Apple Widgets](https://developer.apple.com/design/human-interface-guidelines/widgets)、[Claude for iOS](https://support.claude.com/en/articles/18999074-make-your-own-home-screen-widgets-with-claude-for-ios)、[claude-widget-ios](https://github.com/stanleyswiss/claude-widget-ios)、[WidgetExamples](https://github.com/pawello2222/WidgetExamples/tree/main/Widgets/DeepLinkWidget)。

## 项目与组件

频道、直播和视频数据来自 [Holodex](https://holodex.net/) · [HolodexNet/Holodex](https://github.com/HolodexNet/Holodex) · [API 条款与免责声明](https://docs.holodex.net/)。本项目由个人独立维护。

[Spool](https://github.com/emoonadev/Spool) · [YoutubeMusicClone-SwiftUI-UIKit](https://github.com/barisozgenn/YoutubeMusicClone-SwiftUI-UIKit) · [AppleMusicStylePlayer](https://github.com/f728743/AppleMusicStylePlayer) · [Apple-Music-Replica](https://github.com/alecdoconnor/Apple-Music-Replica)

[组件用途和数据来源](../../README.md#credits) · [许可与署名](../../THIRD_PARTY_NOTICES.md)

[查看字体对比和应用内预览](../../README.md#字体与应援色)

<a id="gallery"></a>
## 截图

截图来自 Mac 预览，部分使用示例数据，播放器仅展示布局。

| 新发现 | 年度下载榜 | 发行详情 |
|:---:|:---:|:---:|
| <a href="screenshots/0.jpg"><img src="screenshots/0.jpg" width="256" alt="新发现"></a> | <a href="screenshots/1.jpg"><img src="screenshots/1.jpg" width="256" alt="年度下载榜"></a> | <a href="screenshots/2.jpg"><img src="screenshots/2.jpg" width="256" alt="发行详情"></a> |

| 艺人名单 | 艺人主页 | 关注者 |
|:---:|:---:|:---:|
| <a href="screenshots/3.jpg"><img src="screenshots/3.jpg" width="256" alt="艺人名单"></a> | <a href="screenshots/4.jpg"><img src="screenshots/4.jpg" width="256" alt="艺人主页"></a> | <a href="screenshots/5.jpg"><img src="screenshots/5.jpg" width="256" alt="关注者"></a> |

| 每月听众 | 个人趋势 | 听众增量 |
|:---:|:---:|:---:|
| <a href="screenshots/6.jpg"><img src="screenshots/6.jpg" width="256" alt="每月听众"></a> | <a href="screenshots/7.jpg"><img src="screenshots/7.jpg" width="256" alt="个人趋势"></a> | <a href="screenshots/8.jpg"><img src="screenshots/8.jpg" width="256" alt="听众增量"></a> |

| 原创曲播放 | 探索艺人 | 搜索结果 |
|:---:|:---:|:---:|
| <a href="screenshots/9.jpg"><img src="screenshots/9.jpg" width="256" alt="原创曲播放"></a> | <a href="screenshots/10.jpg"><img src="screenshots/10.jpg" width="256" alt="探索艺人"></a> | <a href="screenshots/11.jpg"><img src="screenshots/11.jpg" width="256" alt="搜索结果"></a> |

| 已收藏 | 浏览记录 | 我的音乐 |
|:---:|:---:|:---:|
| <a href="screenshots/12.jpg"><img src="screenshots/12.jpg" width="256" alt="已收藏"></a> | <a href="screenshots/13.jpg"><img src="screenshots/13.jpg" width="256" alt="浏览记录"></a> | <a href="screenshots/14.jpg"><img src="screenshots/14.jpg" width="256" alt="我的音乐"></a> |

| 歌单详情 | 播放器 | 即将播放 |
|:---:|:---:|:---:|
| <a href="screenshots/15.jpg"><img src="screenshots/15.jpg" width="256" alt="歌单详情"></a> | <a href="screenshots/16.jpg"><img src="screenshots/16.jpg" width="256" alt="播放器"></a> | <a href="screenshots/17.jpg"><img src="screenshots/17.jpg" width="256" alt="即将播放"></a> |

| 迷你播放器 | 播放队列 |
|:---:|:---:|
| <a href="screenshots/18.jpg"><img src="screenshots/18.jpg" width="256" alt="迷你播放器"></a> | <a href="screenshots/19.jpg"><img src="screenshots/19.jpg" width="256" alt="播放队列"></a> |
