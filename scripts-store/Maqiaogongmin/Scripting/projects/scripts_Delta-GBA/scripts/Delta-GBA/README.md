# Delta GBA

[安装与更新](../../README.md)

## 存档与内核

- 游戏库可按最近游玩、最近导入或名称排序。长按封面、右键或点「⋯」可置顶和删除游戏。删除游戏会保留即时存档和游戏内存档。
- 游玩时点「MENU → 保存当前画面」可保存即时存档。进入同一个游戏后，点「MENU → 读取存档」，选择缩略图即可恢复到保存时的画面。
- 在游戏自己的菜单里保存后，同一页面的「游戏内存档 (.sav)」会显示保存时间，并提供启动、导入和导出入口。更新脚本后会继续识别既有 `Documents/DeltaGBA/saves/` 内的存档。
- 即时存档与保存时使用的 ROM 对应。读取即时存档会保留现有的游戏内存档文件。其他模拟器之间迁移游戏内进度时可以使用 `.sav`。
- 切后台、返回游戏库或退出模拟器时会更新「上次离开处」。点游戏封面直接续玩。「读取存档」也可导出读档前自动保存的 `.sav` 备份。
- 游玩时点顶部「速度」按钮可在 1×、2×、3× 间循环切换。游戏声音跟随加速并保持原音高，可在「MENU → 模拟器设置」里静音、锁定 A/B、开启双击锁定，或打开 LCD 网格和 GBA 色彩。支持宿主通过 Gamepad API 提供的标准映射手柄，输入后自动隐藏触控按键，按左摇杆或屏幕上的「MENU」打开菜单。
- GBA 色彩使用 hunterk 和 Pokefan531 的 [GBA 色彩配置](https://github.com/libretro/glsl-shaders/blob/master/handheld/shaders/color/gba-color.glsl)。

内核基于 [44VBA 源码归档](https://github.com/44670/44vba/archive/909eec5829d458019b2edef9ab13409a43590ca5.tar.gz)，以 GPL-3.0 发布。用 Emscripten 4.0.23 激活环境后在仓库根目录运行以下命令，构建脚本会应用 [WASM 入口改动](../../tools/delta-gba-core.patch) 并重新内嵌产物。

```sh
python3 tools/build_delta_gba_core.py /path/to/44vba-909eec5
python3 tools/package_scripts.py Delta-GBA
```
