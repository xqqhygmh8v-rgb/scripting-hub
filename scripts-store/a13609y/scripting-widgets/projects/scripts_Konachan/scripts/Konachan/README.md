# Konachan 动漫图小组件 · Scripting 版

由 Egern 模块 `lab.yaml` + `lab.js`（v8.4-lab）移植而来，改成 Scripting App 的 `widget.tsx` 小组件。

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `widget.tsx` | 小组件本体（必须命名为 `widget.tsx`） |
| `index.tsx` | 打开脚本时显示的设置页 |
| `script.json` | 脚本元信息（名称 / 图标 / 版本），可不改 |
| `README.md` | 本说明 |

## 安装

1. 在 Scripting 里新建一个脚本（名字随意，例如「Konachan 动漫图」）。
2. 把 `widget.tsx`、`index.tsx`、`script.json` 放进这个脚本目录。
3. 回到主屏幕，添加 Scripting 小组件，长按 → 编辑小组件 → 选择这个脚本。
4. 想改设置：直接在 Scripting 里打开这个脚本，会进入设置页；改完点「保存并刷新小组件」。

> iOS 的小组件刷新由系统调度，通常不会少于 15 分钟一次。这里的「换图间隔」只是「到点之前不换图」的下限，不是定时器。

## 设置项（key 与 Egern 版完全一致）

用 `index.tsx` 设置页保存到 `config.json`（存在 Scripting 的 App Group，路径 `konachan-widget/config.json`）。
也可以在小组件「参数」里覆盖任意单项（JSON 或 `KEY=值; KEY=值` 两种写法都认）。

| key | 默认 | 说明 |
| --- | --- | --- |
| `COOLDOWN` | `30` | 换图间隔（分钟）。`0` = 每次刷新都联网取新图 |
| `PIN` | `false` | 锁定当前图（不换图、不联网） |
| `SHOW_S` / `SHOW_Q` / `SHOW_E` | `true` / `true` / `false` | 分级 s/q/e，至少留一个（全关按仅 s） |
| `TAGS` | 空 | 空格 = 全部满足，逗号 = 任意一个；中文自动映射（初音 → hatsune_miku） |
| `SORT` | `随机` | `随机` / `热度` / `权重`；自动套用洗牌参数 |
| `PERIOD` | `三年内` | 不限 / 一天内 / 一周内 / 一个月内 / 三个月内 / 半年内 / 一年内 / 两年内 / 三年内 / 六年内 |
| `RATIO_MODE` | `自动` | 自动 = 小方 / 中横 / 大方 / 超大横；也可统一成方图 / 横图 / 竖图 / 不限 |
| `RATIO_SMALL` 等 | `跟随` | 按尺寸单独覆盖，`跟随` = 用 `RATIO_MODE` |
| `RATIO_CUSTOM` | `true` | 开 = 按理想比例（横 1.78 / 方 1.33 / 竖 0.71）± 容忍；关 = 粗分档 |
| `RATIO_TOL` | `10` | 容忍百分比，5–50 |
| `MIN_W` | `1024` | 原图短边下限（按原图算，不看 sample） |
| `EX_NIPPLE` | `false` | 排除 nipples（按 `_` 分段匹配，erect_nipples 也会命中） |
| `EX_WHITE` | `true` | 排除白底 / 透明底（整词匹配，不误伤 white_hair） |
| `EXCLUDE_EXTRA` | 空 | 自定义排除标签，逗号分隔 |
| `SHOW_INFO` | `false` | 左下角显示分辨率 + 评分 |
| `DEBUG` | `false` | 调试角标（版本 / 域名 / 比例 / 画幅 / 分级 / 体积 / 排序 / 时段 / ⚠标记） |

小组件参数示例（编辑小组件时填在 Parameter 里）：

```
COOLDOWN=0; TAGS=landscape, sky; SHOW_Q=false
```

或：

```json
{"COOLDOWN":"0","TAGS":"landscape, sky","SORT":"权重","PERIOD":"一年内"}
```

参数优先级：**小组件参数 > config.json > 内置默认值**。

## 与 Egern 版的差别

保留的部分：

