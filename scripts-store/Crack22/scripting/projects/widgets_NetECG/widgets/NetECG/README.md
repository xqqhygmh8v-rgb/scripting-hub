# NetECG 0.1.2

**手机流量「心电图」组件** — 用 ICU 监护仪看实时网速：每次采样是一个心跳，
**上跳（绿）= 下载 / 下行，下跳（琥珀）= 上传 / 上行**；速度越高，心跳越猛；没流量时是贴着中线的微小基线波。

- 主脚本页：实时双导联心电图 + 大号上下行读数 + 峰值 / 累计 + 数据源诊断
- 主屏幕组件：小 / 中 / 大 三种尺寸，读最新快照画 ECG
- 锁屏实时活动（可选）：锁屏 / 灵动岛显示上下行速度 + 10 秒方块迷你心电图（每秒 `activity.update`）
- Loon 联动（可选）：附带 Loon 插件，把 Loon 的运行模式 / 策略组 / 选中节点上报进来，并在网速超过阈值时发通知
- 演示模式：不读系统网卡，用合成流量预览波形与实时活动（始终带 `DEMO` 标记）

> 预览图见附件 `netecg-preview.png`（**效果示意 · 示例数据，非真机截图**）

## 在 Mac 上用（Scripting for Mac）

同一份 zip 可以直接导入 **Scripting for Mac**（`Device.systemName === "macOS"`）：

- **数据源（多级回退）**：内置 Python `ctypes getifaddrs` → `sysctl NET_RT_IFLIST2` → Python 里 `subprocess netstat -ibn` → JS `Shell.run("netstat -ibn")`。Mac 上 `platform.system()` 正常是 `Darwin`，`getifaddrs` 直接可用；「测试数据源」会显示 `via=getifaddrs / sysctl / netstat`。
- **界面**：Mac 窗口宽度不固定，主页面固定 390pt 居中列（卡片 / Canvas 不会被拉满整屏）；自动隐藏 iOS 专属的「后台保持 / 锁屏实时活动」开关；桌面组件大小跟随 Scripting Mac 小组件尺寸。
- **不需要后台保活**：Mac 不会像 iOS 那样挂起 App，保持 NetECG 脚本窗口打开（或最小化）就一直采样；关闭窗口 / 退出脚本后停止。
- **实时活动**：macOS 没有 ActivityKit，`live_activity.tsx` 的注册做了 try/catch 保护，Mac 上不会因为 LiveActivity 报错。
- **Loon for Mac**：和 iOS 用同一个 Loon 插件（`loon-netecg/NetECG.plugin`，或脚本 `netecg-bridge.js`），本地桥接仍是 `127.0.0.1:18960`；NetECG 窗口保持打开即可看到「Loon 在线 · 分流 · 策略节点」，在页面上选策略组同样跟着变。若你的 Loon for Mac 版本不支持插件导入，可在配置的 `[Script]` 里加一行：`cron "*/15 * * * * *" script-path=<netecg-bridge.js 的本地路径或 URL>, argument="port=18960&threshold=0&script_name=NetECG", tag=NetECG 状态上报, timeout=8, enable=true`。
- **桌面组件**：Scripting Mac 的小组件读同一份 Storage 快照（小/中/大三种尺寸）；组件仍是快照（系统节流刷新），实时波形看 NetECG 窗口。

**0.1.1 修复**：iOS 上 Python 的 `platform.system()` 会返回 `"iOS"` 而不是 `"Darwin"`，旧版据此走 Linux 布局分支 → `getifaddrs` 匹配不到 AF_LINK，页面显示「未发现网卡 / 0 B/s」。现在改为**同时探测 Darwin / Linux 两种 sockaddr 布局**，并新增 `sysctl NET_RT_IFLIST2`（`if_data64`）回退；读不到计数时会直接给出详细报错。另新增 **Loon 策略组自由选择**。

## 文件结构

```
NetECG/
├── script.json        组件元数据
├── index.tsx          主脚本页面（开始/停止监测、数据源、Loon 联动、说明）
├── widget.tsx         主屏幕组件（small / medium / large）
├── live_activity.tsx  锁屏 / 灵动岛实时活动 UI
├── lib/
│   ├── types.ts       类型 / 偏好 / Storage 键
│   ├── format.ts      速度 / 流量 / 时间格式化
│   ├── traffic.ts     getifaddrs 计数器采样（Python ctypes）+ 速率计算
│   ├── engine.ts      采样引擎（可注入采样器与定时器）
│   ├── ecg.ts         流量心电图波形引擎（每次采样 = 一拍 P-QRS-T）
│   ├── theme.ts       深 / 浅两套配色
│   ├── render.ts      Canvas 双导联绘制
│   ├── live.ts        实时活动状态构造（方块迷你柱线）
│   ├── store.ts       Storage 读写 / 快照校验
│   └── bridge.ts      Loon 本地桥接（HttpServer）
├── loon/
│   ├── NetECG.plugin        Loon 插件（cron 每 15 秒 + network-changed）
│   └── netecg-bridge.js     Loon 桥接脚本（上报全部策略组；按页面选择回传 focusGroup/focusSelected）
└── README.md
```

