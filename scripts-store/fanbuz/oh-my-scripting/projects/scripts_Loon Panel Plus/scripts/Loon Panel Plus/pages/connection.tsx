import { Button, HStack, Image, List, ProgressView, Section, SecureField, Spacer, Text, TextField, useState, Widget } from "scripting"
import { clearLoonCache } from "../loon"
import { getApiSecret, saveSecret } from "../settings"
import { WARNING } from "../theme"
import { AppState, toastOf } from "./shared"

/** `onDone` is for when the page is shown on its own rather than pushed. */
export function ConnectionPage({ app, onDone }: { app: AppState; onDone?: () => void }) {
  const [port, setPort] = useState(String(app.prefs.port))
  const [secret, setSecret] = useState("")
  const [hasSecret, setHasSecret] = useState(() => Boolean(getApiSecret()))
  const [isTesting, setIsTesting] = useState(false)
  const [problem, setProblem] = useState("")

  async function connect() {
    const next = Number(port.trim())
    if (!Number.isInteger(next) || next < 1 || next > 65535) {
      setProblem("端口是 1 到 65535 之间的数字。")
      return
    }
    setIsTesting(true)
    setProblem("")
    try {
      if (secret.trim()) {
        saveSecret(secret)
        setSecret("")
        setHasSecret(true)
      }
      clearLoonCache()
      app.updatePrefs({ port: next })
      await app.reload({ probe: true })
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "没有保存成功，请重试。")
    } finally {
      setIsTesting(false)
    }
  }

  async function removeSecret() {
    const isConfirmed = await Dialog.confirm({ title: "移除密钥？", message: "之后需要重新输入才能连接 Loon。", confirmLabel: "移除", cancelLabel: "取消" })
    if (!isConfirmed) return
    try {
      saveSecret("")
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "没有移除成功，请重试。")
      return
    }
    clearLoonCache()
    setHasSecret(false)
    Widget.reloadAll()
    await app.reload({ probe: true })
  }

  const { loon } = app
  const isLive = Boolean(loon && !loon.stale)
  const caps = loon?.capabilities
  const permissions: [string, boolean][] = [
    ["运行状态", Boolean(caps?.status)],
    ["策略组", Boolean(caps?.policies)],
    ["流量统计", Boolean(caps?.stats && loon?.download !== undefined)],
    ["内存", Boolean(caps?.memory && loon?.usedMemory !== undefined)],
    ["测速", Boolean(caps?.benchmark)],
    ["切换节点", Boolean(caps?.select)],
    ["切换模式", Boolean(caps?.mode)],
  ]
  const error = problem || app.loonErr

  return (
    <List
      navigationTitle="连接"
      navigationBarTitleDisplayMode="inline"
      toolbar={onDone ? { confirmationAction: <Button title="完成" action={onDone} /> } : undefined}
      toast={onDone ? undefined : toastOf(app)}
    >
      <Section footer={<Text>在 Loon 的设置中找到「AI / MCP」，开启本机服务，再把端口和密钥填到这里。只连接这台设备上的 Loon，密钥保存在钥匙串中。</Text>}>
        <HStack>
          <Text>端口</Text>
          <TextField title="端口" labelsHidden prompt="9270" value={port} onChanged={setPort} keyboardType="numberPad" multilineTextAlignment="trailing" />
        </HStack>
        <HStack>
          <Text>密钥</Text>
          <SecureField title="密钥" labelsHidden prompt={hasSecret ? "已保存" : "粘贴密钥"} value={secret} onChanged={setSecret} multilineTextAlignment="trailing" />
        </HStack>
      </Section>

      <Section>
        <Button disabled={isTesting} action={() => void connect()}>
          <HStack>
            <Text>{isTesting ? "正在连接" : "连接"}</Text>
            <Spacer />
            {isTesting ? <ProgressView /> : null}
          </HStack>
        </Button>
        {error && !isTesting ? (
          <Text font="subheadline" foregroundStyle={WARNING}>
            {error}
          </Text>
        ) : null}
      </Section>

      {isLive ? (
        <Section header={<Text>{`已连接${loon!.version ? ` · Loon ${loon!.version}` : ""}`}</Text>} footer={<Text>没有开放的项目，可以在 Loon 的 MCP 设置中打开。</Text>}>
          {permissions.map(([title, isOn]) => (
            <HStack key={title} accessibilityElement="combine">
              <Text>{title}</Text>
              <Spacer />
              {isOn ? <Image systemName="checkmark" fontWeight="semibold" foregroundStyle="secondaryLabel" accessibilityLabel="可用" /> : <Text foregroundStyle="secondaryLabel">未开放</Text>}
            </HStack>
          ))}
        </Section>
      ) : null}

      {hasSecret ? (
        <Section>
          <Button title="移除密钥" role="destructive" action={() => void removeSecret()} />
        </Section>
      ) : null}
    </List>
  )
}
