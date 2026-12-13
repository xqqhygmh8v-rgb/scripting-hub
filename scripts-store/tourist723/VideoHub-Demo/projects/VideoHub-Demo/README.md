# VideoHub-Demo

**首版 1.0.0** · 在 iPhone 的 [Scripting](https://scripting.fun) 里运行一个影视源播放工作台：导入 `.py` / `.json` 源，
浏览、搜索、选集、原生播放，全程不需要电脑和服务器。

- 运行环境：iOS + Scripting（嵌入式 Python 3）
- 许可：MIT（见 [LICENSE](LICENSE)）
- 本仓库是公开演示仓库，只包含首版代码；实际在用的源与配置都只留在你自己的手机上

> **本项目不提供、不托管、不分发任何影视内容，也不内置任何真实站点源。**
> 内置源是一个完全离线的示例源；真实源由使用者自行导入，只保存在本机。
> 使用前请先读 [DISCLAIMER.md](DISCLAIMER.md)。

## 这个项目是什么

一层**协议兼容层**加一套自己写的界面：把 TVBox / 苹果CMS / `website_v2` 这类公开的源定义跑起来，
在 iPhone 上直接看、直接换源，不用装 TVBox、不用架服务器、不用连电脑。

它**不是**内容平台：没有片库、没有订阅推荐、没有账号体系，也不带任何站点清单。

## 能做什么

- 导入 `.py` / `.js` / `.json` 源文件；一份订阅里的多个站点会展开成多个源。
- 导入订阅链接：苹果CMS 直链、单份 `website_v2` 规则、订阅地址，支持一次贴多行。
- 首页分类浏览、单源搜索、全源并发搜索；同一部片子跨源命中时合并成一张卡，详情页里可换源。
- 多线路选集、每页 48 集分页、原生播放、倍速、自动下一集、按剧集续播。
- 源库置顶：★ 标住的源在全源搜索里先搜，源站列表里也排最前。
- 代理三态（自动 / 直连 / 代理）与自动回退；请求头可按源覆盖。
- 诊断页：自检当前源、检查源目录里每个文件能否加载、最近日志与失败原因。

不做的：不内置真实源、不做内容检索之外的分发、不支持 JAR / spider 驱动的源
（只实现 `type=0` 苹果CMS v10、`website_v2` 与老站源规则）。

## 安装

1. iPhone 安装 [Scripting](https://scripting.fun)。
2. 把 `index.tsx`、`script.json` 及同目录的 `.ts` / `.py` / `shims/` / `sources/` 一起放进 Scripting 的脚本目录
   （或直接装发布包 `VideoHub-Demo-1.0.0.zip`）。
3. 点脚本图标运行。首次启动会把内置示例源写进 `文件 App → Scripting → VideoHub → sources`。
4. 要接自己的源：源库 →「导入」→ 源文件或链接。导入的源只在你手机上，不进仓库，也不会因为覆盖安装丢失。

## 使用说明

- **导入**：源库「导入」→ 文件或链接（订阅会展开成多个源）。覆盖安装不丢。
- **换源**：搜索段点「换源」，点名字即切换、选完自动收起（✓ 是当前源）；也可在源库「▶全部源」里点。
- **搜索**：「搜索」只搜当前这一个源；「全源搜索」跑全部源并合并同名剧（★ 置顶的源会先搜、源站列表也排最前）。
  搜索时可点「停止」；同一关键词 10 分钟内再搜直接复用结果。
- **播放**：点剧名 → 勾选源站 → 选集；慢源会先提示「仍在等待」，迟迟不出才报超时。
- **代理**：请求页填地址，策略「自动」= 直连失败再走代理。排查用诊断页自检，详细日志点「日志位置」。

## 代理

iOS 的 Python 沙盒里跑不了 ss / vmess / vless / trojan，代理只能由 Shadowrocket 这类工具提供本地 HTTP 端口：

1. Shadowrocket 打开「允许来自局域网的连接 / HTTP 代理」，记下端口（默认 1087）。
2. 脚本「请求」页填 `http://127.0.0.1:1087`，策略选「自动」。
3. 直连失败（403 / 超时 / TLS 被拦）的源会自动用代理再搜一轮。

仓库里的 `proxy-rules.conf` 是**规则骨架模板**，不含任何真实站点清单：把你自己源的域名逐条加进 `DIRECT` 区即可。

## 代码结构

| 文件 | 职责 |
| --- | --- |
| `index.tsx` | 工作台 UI：首页 / 源库 / 请求 / 诊断四个 Tab，阶段互斥渲染 |
| `bridge.ts` | JS ↔ 嵌入式 Python 桥：注入 UA / Referer / 代理配置，深拷贝返回值 |
| `cms.ts` | 订阅解析纯层（老站源 / 接口源 / 苹果CMS），不发网络请求 |
| `dedupe.ts` | 源去重：名称归一、内容指纹、add / replace / skip 规划 |
| `labels.ts` | 选集标签规范化（剧集名 / 线路名纯函数） |
| `runtime.py` | 源加载与协议调度，识别 `.py` / `.json` / `website_v2`，含诊断日志 |
| `vhsession.py` | 同进程内按 mtime 复用源实例，保住 cookie / token / 缓存 |
| `v2_source.py` | `website_v2` 声明式规则引擎（CSS + XPath） |
| `legacy_exec.py` | 老站源原生执行器（兼容更早落盘的条目） |
| `base/spider.py` | TVBox Spider 基类与网络辅助 |
| `shims/` | iOS 沙盒下的标准库兼容层（requests / bs4 / lxml / Crypto 等） |
| `sources/demo.py` | 内置示例源：离线虚构条目 + 公开 HLS 测试流 |
| `tools/scan_privacy.py` | 发布前隐私体检（本机路径 / 真实域名 / 规模数字 / 凭据） |
| `tests/` | 离线自检，不依赖 iOS、不联网 |

## 本地校验

全部离线，不需要 iPhone、不需要联网：

```bash
python tests/check_runtime.py
python tests/check_shims.py
python tests/check_legacy_rule.py
python tests/check_legacy_shapes.py
node  tests/check_workbench.mjs
node  tests/check_cms.mjs
node  tests/check_dedupe.mjs
node  tests/check_labels.mjs

python tools/scan_privacy.py    # 发布前体检，必须 0 命中
```

## 隐私与数据

- 仓库里没有真实站点源、站点域名、分流清单，也没有个人路径、账号或凭据。
- 运行时数据只在本机：源文件在 `文件 App → Scripting → VideoHub → sources`，源库条目 / 续播 / 请求头 / 代理设置
  在 Scripting 的 Storage。
- 覆盖安装脚本不会删掉 `Documents/VideoHub`，源文件还在；启动时自动补回运行副本。
- 没有远端接口、没有埋点、没有崩溃上报。卸载脚本 + 删掉该目录，数据即清空。

## 免责声明

本项目只做**协议解析与播放**，不提供任何影视内容，也不附带源清单。

- 用什么源、源从哪来、看什么内容，由使用者自行决定并自行承担合规责任。
- 请遵守你所在地区的法律与各站点条款；不要拿它做批量抓取、绕过付费或二次分发。
- 按 MIT「照原样」提供，不附带任何担保；因第三方源产生的纠纷与本项目作者无关。

完整条款见 [DISCLAIMER.md](DISCLAIMER.md)。

## 许可

MIT，见 [LICENSE](LICENSE)。第三方接口与协议说明见 [NOTICE.md](NOTICE.md)。