## 安装

1. 把这个 zip（`NetECG-0.1.0.zip`）导入 Scripting App（或从脚本市场 / GitHub 一键导入）。
2. 打开 NetECG 脚本 → 点 **开始监测**。第一次会调用 Scripting 内置 Python 读一次网卡计数（无需额外授权）。
3. 长按主屏幕 → 添加 Scripting 小组件 → 编辑 → 选 **NetECG** → 选小 / 中 / 大号。
4. （可选）锁屏显示：在本页打开「锁屏实时活动」，再点「开始监测」。系统设置 → Scripting → 实时活动 需要打开。
5. （可选）Loon 联动：把 `loon/NetECG.plugin` 导入 Loon 并启用，本页保持打开即可。

## 数据从哪来？（重要）

Scripting 的 `Device.networkInterfaces()` 只给 IP 地址，**没有流量计数**。
整机流量来自 iOS 的 `getifaddrs()`：`AF_LINK` 网卡的 `ifa_data → struct if_data` 里的
`ifi_ibytes`（接收字节）和 `ifi_obytes`（发送字节）。

- Scripting 没有把 `getifaddrs` 直接暴露给 JS，所以本脚本用 Scripting 内置的 **Python（ctypes）** 读：
  `pkg/lib/traffic.ts` 里的 `PY_SAMPLE_CODE`。
- 读的是**整机所有 App** 的网卡累计字节（不是只有 Scripting），不需要 VPN、越狱或特殊权限。
- 计数器是 32 位，约 4GB 回绕一次；`wrapDelta()` 处理回绕，也把异常「归零」当成重置丢弃。
- 每次采样把前后两帧做差 ÷ 时间 = 速度（B/s）。支持 0.5 / 1 / 2 秒采样间隔；App 被挂起超过 60 秒时下一帧只重建基线，避免把平均值当网速。
- 网卡筛选：「自动」= `en* / pdp_ip* / eth* / wlan* / rmnet*`（排除 lo / utun / awdl / llw / anpi / ap / bridge，避免 VPN 隧道重复计数）；也可选 Wi‑Fi、蜂窝、全部。
- 链路类型（Wi‑Fi / 蜂窝）优先按哪类网卡真的在收发判断；没流量时用 `Device.networkInterfaces()` 的地址兜底。

> 如果真机上「测试数据源」报错或读到 0 个网卡：把报错文本和「发现网卡」列表发给开发者即可定位。

## 波形规则

- **每次采样 = 一拍**，所以 1 秒采样时正好是 60 bpm 的「心律」。
- 振幅按速度取对数映射（1KB/s 以下几乎贴地，达到参考峰值时满幅）；参考峰值 = `max(本次峰值, 窗口最大值) × 1.12`，最低 512 KB/s。
- 下载波（绿 `#3DFFB0`）向上，上传波（琥珀 `#FFB84D`）向下镜像；最新一拍带荧光，右缘有扫描头。
- 窗口：主页面 16 拍，组件小号 10 / 中号 18 / 大号 26 拍（按快照时间截取，不足左补空白拍）。
- 空数据时画中线并显示「打开 NetECG 脚本开始监测」。

## 三种显示形态

| 形态 | 刷新方式 | 说明 |
|---|---|---|
| **主脚本页面** | 每 0.5 / 1 / 2 秒（随采样） | 真正的实时：大波形 + 大读数 + 峰值/累计 + 数据源诊断 + 全部设置 |
| **主屏幕组件** | 读 Storage 快照；主页面监测时最多每 30 秒请求 `Widget.reloadAll()` | WidgetKit 会节流，桌面组件**不是逐秒实时**；过期会显示 `○ STALE / 无更新 · x 分钟前`，停止后显示 `○ PAUSED` |
| **锁屏实时活动** | 每次采样 `activity.update()`（约 1 秒） | 需要打开「锁屏实时活动」+ 开始监测（会同时开启静音音频保活）；灵动岛紧凑区显示 `↓/↑` 数值，展开/锁屏显示速度 + 10 秒方块迷你心电图 |

