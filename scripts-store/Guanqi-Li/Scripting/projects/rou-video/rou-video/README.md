# 肉视频

rou.video 的 Scripting 预览脚本，原生界面复刻站点布局。

- 底部原生五栏：首页、视频、剧集、分类、搜索；左上角退出
- 首页板块全留，「更多」进全部列表，滚动自动加载更多
- 分类照原站探索分类一页：主分类六个（自拍流出、国产AV、探花、日本、麻豆传媒、OnlyFans，照片底图）、分类精选、题材/属性、按主分类找片商（子分类全量，带搜索筛选）
- 剧集选集播放；搜索无历史，带热门搜索与本周热门
- 无广告、无登录；图片每次直接拉取，不保存在本地；播放走本地代理解包后用原生播放器，不自动播放

数据来自站点 SSR 页面解析；播放清单/分片为 PNG 包裹，脚本内本地 HTTP
代理解包后交给 AVPlayer。

## 目录结构（按职责拆分）

按仓库样板 fangpiw-music 分层：UI 只负责 UI，调度只负责调度，
模块之间通过 props / 回调 / 返回值约定通信。

```text
index.tsx                 入口：只负责打开 App、报错、退出
app/
  App.tsx                 组装：原生五栏
  navigation.ts           推入页面状态；pop 时暂停缓存播放器
  player-actions.tsx      全屏呈现流程、投屏调度
  use-paged-list.ts       分页状态机（首载/追加去重/失败重试）
  use-player-session.ts   每详情页一个播放会话（ref 持有）
  containers/             页面容器：状态、加载、流程，接 UI 视图
ui/
  pages/                  首页/分类/搜索/详情/列表壳/栏壳：只渲染 + 回报意图
  components/             卡片、chip、菜单、轮播、分页列表视图等
  components/player/      内嵌/全屏播放器视图、手势层、选集面板、进度行
  theme.ts / animation.ts 颜色常量、动画助手
services/
  site-api.ts             站点数据门面（URL 拼装 + 调用 core 解析）
  player-session.ts       会话核心：接管缓存播放器、拉流/释放、切集
  player-controls.ts      PlayerSession：回调、播放意图、seek/倍速/轮询
  player-cache.ts         全局缓存播放器（暂停保留进度、换片释放）
  player-probe.ts         方向探测（轨道/封面兜底）
  audio-session.ts        播放前音频会话设置
  airplay.ts              投屏面板呈现
domain/
  types.ts                Item/详情/分类等纯数据类型
  player.ts               播放会话契约（UI 只依赖这个接口）
  navigation.ts           推入页面值（Push）
  catalog.ts              分类/排序/状态选项常量
  text.ts                 繁转简、名字匹配（纯函数）
  format.ts               时间格式化、整行截取、错误文案（纯函数）
platform/
  runtime.ts              Scripting 注入的原生对象类型与访问器
core.ts                   遗留 services：抓取 + SSR 解析（site-api 背后）
proxy.ts                  遗留 services：本地 HTTP 代理解包播放流
tests/
  architecture.test.cjs   架构守卫测试
```

依赖方向（单向）：

- `index → app → ui / services`
- `app → domain`，`services → domain / platform`（含遗留 core/proxy）
- `ui → domain / platform`；UI 不直接发请求、不管播放器会话/缓存，
  播放器只通过 `domain/player.ts` 的契约注入
- `domain` 不依赖任何层；遗留 `core.ts`/`proxy.ts` 只被 services 引用

改功能时先想清楚它属于哪一层：改样子 → `ui/`；改流程（什么时候
加载、分页、导航、全屏呈现）→ `app/`；改站点抓取/解析、播放器、
代理 → `services/`（或遗留 core/proxy）；改数据结构与纯规则 →
`domain/`。

## 测试

```sh
npm test
```

架构守卫测试检查：入口精简、无文件堆积（遗留 core/proxy 设防增长
上限）、UI 不导入 services/app、domain 纯净、services 不导入
ui/app、遗留模块只被 services 引用。
