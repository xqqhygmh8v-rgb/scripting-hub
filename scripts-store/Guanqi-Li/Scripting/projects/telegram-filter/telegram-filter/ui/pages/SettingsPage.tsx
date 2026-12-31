// UI only: settings / login / API-configuration forms.
// Values and callbacks come from the app layer; saving credentials
// and signing in are scheduled there, not here.

import {
  Button, HStack, Image, Label, List, Section, Spacer, Text, TextField,
  VStack,
} from "scripting"
import { maskApiId } from "../../domain/format"
import type { Operation, Page } from "../../domain/types"
import { hideKeyboard } from "../../platform/runtime"
import type { Observable } from "../../platform/runtime"

export type SettingsPageProps = {
  page: Exclude<Page, "filter" | "home">
  toastPresented: Observable<boolean>
  toastMessage: string
  savedApiId: number | null
  loginLabel: string | null
  busy: boolean
  operation: Operation | undefined
  apiId: string
  apiHash: string
  phone: string
  onBack: () => void
  onApiIdChange: (value: string) => void
  onApiHashChange: (value: string) => void
  onPhoneChange: (value: string) => void
  onSignIn: () => void
  onSaveApi: () => void
  onClearApi: () => void
  onOpenApi: () => void
  onSignOutRemote: () => void
  onSignOutLocal: () => void
  onClearArchives: () => void
}

const TITLES: Record<SettingsPageProps["page"], string> = {
  settings: "设置", login: "登录 Telegram", api: "Telegram API 配置",
}

export function SettingsPage(props: SettingsPageProps) {
  const { page, busy, savedApiId, loginLabel } = props
  return <List navigationTitle={TITLES[page]}
      toast={{
        isPresented: props.toastPresented, message: props.toastMessage,
        duration: 3, position: "top",
      }} navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      scrollDismissesKeyboard="immediately"
      toolbar={{
        cancellationAction: <Button title="返回" action={props.onBack} />,
        keyboard: <HStack padding>
          <Spacer />
          <Button title="完成" action={() => hideKeyboard()} />
        </HStack>,
      }}>

      {(page === "api" || page === "login") && <>
        {savedApiId !== null && <Section>
          <HStack spacing={10}>
            <Image systemName="checkmark.seal.fill" />
            <VStack alignment="leading" spacing={2}>
              <Text>已保存 API 配置</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                {`API ID ${maskApiId(savedApiId)} · ${page === "login" ? "Hash 留空将自动使用已保存的" : "在下方填写可更换"}`}
              </Text>
            </VStack>
            <Spacer />
          </HStack>
          {page === "api" && <Button title="清除已保存的 API 配置" role="destructive"
            disabled={busy} action={props.onClearApi} />}
        </Section>}
        <Section header={<Text>{savedApiId !== null && page === "api" ? "更换为新的配置" : "第一步 · Telegram API"}</Text>}
          footer={<Text>
            {page === "login"
              ? "在 my.telegram.org 的 API development tools 申请。若之前在设置里保存过，这两项可以留空。"
              : "在 my.telegram.org 的 API development tools 申请，只保存在本机钥匙串。"}
          </Text>}>
          <TextField title="API ID" prompt="数字 API ID" value={props.apiId}
            onChanged={props.onApiIdChange} disabled={busy} />
          <TextField title="API Hash"
            prompt={savedApiId !== null && page === "login" ? "已保存，留空不变" : "32 位 API Hash"}
            value={props.apiHash}
            onChanged={props.onApiHashChange} autocorrectionDisabled disabled={busy} />
        </Section>
        {page === "login" ?
          <Section header={<Text>第二步 · 手机号</Text>}
            footer={<Text>点继续登录后，验证码和两步验证密码会以弹窗形式让你填写。</Text>}>
            <TextField title="手机号" prompt="含国际区号，例如 +86…" value={props.phone}
              onChanged={props.onPhoneChange} disabled={busy} />
            <Button title={props.operation === "login" ? "正在登录…" : "继续登录"}
              disabled={busy} action={props.onSignIn} />
          </Section> :
          <Section>
            <Button title="保存 API 配置" disabled={busy}
              action={props.onSaveApi} />
          </Section>}
      </>}

      {page === "settings" && <>
        <Section header={<Text>登录与凭据</Text>}
          footer={loginLabel ? <Text>已登录时不能修改 API 配置，先退出登录再改。</Text> : undefined}>
          <HStack spacing={12}>
            <Image systemName={savedApiId !== null ? "checkmark.seal.fill" : "key"} />
            <VStack alignment="leading" spacing={2}>
              <Text>{savedApiId !== null ? "API 配置已保存" : "API 配置未设置"}</Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                {savedApiId !== null ? `API ID ${maskApiId(savedApiId)} · 登录时自动使用` : "登录前需要先填写"}
              </Text>
            </VStack>
            <Spacer />
          </HStack>
          <Button title={savedApiId !== null ? "查看或更换 API 配置" : "设置 API ID 与 API Hash"}
            systemImage="key" disabled={busy || !!loginLabel}
            action={props.onOpenApi} />
          <Button title="退出 Telegram 登录…" disabled={busy || !loginLabel}
            role="destructive" action={props.onSignOutRemote} />
          <Button title="清除本机登录信息…" disabled={busy}
            role="destructive" action={props.onSignOutLocal} />
        </Section>
        <Section header={<Text>本地导出缓存</Text>}
          footer={<Text>删除所有账号的频道分页和断点，已保存的导出文件不受影响。</Text>}>
          <Button title="删除导出缓存…" disabled={busy}
            role="destructive" action={props.onClearArchives} />
        </Section>
        <Section footer={<Text>Telegram聊天记录筛选 2.2.2 · 凭据与会话只存在本机钥匙串</Text>}>
          <Label title={loginLabel ? `当前账号：${loginLabel}` : "当前未登录"}
            systemImage="person.crop.circle" />
        </Section>
      </>}

    </List>
}