三尺寸组件内容：

- **小号 155×155**：`NET ECG` + 状态、大号 `↓ 速度`、双导联 ECG、`↑ 速度` + 时间、底部链路 / 数据过期提示
- **中号 329×155**：顶栏（标题 / 状态 / 链路）、左侧下载 + 上传读数、右侧 18 拍 ECG、底部峰值 · 累计 · 更新时间
- **大号 329×345**：监护仪整屏 —— 大号读数、26 拍大 ECG、峰值下载 / 峰值上传 / 本次累计、Loon 在线状态与策略节点、窗口 / 采样信息

## 设置项

| 设置 | 说明 |
|---|---|
| 网卡 | 自动 / Wi‑Fi / 蜂窝 / 全部 |
| 采样间隔 | 0.5 秒 / 1 秒 / 2 秒 |
| 演示模式 | 合成流量（和预览图同源），不调用 Python；所有显示带 `DEMO` |
| 后台保持 | `BackgroundKeeper.keepAlive()` 静音音频保活，锁屏 / 切后台后继续采样（略耗电；iOS 仍可能中断） |
| 锁屏实时活动 | 见上；需 iOS 16.2+ 且系统允许 Scripting 实时活动 |
| Loon 本地桥接 | 127.0.0.1 上的 HttpServer（默认端口 18960），只在 NetECG 主页面打开期间存在 |
| 桥接端口 | 改端口后 Loon 插件 `[Argument]` 的 `port` 要同步改 |
| Loon 显示策略组 | 「自动」或点选 / 手填一个策略组（如 全球策略 / 节点选择 / 油管视频）。选择会随桥接回包 `watchGroup` 传给 Loon 脚本，之后按该组回报当前选中项；你在 Loon 里切换节点后 15 秒内这里和大号组件跟着变 |

## Loon 联动（可选）

**Loon 本身不提供系统流量计数**（它的脚本 API 没有流量字段），所以分工是：

- 流量数据 → 始终来自 iOS 网卡计数（getifaddrs），不依赖 Loon；
- Loon 插件 → 每 15 秒把 `running_model` / `final` / 各策略组的选中项 / `$loon` 版本 POST 到 `http://127.0.0.1:<port>/netecg/loon`；
  NetECG 回包带上当前 `speed { down, up, totalDown, totalUp, ... }`，Loon 脚本在超过 `threshold` 时发通知（30 秒内只提醒一次，点通知跳回 Scripting 的 NetECG）。

### 跟着你的选择变化

- 在 NetECG 页面的「02 Loon 联动」里有一排**策略组 chips**（自动 / 全球策略 / 节点选择 / 油管视频 …，来自 Loon 上报的 `all_policy_groups`），也可以手填策略组名。
- 选中的组名会保存到偏好 `loonGroup`，并在 `/netecg/loon` 的回包里作为 `watchGroup` 返回；Loon 脚本把它存到 `$persistentStore`，下一轮就带上 `focusGroup + focusSelected` 上报，**换组后会在同一次上报里立即补发一次**，不用等 15 秒。
- 显示优先级：所选策略组的 `focusSelected` → 该组在 `groups` 里的 `selected` → 「等待 Loon 上报」；「自动」会优先挑 `全球策略 / 节点选择 / Proxy / 代理` 这类主策略组。
- 如果页面「Loon 在线」下显示的节点不对：点「调试信息」把弹窗截图发来（里面是 `getConfig()` 的键名、原始 `all_policy_groups`、`final` 等）。

### 安装

1. 在 Loon 中导入 `loon/NetECG.plugin`，或从 Loon 插件仓库安装：
   `https://raw.githubusercontent.com/Crack22/loon-plugins/main/loon-netecg/NetECG.plugin`
   （web 跳转：`https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2FCrack22%2Floon-plugins%2Fmain%2Floon-netecg%2FNetECG.plugin` ），启用。
2. 打开 NetECG 主页面（「Loon 本地桥接」保持开启），本页会显示「本地桥接 · 127.0.0.1:18960 · 运行中」。
3. 约 15 秒内本页 Loon 卡片会变成「Loon 在线 · 分流 · 节点选择 · 香港 01」；组件大号也会显示。

### 插件参数

| 参数 | 默认 | 说明 |
|---|---|---|
| `port` | 18960 | 必须与 NetECG 页面里的桥接端口一致 |
| `threshold` | 0 | 上下行合计超过该值（KB/s）时通知；0 = 关闭 |
| `script_name` | NetECG | 点通知时跳转的 Scripting 脚本名 |

