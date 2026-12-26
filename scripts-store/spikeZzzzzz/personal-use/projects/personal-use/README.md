# 个人使用（Scripting 阅读脚本）

基于原作者 **Suairk / JSEhViewer** 作品修改的 iOS/iPadOS Scripting 脚本，显示名称为「个人使用」（当前版本 `2.3.2`）。

## 在 Scripting 中直接导入

1. 打开 Scripting App → 点击「导入远程脚本」。
2. 填入本仓库地址：

```text
https://github.com/spikeZzzzzz/personal-use
```

## Cookie 保存与专属私有数据同步

- **账号 Cookie**：登录后自动保存在本机 iOS **Keychain**（启动自动恢复，旧版 `Storage` 记录会自动迁移并清理明文）。更新脚本代码不会丢失 Cookie，也不会上传到任何 GitHub 仓库。
- **专属私有同步仓库**：个人数据同步严格隔离在单独的**私有仓库** `spikeZzzzzz/personal-use-data` 中（禁止同步到本公开代码仓库）。
  - 在「更多 → GitHub 专属私有同步」填入**仅选 `personal-use-data` 仓库、仅 `Contents: Read and write`** 的精细权限令牌。
  - 可同时设置一个**同步口令**，采用 `AES-256-GCM` 端到端加密（换设备或重装 App 后凭相同口令即可恢复收藏、历史、书签、进度与筛选设置）。
  - 不同步 Cookie 或登录令牌，仅保存非敏感阅读记录与偏好。

## 说明

- 本仓库根目录已展开 `script.json` 与全部 10 个源码文件，同时保留单层安装包 `SEhViewer.scripting` 和 `release.json` 以兼容脚本内更新检查。
- 本仓库不含任何个人 Cookie、登录令牌、账号标识或阅读记录。
- 保留原作者 **Suairk** 署名，仅用于个人阅读学习。