- Konachan Moebooru 接口（`.net` 全年龄 / `.com` 含 q·e），`order:random` 放在标签串最前；
- 标签 AND / OR、中文别名、rating 三开关、时段过滤、14 天成熟期（权重档）；
- 按画幅分槽的「洗牌袋」：袋内不重复、按月切块、按画师限流、跨页 md5 去重；
- 每个状态槽 1200 条浏览历史 + LRU 回放、7 天黑名单、6 小时「库尽」冷却；
- 原图短边 / 体积（≤1200KB）/ 画幅 / 排除标签的本地过滤；
- 下载失败时退回上一次分级合格的缓存，临时失败的同一张图先原样重试一次再换图。

改动 / 简化的部分：

- 图片不再以 base64 塞进 storage，而是**下载成文件**（`appGroup` 的 `konachan-widget/images/`），文件名带状态槽前缀；清理时每个槽的非缓存图只保留最新 8 张，缓存/当前图另行保留，所以槽多时总图片数也会更多。
- 去掉了「机会式预补货」和袋子的厚/thin 迟滞：小组件扩展有系统执行时限，单次渲染最多约 12 秒联网预算，预补货收益不大。
- 状态按「尺寸 + 小组件参数」分槽，存在 `konachan-widget/state-<槽>.json`，不同尺寸/参数不再互相覆盖状态和图片；代价是历史也分开，不同尺寸可能抽到同一张图。
- 锁屏组件（`accessoryCircular` / `accessoryRectangular`）不联网，遍历所有槽的缓存，显示最新一张分级合格的图。
- 点击小组件会跳到 Konachan 原帖：小号（`systemSmall`）用 `widgetURL`，其余尺寸用 `Link`；Egern 版是用 `url` 字段。
- 排序「最新」不再支持（Egern 版也已合并到「权重」）。

## 已知限制

- **iOS 刷新节流**：小组件默认下一次刷新时间是「现在 + 换图间隔」，但系统可能更晚才真正跑；把间隔设成 0 也不会真的每分钟换。
- **执行时限**：单次联网预算 12 秒；网络很差时会用旧图或显示错误页，并 10–15 分钟后重试。
- **Konachan 的 `q`/`e`**：`.com` 域名包含成人内容，默认 `SHOW_Q=true` 与原模块一致；不想要就在设置里关掉。
- **存储**：设置与历史都在 Scripting 的 App Group 里，删脚本/重装 App 会丢。状态按尺寸+参数分槽（`state-<槽>.json`）；设置页里的「清空历史与黑名单」会删旧 `state.json`、所有槽状态和 `images/` 里的全部图片，`config.json` 不动。不同尺寸/参数的历史分开，去重窗口互不相通，可能同时显示同一张图。
- 第一次刷新需要下载一张 200–600KB 的 sample 图，可能等 1–3 秒（网络慢更久）。

## 排错

| 现象 | 处理 |
| --- | --- |
| 小组件空白 / 只有背景色 | 先在 App 里点「预览中号小组件」，确认图片文件写得出来；确认 Scripting 有网络权限 |
| 一直显示旧图 | 检查 `COOLDOWN` / `PIN`；把 `COOLDOWN` 设 0，再点「保存并刷新小组件」 |
| 显示「加载失败」 | 多半是 Konachan 限流（429）或网络超时；等几分钟再刷新 |
| 显示「⚠标签」角标 | 填的标签在 Konachan 无结果，已自动回退随机图；换更常见的标签 |
| 看不到分辨率 | 打开 `SHOW_INFO`（默认关） |
| 改了代码后小组件不变 | Scripting 里点「刷新小组件」，或删掉小组件重新添加一次 |

## 备注

- `widget.tsx` 是单文件自包含的，没有额外依赖；`index.tsx` 里复制了一份默认设置，改默认值时要两边一起改（或者只改 `widget.tsx` 的 `DEFAULT_CONFIG`，设置页保存后以 `config.json` 为准）。
- 若 Scripting 的 JSX/组件 API 有版本差异，最可能需要调的是 `padding` / `background` 的写法；逻辑部分与 Egern 版一一对应。
