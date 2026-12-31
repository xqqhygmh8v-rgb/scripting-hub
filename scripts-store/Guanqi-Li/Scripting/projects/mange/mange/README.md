# MANGE · Scripting

将原 Android Mange 的漫画阅读流程迁移到 iPhone / iPad 的 Scripting App。入口为 TypeScript TSX，界面使用内嵌 WebView，数据保存在 Scripting Storage。

## 在 Scripting 中导入

在「导入远程脚本」中粘贴本脚本目录地址：

https://github.com/Guanqi-Li/Scripting/tree/main/mange

本目录含 `script.json`，入口为 `index.tsx`。若已有手工创建的旧项目，请先保留它的数据，再导入新版。

导入后运行 MANGE；首次按 Scripting 提示允许网络访问。`web-ui.ts` 已包含默认瓜子漫画源，不需要 npm 或服务器。搜索漫画，点开结果后加入书架或选章节。下次点书架会继续阅读。

导入源接受 GitHub blob 文件链接（常规分支名）及 Raw HTTPS JSON 链接；私有源仓库认证暂不支持。用户数据不会上传到 GitHub，Android 旧版阅读进度不会自动迁移。

## 1.0.13 圆角悬浮阅读操作栏

轻点阅读区域只切换 MANGE 的上下圆角操作栏。两条栏都浮在内容上方，阅读区域尺寸和图片位置保持不变，iOS 状态栏和底部指示条在阅读期间保持隐藏。

## 1.0.12 沉浸式阅读与轻点唤出操作栏

进入阅读器默认全屏隐藏操作栏。轻点阅读区域可同时切换 iOS 状态栏和阅读操作栏，在加载章节、图片加载失败或空白处也能唤出「返回书架」和目录等操作。退出脚本与最小化仍可在书架页使用。

## 1.0.11 启动、目录与阅读恢复

首次启动直接显示书架。主页和阅读器共用一个 WebView，阅读过程中保留系统状态栏、退出和最小化入口，阅读页顶部可随时返回书架。详情目录和阅读目录会高亮并滚动到当前章节。章节和图片加载失败会显示原因和重试按钮。

## 1.0.10 阅读布局

阅读状态直接返回全屏内容，不再嵌在主界面的 NavigationStack 中；WebView 与阅读容器同时忽略安全区，隐藏状态栏与系统覆盖层。逐页模式使用至少一屏高的容器居中短图，超过一屏的长图按实际高度展开并可纵向滚动；连续模式不增加图片间距。

## 1.0.9 显式回调通道

网页用请求编号登记等待项，原生通过 evaluateJavaScript 调用 __mangeReply 回传结果。postMessage 的返回值只作为发送确认，不再作为业务结果。并发请求按编号匹配；失败、超时和迟到回调都会清理对应等待项。

## 1.0.8 桥接结果校验

原生消息处理器明确返回 JSON 字符串，网页端解码并校验结果信封，不再默默把缺少 value 或 html 当成空网页。原生网络层在传递前检查真实内容与字节数，错误区分解码失败、真正空响应和通信字段缺失。

## 1.0.7 搜索迁移修正

请求 User-Agent 与 Android 原项目保持一致；网页按原始字节读取并以 UTF-8 解码，再交给 DOMParser。瓜子源增加 JSON-LD 结果和语义链接回退，按 URL 去重。没有解析到结果时显示网页标题和可展开诊断，区分收到的页面与预期搜索页。已用当前实际返回页面验证普通 CSS 和移除卡片 class 后的结构化解析路径，均返回 2 项；Scripting 真机请求返回内容尚待确认。

## 1.0.5 顶部工具栏底色

通过 EnvironmentValuesReader 读取实际明暗模式，将相同的明确色值传给导航栈、承载工具栏的内容视图、WebView 和网页。工具栏背景修饰符同时应用在实际提供按钮的内容视图上。网页跟随宿主主题，不再独立推断明暗模式。

## 1.0.4 统一底色

导航栏明确使用 systemGroupedBackground，并固定显示该背景；原生容器、WebView 和网页主体同步使用系统分组底色。浅色为 #f2f2f7，深色为黑色；阅读区保持黑色。

## 1.0.3 窗口控制与 iOS 样式

参照 JM 使用原生 NavigationStack 工具栏：左侧退出，右侧最小化；最小化调用 Script.minimize，保留运行实例。主界面使用系统导航栏与 SF Symbols，网页内容调整为系统分组底色、蓝色主操作、胶囊控件、圆角列表，跟随系统明暗模式。阅读时隐藏原生导航栏，返回主界面后恢复退出与最小化按钮。最小化按钮仅在宿主支持时显示，失败显示提示。

## 1.0.2 启动流程修复

使用显式 async main 入口；先展示原生界面，再在挂载后加载 WebView。增加启动完成握手、超时提示、错误文字和重试入口，避免失败时只显示白屏。手机端实际原因需结合报错进一步确认。

