# 禁漫天堂（Scripting 预览脚本）

在 iPhone 的 Scripting 里按原站 https://18mh.net 的布局预览内容：扁平风、底部六栏（首页 / 漫画 / 动漫 / 短剧 / 小说 / 视频）、右上角搜索。只解析内容本身的链接，网站的广告横幅、弹窗和外链推广不会带进来。

## 第一版包含

- 首页：漫画 / 小说 / 视频分区块（照原站顺序）
- 漫画、动漫、短剧、小说、视频：各自的列表页，底部「加载更多」按原站页码往后翻
- 搜索：右上角放大镜，全部 / 漫画 / 动漫 / 短剧 / 小说 / 视频分栏，带历史记录
- 详情：封面、状态、更新时间、标签、简介、章节目录（每 100 章一组）、热门推荐
- 漫画竖向连续看图，小说正文阅读，都有上一章 / 下一章
- 动漫 / 短剧 / 视频：详情页里尝试直连流播放；探不到流地址时点封面用原站播放器打开
- 按键反馈（按下变暗缩小）和切换动画（栏目淡入、进阅读页滑动）
- 右上角齿轮可改站点域名，站点换域名时不用等发版

## 目录结构

按 fangpiw-music 样板分层：UI 只负责 UI，调度只负责调度，
模块之间通过 props / 回调 / 返回值约定通信。

```text
index.tsx                 入口：只负责打开 App、报错、退出
app/
  App.tsx                 组装：根调度 + 页面容器
  pages.tsx               页面容器：把调度 hook 接到视图、管导航呈现
  cache.ts                跨栏共享缓存（列表/首页/标签/标签跳转）
  use-*-controller.ts     调度层：页面状态、加载/分页/筛选规则、
                          详情切集、搜索历史规则、设置流程
ui/
  RootView.tsx            界面组装（页眉 + 底部六栏 + 详情 destination）
  pages/                  首页、列表、详情、搜索、标签：只渲染 + 回报意图
  components/             封面图、卡片网格、播放器、阅读器宿主、状态视图
  theme.ts / animation.ts 颜色与动画
services/
  site-api.ts             站点数据：域名持久化、抓取、封装遗留 core.ts 解析
  image-loader.ts         封面下载队列、内存+磁盘缓存、缩略图
  decryptor-pool.ts       隐藏 WebView 解密池 + 纯 JS 解密兜底
  player.ts               AVPlayer 会话创建
  reader-bridge.ts        阅读器 WebView 原生桥（章节/进度/关闭）
  progress.ts             阅读进度持久化
  search-history.ts       搜索历史持久化
domain/
  types.ts                Item 等类型 + ImageLoader/PlayerFactory 契约
  tabs.ts                 六栏定义
  format.ts               纯函数
platform/
  runtime.ts              Scripting 原生对象类型与访问器
tests/
  architecture.test.cjs   架构守卫测试
```

遗留模块（保留原路径，按职责归类）：

- `core.ts` → services：页面解析（卡片、详情、章节、阅读图、正文），
  只认内容链接，广告天然被过滤；只被 `services/site-api.ts` 引用。
  它是一个内聚的解析模块（441 行），架构测试给它设了防增长上限。
- `reader.ts` → services：阅读器与解密器 WebView 的 HTML，
  只被 `services/reader-bridge.ts` / `services/decryptor-pool.ts` 引用。
- `aes.ts` → domain：纯 JS AES 加解密，无其他层依赖。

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

架构守卫测试检查：入口精简、无文件堆积（遗留 `core.ts` 防增长上限）、
UI 不导入 services/app（含遗留模块）、domain 纯净、
services 不导入 ui/app、遗留模块归类不变。

## 说明

- 数据实时从站点抓取解析，站点改版或换域名可能导致解析不到，先试改域名，不行再修解析。
- 章节很多的作品目录按 100 章分组显示，避免一次渲染上千个按钮。
