# OKX 行情小组件（iOS Scripting）

在 iPhone 桌面一眼看 BTC / ETH 现货行情，不用打开交易所 App。

- 主币大字现价 + 24h 涨跌（可在设置页切换 BTC / ETH 为主币）
- 24h 走势线（1 小时 K 线收盘价）+ 24h 高 / 低点
- 只调 OKX 公开行情接口，**无需 API Key、不连账户、不上传任何数据**
- 约 15 分钟自动刷新，断网时显示上次缓存

## 安装

1. iPhone 上安装 **Scripting** App（App Store 搜索 Scripting）
2. 下载本仓库根目录的 `OKX-v1.1.0.scripting` 包，用 Scripting 打开导入
3. 长按桌面 → 添加小组件 → 选择 Scripting → 选本脚本

也可以直接把本仓库的 `.ts / .tsx` 源码放进 Scripting 的脚本目录里运行。

## 数据来源

- `GET https://www.okx.com/api/v5/market/ticker`
- `GET https://www.okx.com/api/v5/market/candles`

均为公开接口。本组件与 OKX 官方无关，不构成任何投资建议。

## 维护说明（先说清）

这是个人自用工具的开源分享版，**按现状提供，不承诺回复 issue、不承诺更新节奏**。
能跑就用，跑不了欢迎 fork 自行修改——这正是开源它的意义。

## License

MIT
