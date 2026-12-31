# 爱漫画 · 1.10.8

Scripting 仓库导入地址：https://github.com/Guanqi-Li/Scripting/tree/main/ai-comic

## 使用

- 全屏打开后先加载分类，按接口返回的顺序显示。自动选中第一项并使用它的 ID 请求第 1 页，切换分类时使用对应的 ID。
- 首页首次请求遇到短暂网络或站点错误时会再试一次。登录失效时，使用「去登录」恢复首页。
- 每页请求 15 本漫画。三列显示封面、标题和作者，保留每本漫画的 `bookID`。
- 点击封面、标题或作者打开详情，按漫画 ID 加载最近更新时间和最新章节。更新时间优先采用作品更新时间，最新话数优先采用完整目录中的最后一话。返回继续浏览原列表。切换分类后再切回时恢复该分类的滚动位置。
- 详情与章节目录同时请求。详情页和阅读器的目录共用缓存，按接口返回的总页数自动加载全部页，等目录完整后一次显示，按页码合并并保留章节 ID。目录重试仅请求缺失页。
- 点击章节或详情的阅读按钮进入全屏阅读，轻点画面可返回、切章或打开目录。打开后优先下载当前页、后两页和前两页，最多同时下载 5 张，然后继续下载剩余图片。手动重试会优先占用下载名额。手动切章时立即中止旧章下载，拿到新章数据后从新章第 1 张开始下载。读到三分之二时把下一章整章排到队尾，滑过末页会追加下一章。
- 在「我的」手动登录。成功后，账号、密码和 token 会保存在当前脚本的本机私有存储中。再次手动登录成功会立即替换原记录。
- 首页加载时不触发登录。有本机 token 时，分类、列表、漫画详情、目录和章节详情都带上它。登录请求只带签名和登录参数。章节接口返回 401 或提示 token 失效时，用已保存的账号和密码登录一次并重试该章节。重试成功后才替换旧 token。
- 每次启动时默认展开「主页 / 历史 / 我的」导航。收起后可点右下角按钮再次展开。切换标签时保持展开，滚动时收起，页面照常响应。点击历史记录先进入漫画详情，「继续阅读」恢复上次看到的章节和图片。
- 阅读时轻点页面，再点上方「测速」，原地展开查看当前及相邻图片的排队、下载和图片处理耗时。诊断仅在阅读器内存中保留。
- 在本机保存阅读进度与观看历史。章节详情在本次运行中缓存。已下载图片临时存放，退出阅读器后清理。
- 一次滑动到列表末尾就自动追加下一页。翻页出错时保留已有列表，可在页尾重试。
- 列表、页码、详情、目录和已加载封面保留在本次运行的内存中，切回分类时直接复用。退出后重新打开会重新加载。升级后首次打开会清理旧版写入的漫画列表缓存。
- 左上角 × 退出并中止请求，右上角 − 最小化。

## 架构

按职责分层，UI 只负责 UI，调度只负责调度，模块之间通过 props / 回调 /
返回值约定通信。已有文件保留原路径并按角色归类，新代码放进对应层目录：

```text
index.tsx                 入口：只负责打开 App、报错、退出
app/                      调度层：主页/详情/目录/登录/阅读器 controller 与容器
ui/                       阅读器视图、图片行、目录外壳、主页外壳（只渲染+回调）
services/                 封面队列、章节目录缓存/共享加载、阅读图片缓存与下载调度
domain/                   纯类型与契约（Comic/Chapter/CoverLoader 等）、格式化纯函数
platform/                 Scripting 全局对象的安全访问（键盘、屏幕、动画、手势）
根目录遗留模块（原路径保留）：
  catalog/request/login/reader-cache/reading-history/decrypt  -> services
  ComicGrid/ComicDetailView/ChapterDirectoryView/ProfileView/
  ReadingHistoryView/MainNavigation                           -> ui（props+回调）
  ChapterReader                                               -> app 容器
tests/
  regression.test.cjs     行为回归（目录、预加载、续读、接章、历史、登录）
  architecture.test.cjs   架构守卫（入口精简、无文件堆积、依赖方向）
```

依赖方向单向：`index → app → ui / services`，`ui → domain / platform`，
`services → domain / platform`，`domain` 不依赖任何层。UI 不直接调用
catalog/request/login/reader-cache/reading-history 等服务实现，只接收
数据与回调；纯类型统一在 `domain/types.ts`，遗留文件 re-export 保持兼容。

改功能时先想清楚属于哪一层：改样子去 `ui/` 或根目录视图文件，改流程
（加载/重试/导航/预取/保存时机）去 `app/`，改请求/缓存/下载去
`services/` 或根目录服务文件，改数据结构/格式化规则去 `domain/`。

## 签名和解密

每次请求重新生成秒级 timestamp，sign 为以下 UTF-8 文本的小写 MD5：

`timestamp + "api" + apiPath + method.toUpperCase() + SECRET`

apiPath 为网址 pathname 去掉 /api 后的路径，例如 /api/banners 对应 /banners。查询参数保留在请求网址中，不参与签名；URL fragment 不发送。签名沿用 URL 的路径编码，不额外解码。请求头包含 timestamp、sign、User-Agent: Mozilla/5.0，token 非空时添加 token。登录接口使用 POST，提交包含 username、password 和 type 的 JSON。

按用户要求内置 KEY 和网站签名 SECRET。AES KEY 使用 UTF-8 字节，不进行 hex 解码。IV 为固定前缀与响应 suffix 拼接后的 UTF-8 字节，AES-256-CBC 自动移除 PKCS#7 填充。

decrypt.ts 导出 decryptResponse(response)，支持完整响应或内层 payload；request.ts 导出 URL 解析、签名和请求解密函数，可供其他脚本复用。

## 运行环境与验证

使用 Scripting 原生 UI、fetch、AbortController，以及内置 node:crypto / node:buffer，无需 npm 依赖。请使用支持这些 API 的当前 Scripting 版本。

### 本地回归检查

在 Node.js 22 或更新版本运行 `npm ci` 和 `npm test`。测试使用模拟请求和原生 UI，覆盖目录、预加载、续读、接章和历史保存。实际滚动与内存表现需要在 iPhone 上确认。

官方文档：[Quick Start](https://scriptingapp.github.io/guide/Quick%20Start)、[fetch 与超时](https://scriptingapp.github.io/guide/Utilities/Request/fetch)、[Node API 兼容说明](https://scriptingapp.github.io/guide/Changelog/3.2.2/Node%20API%20Compatibility%20Guide)。
