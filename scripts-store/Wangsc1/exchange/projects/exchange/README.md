# 汇率

在 iPhone 的 **Scripting** 中输入一个金额或算式，同时查看六种货币的等值金额。常看的货币对可以放到桌面，直接切换换算方向、查看走势图。

**[一键导入或更新](https://scripting.fun/import_scripts?urls=["https%3A%2F%2Fgithub.com%2FWangsc1%2Fexchange"])** · 当前版本 **1.5.84** · 无需申请 API 密钥

首次使用请先安装 Scripting，在 iPhone 上打开上面的链接。已安装的用户也可以在 Scripting 中长按「汇率」选择更新，保留本机设置，无需删除重装。

## 第一次换算

例如，想知道 **3 件单价 19.99 美元的商品折合多少人民币**：点击 `USD` 行，输入 `19.99 × 3`，在 `CNY` 行查看结果。想看这段时间美元兑人民币的变化，向左滑动 `USD` 行即可。

| 操作 | 结果 |
| --- | --- |
| 点击货币行 | 以该币种为输入基准，从默认金额开始换算 |
| 向右滑动货币行 | 更换该行币种，可按中文名称、代码、国家或地区搜索，也可拖动右侧字母索引 |
| 向左滑动货币行 | 打开汇率详情，点顶部货币可单独换币，不影响主页列表 |
| 按住曲线滑动 | 查看最近一个采样点的时间和换算金额 |
| 点击右上角「…」 | 打开换算设置，选择汇率源、默认金额、小数位和桌面小组件 |

左右滑动达到行宽的一半后松手即可进入对应页面。子页可点返回箭头或从屏幕左缘右滑返回，主页左上角的 `×` 关闭脚本。

### 常用设置

- **主页**默认显示 USD、CNY、CAD、EUR、GBP、AUD，以 100 CNY 为起点。更换基准行的币种会按当前汇率折算原金额；更换其他行保留当前算式。「恢复默认币种列表」只恢复六个币种、基准和当前默认金额，不清除其他设置或缓存。
- **金额**可直接输入加减乘除算式，先乘除、后加减。按 `AC` 或删完数字后恢复灰色默认金额，再输入数字会直接替换。切换页面保留未完成的算式。替换基准币种前，请先完成或修正算式。重新启动保留币种列表和基准，金额恢复为「货币默认值」。
- **货币默认值**可选 1、10、100、1,000、10,000，用于点击切换基准、详情和桌面小组件。**小数点位数 → 法定货币**可选 0、2、4 位，默认 2 位。显示精度不影响中间计算，旧设置在重新选择前保留。非零金额若按所选位数会舍入为零，则显示范围，例如 `<0.01`；真正的零仍显示 `0.00`（以两位为例）。
- **外观**跟随系统切换深浅色。可分别关闭货币符号和汇率来源；后者也会隐藏小组件的来源名称和状态点。

## 桌面小组件

1. 打开「汇率」→ 右上角「…」→ **换算设置 → 桌面小组件**，选择基准货币、目标货币、走势周期和刷新间隔，可先预览效果。
2. 长按 iPhone 主屏幕空白处，添加 **Scripting** 小组件，选择尺寸。
3. 长按已添加的小组件，选择「编辑小组件」，将脚本设为「汇率」。

| 尺寸 | 显示与操作 |
| --- | --- |
| 小号 | 货币对、换算金额、全宽曲线和来源。点货币对互换方向 |
| 中号 | 另有「24小时 / 7天 / 1月」快捷切换，以及最高、最低、平均和涨跌 |
| 大号 | 保留中号的全部操作，图表增加时间刻度 |

三种尺寸**共用同一组货币对和周期**，默认 `USD ⇄ CNY`、24 小时。桌面切换会同步到小组件设置，不改变主页的六个币种和正在输入的金额。桌面金额及最高、最低、平均值均使用「换算偏好 → 货币默认值」，初始为 **100**。涨跌按走势首尾计算，红色表示上涨，绿色表示下跌，灰色表示持平。

### 来源旁的圆点为什么变灰？

**玫红色**表示本次报价和走势均可用。**灰色**表示报价或走势获取失败后改用了缓存，或者有效走势点数不足。即使金额正常，单独的走势请求失败也会变灰。休市期间价格不变，本身不算异常。

- **想立即检查**：点「换算设置 → 桌面小组件 → 立即刷新桌面小组件」。如果最近 24 小时内记录了相同汇率源、相同货币对的 24 小时桌面异常，提示会区分「上次桌面」和本次取数结果。无需先清缓存。
- **等待自动恢复**：正常刷新间隔可选 1、2、3 小时，默认 1 小时。24 小时走势刷新临时失败时，即使首次使用还没有报价缓存，也会在正常间隔内申请一次 5 分钟后的提前重试。明确的报价限频、缺币等情况不用提前重试，实际刷新时间由 iOS 决定。
- **其他脚本也刷新了？** 保存换算偏好、小组件设置、手动刷新及桌面切换会通过 [Scripting 的 `Widget.reloadAll()`](https://scriptingapp.github.io/guide/Widget/Widget%20API.md) 请求重载所有 Scripting 小组件。各脚本自行决定是否联网。上面的提前重试只调整汇率小组件自己的时间线。

## 怎样选择汇率源？

「换算汇率源」提供 **18 个选项**，默认使用欧洲央行 ECB。币种目录包含 **151 种法币、8 种加密货币和 4 种贵金属**，不代表每个来源都能提供全部 163 个品种。选币列表只显示当前来源有报价的品种。

| 需求 | 建议选择 |
| --- | --- |
| 常用货币日常换算 | 欧洲央行 ECB，工作日更新 |
| 想找更多法币 | 意大利银行 BDI、ExchangeRate-API 或开源汇率 |
| 查询人民币中间价 | 国家外汇管理局，数据来自中国外汇交易中心，不是银行买卖价 |
| 使用月度会计汇率 | 欧盟委员会 InforEuro，显示日期是适用月份首日 |
| 查询加密货币或贵金属 | 开源汇率 · Cloudflare 或 jsDelivr，仅在对应接口有报价时可用 |

切换来源不会自动更换已有币种。某行显示 `—` 时，可右滑更换该币种或换回支持它的来源。如果缺少的是基准货币，请先点击有报价的行作为基准，再替换原来的行。脚本不会从其他来源拼凑缺少的报价。

### 为什么换算金额和曲线对不上？

**金额跟随你选的汇率源，走势按周期取数。** 即使选择了欧洲央行，24 小时曲线仍来自 Yahoo Finance。两者的观察时间和报价来源不同，当前金额可能不在图表的最高、最低值之间。

| 走势周期 | 数据来源 | 采样与范围 |
| --- | --- | --- |
| 24 小时 | Yahoo Finance 非官方图表接口 | 15 分钟，取最后一个有效点往前 24 小时 |
| 7 天 | Yahoo Finance 非官方图表接口 | 30 分钟，取最后一个有效点往前 7 天 |
| 1 月、6 月、1 年、3 年 | Frankfurter 提供的 ECB 历史数据 | 截至换算报价日期，分别回看 30、183、365、1,095 个日历日 |

最高、最低、平均按所选周期的采样点和默认金额计算。涨跌是首尾两点的百分比变化，不是相对昨收的变化。详情页和中、大号小组件的涨跌百分比都跟随金额的小数位设置。涨红、跌绿、持平灰，走势周期的选中色也与小组件一致。仅有一个点时无法计算涨跌。休市保留最近可用行情，不补造周末数据。能换算的币种不一定有历史走势。

> 所有金额仅供参考，不是实时成交价、银行买卖价或银行卡结算价。主页日期来自报价源；设置中的「上次更新」是设备上次成功取得该来源数据的时间。

## 数据与隐私

金额、算式和个人设置不上传。脚本在设备上直接访问公开行情接口；查询走势时会发送相关币种代码、周期或日期范围。配置和行情缓存保存在 Scripting 的脚本私有存储中。网络失败时仅使用通过校验的同源缓存；没有可用数据时不生成替代报价。

<details>
<summary>18 个汇率源、更新频率与使用条款</summary>

前 10 个来源通过 [Frankfurter](https://api.frankfurter.dev/v2/rates?providers=ECB&base=EUR) 查询，按机构代码指定 `providers`，以 EUR 为基准。两个开源汇率入口来自同一项目，独立选择、独立缓存，更新日期可能不同。

| 来源 | 说明 |
| --- | --- |
| 欧洲央行 ECB | 默认参考汇率，工作日更新。[声明与署名要求](https://www.ecb.europa.eu/services/using-our-site/disclaimer/html/index.en.html) |
| 加拿大央行 BOC | 工作日指示汇率，经交叉换算。注明来源和修改，不使用央行标志或暗示背书。[条款](https://www.bankofcanada.ca/terms/) |
| 意大利银行 BDI | 工作日汇率，法币覆盖较广，仅采用最新日期的数据 |
| 波兰国家银行 NBP | 工作日平均汇率，过滤混入的旧日期报价 |
| 科威特央行 CBKKW | 工作日参考汇率，包含海湾地区货币 |
| 立陶宛银行 LB | 工作日参考汇率 |
| 乌克兰国家银行 NBU | 工作日官方汇率 |
| 英格兰银行 BOE | 工作日现货汇率，报价日期可能滞后 |
| 澳门金融管理局 AMCM | 银行间中间价，包含澳门元 |
| 新加坡金融管理局 MAS | 工作日汇率，包含亚洲货币 |
| [ExchangeRate-API](https://open.er-api.com/v6/latest/EUR) | 每日更新。开放端点要求署名、限频，禁止再分发原始数据。脚本每小时最多尝试一次，含失败。[免费说明](https://www.exchangerate-api.com/docs/free) · [条款](https://www.exchangerate-api.com/terms) |
| [开源汇率 · jsDelivr](https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json) | [fawazahmed0/exchange-api](https://github.com/fawazahmed0/exchange-api) 每日数据，CDN 可能滞后。[CC0](https://github.com/fawazahmed0/exchange-api/blob/main/LICENSE) |
| [开源汇率 · Cloudflare](https://latest.currency-api.pages.dev/v1/currencies/eur.json) | 同一开源项目的 Cloudflare 入口，每日更新 |
| [FloatRates](https://www.floatrates.com/json-feeds.html) | 官方免费 JSON 数据，约每 12 小时更新。免费访问不代表已获得额外商业授权 |
| [国家外汇管理局 SAFE](https://www.safe.gov.cn/safe/rmbhlzjj/index.html) | 中国外汇交易中心人民币中间价，工作日更新。禁止商业性转载，非商业转载需许可并署名。[法律声明](https://www.safe.gov.cn/safe/flsm/index.html) |
| [美联储 H.10](https://www.federalreserve.gov/releases/h10/current/) | 周报内的每日纽约午间电汇买入参考价，显示观测日。使用时注明来源，不暗示背书。[说明](https://www.federalreserve.gov/releases/h10/about.htm) · [免责声明](https://www.federalreserve.gov/disclaimer.htm) |
| [欧盟委员会 InforEuro](https://commission.europa.eu/funding-and-tenders/procedures-guidelines-tenders/information-contractors-and-beneficiaries/exchange-rate-inforeuro_en) | 月度会计汇率，按适用月份换算，非当日市场报价。通常采用 CC BY 4.0，须署名并说明修改。[法律声明](https://commission.europa.eu/legal-notice_en) |
| [俄罗斯央行 CBR](https://www.cbr.ru/eng/currency_base/daily/) | 每日官方汇率，日期为生效日，可能晚于查询日，央行不承诺按此买卖。材料使用须遵守许可和链接要求。[XML 说明](https://www.cbr.ru/development/SXML/) · [使用协议](https://www.cbr.ru/eng/user_agreement/) |

仓库只提供客户端取数和换算代码，不打包或再分发行情，也不代表任何机构。Frankfurter 转交的数据仍受各提供方条款约束。公开接口不等于商业许可，尤其是 SAFE 和 CBR。商业使用、转载或对外提供数据前，请另行核实授权、署名和再分发要求。

</details>

<details>
<summary>换算口径与缓存规则</summary>

- 最新报价统一折算为每欧元对应的货币数量。目标金额 = 输入金额 ÷ 基准币每欧元报价 × 目标币每欧元报价。SAFE、H.10 和 CBR 的新报价先保留原始标价比例，避免先取浮点倒数引入舍入偏差。十进制算式用整数分数保留中间精度，结算时按 15 位有效数字舍入，不按显示位数提前截断。
- SAFE 区分每 100 外币兑人民币和每 100 人民币兑外币；美联储 H.10 按星号标识处理报价方向，取默认六币齐全的最近同日数据；CBR 按 `Nominal / Value` 折算为每卢布外币数量。InforEuro 以 UTC 当前月份查询，不把上月缓存当作本月报价。
- 只有两个开源汇率入口支持目录中的 BTC、ETH、USDT、USDC、BNB、SOL、XRP、DOGE，以及黄金、白银、铂金、钯金。这些不是央行报价。
- 最新报价按来源隔离，校验日期和默认六币，防止迟到响应覆盖较新行情。除 ExchangeRate-API 的一小时限制外，普通读取可复用 20 秒内的成功报价。同一开放源请求进行中时，其他实例短暂等待其结果，不另占请求额度。日历史按货币对、周期、截止日隔离，先比较最后有效数据的时间，再按请求先后保护同一时间的修订。历史与日内缓存合计最多 60 份。
- 日内走势以美元交叉换算，两侧报价时差不超过一个采样间隔。24 小时详情与小组件共用快速主备请求，在主站超过 2.5 秒未响应、请求失败或行情过旧时尝试备用站。若已结束的同一采样区间，或完整空报价覆盖到收盘分钟，且价格经核对一致，可保留本地更精确的末点，不把空报价当作新价格。
- 24 小时详情或手动刷新成功后，桌面在 20 秒内可复用来源、方向和各采样点都一致的已核验走势。同一批桌面刷新里，若另一个尺寸已成功，迟到的失败会核对对应的缓存与成功记录。重绘不延长有效期，手动刷新仍请求走势。上次桌面异常仅在本地记录分类、来源、货币对和时间，不保存请求原文。

</details>

## 开发与验证

手机直接导入即可，不需要 Node.js。开发时在仓库根目录执行：

```sh
npm install
npm run build       # 从 core.ts 生成 web/core.js
npm run check       # 校验类型、语法、构建产物和版本
npm test            # 本地回归测试
npm run test:live   # 可选：联网核验行情接口，不写生产缓存
```

`index.tsx` 和 `navigation.ts` 管理原生导航与页面状态，`web/` 提供本地页面，`core.ts` 负责换算与解析，`service.ts` 负责网络和存储，`widget.tsx` 与 `app_intents.tsx` 负责桌面展示和交互。手动导入所需文件见 [version.json](version.json)，另需 [script.json](script.json)。

默认检查对纯业务模块执行严格类型检查，对宿主入口检查语法。完整宿主类型检查需按 [Scripting 官方开发流程](https://github.com/ScriptingApp/scripting-app-development/blob/main/references/desktop-cli.md) 同步声明，再执行 `node scripts/check.mjs /官方声明目录`。自定义依赖路径可用 `TYPESCRIPT_PATH` 和 `HAPPY_DOM_PATH` 指定。模拟测试不能替代 iPhone 上的手势、导航和系统刷新调度验证。

原生导航或页面加载失败时，脚本会提示失败阶段，并尝试回退至单个 WebView 窗口。反馈启动问题时请附错误提示、Scripting 和 iOS 版本。

Scripting 官方文档：[原生导航](https://scriptingapp.github.io/guide/Views/Navigation/NavigationStack/Use%20with%20navigationDestination.md) · [WebView](https://scriptingapp.github.io/guide/Views/WebView.md) · [页面生命周期](https://scriptingapp.github.io/guide/View%20Modifiers/Lifecycle%20Events.md)

字体与图标许可：[Manrope](FONT-LICENSE-Manrope-OFL.txt) · [flag-icons](FLAG-ICONS-LICENSE.txt)
