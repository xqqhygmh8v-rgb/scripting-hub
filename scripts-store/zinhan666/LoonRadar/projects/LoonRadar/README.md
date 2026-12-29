# Loon Radar · Scripting 通用分享版

在 iPhone 或 iPad 桌面查看 Loon 出口、节点流量与 12 项服务检测结果。支持四种组件尺寸。

**[一键导入最新版](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Flatest%2Fdownload%2FLoonRadar-Share.scripting%22%5D)**　·　[直接下载最新版](https://github.com/zinhan666/LoonRadar/releases/latest/download/LoonRadar-Share.scripting)　·　[中文使用说明](USAGE.md)　·　[历史版本](https://github.com/zinhan666/LoonRadar/releases)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./radar-dark-800.png">
  <img src="./radar-800.png" alt="Loon Radar v8.0.0 大号和竖屏超大号，含半幅地图、流量排行、流媒体和 AI 检测进度">
</picture>

*左侧为大号，右侧为竖屏超大号。效果图使用示例数据。[浅色预览](./radar-800.png) · [深色预览](./radar-dark-800.png)*

[快速开始](#快速开始)　·　[小号与中号](#小号与中号)　·　[应用内界面](#应用内界面)　·　[定时维护](#设置定时维护)　·　[桌面仍显示旧数据](USAGE.md#提交返回后桌面仍旧)

## v8.1.2 更新 · Build 004

- **竖屏标准布局**　保留地图、七行排行和六项服务。长节点名使用独立文本框，避免换行后把相邻名称挤到错误的行。
- **主统计优先**　常规唤醒拿到新统计后，不再额外等候节点排行。若排行持续落后，脚本会在可用时间内补采，并在符合条件时申请提前复查。[了解排行时间](USAGE.md#竖屏节点流量)
- **流量核对**　分来源合并和慢查询取得分组小计后，有足够时间就再核实一次总量。核对未完成时保留原采样时间和提示。
- **刷新诊断**　区分仅调用前登记、实际返回和未确认。仅登记的提交不计入返回率。系统可能延后复查，真机桌面连续自然刷新仍待验证。

**核对刷新**　标题栏的「统计」时间对应请求统计采样。绿色时钟显示隧道运行时长。接口返回后，iOS 仍需调度桌面重绘。若桌面长时间未变，可在「诊断 → 按实例追踪刷新」核对同一实例的画面码。[查看排查步骤](USAGE.md#按实例追踪刷新)

## 快速开始

用 iPhone 或 iPad 的 Safari 打开顶部的「一键导入最新版」，在 Scripting 中运行 **Loon Radar Share 504**。从旧版升级时请先备份个人改动，导入后核对脚本版本和桌面绑定。

1. 在 Loon 中开启本机 MCP，复制自己的 Key。在脚本的「连接 Loon」卡片中粘贴，点 **验证并保存 Key**。请勿在截图或反馈中公开 Key。
2. 验证通过后，打开 **测速 → 读取并选择测速组**，点选组名。这里只指定测速目标，不会切换 Loon 的当前策略。
3. 回到 **概览 → 刷新基础数据**，核对采集时间。想立即检测平台时，在 Wi-Fi 下点 **完整联网检测**。
4. 在桌面添加 Scripting 小组件。长按组件，选择「编辑小组件」，脚本选 **Loon Radar Share 504**，参数留空。每种尺寸都要核对绑定。

[只有内存有值时如何排查](USAGE.md#只有内存有值)　·　[地图与参数设置](USAGE.md#出口-ip-与地图)　·　[更新后检查桌面](USAGE.md#更新后检查桌面)

## 小号与中号

![小号与中号设计效果图，展示测速组、延迟、下载测速、IP 纯净度与服务地区](./compact-800.png)

小号适合快速看延迟和服务地区。中号增加流量、请求和内存统计，也可以在组件参数里填 `ip` 显示精简地图。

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

**脚本里的「15 分钟」只生成表达式并设置逾期提示。** 到点后重读维护记录，再到「诊断 → 维护后各尺寸提交」核对大号和竖屏记录，最后对照桌面快照。维护可能使用蜂窝流量，下载轻测仍需手动点击。iOS 决定桌面实际重绘时间。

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
- [v8.1.2 发布说明](https://github.com/zinhan666/LoonRadar/releases/tag/v8.1.2) · [导入指定版 v8.1.2](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Fdownload%2Fv8.1.2%2FLoonRadar-Share.scripting%22%5D) · [下载 v8.1.2](https://github.com/zinhan666/LoonRadar/releases/download/v8.1.2/LoonRadar-Share.scripting)
- 请选择 .scripting 安装包。GitHub 自动生成的 Source code 和 Code → Download ZIP 是仓库源码。平台图标与离线地图均随安装包提供。

<details>
<summary>维护者发布约定</summary>

1. 校验通用版脚本版本、资源和文件清单，更新 main 中的 LoonRadar-Share.scripting 和相应说明。首页只保留最新正式版的更新摘要，旧版记录保留在 Releases。
2. 为对应提交创建独立版本标签。在每次正式 Release 附加同名文件 LoonRadar-Share.scripting，记录该版本 SHA-256。不要替换历史附件。
3. 将正式版设为 Latest。检查固定地址最终跳转的标签，并对比下载哈希。预发布版不接管此入口。

</details>

<details>
<summary>开发者指南与审查清单</summary>

## 建议阅读顺序

| 文件 | 重点 |
| --- | --- |
| widget.tsx | 各尺寸入口、共享快照读取、提交与重载 |
| checks.ts、snapshots.ts | 共享快照、组件取数和提交前复核 |
| lifecycle.ts、schedule.ts、journal.ts | 启动、调度和按实例记录提交与返回 |
| maintenance.ts、delivery.ts | 维护和快照交接 |
| statistics.ts、traffic.ts | 请求统计、直连过滤、节点排行及布局 |
| platforms.ts、inspection.ts | 分区补测和手动深度检测 |
| storage.ts、diagnostics.ts | 存储、诊断和版本对比 |
| radar.tsx | 大号和竖屏超大号布局、平台状态显示 |
| client.ts | 本机 Loon MCP 调用、策略选择与手动测速 |
| probes.ts、exit.ts | 平台检测证据、出口及 IP 数据来源 |
| app_intents.tsx、intent.tsx | 交互按钮、可选维护入口 |
| index.tsx、script.json | 设置、诊断及脚本元数据 |

## 审查问题

1. 手动刷新与多个尺寸同时启动时，哪些路径会推迟或重复补测和常规刷新？
2. 逾期恢复对重载失败、未提交、旧快照和并发写入的处理是否正确？
3. 12 个平台在策略变化后是否只使受影响的缓存失效？区分可达、待验证与实际可用。
4. 三种时间范围切换、跨日和隧道重连时，下载、上传及百分比能否对账？
5. 按版本检查快照间隔、中位数、最长断档和启动偏差。区分脚本启动、提交返回和桌面实际显示。

请用文件名、行号、复现条件、预期行为及最小修复建议说明问题。优先使用模拟时钟、模拟 MCP 响应和合成数据。仅凭源码无法确定真机后台唤醒频率。

</details>

## 数据说明

代码引用本机 Loon MCP 接口和外部网络服务。静态审查无需输入任何 Key。不要提交真实密钥、配置、请求记录、节点名称或个人截图。独立定时维护默认关闭，组件协助默认开启。来源说明见 script.json。

## 审查结果

[阅读刷新与缓存审查报告](REVIEW.md) · 包含修复说明、回归用例和验证边界。离线复现见 [analysis.mjs](analysis.mjs)，使用 Node.js 24。
