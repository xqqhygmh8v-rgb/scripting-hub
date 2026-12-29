# Loon Panel Plus | Loon 面板 Plus

[![Downloads · 下载次数](https://img.shields.io/github/downloads/fanbuz/oh-my-scripting/loon-panel-plus.scripting?label=downloads&color=6236FF)](https://github.com/fanbuz/oh-my-scripting/releases)

An instrument panel for Loon: see how fast your route is, switch nodes from the Home Screen, and know how much data you have left.

Loon 的仪表盘：一眼看清线路快慢，在桌面直接切换节点，随时知道流量还剩多少。

![Overview in medium and large, light and dark | 总览的中号与大号，浅色与曜石](../../images/loon-panel-plus/overview.webp)

> Images are rendered from the widgets' own code with sample data. Nodes, subscriptions and numbers are made up.<br>图片由小组件代码配合示例数据生成。其中的节点、订阅与数值均为虚构。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Flatest%2Fdownload%2Floon-panel-plus.scripting%22%5D)** | [All scripts · 全部脚本](../../README.md)

## Overview | 总览

The latency stands on a panel that is purple when all is well, amber when the node is slow and red when it times out. Beside it are downloads and uploads, with up to four policy groups. There are usually too many groups to show, so your favorites come first and the ones used most recently fill the rest. Choose and order them yourself in **设置 → 显示的策略组**, where the automatic filling can be turned off. Tap a group to switch its node.

延迟放在一块色板上：平时是紫色，节点变慢转为琥珀色，超时变红。旁边是下载和上传，加上最多四个策略组。策略组通常太多，所以先显示常用的，再补上最近在用的。在「设置 → 显示的策略组」中可以自己挑选、排序，也可以关闭自动补位。轻点一组即可切换节点。

![Purple, amber, red and gray | 正常、变慢、超时与未测速](../../images/loon-panel-plus/states.webp)

| Color&nbsp;·&nbsp;颜色 | Meaning&nbsp;·&nbsp;含义 |
| :-- | :-- |
| Purple · 紫色 | Working well, or connected directly · 正常，或直连 |
| Amber · 琥珀色 | 300 ms or slower · 延迟达到 300 ms |
| Red · 红色 | Timed out · 超时 |
| Gray · 灰色 | Not tested, or the data is out of date · 还没测速，或数据已过期 |

Tap the panel to test again, the icon and mode to switch modes, or a policy group to choose its node.

轻点色板重新测速，轻点图标和模式切换模式，轻点策略组选择节点。

## Dials | 表盘

Borrowed from aircraft: while all is well the dials stay black and white, and only a slow node or a low balance lights up. The dial shows latency like a tachometer and remaining data like a fuel gauge.

借鉴飞机座舱：一切正常时表盘只有黑白，节点变慢或流量不足时才会亮起。表盘像转速表一样显示延迟，像油表一样显示余量。

![Cockpit, Route and Balance | 座舱、线路与余量](../../images/loon-panel-plus/cockpit.webp)

## All widgets | 全部小组件

![Rules, Nodes, Policies, Traffic, Plans, Mode and Today | 规则、节点、策略组、流量、订阅、模式与今天](../../images/loon-panel-plus/more.webp)

To place several, enter the Chinese name as the widget's parameter. Leave it empty for the default you choose in **设置 → 样式**.

想放多个时，在小组件参数中填写名称。留空则显示「设置 → 样式」中选择的默认样式。

| Name&nbsp;·&nbsp;名称 | Shows&nbsp;·&nbsp;显示内容 | Sizes&nbsp;·&nbsp;尺寸 |
| :-- | :-- | :-- |
| `总览` | Latency, traffic and policy groups · 延迟、流量与策略组 | S M L |
| `座舱` | Dials, traffic, mode and recent rules · 表盘、流量、模式与最近命中的规则 | S M L |
| `线路` | The current node and its latency · 当前节点与延迟 | S M L 🔒 |
| `余量` | Data left, and whether it will last · 剩余流量，够不够用到重置 | S M L 🔒 |
| `规则` | Which rules recent requests matched · 最近的请求命中了哪条规则 | S M L |
| `策略组` | Your policy groups, to switch in place · 常用策略组，就地切换 | M L |
| `节点` | Tested nodes, fastest first · 测过的节点，由快到慢 | M L |
| `流量` | Downloads, uploads and memory · 下载、上传与内存 | S M 🔒 |
| `订阅` | Up to three subscriptions side by side · 并排比较最多三个订阅 | M |
| `模式` | Switch between direct, rule and global · 切换直连、分流与全局 | S |
| `今天` | Today's usage by the hour · 今天各时段的用量 | S |

S 小号，M 中号，L 大号，🔒 Lock Screen 锁屏

## Settings | 设置

- **Setup.** Turn on the local MCP service in Loon's settings, then open **设置 → 连接** and enter the port (`9270` by default) and key. Anything Loon doesn't allow is shown as unavailable.<br>**连接。** 在 Loon 的设置中开启本机 MCP，再到「设置 → 连接」填入端口（默认 `9270`）和密钥。Loon 没有开放的能力会标为未开放。
- **Policy groups.** Choose which groups the widgets show, and in what order, in **设置 → 显示的策略组**.<br>**策略组。** 在「设置 → 显示的策略组」中选择小组件显示哪些策略组，以及顺序。
- **Obsidian, or your own.** The default is a neutral black stone. You can also follow the system's light and dark modes, or choose a color or photo.<br>**曜石质感，也可自定。** 默认是中性的黑色石面，也可以跟随系统的浅色和深色模式，或换成纯色、照片。
- **Subscriptions.** Add them by HTTPS link, by hand, or from a Loon, Clash or Stash configuration. See daily usage, a forecast of when data runs out, and optional notifications.<br>**订阅用量。** 通过 HTTPS 链接、手动填写或从 Loon、Clash、Stash 配置导入。可以查看每天的用量、预计用完的日期，并按需开启通知。
- **Recent rules.** These need request recording, which you turn on in Loon and allow for MCP. This script never turns it on. The domains shown are visible to anyone who sees your Home Screen.<br>**最近的规则。** 需要您在 Loon 中开始请求记录，并允许 MCP 读取，本脚本不会代为开启。显示的域名会被看到您桌面的人看到。

## Privacy | 隐私

Loon’s icon is read once from the App Store and kept on the device. Recent requests are kept on the device only and are never copied with your settings. The MCP key and HTTPS subscription URLs stay strictly in Keychain and are never included in copied settings. Manual subscriptions are never contacted in the background; automatic plans follow your chosen interval.

Loon 的图标从 App Store 读取一次后保存在设备上。最近的请求只保存在这台设备上，不会随设置一起拷贝。MCP 密钥与 HTTPS 订阅链接仅保存在 iOS 钥匙串中，不会写入普通配置或拷贝的设置。手动订阅绝不后台联网，自动订阅严格按设定间隔刷新。

## Acknowledgements | 致谢

[Stash Panel v1.1.7 by your98k](https://github.com/your98k/Stash-Panel/blob/ddc655bc02d6a2c88ff2dc917d5746077ec66381/panels/stash-panel/README.md) inspired the design. Its stated terms are personal learning and use only. No open-source license was identified for that version. MIT covers our independent implementation only.<br>感谢 **your98k 的 Stash Panel** 提供设计参考。原作者声明「仅供个人学习与自用。」该版本未标明开源许可证。本仓库的 MIT 许可仅适用于独立实现的原创内容。[Full notice · 完整致谢与许可](NOTICE.md)