## 1.0.1 导入修复

补齐 Scripting `script.json` 元数据，生成与参考脚本相同根目录结构的专用 ZIP；原生宿主的 Storage 和 Script 使用全局 API，fetch 使用 Scripting 导出。此前仅改仓库可见性不足以修复缺失元数据造成的导入问题。

## 功能

- 顶部仅 MANGE，搜索框回车搜索，当前源和导入源在下一行。
- 搜索名称和封面、漫画详情、章节目录、加入书架。
- 本地保存章节、图片页码和页内比例；书架点击续读。
- 全屏阅读，轻点阅读区域显示或隐藏操作栏，可返回书架、切换章节、打开目录或切换阅读模式。
- 目录突出当前章并定位；上下滚动接下一章，左右模式滑动切换图片，长图可上下滚动。
- 图片 1–4 倍双指缩放、放大后拖动、双击切换原始与 2 倍。
- 书架长按确认删除；源通过删除按钮确认移除，保留至少一个源。
- 图片直接加载失败时通过 Scripting 请求携带章节 Referer 重试；单图限制 25 MB。

## 开发

按职责分层（与 fangpiw-music 样板一致）：UI 只负责 UI，调度只负责调度，
模块之间通过明确的 props / 回调 / 返回值约定通信。

原生侧（Scripting 宿主）：

```text
index.tsx                 入口：只负责打开 App、兜底报错、退出
app/
  App.tsx                 组装：把调度层接到 UI
  use-mange-controller.ts 调度层：启动握手/超时、界面状态、重试、主题同步、退出/最小化
ui/
  HostView.tsx            原生界面：导航栈、工具栏、WebView、启动状态
  StartupErrorView.tsx    启动失败兜底界面
services/
  host-bridge.ts          桥接操作执行：Storage、网络、网页/图片下载
  webview-host.ts         WebView 控制器、消息处理器注册、主题注入、回复派发
domain/types.ts           桥接消息与界面状态类型（纯类型）
platform/runtime.ts       Scripting 注入的原生对象类型
web-ui.ts                     生成文件：shell.html + Web 代码内嵌后的 HTML
```

Web 侧（WebView 内执行，共享一个全局作用域）：

```text
shell.html                布局与样式
web/bridge.js             原生桥：请求编号、回复、超时
web/dom.js                DOM 小工具
web/state.js              共享状态、保存队列、URL/源查找
web/source.js             源文档解析、校验、导入
web/home.js               书架、卡片、搜索
web/detail.js             漫画详情、章节目录、章节图片解析
web/reader.js             阅读流程、分页、进度、目录
web/gestures.js           轻点/双击缩放/双指手势
web/bootstrap.js          事件绑定与启动握手
app.ts                    Web 源文件清单（说明文件，不执行）
```

依赖方向（单向）：`index → app → ui / services`，`services → domain / platform`，
`ui → domain`（类型）；UI 不直接发请求、不读写存储。Web 侧文件由
`tools/build.py` 按 `app.ts` 清单顺序拼接，顺序即执行顺序，不要随意调换。

修改后运行：

```sh
python tools/build.py   # 重新生成 web-ui.ts 与 dist/MANGE.zip（dist 不提交）
python tools/verify.py  # 校验元数据、ZIP 内容、模块依赖与生成一致性
npm test                # 架构守卫：分层规则、入口精简、Web 拼接顺序
```

构建不需要网络。ZIP 包含全部原生运行时文件（入口、`web-ui.ts` 与
app/ui/services/domain/platform 模块，保留相对路径）。
支持原 Android 项目的静态 HTML JSON 源字段（`search`、`detail`、`reader`），使用标准 CSS 选择器；属性值含斜线时必须加引号。源 JSON 不执行代码。

## 验证与限制

使用原项目的网页样本在独立无头浏览器中验证：搜索结果 2 项、目录 812 章、章节图片 18 张、书架加入、目录打开、模式切换、页码保存及重进续读、拼接下一章与跨章进度。测试替换了网络和 Scripting 原生桥，不代表网站当前可访问或 iOS 已验证。

尚未在 iPhone/iPad 的 Scripting 中实测：原生状态栏变化、网络授权、图片 Referer 回退、双指缩放。网站结构变化、登录、验证码、动态 JavaScript 加密图片和分页目录需要进一步适配。当前没有 Android 版本的 200 MB 磁盘图片缓存；图片缓存由 WebKit 管理。连续阅读的图片节点会随章节增加，长时间阅读可从目录重新进入当前章释放旧节点。

接口依据：
- [Scripting WebViewController](https://scriptingapp.github.io/guide/Device%20Capabilities/WebViewController)
- [Scripting Storage](https://scriptingapp.github.io/guide/Utilities/Storage)
- [状态栏与系统覆盖层](https://scriptingapp.github.io/guide/View%20Modifiers/Status%20Bar%20%26%20System%20Overlays)
