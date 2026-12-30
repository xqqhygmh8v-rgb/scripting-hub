# Price Gap | 价差

[![Downloads · 下载次数](https://img.shields.io/github/downloads/fanbuz/oh-my-scripting/price-gap.scripting?label=downloads&color=6236FF)](https://github.com/fanbuz/oh-my-scripting/releases)

Compare app and in-app purchase prices across 49 regions, converted to your currency and sorted from lowest to highest.

比较 App 与内购在 49 个地区的售价，换算成同一货币后从低到高排列。

![Price Gap widgets in three sizes, light and dark | 价差的三种尺寸小组件，浅色与深色](../../images/price-gap/sizes.webp)

> Images are rendered from the widgets' own code with sample data. Apps and prices are made up.<br>图片由小组件代码配合示例数据生成。其中的 App 与价格均为虚构。

**[Import · 导入](https://scripting.fun/import_scripts?urls=%5B%22https%3A%2F%2Fgithub.com%2Ffanbuz%2Foh-my-scripting%2Freleases%2Flatest%2Fdownload%2Fprice-gap.scripting%22%5D)** | [All scripts · 全部脚本](../../README.md)

## Features | 功能

- **Search or paste.** Enter an app name and tap Search. You can also paste an App Store link or share an app from the App Store to Scripting.<br>**搜索或粘贴。** 输入 App 名称后点键盘上的「搜索」。也可以直接粘贴 App Store 链接，或从 App Store 分享到 Scripting。
- **Apple subscriptions.** Open Apple Subscriptions to compare iCloud+, Apple Music, Apple TV, Apple Arcade, Apple Fitness+, Apple News+, Apple One, and Apple Creator Studio. Each plan shows verified regional prices, the date they were checked, and links to Apple’s offers.<br>**Apple 订阅比价。** 在首页比较 iCloud+、Apple Music、Apple TV、Apple Arcade、Apple Fitness+、Apple News+、Apple One 和 Apple 创作坊。每个方案都会列出已核实的地区价格、核对日期和 Apple 官方方案入口。
- **Same item, every region.** Purchases are matched by ID, so different names in different regions don't matter.<br>**同一项目，逐区对比。** 内购按编号匹配，各地区名称不同也不影响。
- **Watch in widgets.** Tap the star to show an item on the home page and in Home Screen and Lock Screen widgets. A small widget shows the first item. Enter a number as its parameter to pick another.<br>**小组件关注。** 点星标后，项目会显示在首页以及桌面、锁屏小组件中。小号小组件默认显示第一项，在参数中填写数字可切换。
- **Scripting Home tab.** Requires Scripting PRO and version 3.2.1+. Enable **Show Home Tab** in Scripting Settings and pick Price Gap to keep your watchlist and search pinned directly on the bottom tab bar. Everything else works in the free version.<br>**Scripting 首页标签页。** 需 Scripting PRO，版本 3.2.1+。开启「显示 Home 标签页」并选择价差，即可将关注列表和比价搜索常驻在底栏首页。其他功能用免费版即可。

## Widgets | 小组件

| Size&nbsp;·&nbsp;尺寸 | Shows&nbsp;·&nbsp;显示内容 |
| :-- | :-- |
| Small · 小号 | One item with its lowest price and region<br>一个项目的最低价和所在地区 |
| Medium · 中号 | Up to three items, or one item with the next cheapest regions<br>最多三个项目；只关注一个时，显示它在其他低价地区的售价 |
| Large · 大号 | Up to six items, or one item in more detail<br>最多六个项目；只关注一个时，显示更多地区 |
| Lock Screen · 锁屏 | The lowest price of one item<br>一个项目的最低价 |

Prices come from the App Store, and Apple only lists some popular in-app purchases in each region. Exchange rates are from [Exchange Rate API](https://www.exchangerate-api.com). Converted prices are for reference only.

价格来自 App Store，苹果在每个地区只公布部分热门内购。汇率来自 [Exchange Rate API](https://www.exchangerate-api.com)，折算价格仅供参考。
