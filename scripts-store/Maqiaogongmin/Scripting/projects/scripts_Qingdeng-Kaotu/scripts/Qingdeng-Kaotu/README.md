# 青灯考途

赴京赶考的书生在暮雨中误入兰若古刹。你能带走的，只有一盏青灯、一副牌和几样防身的符物。

《青灯考途》是一款聊斋题材的竖屏肉鸽卡牌构筑游戏。第一章「暮雨兰若」有三幕、24 个遭遇，并设有隐藏地宫与多种结局。游戏内置志异插画、普通话角色配音、循环配乐和战斗音效，首页可切换声音。

[在 Scripting 中一键安装](https://www.scripting.fun/import_scripts/?urls=%5B%22https%3A%2F%2Fgithub.com%2FMaqiaogongmin%2FScripting%2Ftree%2Fmain%2Fscripts%2FQingdeng-Kaotu%22%5D)

在 iPhone 或 iPad 上打开上方链接，确认导入，然后运行「青灯考途」。已有版本可在脚本的「远程资源」里点「立即更新」。

## 第二章「纸郎归家」

第一章结局后，选择「携原卡组进入第二章」，保留升星和删牌结果、预装器物、机缘、盘缠与剧情因果。柳府的普通敌人会更耐打，从第一幕起，选牌就会参考你已有的流派。

从首页直接选择第二章，会以四级角色和新的职业牌组开局。选择「继续上次考途」则接着已有存档游玩。

## 怎么玩

- 拖动卡牌出牌，沿途收集新牌、升星，并搭配不同的器物。
- 盯住敌人的行动意图。遇到蓄力重击，可以抢在本回合打满破招伤害，或从符囊里用一张镇魂黄符。
- 路上做的选择会影响仁心与执念，进而决定能否发现隐藏地宫。解锁的妖怪、器物和结局绘卷可在《兰若志异录》里查看。

## 脚本结构

- [`script.json`](script.json) 是脚本信息和版本，[`index.tsx`](index.tsx) 是 Scripting 入口，负责本地存档和启动游戏页面。
- [`game-data.ts`](game-data.ts) 定义卡牌、敌人与道具，[`game-html.ts`](game-html.ts) 构建游戏画面并运行玩法逻辑。
- 插画、语音、配乐和音效保存在本地 `media.bin`，索引为 `media.ts`。原始资源和数值模拟位于仓库的 `src/Qingdeng-Kaotu/`，更新资源后从仓库根目录运行 `node src/Qingdeng-Kaotu/pack.mjs` 重新打包。

从仓库根目录运行 `python3 tools/package_scripts.py Qingdeng-Kaotu`，生成 `dist/Qingdeng-Kaotu.zip`。
