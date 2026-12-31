// UI only: renders account / channel / export state and reports
// intent via callbacks. It never touches the Telegram client,
// the archive, or the file system.

import {
  Button, HStack, Image, Menu, ProgressView, Spacer, Text, VStack,
} from "scripting"
import type { Channel } from "../../telegram"

export type ExportHomePageProps = {
  status: string
  loginLabel: string | null
  avatarPath: string | null
  channels: Channel[]
  selected: Channel | null
  busy: boolean
  exporting: boolean
  channelsLoading: boolean
  checkpointCount: number
  complete: boolean
  hasProgress: boolean
  onBack: () => void
  onLogin: () => void
  onSelectChannel: (channel: Channel) => void
  onRefreshChannels: () => void
  onStart: () => void
  onPause: () => void
  onSave: () => void
  onErase: () => void
  onOpenSettings: () => void
}

export function ExportHomePage(props: ExportHomePageProps) {
  const { loginLabel, selected, busy, exporting } = props
  // Export page in the same liquid-glass style as the filter home.
  return <VStack spacing={14} padding={{ horizontal: 14, top: 8 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}
      background="secondarySystemBackground"
      navigationContainerBackground="secondarySystemBackground"
      navigationTitle={props.status} navigationBarTitleDisplayMode="inline"
      toolbar={{
        cancellationAction: <Button title="筛选" action={props.onBack} />,
      }}>
      <HStack spacing={14} padding={16}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        glassEffect={{ type: "rect", cornerRadius: 20 }}>
        {loginLabel && props.avatarPath ?
          <Image filePath={props.avatarPath} resizable scaleToFill
            frame={{ width: 40, height: 40 }} clipShape="circle" /> :
          <Image systemName={loginLabel ? "person.crop.circle.fill" : "person.crop.circle"}
            font="largeTitle" foregroundStyle="systemBlue" />}
        <VStack alignment="leading" spacing={3}>
          <Text font="title3">{loginLabel ?? "未登录"}</Text>
          <Text font="caption" foregroundStyle="secondaryLabel">
            {loginLabel ? "已登录 · 可导出已加入的频道" : "登录后可导出你已加入的频道"}
          </Text>
        </VStack>
        <Spacer />
        {!loginLabel && <Button title="登录" buttonStyle="glass"
          action={props.onLogin} />}
      </HStack>

      <HStack spacing={8} frame={{ maxWidth: "infinity", height: 44 }}>
        {props.channels.length ?
          <Menu buttonStyle="plain" frame={{ maxWidth: "infinity" }} label={
            <HStack spacing={10} padding={{ horizontal: 14 }}
              frame={{ maxWidth: "infinity", height: 44 }}
              contentShape="capsule" glassEffect={{ type: "rect", cornerRadius: 22 }}>
              <Image systemName="megaphone.fill" foregroundStyle="systemOrange" />
              <Text foregroundStyle="accentColor" lineLimit={1}>
                {selected ? selected.name : "请选择频道"}
              </Text>
              <Spacer />
              <Image systemName="chevron.down" font="caption" foregroundStyle="accentColor" />
            </HStack>}>
            {props.channels.map(channel =>
              <Button key={channel.id} title={channel.name}
                systemImage={channel.id === selected?.id ? "checkmark" : undefined}
                action={() => props.onSelectChannel(channel)} />)}
          </Menu> :
          <HStack padding={{ horizontal: 14 }}
            frame={{ maxWidth: "infinity", height: 44 }}
            glassEffect={{ type: "rect", cornerRadius: 22 }}>
            <Text foregroundStyle="secondaryLabel">
              {loginLabel ? "正在获取频道列表…" : "登录后自动获取频道列表"}
            </Text>
            <Spacer />
          </HStack>}
        {loginLabel && !props.channelsLoading &&
          <Button accessibilityLabel="重新获取频道列表" buttonStyle="glass"
            fixedSize={{ horizontal: true, vertical: false }}
            action={props.onRefreshChannels}>
            <Image systemName="arrow.clockwise" frame={{ minWidth: 20, minHeight: 28 }} />
          </Button>}
      </HStack>

      <VStack alignment="leading" spacing={12} padding={16}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        glassEffect={{ type: "rect", cornerRadius: 20 }}>
        <HStack spacing={10}>
          <Text font="largeTitle" monospacedDigit>{`${props.checkpointCount}`}</Text>
          <Text foregroundStyle="secondaryLabel">条消息</Text>
          {exporting && <ProgressView />}
          {exporting && <Text foregroundStyle="secondaryLabel">正在获取…</Text>}
          <Spacer />
        </HStack>
        <Text font="caption" foregroundStyle="secondaryLabel">
          {!selected ? "先选择一个频道" :
            exporting ? "正在分页读取频道历史…" :
            props.complete ? "历史已全部读取完成" :
            props.hasProgress ? "有可继续的本地断点" : "将从最新消息读到最早可见的历史"}
        </Text>
        <HStack spacing={10}>
          {!exporting && <Button
            title={props.hasProgress && !props.complete ? "继续获取" : "获取聊天记录"}
            systemImage="arrow.down.circle.fill" buttonStyle="glass"
            frame={{ maxWidth: "infinity", height: 44 }}
            disabled={!selected || busy} action={props.onStart} />}
          {exporting && <Button title="暂停获取" systemImage="pause.circle.fill"
            buttonStyle="glass" frame={{ maxWidth: "infinity", height: 44 }}
            action={props.onPause} />}
          <Button title="保存" systemImage="square.and.arrow.down"
            buttonStyle="glass" frame={{ maxWidth: "infinity", height: 44 }}
            disabled={busy || !props.complete} action={props.onSave} />
        </HStack>
        {(props.hasProgress || props.complete) && <Button
          title="清除本频道进度…" systemImage="trash" role="destructive"
          disabled={busy && !exporting} action={props.onErase} />}
      </VStack>

      <Button title="设置" systemImage="gearshape" buttonStyle="glass"
        frame={{ maxWidth: "infinity", height: 44 }}
        action={props.onOpenSettings} />
      <Spacer />
    </VStack>
}
