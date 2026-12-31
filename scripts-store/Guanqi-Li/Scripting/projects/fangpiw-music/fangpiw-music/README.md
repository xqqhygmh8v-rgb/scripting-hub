# 放屁网音乐下载

Scripting 脚本：搜索放屁网（fangpiw.com）歌曲，在线播放，并可下载到本地管理。

## 目录结构（样板）

这个脚本是仓库里“按职责拆分”的样板：UI 只负责 UI，调度只负责调度，
模块之间通过明确的 props / 回调 / 返回值约定通信，不互相钻内部实现。

```text
index.tsx                 入口：只负责打开 App、报错、退出
app/
  App.tsx                 组装：把调度层接到 UI
  use-fangpiw-controller.ts
                          调度层：页面状态、加载/重试/验证流程、选择规则
ui/
  RootView.tsx            界面组装（页面 + 播放条 + 验证 WebView）
  pages/                  搜索页、已下载页：只渲染 + 回报操作意图
  components/             播放条、均衡器动画
  theme.ts                颜色等视觉常量
services/
  web-bridge.ts           隐藏 WebView 搜索与取播放链接
  player.ts               AVPlayer 播放器封装
  downloads.ts            下载文件列表/保存/导出/分享/删除
domain/
  types.ts                Song 等纯数据类型
  format.ts               时间格式化、文件名规则（纯函数）
platform/
  runtime.ts              Scripting 注入的原生对象类型
tests/
  architecture.test.cjs   架构守卫测试（见下）
```

依赖方向（单向，不许反着来）：

- `index → app → ui / services`
- `app → domain`，`services → domain / platform`
- `ui → domain`（类型与纯函数）；UI 不直接发请求、不读写文件、不碰播放器
- `domain` 不依赖任何层

改功能时先想清楚它属于哪一层：

- 改样子、排版、颜色 → `ui/`
- 改流程：什么时候加载、失败重试、验证弹窗、选择规则 → `app/`
- 改站点抓取、播放器、文件操作 → `services/`
- 改数据结构、命名/格式化规则 → `domain/`

## 测试

```sh
npm test
```

架构守卫测试会检查：入口文件保持精简、UI 不导入 services/app、
domain 不导入其他层、services 不导入 ui/app。以后让 AI 改这个脚本时，
先跑一遍测试，能防止它又把代码堆回一个文件。