### 本地接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/netecg/ping` | `{ok, app:"NetECG", v, ts}` |
| POST | `/netecg/loon` | 上报 Loon 状态（JSON），返回当前速度 |
| GET | `/netecg/speed` | 当前速度 / 累计 / 最近采样（调试用，页面里「查看 JSON」） |

排查：如果 Loon 一直不显示在线——① NetECG 页面是否打开 / 桥接是否运行中；② 端口是否一致；③ 在 Loon 日志里看 `NetECG 状态上报` 是否有 timeout（本机回环请求通常走直连）。

## 隐私

- 所有采样、计算、波形都在本机完成；不联网、不上传任何数据。
- 只有 `HttpServer` 监听 `127.0.0.1`（回环），供 Loon 插件访问。
- 偏好和最后快照存在 Scripting 的 `Storage`（键：`netecg.prefs.v1` / `netecg.snapshot.v1` / `netecg.loon.v1`）。

## 已知限制 / 排查

- **组件不是实时**：iOS 限制 WidgetKit 刷新频率。看实时请留在主页面，或开锁屏实时活动。
- **实时活动不显示**：确认系统 设置 → Scripting → 实时活动 已开；确认已点「开始监测」且页面上开了「锁屏实时活动」；模拟器 / 部分机型不支持灵动岛但锁屏仍可显示。
- **锁屏 / 后台停止采样**：iOS 会挂起后台 App；「后台保持」靠静音音频（`BackgroundKeeper`）尽量延长，不保证永久。
- **Python 不可用 / 读到 0 个网卡**：Scripting 的内置 Python 若被关闭/精简，或系统限制 getifaddrs，本页会显示具体错误；点「测试数据源」可看到原始发现列表。
- **演示模式与真实模式混用**：切回真实模式后第一拍会重建基线（速率为 0），从第二拍开始正常。
- **只读 32 位计数**：极高速（> 128MB/采样间隔）时回绕判断可能偏保守，按 0 处理一拍。

## 更新日志

### 0.1.2（macOS 支持）
- 适配 **Scripting for Mac**：主页面固定 390pt 居中列（外层居中），隐藏 iOS 专属的「后台保持 / 锁屏实时活动」开关，标题栏显示 `macOS`。
- 采样新增多条 Mac 回退：Python 内 `subprocess netstat -ibn`、JS `Shell.run("netstat -ibn")`（`parseNetstatOutput`，兼容空地址列 / lo0 等行）；`via` 会显示 `getifaddrs / sysctl / netstat`。
- `LiveActivity.register` 加 try/catch，Mac 上返回 null 不会让脚本崩溃；`startActivity` 对不支持平台给出提示。
- 桌面组件：`widgetBackground` 统一挂到最外层根节点、去掉大号 Canvas 的 `overlay` 描边、环境回调加 try/catch，并加最小错误兜底组件（渲染失败时显示错误文字而不是空白）。

### 0.1.1
- **修复真机读不到网卡计数（0 B/s / 未发现网卡）**：iOS 的 Python 把 `platform.system()` 报成 `"iOS"`，旧代码据此走 Linux 分支；现在 `getifaddrs` 不依赖平台名，逐条探测 Darwin（`sa_family` 偏移 1 = AF_LINK 18，`if_data` 40/44）与 Linux 布局。
- 新增 `sysctl NET_RT_IFLIST2`（`RTM_IFINFO2` / `if_data64`，64 位计数）回退；解析不再把 64 位计数截断成 32 位，`wrapDelta` 兼容 64 位。
- 读不到计数时明确报错并在「测试数据源」显示 `via / hits / 发现的网卡 / sysctl 错误`，不再静默显示 0 B/s；选中的网卡类型没有匹配项时显示「无匹配网卡」。
- **Loon 策略组自由选择**：页面里点选或手填要显示的策略组，桥接回包 `watchGroup` → Loon 脚本立刻按该组补报并持久化；之后每 15 秒上报全部策略组 + 所选组的 `focusSelected`，切换节点后页面和大号组件跟着变；「自动」优先 全球策略 / 节点选择。
- Loon 脚本策略组发现更稳（数组 / 对象 / 常见别名字段），并附带 `debug`（键名、原始策略组）供页面「调试信息」查看。

### 0.1.0
- 首个版本：getifaddrs 实时采样、双导联流量 ECG、三尺寸组件、主页面 ICU 控制台、锁屏实时活动、Loon 本地桥接 + 插件 + 高速提醒、演示模式。
