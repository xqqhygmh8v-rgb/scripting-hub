# DeepSeek 鲸鱼小站 · 小鲸鱼（深水小鲸鱼）用量与续航小组件（v1.2.3）

适用于 iPhone **Scripting App**（模块名 `"scripting"`）的 DeepSeek 余额、Token 使用量与余额续航小组件。
核心特色：**Token 使用量为大数字主指标**、**余额还能用多久（续航估算）**，以及严格按官方设定图与三视图定制的**小鲸鱼（深水小鲸鱼）女仆装**形象。

## 版本说明（v1.2.3：组件背景适配当天风格与桌面当前模式）

针对桌面截图反馈（小组件在模糊/透明壁纸背景下呈现白字与低对比橙色续航、壁纸红绿色块透进卡片显得脏且难读），v1.2.3 仅调整背景与配色层，鲸鱼娘插画 Base64、卡片结构、文案与接口逻辑保持不变：

1. **新增五种「小组件背景风格」（设置页「小组件偏好」可直接切换，立即写入 `Storage` 并触发 `Widget.reloadAll()`，顶部预览实时同步）**：
   - **时段焕彩 `day`（默认）**：按当天当前时刻自动切换背景渐变与整套文字色板——`06:00–11:00` 清晨冰蓝、`11:00–17:00` 白昼云白、`17:00–20:00` 落日蜜桃杏、`20:00–06:00` 深海夜蓝。
   - **跟随系统 `auto`**：使用官方 `DynamicShapeStyle` 同时声明浅/深两套渐变与色板，跟随 iOS 深浅色自动切换。
   - **晨雾蓝白 `light`**：固定冰蓝到云白渐变 + 深海军蓝文字，与桌面浅色/冰蓝小组件统一。
   - **蜜桃暖白 `warm`**：固定浅粉到暖白渐变 + 玫瑰粉强调色，贴合粉色系壁纸。
   - **深海蓝黑 `dark`**：固定深海蓝渐变 + 浅蓝/白文字，呼应深色小组件。
   - 手动固定风格（`day`/`light`/`warm`/`dark`）的每个颜色都通过 `{ light: v, dark: v }` 同时钉在两个分支上，不会出现「系统深色模式把手动浅色卡的文字反转成白字」的问题。
2. **按官方规则适配三类系统绘制底层的小组件事前状态**：
   - 官方 `widget_api` 规定：`Widget.isTransparentMode`（透明背景小组件）、`Widget.isBlurMode`（模糊背景小组件）、`Widget.isTransparentBackground`（开启「用图片模拟透明背景」）三种情况下，根视图外层必须保持完全透明（`widgetBackground` 也会被 Scripting 自动跳过）。
   - v1.2.3 在这三种模式下不再把纯白文字和半透明深灰卡直接丢给壁纸：外层 `VStack` 保持无背景透明（不盖掉系统底层），内层内容改由一张半透明磨砂圆角卡（`cardBg(t.surfaceBg, 24)`）托底，所有文字和子卡片都落在这层干净磨砂面上，壁纸色块或旧截图色团不再干扰阅读。外层 `padding={0}`、内层 `padding` 取原值，内部可用宽度与普通模式完全一致。
3. **提醒文字对比度提升**：续航 `< 3 天` 等提醒色由浅色背景上对比不足的 `#D9820B` 调整为浅底 `#B95F00` / `#B45300` / `#B04300`、深底 `#FFB84D`，在浅色卡和磨砂面上都清晰可读。

## 历史版本说明（v1.2.2：白屏崩溃修复，完整保留 v1.2.1 插画与视觉布局）

v1.2.1 在 Scripting 真机整页白屏，根因是多处视图属性与官方声明不符、在原生桥接渲染期报错。v1.2.2 已逐项对照官方文档修正，插画素材（内嵌 PNG Base64 逐字节未动）与卡片/色板/布局保持不变：

