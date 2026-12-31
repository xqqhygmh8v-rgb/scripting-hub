# 云听

基于社区脚本 Scripting MeloX 修改：界面与功能保持原样，播放/下载来源改为解析接口（Meting 网易云 + GD 聚合接口），无需登录账号。

## 目录结构（分层）

按仓库样板（fangpiw-music）做成比例收敛：已有目录保留原路径并归类，
不搬家、不删文件；新增 `app/` 调度门面、`domain/` 纯类型、
`platform/` 原生访问。UI 只负责 UI，调度只负责调度，服务只做能力。

```text
index.tsx                 入口：启动、呈现、后台最小化/退出（保持精简）
app/                      调度层门面，页面只能通过这里碰服务
  player.ts               播放单例、播放状态 Provider、播放模式
  catalog.ts              在线目录（neteaseAPI）与账号/登录流程
  library.ts              本地库：database、收藏、曲目动作、首页槽位、私人 FM
  system.ts               设置、文件、auth 存储、锁屏歌词、bootstrap
page/                     UI（遗留路径）：页面与组件，只渲染 + 回报意图
widget/、widget.tsx       UI（遗留路径）：桌面小组件
widget_actions.tsx        platform/app（遗留）：小组件意图动作
live_activity.tsx         platform（遗留）：Live Activity 界面定义
app_intents.tsx           platform/app（遗留）：App Intents 入口
home_screen_default_ui.tsx  UI（遗留）：主屏幕默认界面
class/                    services/domain（遗留路径）
  player.ts               播放器门面：组装具体类 + 单例（保持精简）
  player/                 播放器实现按职责拆分（见下）
  netease/                网易云 API/登录/歌词/加密（services）
  database.ts 等          数据库、下载、文件、收藏、设置、会话（services）
  models.ts、format.ts    数据模型与纯函数（domain）
  theme.ts                视觉常量（ui）
domain/
  playback.ts             PlayMode / PlayerState 纯类型，无依赖
platform/
  runtime.ts              Scripting 运行时身份（跨入口租约区分）
tests/
  architecture.test.cjs   架构守卫测试（npm test）
```

### 播放器拆分（class/player/）

原 `class/player.ts` 1762 行是全脚本最大的堆积点。播放器是一个强耦合
单例（队列、租约、会话、歌词、锁屏信息共享同一份状态），因此按职责
拆成继承链而不是互相调用的独立对象：运行时仍是一个对象、同一份字段、
同一套公开 API，逐段迁移不改语义。

```text
base.ts         核心状态、事件总线、进度时钟、状态机
lease.ts        跨运行时播放租约（主屏/脚本/小组件谁能出声）
session.ts      持久化会话同步（队列/当前曲/模式/进度）
queue.ts        队列、播放模式、随机历史规则
lyrics.ts       歌词加载（官方优先、AMLL 升级）
now-playing.ts  锁屏/控制中心信息、远程命令、小组件快照
playback.ts     音源解析与播放启动、失败处理、听歌上报
transport.ts    初始化（AVPlayer/音频会话）与播放控制
types.ts        事件类型、共享存储 key（值不可改名）、错误文案
```

字段与内部方法是 `protected`（层间协作），不是公开 API；外部代码只用
`class/player.ts` 导出的 `player` 单例与类型。

### 依赖规则

- `index → app / page`；`page → app`（服务）+ 纯 domain/theme 例外（见下）
- `app → class（services）`；`class` 不反向导入 `page` / `widget`
- `domain` 不依赖任何层；`platform` 只碰 Scripting 原生对象
- 页面禁止直连 database、netease api/auth、favorites、settings、
  player 等有状态服务，一律走 `app/` 门面

### 遗留例外（诚实清单）

- 页面仍直连的纯模块：`class/theme`、`class/models`、`class/format`、
  `class/netease/types`、`class/netease/lyrics`（`currentLyricIndex`
  纯函数）。它们无状态、无副作用，归 domain/ui，不必绕门面。
- 页面内部仍持有自己的加载状态与流程（未逐页抽 controller）：这是
  本次最小侵入的取舍，后续可按页把流程迁到 `app/` 下的 controller。
- 超过 400 行的遗留文件（search 页、歌词画布、netease api 等）在
  架构测试里设了防增长上限，只能变小不能变大；后续拆分优先顺序：
  `page/search`、`page/player/synchronized_lyric_canvas`、
  `class/netease/api`、`page/discover`、`page/home/dashboard`。
- `widget.tsx` 直连 `class/session_store` 读共享会话（小组件进程
  不能走 app 门面组装），`class/lyrics_activity` 直连
  `live_activity`（服务驱动原生界面定义），均保留现状。

## 测试

```sh
npm test
```

架构守卫测试检查：入口与播放器门面保持精简、拆分模块 ≤400 行、
遗留大文件不增长、页面只通过 `app/` 碰服务、domain 纯净、
services/app 不反向导入 UI。以后让 AI 改这个脚本时先跑一遍，
防止它又把代码堆回去。
