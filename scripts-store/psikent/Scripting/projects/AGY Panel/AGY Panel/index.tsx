import { Script, Widget } from "scripting"

async function configure(): Promise<void> {
  await Widget.remoteUpdates.enable()
  const target = await Widget.remoteUpdates.getTarget({ parameter: "" })
  if (target.status === "ready") {
    await Dialog.alert("远程更新已就绪。请在 Scripting → 工具 → Remote Push → Remote Updates 中为 AGY Panel 创建发送密钥，授予读取和写入小组件状态权限。")
    return
  }
  await Dialog.alert("在 iPhone 主屏幕添加 Scripting 用户小组件，选择 AGY Panel，保持参数为空，并打开「远程更新」。注册完成后重新运行 AGY Panel。")
}

void configure().catch(async (): Promise<void> => {
  await Dialog.alert("请先在 Scripting → 工具 → Remote Push 中连接这台 iPhone，然后重新运行 AGY Panel。")
}).finally((): void => Script.exit())