1. **`LabeledContent` 标签与值类型合规**：14 处 `label="字符串"` 全部改为 `title="字符串"`；若用 `label` 只传视图节点（如 `<Text>`），`value` 字符串与 `children` 视图二选一。
2. **`SecureField` 移除不属于它的属性**：删除 `textInputAutocapitalization` 与 `autocorrectionDisabled`（它们只属于 `TextField`），保留官方 `SecureField` 支持的 `title`、`prompt`、`value`、`onChanged`、`disabled`。
3. **胶囊背景 `shape` 写法修正**：进度条 `Bar` 从对象写法 `{ type: "capsule" }`（官方 `Shape` 对象只支持 `type: "rect"`）改为官方字符串简写 `shape: "capsule"`；圆角卡片统一使用 `{ type: "rect", cornerRadius: n, style: "continuous" }`。
4. **颜色与样式真类型**：移除颜色上的 `as any`，统一使用官方 `Color` / `ShapeStyle` / `DynamicShapeStyle` 类型，避免普通 `string` 被 widen 后传入 `foregroundStyle` / `background`；全项目 9 个源文件 `as any` 为 **0**。
5. **其他运行时稳健性加固**：透明/模糊/模拟透明模式下省略 `widgetBackground`；`Widget.present` 使用官方 `optionsOrPolicy` 直传 `{ policy: "after", date }` 形式；`Button` 的 `intent` 由 `AppIntentManager.register` 工厂创建并通过严格类型校验；全局对象（`Dialog`、`Storage`、`Keychain`、`UIImage`、`WebViewController`、`fetch`）使用裸全局标识符加 `typeof` 判空。

## 一、核心亮点

1. **Token 使用量主视觉**
   - 今日 Token 与本月 Token 使用 16~23pt 粗体大数字、深海蓝/蓝紫双色区分、等宽数字防跳动。
   - 智能 Token 格式化（`formatTokenSmart`）：小于 10 万显示精确千分位整数（如 `8,450`），10 万～1000 万保留 1 位小数万（如 `12.5万`，向下截断不夸大），1000 万～1 亿整数万（如 `1,235万`），1 亿以上最多两位小数亿（如 `1.23亿`）；`null` 一律显示 `--`。
   - 大号 Token 主卡同时展示今日/本月消费金额、本月请求次数、本月缓存命中率与命中比例条；模型排行按**本月 Token 消耗量**排序（`topTokenModels`）。
2. **余额还能用多久（续航估算）**
   - 大号独立续航预估卡、中号左侧浅蓝续航框、小号底部续航行，显示「约 X 天 / 约 X 小时 / <1小时 / 超 1 年」。
   - 配套估算日均消费、日均 Token 与 30 天参考进度条（满格 ≈ 30 天，旁有刻度注记）。
   - App 内明细区展示精确续航口径标签、日均金额、日均 Token、今日/本月缓存命中率与精确千分位 Token 数。
