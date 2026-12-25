# 链接净化

一个给 iOS **Scripting App** 用的纯本地小工具：把分享文案或链接粘进去，自动提取里面所有 `http` / `https` 链接，去掉跟踪参数和尾部多余标点，给出净化前后的对比，一键复制干净链接。

> 作者：xqqhygmh8v-rgb · 版本：1.0.0

## 功能

- **自动提取链接**：从淘宝、小红书、B 站等分享文案里一次性抠出所有 `http://` / `https://` 链接，链接后面紧跟的中文、标点、表情都不会带进来。
- **净化链接**：去掉常见跟踪参数，保留 `id`、`item_id`、`skuId`、`xsec_token`、`tk` 等必要参数；其余参数的顺序与原始编码保持不变。
- **去尾部标点**：自动去掉链接末尾多余的 `.` `,` `)` `，` `。` `」` 等，配对的括号（如维基百科 `Foo_(bar)`）会保留。
- **前后对比**：每个链接展示「净化前 / 净化后」、去掉的参数个数，以及被移除参数的名字与原因。
- **灵活复制**：单条链接一键复制；多条链接既可逐条复制，也可以「复制全部净化链接」（每行一条）。
- **内置示例**：淘宝分享、小红书分享、带 UTM 的链接、多个链接混排，点一下就能看效果。
- **纯本地运行**：不联网、不收集数据、不读写文件，只申请剪贴板权限。

## 使用方法

1. 在 Scripting App 中导入本文件夹（或运行 `index.tsx`）。
2. 把分享文案粘贴到顶部输入框，或直接输入链接；也可以点「粘贴」读取剪贴板。
3. 下方会实时显示提取到的链接、净化前后对比和去掉的参数。
4. 点「复制净化后的链接」即可复制；多条链接时可逐条复制或点「复制全部净化链接」。
5. 没有现成文案时，点「示例」里的任意一条先试试效果。

## 会被移除的参数

| 类别 | 示例 | 说明 |
| --- | --- | --- |
| UTM 投放跟踪 | `utm_source`、`utm_medium`、`utm_campaign`、`utm_term`、`utm_content` … | 所有 `utm_*` |
| 淘宝 / 阿里推广位 | `spm`、`spm_id_from`、`spmid`、`scm` | `spm*`、`scm*` |
| 分享来源追踪 | `share_source`、`share_from`、`share_medium`、`share_from_user_hidden`、`shareid` | 所有 `share`、`share_*`、`shareid`、`shareRedId` |
| 广告点击标识 | `fbclid`、`gclid`、`dclid`、`gbraid`、`wbraid`、`msclkid`、`twclid`、`ttclid`、`srsltid`、`mc_cid`、`mc_eid`、`_hsenc`、`hsa_*`、`ga_*` … | 常见广告 / 渠道追踪 |
| 来源 / 推荐追踪 | `from`、`from_*`、`ref`、`ref_src`、`ref_url`、`referrer`、`source` | 来源追踪 |
| App 分享 / 会话追踪 | `vd_source`、`xsec_source`、`xhsshare`、`author_share`、`appuid`、`apptime`、`track_id`、`isappinstalled` | 各 App 分享附带的追踪 |
| 其它 | `_ga`、`_gl`、`mkt_tok`、`elqTrackId`、`_branch_match_id` … | 常见的统计 / 营销标识 |

### 会保留的必要参数

`id`、`item_id` / `itemId`、`goods_id`、`product_id`、`sku_id` / `skuId`、`spu_id`、`order_id`、`user_id`、`uid`、`vid`、`bvid`、`aid`、`cid`、`mid`、`oid`、`page`、`p`、`pn`、`tk`、`xsec_token`、`token`、`url`、`q`、`wd`、`keyword` 等；其它未命中跟踪规则的参数一律原样保留（包括重复键、原始百分号编码）。

规则匹配不区分大小写，也支持被编码过的参数名（如 `utm%5Fsource`）。

## 权限与隐私

- 仅声明 **剪贴板** 权限（`clipboard`）：读取/写入剪贴板只在用户点击「粘贴」或「复制」时发生。
- 不发起任何网络请求，不读写文件，不收集、不上传任何数据；所有解析都在本机内存中完成。

## 目录结构

```
链接净化/
├── index.tsx      界面与交互（输入、示例、结果卡片、复制反馈）
├── purify.ts      核心逻辑：链接提取、标点清理、参数净化、示例数据（纯函数）
├── script.json    脚本元数据（名称、图标、版本、作者、权限）
├── README.md      本说明
└── LICENSE        MIT 许可证
```

## 开发与自检

核心逻辑全部在 `purify.ts` 的纯函数里，不依赖 Scripting 的 UI 或全局对象，可以直接用 Node 做单元测试：

- `extractLinks(text)`：从混合文案中提取所有链接、去尾部标点、处理中文相邻文本；
- `purifyLink(url)`：解析查询串、按规则移除跟踪参数、保留必要参数与顺序、保留 hash；
- `analyzeText(text)`：汇总链接数与移除参数总数；
- `trimTrailingPunctuation(raw)`、`explainParam(name)`：辅助函数。

已覆盖的测试场景包括：中英文分享文案提取、尾部中英文标点/引号/括号处理、配对括号保留、UTM 参数清理、`id`/`skuId`/`xsec_token`/`tk` 等必要参数保留、大小写与 URL 编码参数名匹配、全部参数被移除后省略 `?`、重复参数与重复跟踪参数计数、无跟踪参数时保持原样、锚点保留、四个内置示例的逐条预期结果等。

## 许可证

[MIT](./LICENSE) © 2026 xqqhygmh8v-rgb
