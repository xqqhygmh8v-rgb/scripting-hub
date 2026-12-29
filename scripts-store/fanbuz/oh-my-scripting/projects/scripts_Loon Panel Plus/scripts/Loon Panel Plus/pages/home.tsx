import { Button, ContentUnavailableView, HStack, Image, List, NavigationLink, NavigationStack, ProgressView, Section, Spacer, Text, useState, VStack } from "scripting"
import { LoonData, measurable, MODE_META, modeLabel } from "../loon"
import { fmtAgo, fmtBytes, fmtTime } from "../settings"
import { APP_PALETTE, WARNING } from "../theme"
import { DIAL_HEIGHT, historyNote, LatencyDial, LatencyHistory, ValueRow } from "../kit"
import { currentRoute, nodeName } from "../widgets/frame"
import { ActivityPage } from "./activity"
import { ConnectionPage } from "./connection"
import { GroupPage } from "./policies"
import { AppState, toastOf } from "./shared"

const MODE_NOTES = ["所有请求都不经过代理。", "按 Loon 的规则决定每个请求走哪条线路。", "所有请求都走同一条线路。"]

export function HomePage({ app, isConnecting = false, showsActivity = false }: { app: AppState; isConnecting?: boolean; showsActivity?: boolean }) {
  const { loon, busy } = app
  const [isSettingUp, setIsSettingUp] = useState(isConnecting)
  // A widget can open the requests directly.
  const [isShowingActivity, setIsShowingActivity] = useState(showsActivity)

  const overlay = loon ? undefined : busy ? (
    <ProgressView />
  ) : (
    <ContentUnavailableView
      label={<Text>未连接 Loon</Text>}
      description={<Text>{app.loonErr || "在 Loon 中开启本机 MCP，再填入端口和密钥。"}</Text>}
      actions={[<Button title="设置连接" buttonStyle="borderedProminent" action={() => setIsSettingUp(true)} />]}
    />
  )

  return (
    <List
      navigationTitle="Loon"
      navigationBarTitleDisplayMode="inline"
      toolbar={{ cancellationAction: app.closeButton }}
      toast={toastOf(app)}
      refreshable={() => app.reload()}
      overlay={overlay}
      navigationDestination={{ isPresented: isShowingActivity, onChanged: setIsShowingActivity, content: <ActivityPage /> }}
      sheet={{
        isPresented: isSettingUp,
        onChanged: setIsSettingUp,
        content: (
          <NavigationStack preferredColorScheme="dark">
            <ConnectionPage app={app} onDone={() => setIsSettingUp(false)} />
          </NavigationStack>
        ),
      }}
    >
      {loon ? sections(app, loon) : null}
    </List>
  )
}