3. **小鲸鱼（深水小鲸鱼）形象（v1.2.1 按官方设定图 + 三视图逐项精修）**
   - **发色校准**：严格用官方色板 **深海蓝 `#3F5EA8`**（偏蓝不偏紫）长卷发，下半段三分之一到发尾渐变成鲜明**浅天蓝 `#7AC4E6`**；头顶弯钩月牙呆毛与白色饱满褶皱女仆头箍。
   - **耳饰校准**：两侧向外平伸的**深靛蓝 `#2E3A6B` 鱼鳍耳饰（下缘白色羽边）**，鱼鳍上方系**浅天蓝 `#7AC4E6` 蝴蝶结**（上一版误为深蓝，已改正）。
   - **领口与裙摆校准**：领口深蓝蝴蝶结配浅蓝菱形点缀、白色木耳边领与前襟纽扣；裙摆改为官方设定的**金色线稿小蝴蝶结 + 金色十字星芒与流星金线**（上一版误为音符，已改正）。
   - **围裙、鞋子与大鲸鱼尾校准**：白色椭圆荷叶边围裙正中印**喷水花的小鲸鱼图案**；脚上是**白色荷叶边短袜 + 深靛圆头一字搭扣小皮鞋**；身后拖着一条**又大又粗又圆润、高高翘起的深海蓝大鲸鱼尾巴**（体积与尾鳍分叉明显放大）。
   - **姿势校准**：按官方立绘改为**双手自然张开、不抱任何玩偶**的站姿；开心张嘴笑、粉腮红 `#FFDDE0`、蓝渐变虹膜。
   - **双形态离线内嵌插画**：
     - **圆徽章头像**：浅天蓝 `#7AC4E6` 描边圆徽章，192×192 透明底 PNG 约 **11.4KB**（圆外像素 alpha=0 全透明，无方角白底；用于小号右上角与中号左侧）。
     - **全身立绘**：256×256 透明底 PNG 约 **14.8KB**（硬阈值不透明像素 alpha=255，白围裙与头箍无任何磨砂透点；用于大号 Banner 与引导卡片）。
   - **离线零网络请求 + 同款 SVG 矢量兜底**：两张 PNG 以 Base64 内嵌于 `src/whaleArt.ts`，运行时通过官方 `UIImage.fromBase64String` 模块级缓存解码并用 `<Image image={...} renderingMode="original" />` 渲染；若宿主无 `UIImage` 或解码失败，自动回退到按同款官方配色绘制的 `WHALE_FALLBACK_SVG`。
   - **官方口头禅融入气泡**：结合设定「30天赚10亿换大白饭」与口头禅「大白饭……！」「再试一次！」，大号 Banner「小鲸：」气泡按余粮状态切换（如「余粮满满，吃大碗白饭～」「认真记账，再试一次！」「大白饭……省着点吃哦！」）。

## 二、各尺寸展示布局与官方色板搭配

- **配色来源（v1.2.3 起支持 5 套背景风格切换）**：角色主色仍取自官方色板——深海蓝 `#3F5EA8` / 深靛 `#2E3A6B`、浅天蓝 `#7AC4E6`；默认「时段焕彩」在清晨/白昼用冰蓝到云白渐变（`#E2F1FF→#F6FAFF` 等）配 `#1B2A52` 深蓝文字与 `#2B4EC9` 强调蓝，傍晚用蜜桃杏渐变配暖棕紫文字，夜晚用 `#0B152B→#182C58` 深海蓝渐变配 `#F3F6FF` / `#A8D0FF` 高对比浅蓝白文字；「蜜桃暖白」用 `#FFE3EC→#FFF6F0` 浅粉暖白渐变配 `#C9336B` 玫瑰粉强调色。
- **官方角色色板**：深靛蓝 `#2E3A6B`、深海蓝 `#3F5EA8`、浅天蓝 `#7AC4E6`、浪花白 `#F6FAFF`、雾蓝 `#E9EEF6`、腮红粉 `#FFDDE0`。
- **小号 `systemSmall`**：顶部标题 + 右上角圆徽章女仆鲸鱼头像；中部 Token 主卡（今日 Token 大数字 + 今日消费 + 本月 Token）；底部余额与「还能用 X」。
- **中号 `systemMedium`**：左列圆徽章头像 + 可用余额 + 续航框 + 日均消费；右列独立「Token 使用量」主卡（今日/本月 Token 大数字 + 缓存命中徽标 + 今日/本月消费）。
- **大号 `systemLarge`（含 `systemExtraLarge`）**：①小鲸鱼立绘 Banner（可用余额 + 小鲸气泡）→ ②Token 使用量主卡（今日/本月双列大数字 + 消费金额 + 缓存命中比例条 + 请求次数）→ ③余额续航预估卡 → ④本月模型 Token 排行横条（组件高度 ≥348pt 且非纯余额模式时显示，偏矮自动收起防裁切）。
- **锁屏配件**：圆环 `accessoryCircular`（今日 Token + 余额）、矩形 `accessoryRectangular`（今日/本月 Token、余额+续航、日均与更新时间）、内联 `accessoryInline`（Token 与还能用/余额）。

