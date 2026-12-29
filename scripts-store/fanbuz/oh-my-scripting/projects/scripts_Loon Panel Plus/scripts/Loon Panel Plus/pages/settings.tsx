import { Button, HStack, Image, List, NavigationLink, Picker, Section, Spacer, Text, TextField, Toggle, useState, VStack, Widget } from "scripting"
import { About } from "../about"
import { clearLoonCache } from "../loon"
import { clearPlanHistory } from "../plans"
import { BACKGROUND_NAMES, exportConfigProfile, importConfigProfile, Prefs } from "../settings"
import { ValueRow } from "../kit"
import { AppearancePage } from "./appearance"
import { ConnectionPage } from "./connection"
import { AppState, toastOf } from "./shared"
import { ShownGroupsPage } from "./shown-groups"
import { WidgetsPage } from "./widgets"

export function SettingsPage({ app }: { app: AppState }) {
  const { prefs, loon } = app
  const groups = Array.from(new Set([prefs.main, ...(loon?.groups ?? []).map((group) => group.name)].filter(Boolean)))

  async function copySettings() {
    await Pasteboard.setString(exportConfigProfile())
    HapticFeedback.notificationSuccess()
    app.notify("已拷贝设置")
  }

  async function restoreSettings() {
    try {
      const text = await Pasteboard.getString()
      if (!text?.trim()) throw new Error("剪贴板是空的")
      const isConfirmed = await Dialog.confirm({ title: "恢复设置？", message: "会替换现在的外观、小组件和常用策略组。密钥和订阅不受影响。", confirmLabel: "恢复", cancelLabel: "取消" })
      if (!isConfirmed) return
      const restored = importConfigProfile(text)
      app.updatePrefs(restored.prefs)
      app.updateLook(restored.look)
      app.notify("已恢复设置")
    } catch (e) {
      app.notify(e instanceof Error ? e.message : "没有恢复成功")
    }
  }

  async function clearHistory() {
    const isConfirmed = await Dialog.confirm({ title: "清除用量记录？", message: "每天的用量和预测会重新开始记录，订阅和当前余量会保留。", confirmLabel: "清除", cancelLabel: "取消" })
    if (!isConfirmed) return
    clearPlanHistory()
    app.refreshPlans()
    Widget.reloadAll()
    app.notify("已清除用量记录")
  }

  const alert = (key: keyof Prefs["alerts"], title: string) => (
    <Toggle title={title} value={prefs.alerts[key]} onChanged={(isOn: boolean) => app.updatePrefs({ alerts: { ...prefs.alerts, [key]: isOn } })} />
  )

  return (
    <List navigationTitle="设置" toolbar={{ cancellationAction: app.closeButton }} toast={toastOf(app)}>
      <Section header={<Text>小组件</Text>} footer={<Text>刷新间隔是给系统的建议，实际时间由 iOS 决定。</Text>}>
        <NavigationLink title="样式" destination={<WidgetsPage app={app} />} />
        <NavigationLink destination={<AppearancePage app={app} />}>
          <ValueRow title="外观" value={BACKGROUND_NAMES[app.look.background]} />
        </NavigationLink>
        <NavigationLink destination={<ShownGroupsPage app={app} />}>
          <ValueRow title="显示的策略组" value={prefs.groups.length ? `${prefs.groups.length} 个` : prefs.fillGroups ? "自动" : "不显示"} />
        </NavigationLink>
        <Picker title="刷新间隔" pickerStyle="menu" value={prefs.refresh} onChanged={(refresh: number) => app.updatePrefs({ refresh: Number(refresh) as Prefs["refresh"] })}>
          <Text tag={15}>15 分钟</Text>
          <Text tag={30}>30 分钟</Text>
          <Text tag={60}>1 小时</Text>
          <Text tag={120}>2 小时</Text>
        </Picker>
      </Section>

      <Section header={<Text>Loon</Text>} footer={<Text>主策略组决定「概览」和小组件显示哪条线路。</Text>}>
        <NavigationLink destination={<ConnectionPage app={app} />}>
          <ValueRow title="连接" value={loon && !loon.stale ? "已连接" : "未连接"} />
        </NavigationLink>
        <Picker
          title="主策略组"
          pickerStyle="menu"
          value={prefs.main}
          onChanged={(main: string) => {
            app.updatePrefs({ main })
            void app.reload({ group: main || undefined })
          }}
        >
          <Text tag="">自动</Text>
          {groups.map((name) => (
            <Text key={name} tag={name}>
              {name}
            </Text>
          ))}
        </Picker>
        <NavigationLink destination={<MonitorPage app={app} />}>
          <ValueRow title="单独统计" value={prefs.monitor || "关闭"} />
        </NavigationLink>
        <Toggle title="切换前确认" value={prefs.confirmSwitch} onChanged={(confirmSwitch: boolean) => app.updatePrefs({ confirmSwitch })} />
      </Section>

      <Section header={<Text>订阅通知</Text>}>
        {alert("usage", "用到 80% 和 90%")}
        {alert("runout", "预计 3 天内用完")}
        {alert("expire", "3 天内到期")}
      </Section>

      <Section header={<Text>备份</Text>} footer={<Text>不包含密钥、订阅和照片。</Text>}>
        <Button title="拷贝设置" action={() => void copySettings()} />
        <Button title="从剪贴板恢复" action={() => void restoreSettings()} />
      </Section>

      <Section>
        <Button
          title="清除测速记录"
          role="destructive"
          action={() => {
            clearLoonCache()
            Widget.reloadAll()
            app.notify("已清除测速记录")
            void app.reload()
          }}
        />
        <Button title="清除用量记录" role="destructive" action={() => void clearHistory()} />
      </Section>

      <Section>
        <NavigationLink title="关于" destination={<About />} />
      </Section>
    </List>
  )
}

function MonitorPage({ app }: { app: AppState }) {
  const { prefs, loon } = app
  const [name, setName] = useState(prefs.monitor)

  function choose(monitor: string) {
    HapticFeedback.selection()
    setName(monitor)
    app.updatePrefs({ monitor })
    void app.reload()
  }

  const names = ["", ...(loon?.groups ?? []).map((group) => group.name)]
  return (
    <List navigationTitle="单独统计" navigationBarTitleDisplayMode="inline">
      <Section footer={<Text>单独显示一个策略用了多少流量，例如流媒体。</Text>}>
        <HStack>
          <Text>策略名称</Text>
          <TextField title="策略名称" labelsHidden prompt="输入或从下面选择" value={name} onChanged={setName} onSubmit={() => choose(name.trim())} submitLabel="done" multilineTextAlignment="trailing" />
        </HStack>
      </Section>
      <Section>
        {names.map((item) => (
          <Button key={item} buttonStyle="plain" accessibilityAddTraits={item === prefs.monitor ? "isSelected" : undefined} action={() => choose(item)}>
            <HStack contentShape="rect">
              <VStack alignment="leading">
                <Text>{item || "关闭"}</Text>
              </VStack>
              <Spacer />
              {item === prefs.monitor ? <Image systemName="checkmark" fontWeight="semibold" foregroundStyle="accentColor" accessibilityHidden /> : null}
            </HStack>
          </Button>
        ))}
      </Section>
    </List>
  )
}
