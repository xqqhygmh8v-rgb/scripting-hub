// ============================================================
// ImportSourceUrlView — 从 URL 导入 .aix 图源
// ============================================================

import {
  Button,
  HStack,
  List,
  Section,
  Text,
  TextField,
  VStack,
  useState,
} from "scripting"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { IconBadge } from "../components/UI"
import { installSourceFromUrl } from "../sources/sourcePackage"
import { releaseWasmSource } from "../sources/wasmSource"

export function ImportSourceUrlView() {
  const [url, setUrl] = useState("")
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (busy) return
    const target = url.trim()
    if (!target) {
      setError("请输入 .aix 下载地址")
      return
    }
    if (!/^https?:\/\//i.test(target)) {
      setError("URL 必须以 http:// 或 https:// 开头")
      return
    }
    setBusy(true)
    setError("")
    setStatus("正在下载并安装图源…")
    try {
      const item = await installSourceFromUrl(target)
      releaseWasmSource(item.id)
      setStatus(`已导入「${item.name}」（v${item.version}）`)
    } catch (e: any) {
      setError(`导入失败：${String(e?.message || e || "未知错误")}`)
      setStatus("")
    }
    setBusy(false)
  }

  return (
    <List
      navigationTitle="从 URL 导入图源"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section title="图源地址">
        <TextField
          title=".aix 下载地址"
          prompt="https://example.com/source.aix"
          value={url}
          onChanged={(v) => {
            setUrl(v)
            if (error) setError("")
          }}
          textFieldStyle="bordered"
          autocorrectionDisabled
          textInputAutocapitalization="never"
        />
        <Button
          title={busy ? "正在导入…" : "导入图源"}
          systemImage="square.and.arrow.down.fill"
          action={submit}
          disabled={busy}
          buttonStyle="bordered"
        />
      </Section>

      {status ? (
        <Section>
          <Text font="subheadline" foregroundStyle="secondaryLabel">{status}</Text>
        </Section>
      ) : undefined}

      {error ? (
        <Section>
          <Text font="subheadline" foregroundStyle="systemRed">{error}</Text>
        </Section>
      ) : undefined}

      <Section title="说明">
        <HStack spacing={12} padding={{ vertical: 4 }}>
          <IconBadge systemName="info.circle.fill" color={ACCENT} size={36} />
          <VStack alignment="leading" spacing={2}>
            <Text font="subheadline">请提供图源包（.aix）的直链</Text>
            <Text font="caption" foregroundStyle="secondaryLabel">
              导入后会校验 source.json 与 main.wasm，并覆盖同 ID 的旧版本。源列表 JSON 请前往「源列表」添加。
            </Text>
          </VStack>
        </HStack>
      </Section>
    </List>
  )
}
