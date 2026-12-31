# 禁漫短剧

Scripting 脚本，只预览 https://p3.18mh03.cc/ 的短剧：底部原生四栏
（今日热门 / 最近更新 / 最多点赞 / 精彩推荐），每栏是原站短剧发现页
对应板块「更多」里的完整列表，往下翻自动加载下一页。顶部左上角退出，
右上角搜索（只搜短剧）和设置（清缓存、版本）。不带广告，不带登录页。

- 接口：POST api1.mh69.shop 等镜像 `/api/v1/content<path>`，
  AES-128-CBC 加密请求/响应，sign 为 md5(sha256hex(...))，见 `core.ts`。
- 四栏列表走 `/dramas/section-list {section_id, page}`：
  今日热门 1、精彩推荐 2、最近更新 3、最多点赞 5。
- 封面 `.bnc` 加密图走隐藏 WebView 解密 + 本地缓存，见 `aes.ts` / `decryptor.ts`。
- 详情推入、原生右滑返回、底栏隐藏；原生 AVPlayer 播放（不自动播放），
  选集切换只换播放地址。
- 搜索走 `/dramas/search`，带历史记录。
- 需要登录/VIP 的内容会明确显示状态。

## 目录结构

按 fangpiw-music 样板分层：UI 只负责 UI，调度只负责调度，
模块之间通过 props / 回调 / 返回值约定通信。

```text
index.tsx                 入口：只负责打开 App、报错、退出
app/
  App.tsx                 组装：根调度 + 四栏容器
  pages.tsx               页面容器：把调度 hook 接到视图、管导航呈现
  use-*-controller.ts     调度层：页面状态、加载/分页/重试、搜索历史规则、设置流程
ui/
  RootView.tsx            界面组装（解密器宿主 + 底部四栏）
  pages/                  板块列表、详情、搜索、单栏外壳：只渲染 + 回报操作意图
  components/             封面图、卡片网格、播放器、状态视图、加载更多
  theme.ts / animation.ts 颜色与动画常量
services/
  drama-api.ts            板块/搜索/详情数据（封装遗留 core.ts）
  image-loader.ts         封面下载队列、解密池、内存+磁盘缓存
  player.ts               AVPlayer 会话创建
  search-history.ts       搜索历史持久化
domain/
  types.ts                Item 等类型 + ImageLoader/PlayerFactory 契约
  sections.ts             四栏定义
  format.ts               纯函数
platform/
  runtime.ts              Scripting 原生对象类型与访问器
tests/
  architecture.test.cjs   架构守卫测试
```

遗留模块（保留原路径，按职责归类）：

- `core.ts` → services：加密接口传输 + 数据归一化，只被 `services/drama-api.ts` 引用。
- `aes.ts` → domain：纯 JS AES 加解密，无其他层依赖。
- `decryptor.ts` → services：隐藏 WebView 解密页 HTML，只被 `services/image-loader.ts` 引用。

依赖方向（单向）：

- `index → app → ui / services`
- `app → domain / platform`，`services → domain / platform`（及遗留模块）
- `ui → domain`（类型与契约）/ `platform`（类型与屏幕宽度）；UI 不直接发请求、
  不读写存储、不解密、不管图片队列——封面与播放器通过 domain 契约注入
- `domain` 不依赖任何层

改功能时先想清楚属于哪一层：样子排版 → `ui/`；流程时机 → `app/`；
站点/播放器/文件能力 → `services/`；数据结构与规则 → `domain/`。

## 测试

```sh
npm test
```

架构守卫测试检查：入口精简、无文件堆积、UI 不导入 services/app（含遗留
`core.ts`）、domain 纯净、services 不导入 ui/app、遗留模块归类不变。
