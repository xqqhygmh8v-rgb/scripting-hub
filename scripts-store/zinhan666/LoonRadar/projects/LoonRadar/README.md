# Loon Radar · Scripting 通用分享版

在 iPhone 或 iPad 的 Scripting 小组件里查看 Loon 隧道流量、节点延迟、出口 IP 和 12 个平台的检测结果。

**[一键导入最新版](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Flatest%2Fdownload%2FLoonRadar-Share.scripting%22%5D)**　·　[直接下载最新版](https://github.com/zinhan666/LoonRadar/releases/latest/download/LoonRadar-Share.scripting)　·　[中文使用说明](USAGE.md)　·　[历史版本](https://github.com/zinhan666/LoonRadar/releases)

在 Safari 打开导入链接。运行 **Loon Radar Share 504**，验证自己的 Loon MCP Key，选择测速组。添加 Scripting 小组件时选同名脚本，参数留空。504 是实例名。手动测速会消耗流量，自动化维护默认关闭。

## 桌面实拍

以下为历史版本的实际界面。截图中的地区、节点、流量和检测结果仅供示意。截图中的四位编号已于 v5.2.3 移除。

| 小号 · v5.1.9 | 中号 · v5.1.9 |
| :---: | :---: |
| <img src="./radar-small.jpg" alt="小号，出口、延迟及分流地区" width="225"> | <img src="./radar-medium.jpg" alt="中号，流量、内存和策略地区" width="490"> |

| 大号 · v5.1.9 | 竖屏超大号 · v5.1.6 |
| :---: | :---: |
| <img src="./radar-large.jpg" alt="大号，出口、测速、流媒体和 AI 服务" width="410"> | <img src="./radar-portrait.jpg" alt="竖屏超大号，节点下载、上传与占比" width="360"> |

## 参考与致谢

| 作者与作品 | Loon Radar 参考的内容 | 对应文件 |
| --- | --- | --- |
| lylywayr、ErrBin · Egern 网络诊断雷达 | 平台公开检测页面、IP 风险评分权重 | [检测](checks.ts) · [评分](exit.ts) |
| BiaoerD · NetSpeed 10s | 10 秒手动下载测速、分秒统计与结果展示思路 | [设置](index.tsx) · [测速](client.ts) |
| MaYIHEI · Paperclip | 按需追加诊断样本和多源核对思路 | [样本](probes.ts) · [设置](index.tsx) |
| number5meme · [Loon Probe](https://github.com/number5meme/Loon/tree/main/Plugin/LoonProbe) | 早期多线路监控、图例及对比布局的设计参考，当前桌面以节点流量展示为主 | [组件](widget.tsx) |

前三项按[脚本描述](script.json)、源码注释和设置页署名列出。感谢原作者分享。平台名称与图标用于识别对应服务。

## 安装与更新

- 收藏上面的固定导入链接。每次发布后重新打开，在 Scripting 中确认导入。升级前请备份个人修改，已安装的脚本不会自动更新。
- 固定入口跟随 GitHub 标记为 Latest 的正式版。若下载跳转受阻，可用 [main 分支备用包](https://raw.githubusercontent.com/zinhan666/LoonRadar/main/LoonRadar-Share.scripting)，导入前请核对版本。
- [v5.2.3 发布说明](https://github.com/zinhan666/LoonRadar/releases/tag/v5.2.3) · [导入指定版 v5.2.3](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2Fzinhan666%2FLoonRadar%2Freleases%2Fdownload%2Fv5.2.3%2FLoonRadar-Share.scripting%22%5D) · [下载 v5.2.3](https://github.com/zinhan666/LoonRadar/releases/download/v5.2.3/LoonRadar-Share.scripting)
- 请选择 .scripting 安装包。GitHub 自动生成的 Source code 和 Code → Download ZIP 是仓库源码。图标已打包在安装包内。

<details>
<summary>维护者发布约定</summary>

1. 校验通用版脚本版本、资源和文件清单，更新 main 中的 LoonRadar-Share.scripting 和相应说明。保留已有版本直链。
2. 为对应提交创建独立版本标签。在每次正式 Release 附加同名文件 LoonRadar-Share.scripting，记录该版本 SHA-256。不要替换历史附件。
3. 将正式版设为 Latest。检查固定地址最终跳转的标签，并对比下载哈希。预发布版不接管此入口。

</details>

## v5.2.3 更新

- 移除标题和设置中的四位编号，保留版本号及各尺寸的启动、提交和快照时间。
- 检测到隧道重启后，隔离旧基础快照及节点流量。新数据不完整时等待下一次刷新。
- 组件可用时间不足时保留原记录。平台超时与连接失败的复查目标依次为 5、10、20、30 分钟，遵守服务端等待时间。实际唤醒由系统决定。
- [上一版 v5.2.2](https://github.com/zinhan666/LoonRadar/releases/tag/v5.2.2)

## v5.2.2 更新

- 顶部时钟显示采集时的 Loon 隧道运行时长。小号位于第二行，其余四种尺寸位于刷新与设置之间。原有五项统计保持不变。
- 节点表头恢复为「节点名称」。切换当前隧道、今日或近 24 小时，时钟始终表示当前隧道。
- 复用现有基础快照，无额外请求。沿用固定导入和下载地址，按需手动更新。[上一版 v5.2.1](https://github.com/zinhan666/LoonRadar/releases/tag/v5.2.1)

## v5.2.1 更新

- 竖屏和横向超大号在升级或中断恢复的首帧优先显示基础信息，节点流量先读缓存。没有缓存时可点流量区刷新。
- 旧版提交即使很新也可触发跨尺寸恢复。连续两次无新启动后，改为至少间隔一小时再试，实际执行取决于系统。
- 核对绑定时分行显示版本和编号。[超大号仍停在旧版时如何检查](USAGE.md) · [v5.2.0 发布记录](https://github.com/zinhan666/LoonRadar/releases/tag/v5.2.0)

## v5.2.0 更新

- 同一目标尺寸一直没有启动时，跨尺寸恢复最多主动请求两次。新增启动偏差 P95、未确认次数和提交率。
- 预算紧张时先测一个平台，连续跳过后尝试复用近期基础数据。设置页区分检测记录、有效证据与失败退避。
- 下载、上传分别复核。流量变化期间标记「变化中」，在明细里解释未归属原因。
- [v5.1.9 历史版本](https://github.com/zinhan666/LoonRadar/releases/tag/v5.1.9) · [自动回归测试](https://github.com/zinhan666/LoonRadar/actions)

## 建议阅读顺序

| 文件 | 重点 |
| --- | --- |
| widget.tsx | 各尺寸入口、共享快照读取、提交与重载 |
| checks.ts | 调度、过期恢复、分区补测、流量归属及分版本统计 |
| radar.tsx | 大号和超大号布局、平台状态显示 |
| client.ts | 本机 Loon MCP 调用、策略选择与手动测速 |
| probes.ts、exit.ts | 平台检测证据、出口及 IP 数据来源 |
| app_intents.tsx、intent.tsx | 交互按钮、可选维护入口 |
| index.tsx、script.json | 设置、诊断及脚本元数据 |

## 审查问题

1. 手动刷新与多个尺寸同时启动时，哪些路径会推迟或重复 5 分钟补测和 15 分钟常规刷新？
2. 20 分钟逾期恢复对重载失败、未提交、旧快照和并发写入的处理是否正确？
3. 12 个平台在策略变化后是否只使受影响的缓存失效？区分可达、待验证与实际可用。
4. 三种时间范围切换、跨日和隧道重连时，下载、上传及百分比能否对账？
5. 按版本检查快照间隔、中位数、最长断档和启动偏差。区分脚本启动、提交返回和桌面实际显示。

请用文件名、行号、复现条件、预期行为及最小修复建议说明问题。优先使用模拟时钟、模拟 MCP 响应和合成数据。仅凭源码无法确定真机后台唤醒频率。

## 数据说明

代码引用本机 Loon MCP 接口和外部网络服务。静态审查无需输入任何 Key。不要提交真实密钥、配置、请求记录、节点名称或个人截图。自动化维护入口默认关闭。来源说明见 script.json。

## 审查结果

[阅读刷新与缓存审查报告](REVIEW.md) · 包含 5.2.3 修复说明、回归用例和验证边界。离线复现见 [analysis.mjs](analysis.mjs)，使用 Node.js 24。
