# StatusMetro 0.2.0

把各家 AI / 开发者服务的运行状态画成一张**迷你地铁线路图**：每家服务是一个站点，线路上的圆点颜色就是它的当前状态。

- 🟢 正常（statuspage `none`）
- 🟡 降级 / 部分故障（`minor`）
- 🔴 重大故障（`major` / `critical`）
- ⚪ 维护（从 `incidents/unresolved` 的 `maintenance` 或 `components` 推得，做不到时退化为四色）
- 灰色虚线 = 无数据 / 未同步

数据来自各家 **statuspage.io 的公开 v2 接口**，不需要 key：

- `https://<domain>/api/v2/status.json` → `{ status: { indicator, description, ... } }`
- `https://<domain>/api/v2/incidents/unresolved.json`（可选）→ 进行中事件名称（大号页脚显示）

## 线路

| 线路 | 站点 |
| --- | --- |
| A · AI 线 | OpenAI · Anthropic(Claude) · Cursor · Mistral · **Discord**（换乘站） |
| D · 开发线 | GitHub · Cloudflare · Vercel · npm · **Discord**（换乘站） |

Discord 是两条线共用的换乘站（大号里画成空心大环）。

站点域名（全部实测可达，2026-12-18）：`status.openai.com` · `status.anthropic.com`（`status.claude.com` 同内容）· `status.cursor.com` · `status.mistral.ai` · `www.githubstatus.com` · `www.cloudflarestatus.com` · `www.vercel-status.com` · `status.npmjs.org` · `discordstatus.com`

> 注：OpenRouter（status.openrouter.ai）是 Datadog 状态页，不是 statuspage.io，故未收录。

## 三种尺寸

- **小号（systemSmall）**：一块状态牌。全线正常 → 绿环 + 「全线正常」；有异常 → 状态色卡片 + 异常站数 + 最严重的站名。
- **中号（systemMedium）**：一条线的 5 个站（横排圆点 + 站名），右上状态胶囊，底部更新时间。
- **大号（systemLarge）**：完整迷你地铁图 —— 两条线路横竖折线 + 圆角拐弯 + 站点 + 站名，中间是换乘站 Discord。顶部全局状态 + 底部图例 + 进行中事件名。

支持深色 / 浅色两套主题（`widgetBackground` / `foregroundStyle` 用动态颜色对象，Canvas 内按 `Device.colorScheme` 解析）。

## 安装

1. 把 `StatusMetro-0.2.0.zip` 解压（或直接导入 Scripting App）。
2. 打开 Scripting App → 导入脚本包。
3. 打开主脚本按提示填写/点击「刷新」同步一次（主页右上角「刷新」；首次进入若没有快照会自动同步）。
4. 回到主屏幕，长按空白处 → 添加小组件 → Scripting → 选择 StatusMetro → 选小号 / 中号 / 大号。

## 主脚本页面

- 线路状态摘要（两条线各自的聚合）
- 每条线的站点列表：状态色点、`description`（常见 statuspage 文案会本地化，其余原文显示）、进行中事件、相对时间
- 「刷新」按钮（右上角或页面内「立即刷新全部站点」）
- 设置：语言（自动跟随系统 / 简体中文 / 繁體中文 / English / 日本語）、站点开关（禁用后不抓取）
- 「预览小组件（示意数据）」：用小号/中号/大号三个 Canvas 预览示例状态（2 站降级 + 1 站故障），**不会写入你的快照**

## 工作方式（离线降级）

- 组件**不会**发网络请求：它只渲染主脚本上次同步到 `Storage` 的快照。
- 同步时每个站点失败（超时 / 非 JSON / HTTP 错误）都不会抛异常：失败的站点沿用上次快照的数据并标记「离线 · 上次数据」；没有任何旧数据时显示灰色「暂无数据」。
- 快照超过 35 分钟或本次有失败 → 组件显示离线标记。

## 多语言

支持 4 种语言，界面文案与小组件画布文案都会切换：

| 语言 | 代码 | 自动检测（`Device.preferredLanguages`） |
| --- | --- | --- |
| 简体中文 | `zh-Hans` | `zh` / `zh-Hans*` / `zh-CN` / `zh-SG` |
| 繁體中文 | `zh-Hant` | `zh-Hant*` / `zh-TW` / `zh-HK` / `zh-MO` |
| English | `en` | `en*` |
| 日本語 | `ja` | `ja*` |

- 「自动（跟随系统）」按 `Device.preferredLanguages` 顺序取第一个认识的语言；也兼容 `Device.preferredLanguage` / `Device.systemLanguageTag`。设备语言都不在列表里时回落英文。
- 手动选择会写入偏好（`statusmetro.prefs.v1` 的 `lang` 字段），之后优先于系统语言。旧版本存下的 `zh` / `en` 会自动兼容升级。
- 主脚本设置 → 「语言」是菜单 Picker：自动（跟随系统）/ 简体中文 / 繁體中文 / English / 日本語。
- statuspage 的常见标准 description（All Systems Operational / Partially Degraded Service / Major Service Outage 等）会本地化，其余保持接口原文。

## 文件结构

```
index.tsx        主脚本入口（Navigation.present(<HomeView/>)）
widget.tsx       小组件入口（Widget.present(<StatusMetroView/>)）
script.json      名称/图标/版本
README.md
lib/config.ts    线路与站点配置
lib/status.ts    状态解析与聚合（纯函数）
lib/store.ts     存储与同步
lib/drawkit.ts   Canvas 绘图工具（圆角矩形/折线圆角拐弯/文字）
lib/palette.ts   深色 / 浅色调色板
lib/map.ts       三尺寸 Canvas 绘制 + 视图模型
lib/view.tsx     小组件视图（每个尺寸 = 1 个 Canvas，视图数 1）
lib/i18n.ts      多语言词典 + 设备语言检测 + description 本地化
lib/ui.tsx       主脚本页面
```

## 已知限制

- 组件内无法交互，点组件打开的是 Scripting 的脚本页（如系统支持）。
- 依赖 `statuspage.io` 接口形状；若某站点改版，该站点会显示为无数据（不会让整个组件崩溃）。
- 维护（灰）状态仅在能明确判定时使用，其余为四色。
