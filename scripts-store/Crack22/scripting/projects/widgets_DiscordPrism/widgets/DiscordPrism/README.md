# Discord Prism · 测试版

用于 **Scripting** 的 Discord 个人身份卡，支持 iOS 主屏幕小／中／大组件。深色极简、细线边框、头像细环，显示昵称、账号名、注册时长与关联应用。

> 当前为 **0.4.0 测试版**。离线业务测试不等于 Scripting 真机验证；OAuth 回调、原生 UI 和主屏幕显示仍需在你的设备验收。

[一键导入 Scripting（ZIP）](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FCrack22%2Fscripting%2Fblob%2Fmain%2Fdownloads%2FDiscordPrism-latest.zip%22%5D)

## 固定更新

固定入口：`downloads/DiscordPrism-latest.zip`。以后升级只覆盖同一条链接，导入地址不再变化；在 Scripting 脚本设置里把它设为远程来源并开启自动更新即可。

## 使用

1. 将本目录导入 Scripting（或导入配套 ZIP），运行 **Discord Prism**。
2. 在 [Discord Developer Portal](https://discord.com/developers/applications) 创建一个应用：复制 **Application ID**；在 OAuth2 中添加脚本设置页显示的**完整回调地址**。如 Portal 提供 Public Client 选项，请开启。回到脚本填写 ID，点击登录，在 Discord 官方页面授权。
3. 长按主屏幕 → 添加 **Scripting** 小组件 → 编辑组件 → 选择 **Discord Prism**。推荐中／大尺寸，参数填 `demo` 可看明确标记的演示数据。

不需要创建 Bot、邀请到服务器，也不要填写 Discord 密码、用户 Token 或 Client Secret。脚本改名后需要同步修改回调地址。

## 显示与刷新

- 小组件：头像、昵称、账号名、关联数量；中／大组件逐项显示平台公开的账号注册时长；使用离线打包的官方品牌图标（透明背景）。
- 中组件：个人名片＋前 3 个关联应用；大组件最多前 7 个。脚本内「关联应用」列表可直接勾选展示哪些应用，中组件取选择顺序的前 3 个；连接设置改为独立弹层。
- 注册时长只使用平台公开数据：GitHub、Reddit、Steam 查询公开资料，X 由账号 ID 推算；Spotify、YouTube 等不公开注册时间，显示「未公开」，不会编造。
- 默认隐藏 Discord 中“仅自己可见”的关联账号；你可显式开启显示。主屏幕会被旁人看到，请留意隐私。
- 计划约 30 分钟申请刷新，实际由 iOS 决定，**不是实时更新**。网络失败保留上次资料。令牌临近过期时请打开脚本续期，避免多个组件并发轮换刷新令牌。
- 不显示伪造的在线状态、游戏活动或 Nitro。普通 `identify connections` 授权不提供这些实时状态；头像以静态图展示。
- iOS“着色／透明”模式可能覆盖原来的渐变颜色；想保留完整深色渐变，使用普通全彩小组件。

## 隐私与授权

只请求 `identify connections`：读取你的基本资料与已绑定第三方账号，不读取聊天、邮件地址，不发送消息，不管理服务器。使用 S256 PKCE 和随机 state。

登录凭据、资料缓存和头像放在当前脚本隔离的系统 Keychain，不上传任何自建服务器；仅访问 Discord 官方授权/API/CDN。仓库中只有源码与演示数据。退出会清除本机登录态与缓存；如要撤销 Discord 服务端授权，请到 Discord → 用户设置 → 已授权的应用撤销。

## 已知验收边界

- Scripting 内置 `OAuth2` 的无 Client Secret public-client 交换行为尚未在实际设备验证。若登录失败，请先核对 Application ID、完整回调地址和 Public Client 配置；**不要因此粘贴用户 Token 或将密钥写入源码**。
- 在线官方文档和本机 App 版本可能不同。目前没有取得对应版本的官方 `.d.ts`，因此仅能离线验证普通 TypeScript 核心、TSX 语法及模拟逻辑；需要真机确认 JSX 属性、授权回调和钥匙串扩展访问。
- 这是独立第三方脚本，不隶属 Discord 或 Scripting。

## 文件

`index.tsx` 主页面与设置；`widget.tsx` 主屏幕入口；`views.tsx` 原生名片视图；`native.ts` Scripting/Keychain/OAuth 适配；`core.ts` 只读 API、隐私过滤和缓存策略；`script.json` 导入元数据。