// A plain function rather than a component, so the list sees the sections directly.
function sections(app: AppState, loon: LoonData) {
  const { prefs, busy } = app
  const route = currentRoute({ loon, prefs })
  const result = route?.result
  const canTest = Boolean(route && !loon.stale && loon.canTest && measurable(route.node))
  const test = () => {
    HapticFeedback.selection()
    void app.test(route!.node)
  }
  const traffic: [string, string | undefined][] = [
    ["下载", loon.download === undefined ? undefined : fmtBytes(loon.download)],
    ["上传", loon.upload === undefined ? undefined : fmtBytes(loon.upload)],
    [prefs.monitor, prefs.monitor && loon.policy?.bytes !== undefined ? fmtBytes(loon.policy.bytes) : undefined],
    ["连接", loon.activeConns === undefined ? undefined : String(loon.activeConns)],
    ["内存", loon.usedMemory === undefined ? undefined : `${fmtBytes(loon.usedMemory)}${loon.memoryRatio === undefined ? "" : `（${Math.round(loon.memoryRatio * 100)}%）`}`],
  ]
  const known = traffic.filter((item): item is [string, string] => item[1] !== undefined)

  return (
    <>
      <Section>
        <VStack spacing={4} padding={{ top: 8 }} frame={{ maxWidth: "infinity" }} listRowBackground={<VStack />} listRowSeparator="hidden">
          <Button buttonStyle="plain" disabled={busy || !canTest} action={test} accessibilityLabel="测速">
            <VStack frame={{ width: 232, height: 232 * DIAL_HEIGHT, alignment: "top" }} contentShape="rect">
              <LatencyDial result={result} isDirect={route?.isDirect} hint={busy ? "请稍候" : canTest ? "轻点测速" : undefined} size={232} palette={APP_PALETTE} />
            </VStack>
          </Button>
          <Text font="title2" fontWeight="semibold" multilineTextAlignment="center" lineLimit={2}>
            {route ? nodeName(route.node) : "没有策略组"}
          </Text>
          <Text font="subheadline" foregroundStyle="secondaryLabel" multilineTextAlignment="center">
            {[route?.group, result && `${fmtAgo(result.t)}测速`].filter(Boolean).join(" · ") || (route?.isDirect ? "不经过代理" : modeLabel(loon.mode))}
          </Text>
        </VStack>
      </Section>

      {loon.stale || loon.warnings.length ? (
        <Section>
          <NavigationLink destination={<ConnectionPage app={app} />}>
            <HStack spacing={12}>
              <Image systemName="exclamationmark.triangle.fill" foregroundStyle={WARNING} accessibilityHidden />
              <VStack alignment="leading" spacing={2}>
                <Text>{loon.stale ? "连不上 Loon" : "部分数据不可用"}</Text>
                <Text font="subheadline" foregroundStyle="secondaryLabel">
                  {loon.stale ? `${app.loonErr || "请检查连接"}。下面是 ${fmtTime(loon.t, true)} 的数据。` : loon.warnings.join("；")}
                </Text>
              </VStack>
            </HStack>
          </NavigationLink>
        </Section>
      ) : null}

      <Section header={<Text>模式</Text>} footer={<Text>{loon.canMode || loon.stale ? (MODE_NOTES[loon.mode] ?? "") : "Loon 没有开放模式切换。"}</Text>}>
        {MODE_META.map((mode) => {
          const isOn = mode.id === loon.mode
          return (
            <Button
              key={mode.id}
              buttonStyle="plain"
              disabled={busy || isOn || !loon.canMode || Boolean(loon.stale)}
              accessibilityAddTraits={isOn ? "isSelected" : undefined}
              action={() => {
                HapticFeedback.selection()
                void app.switchMode(mode.id)
              }}
            >
              <HStack spacing={12} contentShape="rect">
                <Image systemName={mode.icon} foregroundStyle="secondaryLabel" frame={{ width: 24 }} accessibilityHidden />
                <Text foregroundStyle={isOn || loon.canMode ? "label" : "secondaryLabel"}>{mode.name}</Text>
                <Spacer />
                {isOn ? <Image systemName="checkmark" fontWeight="semibold" foregroundStyle="accentColor" accessibilityHidden /> : null}
              </HStack>
            </Button>
          )
        })}
      </Section>

      {route?.group ? (
        <Section header={<Text>线路</Text>}>
          <NavigationLink destination={<GroupPage app={app} name={route.group} />}>
            <ValueRow title={route.group} value={nodeName(route.node)} />
          </NavigationLink>
          {result && result.h.length > 1 ? (
            <VStack alignment="leading" spacing={8} padding={{ vertical: 6 }}>
              <LatencyHistory result={result} palette={APP_PALETTE} height={48} />
              <Text font="footnote" foregroundStyle="secondaryLabel" monospacedDigit>
                {historyNote(result.h)}
              </Text>
            </VStack>
          ) : null}
        </Section>
      ) : null}

      <Section footer={<Text>最近的请求命中了哪条规则，走了哪个节点。</Text>}>
        <NavigationLink title="规则动态" destination={<ActivityPage />} />
      </Section>

      {known.length ? (
        <Section header={<Text>流量</Text>} footer={<Text>从 Loon 上次清空请求记录算起。</Text>}>
          {known.map(([title, value]) => (
            <ValueRow key={title} title={title} value={value} />
          ))}
        </Section>
      ) : null}
    </>
  )
}