## 三、安装导入（约 1 分钟）

任选一种：

1. 在 iPhone 上收到 `DeepSeek用量.scripting` 后，用 **Scripting** 打开导入（或「文件」App 点击 → 分享 → Scripting）。同名覆盖导入**保留已保存的钥匙串凭证与快照**。
2. 使用 `DeepSeek用量.zip` 解压，在 Scripting 中新建名为 **`DeepSeek用量`** 的脚本，把压缩包根目录的 `script.json`、`index.tsx`、`widget.tsx`、`app_intents.tsx`、`README.md` 与 `src/` 下 6 个文件按原相对路径放入。

> 入口对应关系（官方 `project-and-lifecycle` 说明）：在 Scripting App 内打开脚本并点「运行」，执行的是 `script.json` 中的 `entry`（本项目为 `index.tsx` 设置页入口），点运行即可直接打开设置页；`widget.tsx` 由桌面 / 锁屏小组件宿主加载。`"runInApp": false` 与社区面板类脚本（`index.tsx` 内 `Navigation.present` 打开设置页）的常见配置一致。

### 添加小组件到桌面

长按桌面空白处 → 左上角「+」→ 搜索 **Scripting** → 选择小/中/大号 → 长按小组件点「编辑小组件」→ 脚本选择 **「DeepSeek用量」**。

- 如果你想要完整渐变实色背景（跟随 `widgetBackground` 绘制），请添加 Scripting 的**普通小组件**（非「透明背景 / 模糊背景」），并关闭小组件编辑里的「用图片模拟透明背景」。
- 如果你当前用的就是「模糊背景」或「透明背景」小组件，也**无需删除重加**：v1.2.3 会自动保持外层透明并加内层磨砂托底，文字依然清晰。

### 切换背景风格（约 20 秒）

1. 运行脚本打开设置页，往下找到 **「小组件偏好」→「小组件背景风格」**。
2. 点选 **时段焕彩 / 跟随系统 / 晨雾蓝白 / 蜜桃暖白 / 深海蓝黑** 任一按钮：上方预览立即刷新，桌面小组件收到 `Widget.reloadAll()` 刷新请求。

> 本次改动的组件与属性均先核对过官方文档与声明（未新增任何猜测属性）：`widgetBackground`（`ShapeStyle | DynamicShapeStyle | { style, shape }`，支持 `LinearGradient` 与 `{light, dark}`）、`background`（`{ style, shape }`，圆角 `{ type: "rect", cornerRadius, style: "continuous" }`）、`LinearGradient`（`{ gradient: [{ color, location }], startPoint: {x,y}, endPoint: {x,y} }`）、`Button`（`title` / `buttonStyle: "borderedProminent" | "bordered"` / `disabled` / `action`）、`HStack` / `VStack`（`spacing` / `alignment` / `padding` / `frame` / `children`）、`Text`（`font` / `bold` / `monospacedDigit` / `foregroundStyle` / `lineLimit` / `minScaleFactor`）、`Widget.isTransparentMode` / `isBlurMode` / `isTransparentBackground`（均为 `boolean`）。

## 四、配置凭证（约 2 分钟）

| 方式 | 能看到的数据 | 凭证有效期与维护 |
|---|---|---|
| **网页令牌 userToken（推荐）** | 余额 + 累计消费 + 今日/本月消费 + Token 用量 + 近 7 日续航估算 + 模型 Token 排行 | 平台网页会话令牌，失效（通常数天至数周）后点卡片重新网页登录即可 |
| **userToken + API Key（推荐长期搭配）** | 平时显示全部数据；网页令牌过期时自动用 API Key 刷新余额 | 令牌过期不会丢余额，更新令牌后恢复完整用量 |
| **仅 API Key（`sk-...`）** | 官方公开余额（总余额、充值余额、赠金余额） | 长期有效；官方余额接口不含用量，Token 显示 `--`、续航显示 `--`（不伪造 0 或 Infinity） |

