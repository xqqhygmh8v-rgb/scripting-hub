# 中国电信（Scripting）

基于 iPhone **Scripting** 的中国电信余量桌面与锁屏小组件，实时查看**剩余话费**、**通用流量**、**定向流量**与**剩余语音**，支持在单个脚本内管理多个中国电信手机号。

## 一键导入 Scripting

点击以下链接即可在 iPhone Scripting 中直接导入：

https://scripting.fun/import_scripts?urls=["https%3A%2F%2Fgithub.com%2FWangsc1%2Fchinatelecom"]

## 功能亮点

- **单脚本多账号管理**：可在「账号与策略」中添加多个电信号码；桌面长按小组件进入「编辑小组件 → 参数」，填写序号（如 `1`、`2`）、手机号、后四位尾号或备注名即可分别展示不同号码（留空默认显示第 1 个）。
- **Keychain 安全存储与跨沙盒共享缓存**：服务密码与登录凭证加密保存在系统 `Keychain`（脚本独立沙盒）；余量缓存写入 `appGroupDocumentsDirectory` 与脚本 `Storage`，App 与桌面小组件无缝共享。
- **一体化通透渐变视觉**：浅色冰蓝与深色蓝灰渐变自适应，无内层套框，天然兼容透明与模糊小组件背景；内置中国电信官方矢量标志。
- **全尺寸小组件与超时保护**：支持桌面小号、中号、大号及锁屏圆形/单行/矩形视图；内置 8 秒小组件加载预算与失败兜底缓存，轻点小组件右上角时间即可一键同步刷新余量。
- **原生在线更新**：`script.json` 已配置 `remoteResource`，更新统一由 Scripting 宿主原生管理。

## 使用说明

1. 导入脚本并运行，点击「添加电信账号」输入中国电信手机号与服务密码（备注名称、设备 ID 选填）。
2. 如需填写设备 ID，可通过以下网址获取：
   - https://commissions-yields-exception-personally.trycloudflare.com
   - https://telecom.nufe.ccwu.cc
3. 点击「保存并测试连接」验证并获取余量。
4. 回到桌面添加「中国电信」小组件；如有多个号码，长按小组件点「编辑小组件」，在「参数」中填写对应序号（如 `1`、`2`）即可。

> 所有账号凭据仅保存在你本机的系统 Keychain 与 Scripting 沙盒中，仅用于直接请求中国电信官方查询接口。
