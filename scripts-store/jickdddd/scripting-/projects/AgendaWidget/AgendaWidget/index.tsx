import {
  Button, Form, Navigation, NavigationStack, Picker, Script, Section,
  Text, Toggle, Widget, useState,
} from "scripting"

function Page(props: { status: string; initial: any }) {
  const dismiss = Navigation.useDismiss()
  const [defaultTab, setDefaultTab] = useState(props.initial.defaultTab ?? "reminders")
  const [count, setCount] = useState(String(props.initial.count ?? 3))
  const [showSub, setShowSub] = useState(props.initial.showSub !== false)
  const [title, setTitle] = useState(props.initial.title ?? "Next:")
  const [bg, setBg] = useState(props.initial.bg ?? "light")
  const [status, setStatus] = useState(props.status)

  async function save() {
    await Storage.set("agenda_settings", JSON.stringify({
      defaultTab, count: Number(count), showSub, title, bg,
    }))
    await Storage.set("agenda_tab", defaultTab)
    Widget.reloadAll()
    dismiss()
  }

  return (
    <NavigationStack>
      <Form
        navigationTitle="Agenda 日程"
        toolbar={{
          cancellationAction: <Button title="完成" action={dismiss} />,
          confirmationAction: <Button title="保存" action={save} />,
        }}
      >
        <Section header={<Text>预览与权限</Text>}>
          <Text>{status}</Text>
          <Button
            title="请求日历 / 提醒事项权限"
            action={async () => {
              try {
                const granted = await Script.requestAccess(["calendar", "reminders"])
                const all = await Reminder.getAll()
                setStatus(`已授予：${granted.join("、") || "无"}；提醒事项 ${all.length} 条，未完成 ${all.filter((r: any) => !r.isCompleted).length} 条`)
              } catch (e) {
                setStatus("读取失败：" + String(e))
              }
            }}
          />
          <Button title="立即刷新桌面小组件" action={() => Widget.reloadAll()} />
        </Section>
        <Section header={<Text>显示设置</Text>}>
          <Picker title="默认页签" value={defaultTab} onChanged={setDefaultTab as any}>
            <Text tag="events">日程</Text>
            <Text tag="reminders">提醒事项</Text>
          </Picker>
          <Picker title="显示条数" value={count} onChanged={setCount as any}>
            <Text tag="2">2 条</Text>
            <Text tag="3">3 条</Text>
            <Text tag="4">4 条</Text>
          </Picker>
          <Picker title="标题文字" value={title} onChanged={setTitle as any}>
            <Text tag="Next:">Next:</Text>
            <Text tag="接下来：">接下来：</Text>
          </Picker>
          <Picker title="背景" value={bg} onChanged={setBg as any}>
            <Text tag="clear">完全透明</Text>
            <Text tag="light">浅色玻璃</Text>
            <Text tag="dark">深色玻璃</Text>
          </Picker>
          <Toggle title="显示日期副标题" value={showSub} onChanged={setShowSub} />
        </Section>
        <Section header={<Text>说明</Text>}>
          <Text>桌面添加中号 Transparent Background（透明背景）小组件，脚本选 AgendaWidget。点左边日历跳系统日历，点右边事项按当前页签跳日历或提醒事项。</Text>
        </Section>
      </Form>
    </NavigationStack>
  )
}

async function main() {
  let status = ""
  try {
    const granted = await Script.requestAccess(["calendar", "reminders"])
    const all = await Reminder.getAll()
    status = `已授予：${granted.join("、") || "无"}；提醒事项 ${all.length} 条，未完成 ${all.filter((r: any) => !r.isCompleted).length} 条`
  } catch (e) {
    status = "读取失败：" + String(e) + "。请长按本脚本 → Required Permissions 打开日历和提醒事项。"
  }
  let initial: any = {}
  try {
    const raw = await Storage.get("agenda_settings")
    if (raw) initial = JSON.parse(raw)
  } catch (e) {}
  await Navigation.present({ element: <Page status={status} initial={initial} /> })
  Script.exit()
}

main()
