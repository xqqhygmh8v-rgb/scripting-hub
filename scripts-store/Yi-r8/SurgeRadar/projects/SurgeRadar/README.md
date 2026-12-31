# Surge Radar

<picture><source media="(prefers-color-scheme: dark)" srcset="radar-dark.jpg"><img alt="Surge Radar" src="radar-light.jpg"></picture>

支持四种大小型号，左侧为大号，右侧为竖屏超大号。[浅色预览](radar-light.jpg) · [深色预览](radar-dark.jpg)

Surge 版 Scripting 小组件：出口 IP/地区、平台解锁检测、节点流量排行、下载测速、应用内概览/测速/诊断/设置。

详细效果请看原作作者仓库：
移植自 [zinhan666/LoonRadar](https://github.com/zinhan666/LoonRadar)（原作者 zinhan666，已获作者授权公开）。
原版为 Loon 小组件，本版适配 Surge HTTP API。

## 使用

1. 用 Scripting 打开 SurgeRadar.scripting 导入（或把本目录源码打包导入）。
2. 应用内设置页填 Surge HTTP API 密钥，小组件参数留空。
3. 主屏幕添加 Scripting 小组件，选「Surge Radar」。

按钮失效时：应用内设置页点「请求刷新所有尺寸」。
