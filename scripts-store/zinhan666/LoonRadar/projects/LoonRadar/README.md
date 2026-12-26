# Loon Radar · Scripting 通用分享版

在 iPhone 或 iPad 的 Scripting 小组件里查看 Loon 隧道流量、节点延迟、出口 IP 和 12 个平台的检测结果。

**[一键导入最新版](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Flatest%2Fdownload%2FLoonRadar-Share.scripting%22%5D)**　·　[直接下载最新版](https://github.com/zinhan666/LoonRadar/releases/latest/download/LoonRadar-Share.scripting)　·　[中文使用说明](USAGE.md)　·　[历史版本](https://github.com/zinhan666/LoonRadar/releases)

[四种尺寸实拍](#桌面实拍)　·　[设置定时维护](#设置定时维护)　·　[核对维护结果](USAGE.md#核对定时维护结果)

**首次使用**　用 iPhone 或 iPad 的 Safari 打开「一键导入最新版」，在 Scripting 中运行 **Loon Radar Share 504**。

<details>
<summary>展开首次连接步骤和界面预览</summary>

1. 在 Loon 中开启本机 MCP，复制自己的 Key。在脚本的「连接 Loon」卡片中粘贴，点 **验证并保存 Key**。请勿在截图或反馈中公开 Key。
2. 验证通过后，打开 **测速 → 读取并选择测速组**，点选组名。这里只指定测速目标，不会切换 Loon 的当前策略。
3. 回到 **概览 → 刷新基础数据**，核对采集时间。想立即检测平台时，在 Wi-Fi 下点 **完整联网检测**。
4. 在桌面添加 Scripting 小组件。长按组件，选择「编辑小组件」，脚本选 **Loon Radar Share 504**，参数留空。每种尺寸都要核对绑定。

<img src="./ui-5218-setup.png" alt="首次连接示意，粘贴本机 MCP Key 后点验证并保存 Key" width="345">

</details>

## v5.4.1 R2 更新

- **竖屏流量条**　默认排除 DIRECT 时，如果节点下载和上传分别与已核对小计一致，即使总量还在复核，也会按小计显示分色条，并标注「小计·总量待核」。上下行对不上时只保留数字。
- **后台刷新**　减少大号和竖屏重复读取快照、写入日志及时间不足时的重试。提交前再次核对权限、统计范围和直连开关，避免继续提交已失效的数据。
- **实例诊断**　增加组装完成到提交前的耗时记录。若点击来自同一实例的较早画面，诊断会提示核对画面码。提交返回后仍需核对桌面是否换图。

[只有内存有值时如何排查](USAGE.md#只有内存有值)

## 脚本页面与常用操作

以下为通用版页面代码配合示例数据生成的布局预览，设置页展示上半部分。实际字体和间距随设备变化。点击图片可查看大图。

| 概览 | 测速 |
| :---: | :---: |
| <img src="./ui-5218-overview.png" alt="概览页，刷新基础快照、复查 IP、检测平台和查看节点排行" width="318"> | <img src="./ui-5218-speed.png" alt="测速页，选择测速组、测节点延迟、轻测和深测" width="318"> |
| 切换流量范围会刷新排行。点 **查看节点明细** 核对完整名称、占比及上下行流量。 | 点 **测节点延迟** 查看毫秒数。下载可选 **轻测 · 4 MiB** 或先选上限再开始深测，都会消耗流量。 |

| 诊断 | 设置 |
| :---: | :---: |
| <img src="./ui-5218-diagnosis.png" alt="诊断页，平台自动补测、刷新记录和版本对比" width="318"> | <img src="./ui-5218-settings.png" alt="设置页，更换 Key、切换快照格式和允许后台维护" width="318"> |
| 展开 **平台自动补测** 查看本地记录。要立即检测，请回到概览。 | 点 **本机 MCP Key** 更换授权，点 **切换快照格式** 选择时刻或已过去时长。 |

**桌面仍显示旧版？** 在「概览 → 桌面绑定与刷新」核对脚本名称，点 **请求刷新所有尺寸**，稍后点 **重读提交记录**。绿色时钟显示隧道运行时长，判断数据是否更新请看快照时间。[查看刷新排查步骤](USAGE.md#更新后检查桌面)

## 桌面实拍

以下为早期测试版的四尺寸实拍，标题、测速时间及节点流量布局以当前版本为准。公开下载版本以 [Releases](https://github.com/zinhan666/LoonRadar/releases/latest) 为准。截图中的时间、节点、测速结果和待补测数量来自各自采样时刻。

| 小号 | 中号 |
| :---: | :---: |
| <img src="./radar-small.jpg" alt="小号，测速组、延迟及分流地区" width="225"> | <img src="./radar-medium.jpg" alt="中号，流量、内存和策略地区" width="490"> |

| 大号 | 竖屏超大号 |
| :---: | :---: |
| <img src="./radar-large.jpg" alt="大号，出口、测速、流媒体和 AI 服务" width="410"> | <img src="./radar-portrait.jpg" alt="竖屏超大号，节点流量排行、上下行占比和 AI 服务" width="360"> |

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

## 安装与更新

- 收藏上面的固定导入链接。每次发布后重新打开，在 Scripting 中确认导入。升级前请备份个人修改，脚本不主动检查更新。Scripting 远程资源设置见 [使用说明](USAGE.md)。
- 固定入口跟随 GitHub 标记为 Latest 的正式版。若下载跳转受阻，可用 [main 分支备用包](https://raw.githubusercontent.com/zinhan666/LoonRadar/main/LoonRadar-Share.scripting)，导入前请核对版本。
- [v5.4.1 R2 发布说明](https://github.com/zinhan666/LoonRadar/releases/tag/v5.4.1) · [导入指定版 v5.4.1](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Fdownload%2Fv5.4.1%2FLoonRadar-Share.scripting%22%5D) · [下载 v5.4.1](https://github.com/zinhan666/LoonRadar/releases/download/v5.4.1/LoonRadar-Share.scripting)
- 请选择 .scripting 安装包。GitHub 自动生成的 Source code 和 Code → Download ZIP 是仓库源码。图标已打包在安装包内。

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

1. 手动刷新与多个尺寸同时启动时，哪些路径会推迟或重复 5 分钟补测和 10 分钟常规刷新？
2. 20 分钟逾期恢复对重载失败、未提交、旧快照和并发写入的处理是否正确？
3. 12 个平台在策略变化后是否只使受影响的缓存失效？区分可达、待验证与实际可用。
4. 三种时间范围切换、跨日和隧道重连时，下载、上传及百分比能否对账？
5. 按版本检查快照间隔、中位数、最长断档和启动偏差。区分脚本启动、提交返回和桌面实际显示。

请用文件名、行号、复现条件、预期行为及最小修复建议说明问题。优先使用模拟时钟、模拟 MCP 响应和合成数据。仅凭源码无法确定真机后台唤醒频率。

</details>

## 数据说明

代码引用本机 Loon MCP 接口和外部网络服务。静态审查无需输入任何 Key。不要提交真实密钥、配置、请求记录、节点名称或个人截图。独立定时维护默认关闭，组件协助默认开启。来源说明见 script.json。

## 审查结果

[阅读刷新与缓存审查报告](REVIEW.md) · 包含修复说明、回归用例和验证边界。离线复现见 [analysis.mjs](analysis.mjs)，使用 Node.js 24。
