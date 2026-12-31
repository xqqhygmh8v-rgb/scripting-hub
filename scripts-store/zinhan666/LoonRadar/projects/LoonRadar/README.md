# Loon Radar · Scripting 通用分享版

在 iPhone 或 iPad 桌面查看 Loon 出口、节点流量与 12 项服务检测结果。支持四种组件尺寸。

**[一键导入最新版](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Flatest%2Fdownload%2FLoonRadar-Share.scripting%22%5D)**　·　[直接下载最新版](https://github.com/zinhan666/LoonRadar/releases/latest/download/LoonRadar-Share.scripting)　·　[中文使用说明](USAGE.md)　·　[历史版本](https://github.com/zinhan666/LoonRadar/releases)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./radar-dark-800.png">
  <img src="./radar-800.png" alt="Loon Radar v8.0.0 大号和竖屏超大号，含半幅地图、流量排行、流媒体和 AI 检测进度">
</picture>

*左侧为大号，右侧为竖屏超大号。图为 v8.0 的设计示意，当前布局、图标和操作见下文。[浅色预览](./radar-800.png) · [深色预览](./radar-dark-800.png)*

[快速开始](#快速开始)　·　[小号与中号](#小号与中号)　·　[应用内界面](#应用内界面)　·　[定时维护](#设置定时维护)　·　[桌面仍显示旧数据](USAGE.md#提交返回后桌面仍旧)

## v8.3.6 更新 · Build 029

- **大号**在一屏显示流媒体与 AI 两张卡片，共 12 项。服务名称和状态沿同一列排列，较矮的组件自动收紧行距。
- **竖屏**保留七行排行与六项品牌图标。占比、下载、上传按统一列宽右对齐，待核对的小计用琥珀色提醒。参数填 `media` 可将底部换成流媒体。
- **出口地图**在定位到期前优先争取复查机会。同一线路的历史样本显示橙点，满两小时或线路无法核实时隐藏。缺图时可从出口右上角进入「复查 IP」。[查看地图说明](USAGE.md#出口-ip-与地图)
- **刷新与维护**优先使用完整快照，在可用时间内补采排行。外部维护遇到远端查询超时可转分组查询。快捷指令继续使用原脚本，升级无需重建。

标题栏的统计时间、IP 时间、测速时间和排行时间各自独立。iOS 决定实际重绘时机。[查看排查步骤](USAGE.md#提交返回后桌面仍旧)

## 快速开始

用 iPhone 或 iPad 的 Safari 打开顶部的「一键导入最新版」，在 Scripting 中运行 **Loon Radar Share 504**。从旧版升级时请先备份个人改动，导入后核对脚本版本和桌面绑定。

1. 在 Loon 中开启本机 MCP，复制自己的 Key。在脚本的「连接 Loon」卡片中粘贴，点 **验证并保存 Key**。请勿在截图或反馈中公开 Key。
2. 验证通过后，打开 **测速 → 读取并选择测速组**，点选组名。这里只指定测速目标，不会切换 Loon 的当前策略。
3. 回到 **概览 → 刷新基础数据**，核对采集时间。想立即检测平台时，在 Wi-Fi 下点 **完整联网检测**。
4. 在桌面添加 Scripting 小组件。长按组件，选择「编辑小组件」，脚本选 **Loon Radar Share 504**，参数留空。每种尺寸都要核对绑定。

[只有内存有值时如何排查](USAGE.md#只有内存有值)　·　[地图与参数设置](USAGE.md#出口-ip-与地图)　·　[更新后检查桌面](USAGE.md#更新后检查桌面)

## 小号与中号

![小号与中号设计效果图，展示测速组、延迟、下载测速、IP 纯净度与服务地区](./compact-800.png)

小号适合快速看延迟和服务地区。中号增加流量、请求和内存统计，并显示测速和常用服务。

## 应用内界面

**概览与测速**　切换「当前隧道」「今日」「近 24 小时」查看排行。下载可选 4 MiB 轻测或 10 秒深测，两者均会消耗流量。

![概览和测速页设计效果图，展示基础快照、节点流量与下载深测的逐秒结果](./app-800-overview.png)

<details>
<summary>查看首次连接、诊断和设置的效果图</summary>

连接时使用本机 Loon MCP Key。诊断页可核对分项读取结果，设置页可选择请求来源、地图样式和显示方式。

![首次连接、诊断和设置设计效果图，展示连接表单、环境检查与地图选项](./app-800-setup.png)

</details>

## 设置定时维护

日常使用可以保留默认设置。小组件会随 iOS 调度刷新。希望在指定时间补采数据时，按以下步骤添加后台任务。

1. **允许维护**　打开 Loon Radar → 设置 → 定时维护，开启「允许后台维护」。首次使用请先验证本机 Loon 连接。
2. **建一条快捷指令**　打开「快捷指令」→「+」→ 搜索 Scripting → 选择 **Run Script**，脚本选桌面绑定的 **Loon Radar Share 504**，输入留空。命名为「Loon Radar 维护」。
3. **先试跑**　在快捷指令中点 ▶︎。回到脚本的「定时维护」点「重读维护记录」，确认「外部调用」时间有变化。
4. **选择触发方式**　按下表配置其中一种。

| 希望何时执行 | 在哪里设置 |
| --- | --- |
| 每天固定时间，例如 08:00 | 快捷指令 → 自动化 → 新建 → 特定时间 → 每天 → 立即运行 → 选择「Loon Radar 维护」并保存。多个时间点可分别添加。 |
| 每 15 分钟 | 在支持五段 Cron 且能在本机运行快捷指令的工具中，选择「Loon Radar 维护」，填写 `*/15 * * * *` 并启用任务。 |

**脚本里的「15 分钟」只生成表达式并设置逾期提示。** 到点后重读维护记录，再到「诊断 → 刷新状态」核对最近采集，最后对照桌面时间。维护可能使用蜂窝流量，下载轻测仍需手动点击。iOS 决定桌面实际重绘时间。

[查看分步设置、常见问题与关闭方法](USAGE.md#可选定时维护)　·　[Apple 个人自动化指南](https://support.apple.com/zh-cn/guide/shortcuts/apdfbdbd7123/ios)

## 参考与致谢

| 作者与作品 | Loon Radar 参考的内容 | 对应文件 |
| --- | --- | --- |
| lylywayr、ErrBin · Egern 网络诊断雷达 | 平台公开检测页面、IP 风险评分权重 | [检测](platforms.ts) · [评分](exit.ts) |
| BiaoerD · NetSpeed 10s | 10 秒手动下载测速、分秒统计与结果展示思路 | [设置](index.tsx) · [测速](client.ts) |
| MaYIHEI · Paperclip | 按需追加诊断样本和多源核对思路 | [样本](probes.ts) · [设置](index.tsx) |
| number5meme · [Loon Probe](https://github.com/number5meme/Loon/tree/main/Plugin/LoonProbe) | 早期多线路监控、图例及对比布局的设计参考，当前桌面以节点流量展示为主 | [组件](widget.tsx) |

前三项按[脚本描述](script.json)、源码注释和设置页署名列出。感谢原作者分享。平台名称与图标用于识别对应服务。

[出口地图](radar.tsx)使用 [Natural Earth](https://www.naturalearthdata.com/) 底图和 [NOAA ETOPO1](https://www.ncei.noaa.gov/products/etopo-global-relief-model/etopo1) 地形、海深数据。地图在本地绘制，标记表示出口城市或地区的大致位置。

## 安装与更新

- 收藏上面的固定导入链接。每次发布后重新打开，在 Scripting 中确认导入。升级前请备份个人修改，脚本不主动检查更新。Scripting 远程资源设置见 [使用说明](USAGE.md)。
- 固定入口跟随 GitHub 标记为 Latest 的正式版。若下载跳转受阻，可用 [main 分支备用包](https://raw.githubusercontent.com/zinhan666/LoonRadar/main/LoonRadar-Share.scripting)，导入前请核对版本。
- [v8.3.6 发布说明](https://github.com/zinhan666/LoonRadar/releases/tag/v8.3.6) · [导入指定版 v8.3.6](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Fdownload%2Fv8.3.6%2FLoonRadar-Share.scripting%22%5D) · [下载 v8.3.6](https://github.com/zinhan666/LoonRadar/releases/download/v8.3.6/LoonRadar-Share.scripting)
- 请选择 .scripting 安装包。GitHub 自动生成的 Source code 和 Code → Download ZIP 是仓库源码。平台图标与离线地图均随安装包提供。

<details>
<summary>维护者发布约定</summary>

1. 校验通用版脚本版本、资源和文件清单，更新 main 中的 LoonRadar-Share.scripting 和相应说明。首页只保留最新正式版的更新摘要，旧版记录保留在 Releases。
2. 为对应提交创建独立版本标签。在每次正式 Release 附加同名文件 LoonRadar-Share.scripting，记录该版本 SHA-256。不要替换历史附件。
3. 将正式版设为 Latest。检查固定地址最终跳转的标签，并对比下载哈希。预发布版不接管此入口。

</details>

<details>
<summary>开发者验证</summary>

使用 Node.js 24 在仓库根目录执行 `node analysis.mjs`。离线用例使用合成数据和模拟时钟。发布包中的脚本与根目录同名源码应逐字节一致，资源文件在包内的 assets 目录中。提交问题时请保留版本、尺寸和各项采样时间，并隐藏个人信息。

</details>

## 数据说明

代码引用本机 Loon MCP 接口和外部网络服务。静态审查无需输入任何 Key。不要提交真实密钥、配置、请求记录、节点名称或个人截图。独立定时维护默认关闭，组件协助默认开启。来源说明见 script.json。

## 审查结果

[阅读刷新与缓存审查报告](REVIEW.md) · 包含修复说明、回归用例和验证边界。离线复现见 [analysis.mjs](analysis.mjs)，使用 Node.js 24。
