import {
  Button, Form, Navigation, NavigationStack, Picker, Script, Section,
  Text, Widget, useState,
} from "scripting"

function Page(props: { status: string; initial: any }) {
  const dismiss = Navigation.useDismiss()
  const [defaultTab, setDefaultTab] = useState(props.initial.defaultTab ?? "calendar")
  const [count, setCount] = useState(String(props.initial.count ?? 4))
  const [bg, setBg] = useState(props.initial.bg ?? "light")
  const [status, setStatus] = useState(props.status)

  async function save() {
    await Storage.set("usefull_settings", JSON.stringify({
      defaultTab, count: Number(count), bg,
    }))
    await Storage.set("usefull_tab", defaultTab)
    Widget.reloadAll()
    dismiss()
  }

  return (
    <NavigationStack>
      <Form
        navigationTitle="Usefull 小组件"
        toolbar={{
          cancellationAction: <Button title="完成" action={dismiss} />,
          confirmationAction: <Button title="保存" action={save} />,
        }}
      >
        <Section header={<Text>预览与权限</Text>}>
          <Text>{status}</Text>
          <Button
            title="请求定位 / 日历权限"
            action={async () => {
              try {
                const granted = await Script.requestAccess(["calendar", "location"])
                setStatus("已授予：" + (granted.join("、") || "无"))
              } catch (e) {
                setStatus("请求失败：" + String(e))
              }
            }}
          />
          <Button title="立即刷新桌面小组件" action={() => Widget.reloadAll()} />
        </Section>
        <Section header={<Text>显示设置</Text>}>
          <Picker title="默认页签" value={defaultTab} onChanged={setDefaultTab as any}>
            <Text tag="calendar">日历</Text>
            <Text tag="weather">天气</Text>
          </Picker>
          <Picker title="日程显示条数" value={count} onChanged={setCount as any}>
            <Text tag="3">3 条</Text>
            <Text tag="4">4 条</Text>
          </Picker>
          <Picker title="背景" value={bg} onChanged={setBg as any}>
            <Text tag="clear">完全透明</Text>
            <Text tag="light">浅色玻璃</Text>
            <Text tag="dark">深色玻璃</Text>
          </Picker>
        </Section>
        <Section header={<Text>说明</Text>}>
          <Text>桌面添加中号 Transparent Background（透明背景）小组件，脚本选 UsefullWidget。左边图标点按切换日历 / 天气，点内容区域跳系统日历或天气。</Text>
        </Section>
      </Form>
    </NavigationStack>
  )
}

async function main() {
  let status = ""
  try {
    const granted = await Script.requestAccess(["calendar", "location"])
    status = "已授予：" + (granted.join("、") || "无")
  } catch (e) {
    status = "请求失败：" + String(e)
  }
  let initial: any = {}
  try {
    const raw = await Storage.get("usefull_settings")
    if (raw) initial = JSON.parse(raw)
  } catch (e) {}
  await Navigation.present({ element: <Page status={status} initial={initial} /> })
  Script.exit()
}

main()
