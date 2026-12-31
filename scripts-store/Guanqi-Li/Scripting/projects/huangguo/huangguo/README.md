# 黄果短剧

Scripting 脚本，内容来自 huangguoai.com。

- 原生五栏底栏：首页、AI短剧、AI漫剧、排行榜、搜索
- 首页顶部六个标签可点按、左右滑动切换；热门标签单独横向滚动
- 首页包含黄果原创、精选推荐、最近上新、热播短剧、专题推荐
- 列表与搜索自动加载更多
- 封面由两个隐藏解码器后台处理并缓存，未加载时显示整张占位
- 手搓播放器：点播放小窗播放、全屏选集、自动下一集、倍速、重新拉取、投屏
- 无广告、无登录、无最小化按钮

## 架构

按职责分层，模块之间通过稳定约定（props / 回调 / domain 契约）解耦，
不要把所有逻辑堆在一个文件里：

- `index.tsx`：薄入口，只负责全屏呈现 App、启动失败提示与退出。
- `app/`：调度层。页面/tab/详情/分页/搜索状态与流程在
  `use-*-controller.ts` / `use-paged-cards.ts`；`containers/` 把
  控制器接到视图并注入服务；`navigation.ts` 管 push 状态
  （pop 时暂停缓存播放器）；`player-actions.tsx` 管全屏呈现、
  方向锁定与详情页播放流程。
- `ui/`：只渲染 + 回调。`pages/` 是各页面视图，`components/`
  是卡片、chips、状态页与播放器控件。UI 不直接请求数据、不解密、
  不管图片缓存/队列、不管播放器会话；封面通过注入的
  `ImageLoader` 契约加载，播放器通过 `PlayerSessionContract` 契约驱动。
- `services/`：I/O 与会话。`drama-api.ts` 是站点数据门面；
  `site-parse.ts` 解析 HTML；`image-loader.ts` 管封面解密队列、
  并发与内存/磁盘缓存；`player-session.ts` +
  `player-session-effects.ts` 管播放器会话（拉流、回调、轮询、
  倍速、选集）；`player-cache.ts` 管缓存的 AVPlayer 单例。
- `domain/`：纯类型与纯函数（站点数据类型、导航 Push、标签目录、
  格式化、播放器契约），不依赖其他层。
- `platform/`：Scripting 注入的原生全局对象形状与小访问器。

遗留模块保留原路径并按职责归类：`client.ts`（services，fetch +
站点 API）、`aes.ts`（domain，纯 JS AES）、`decryptor.ts`
（services，隐藏 WebView 解密页）、`design.tsx`（ui，设计令牌）、
`images.tsx`（ui，RemoteImage 渲染）、`player.tsx`（ui，全屏
播放器视图）。

依赖方向：`app → ui / services / domain / platform`；
`ui → domain / platform`；`services → domain / platform`；
`domain`、`platform` 不依赖其他层。架构护栏测试在
`tests/architecture.test.cjs`，运行 `npm test`。