### 推荐操作：一键网页登录获取

1. 在 Scripting 列表中点「DeepSeek用量」直接运行（执行 `entry` 即 `index.tsx` 设置页入口）；若已添加桌面小组件，也可点击小组件卡片打开设置页。
2. 点 **「打开 DeepSeek 官方页一键登录获取」**，在弹出的网页里登录 DeepSeek 开放平台。
3. 页面自动检测 `localStorage.userToken` 并直连官方接口验证，通过后自动关闭网页窗口、写入钥匙串并刷新数据。
4. 也可在「方式二：手动粘贴 `userToken`」中粘贴：电脑浏览器登录 `platform.deepseek.com` → `F12` → Application（应用）→ Local Storage → 复制 `userToken` 的值粘贴保存。支持带引号或包装的值。

## 五、接口、统计与续航估算口径

### 1. 官方公开 API（API Key 模式）
- `GET https://api.deepseek.com/user/balance`
- 请求头：`Authorization: Bearer <sk-...>`（[官方文档](https://api-docs.deepseek.com/zh-cn/api/get-user-balance/)）
- 返回：`is_available` 与 `balance_infos[{ currency, total_balance, granted_balance, topped_up_balance }]`，不返回消费用量。

### 2. 平台后台接口（userToken 模式，与 DeepSeek 官网页面同源，非公开文档 API）
- 固定请求 `https://platform.deepseek.com`（每次全量刷新仍为 **3 个请求**，计算续航与 Token 排行**不增加额外请求次数**）：
  - `GET /api/v0/users/get_user_summary` → `normal_wallets`、`bonus_wallets`、`total_costs`、`token_estimation`
  - `GET /api/v0/usage/by_api_key/cost?start=<s>&end=<e>&tz=28800` → 时间桶消费 `cost`（总消费金额汇总 `series + function_series`）
  - `GET /api/v0/usage/by_api_key/amount?start=<s>&end=<e>&tz=28800` → 时间桶 `PROMPT_CACHE_HIT_TOKEN`、`PROMPT_CACHE_MISS_TOKEN`、`RESPONSE_TOKEN`、`REQUEST`（Token 只累加 `series`）
- 查询区间取 `start = min(monthStart, todayStart - 7×86400)`、`end = todayEnd = todayStart + 86400`（排他），`tz = 28800`。解析时**今日与本月严格按时间戳过滤**，区间向月初之前拉宽也不会把上月尾日数据算进本月（已通过跨月边界测试验证）。
- 外层信封要求 HTTP 200 且 `code === 0`、`data.biz_code === 0`、`data.biz_data` 为非空对象；`40001/40002/40003` 或 HTTP 401/403 判为网页令牌失效。

### 3. Token、缓存命中率与续航计算规则
- **Token 口径**：`PROMPT_CACHE_HIT_TOKEN + PROMPT_CACHE_MISS_TOKEN + RESPONSE_TOKEN`（与官网用量页一致）。
- **缓存命中率**：`HIT / (HIT + MISS)`；输入 Token 总量为 0 或未获取时返回 `null` 显示 `--`（不伪造 `0%`）。
- **近 7 日均耗（主口径 `last7d`）**：窗口为**昨天 00:00 往前推 7 个完整自然日** `[todayStart - 7×86400, todayStart)`。**刻意不含今天未过完部分**，避免早上查询时把几小时消耗除以 7 导致日均消耗偏低、高估可用天数。日均消费 = 近 7 日总消费 ÷ 7，可支撑天数 = 可用总余额 ÷ 日均消费。
- **本月日均参考（`monthAvg`）**：近 7 个完整日消费为 0 但本月早些时候有消费时（或近 7 日明细未取到而本月金额有效时），用本月总消费 ÷ 本月已流逝天数（分母至少 1 天，防月初放大）。
- **无消耗 / 纯余额 / 查询失败保护**：近 7 日与本月都为 0 显示 `--`（绝不显示 Infinity）；纯余额模式显示 `--`（余额 ≤0 显示 `0 天`）。续航是**历史消费速率的估算参考**，实际可用天数会随未来用量和价格变化；官网用量统计也可能有约 5 分钟延迟。

### 4. 金额格式化与多币种隔离
- `0` 显示 `¥0.00`；`0 < v < 0.01` 显示 `<¥0.01`；千分位两位小数。
- 不同币种（CNY / USD）独立汇总，**绝不跨币种相加**；主币种优先 CNY。

## 六、刷新、隐私与安全

- 小组件右上角刷新按钮通过 `AppIntent`（`DeepSeekUsageRefreshIntent`）直接拉数后 `Widget.reloadAll()`，不打开 App；所有 `<Link>` 内不含 `<Button>`，预览模式（`interactive=false`）整棵树零 `Link` / `Button`。
- `widget.tsx` 使用 `reloadPolicy.after` 请求后续刷新（默认 1 小时，可改 30 分钟 / 2 小时 / 3 小时），实际触发由 iOS WidgetKit 统一调度。
- 网络超时或故障时保留上一次成功快照并标注「快照」，不把旧快照覆盖为空。
- 请求只发往 `https://platform.deepseek.com`（仅网页令牌）和 `https://api.deepseek.com`（仅 `sk-` Key），永不交叉携带，不支持自定义中转域名。
- 凭证存于 iOS 钥匙串（`synchronizable: false`、`first_unlock_this_device`），且**在线验证通过后才写入**；非敏感快照与偏好存脚本私有 `Storage`；清除需弹窗二次确认。

## 七、目录结构（共 11 个打包文件）

```
DeepSeek用量/
├── script.json          # 脚本元信息（version 1.2.3）
├── README.md            # 使用与口径说明（本文件）
├── index.tsx            # App 内设置、小鲸鱼多尺寸预览、背景风格选择、一键登录与手动绑定页
├── widget.tsx           # 桌面 / 锁屏小组件入口（读取 prefs.bgTheme 传给视图）
├── app_intents.tsx      # 小组件刷新按钮 App Intent
└── src/
    ├── model.ts         # 纯 TS 模型：解析、多币种隔离、Token/续航/命中率与小鲸鱼口头禅气泡
    ├── store.ts         # Keychain 凭证与 Storage 快照/偏好封装（含 bgTheme 校验与默认值迁移）
    ├── deepseek.ts      # 官方接口请求、区间合并、双凭证降级与快照保护
    ├── webLogin.ts      # WebViewController 内嵌登录与自动令牌提取
    ├── widgetView.tsx   # 鲸鱼小站各尺寸纯展示视图（零 hooks，官方色板协调配色）
    └── whaleArt.ts      # 小鲸鱼（深水小鲸鱼）圆徽章头像与立绘 PNG Base64、UIImage 缓存与 SVG 兜底
```

## 八、已完成验证与待真机确认项（v1.2.3）

- **严格 TypeScript 诊断（本地按官方文档逐字类型构建无索引签名 `.d.ts`，TS 6.0.3 编译器 API `getPreEmitDiagnostics`，`strict: true`）**：全项目 9 个 `.ts`/`.tsx` 文件 **0 Error、0 Warning、0 全部诊断**（过程中检查曾抓到一处 `let surface` 未显式标注 `ShapeStyle` 被 widen 成 `string` 的 TS2345，已改为显式 `let surface: ShapeStyle` 后复跑归零），9 个源文件 `as any` 计数为 **0**。正向契约示例 0 错 0 警；11 个反例（含 `string` widen 颜色）**全部被真实 TS 错误拒绝**。
- **真实执行入口与交互验证（本地 Node + 官方 API 语义运行时与渲染守卫）**：把真实项目 `.ts/.tsx` 编译为 CommonJS 后直接执行 `index.tsx`、`widget.tsx`、`app_intents.tsx`，**23 个场景、210 项断言全部通过**——在 v1.2.2 原有白屏/设置全流程/深链只刷一次/冷启动断网/5 种尺寸/Intent/插画校验之上，新增验证：①设置页 5 个背景风格按钮均存在、点击 `蜜桃暖白` / `深海蓝黑` 后写入 `ds.prefs.v1` 对应 `bgTheme`、触发 `Widget.reloadAll()` 且顶部预览子树立即重渲染出对应渐变（`#FFE3EC` / `#0B152B`）；②`day`/`auto`/`light`/`warm`/`dark` 五种风格在中号与大号 `widget.tsx` 中均产出合法渐变 `widgetBackground` 与数字内容、0 运行时错误；③`widgetIsBlurMode` / `widgetIsTransparentBackground` / `widgetIsTransparentMode` 三种系统底层模式下各跑 5 种风格：根视图 `widgetBackground` 与 `background` 均为 `undefined`（外层严格透明），内部第一级磨砂托底卡存在且有 `background`，`light` 风格下 0 个纯白文字节点；④`resolveDayPhase` 10 个小时边界（0/5/6/10/11/16/17/19/20/23 点）与 `buildTheme` 黄昏/夜晚/暖色模糊托底色板纯函数结果全部精确匹配；⑤渲染守卫对新增的 3 种畸形渐变（少于 2 个色标、非法色标颜色、错误 `startPoint` 类型）全部拦截抛错（渲染守卫累计拦截 12 种坏写法）。预览海报由捕获的真实组件树直接绘制（渐变按 `LinearGradient` 绘制；海报中模糊/透明对比组底下的红绿黄色团为模拟壁纸示意，组件布局与文字来自真实运行树），并已目检气泡对齐与卡片间距正常。
- **旧版背景问题对照复现**：从更新前尚未覆盖的交付 `DeepSeek用量.zip` 中提取并核实 `script.json` 的 `version === "1.2.2"`，编译后在 `isBlurMode` 与 `isTransparentBackground` 为 `true` 的环境下真实执行旧 `widget.tsx`，捕获其根视图 `widgetBackground === undefined`、文字直接用浅色/白色与 `#D9820B` 橙色浮在底图上的组件树，用于同壁纸前后对比图左侧「修复前」列。
- **旧版对照复现（同运行时跑 SHA-256 还原的旧 v1.2.1）**：旧 `index.tsx` 挂载即因 `LabeledContent` `label` 类型错误失败并执行 `Script.exit()` 退出（对应整页空白退出）；旧 `systemLarge` `widget.tsx` 在 `Bar` 的 `shape:{type:"capsule"}` 处挂载抛错，且因 `presentOnce` 提前置 `hasPresented=true` 导致兜底被跳过，最终成功 present 数为 **0**（对应桌面空白组件）。
- **验证层级诚实说明**：上述类型检查与运行验证在云端 Linux（无 iPhone 连接环境）完成，`get_typescript_diagnostics` / `scripting_reference` / `preview_ui` 与 `scripting-ts` 属于 iPhone App 内置会话/终端工具，本机未伪称已在真机执行。本地通过官方 API 语义运行时挂载并捕获了真实 `VirtualNode` 树并渲染成图确认非空白。
- **需在 iPhone 真机确认**：同名覆盖导入后点「运行」设置页与「小组件背景风格」按钮切换；桌面上当前这枚小组件（若处于模糊/透明/模拟透明模式）磨砂托底的实际观感；渐变背景在 iOS 小组件与系统染色（tinted）模式下的表现；内嵌 `WebViewController` 登录；扩展读取钥匙串与 WidgetKit 实际刷新调度。
