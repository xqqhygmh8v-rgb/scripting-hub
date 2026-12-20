// ============================================================
// SourceListsView — 源列表管理（官方 SourceList JSON）
// ============================================================

import {
  Button,
  HStack,
  Image,
  List,
  NavigationLink,
  Section,
  Spacer,
  Text,
  TextField,
  VStack,
  useEffect,
  useState,
} from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { addSourceListUrl, loadSourceLists, SourceListInfo } from "../sources/sourceLists"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { LoadingState } from "../components/UI"
import { SourceListDetailView } from "./SourceListDetailView"

export function SourceListsView() {
  const [urls, setUrls] = useState<string[]>(() => StorageManager.getSourceListUrls())
  const [lists, setLists] = useState<SourceListInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const [error, setError] = useState("")
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    let alive = true
    const current = StorageManager.getSourceListUrls()
    setUrls(current)
    if (current.length === 0) {
      setLists([])
      setLoading(false)
      return () => {
        alive = false
      }
    }
    setLoading(true)
    loadSourceLists(current, reloadTick > 0)
      .then((res) => {
        if (!alive) return
        setLists(res)
        setLoading(false)
      })
      .catch(() => {
        if (!alive) return
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [reloadTick])

  async function addList() {
    if (busy) return
    const target = input.trim()
    if (!target) {
      setError("请输入源列表 URL")
      return
    }
    if (StorageManager.getSourceListUrls().includes(target)) {
      setError("该源列表已添加")
      return
    }
    setBusy(true)
    setError("")
    setStatus("正在校验源列表…")
    try {
      const info = await addSourceListUrl(target)
      setInput("")
      setStatus(`已添加源列表「${info.name}」（${info.sources.length} 个源）`)
      setReloadTick((t) => t + 1)
    } catch (e: any) {
      setError(`添加失败：${String(e?.message || e || "未知错误")}`)
      setStatus("")
    }
    setBusy(false)
  }

  function removeList(url: string) {
    StorageManager.removeSourceListUrl(url)
    setUrls((prev) => prev.filter((u) => u !== url))
    setLists((prev) => prev.filter((l) => l.url !== url))
    setStatus("已移除源列表")
    setError("")
  }

  return (
    <List
      navigationTitle="源列表"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section title="添加源列表">
        <TextField
          title="源列表 URL"
          prompt="https://example.com/sources.json"
          value={input}
          onChanged={(v) => {
            setInput(v)
            if (error) setError("")
          }}
          textFieldStyle="bordered"
          autocorrectionDisabled
          textInputAutocapitalization="never"
        />
        <Button
          title={busy ? "正在添加…" : "添加源列表"}
          systemImage="plus.circle.fill"
          action={addList}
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

      <Section title="已添加的源列表">
        {loading ? (
          <LoadingState text="正在加载源列表…" />
        ) : lists.length === 0 ? (
          <Text font="caption" foregroundStyle="secondaryLabel">
            暂无源列表。添加后，源管理页会按源列表展示可安装的图源。
          </Text>
        ) : (
          lists.map((list) => (
            <HStack spacing={12} padding={{ vertical: 4 }}>
              <NavigationLink destination={<SourceListDetailView url={list.url} />}>
                <HStack
                  spacing={8}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                  contentShape="rect"
                >
                  <VStack alignment="leading" spacing={2}>
                    <Text font="headline" lineLimit={1}>{list.name}</Text>
                    <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>{list.url}</Text>
                    {list.error ? (
                      <Text font="caption2" foregroundStyle="systemRed" lineLimit={2}>
                        加载失败：{list.error}
                      </Text>
                    ) : (
                      <Text font="caption2" foregroundStyle="secondaryLabel">
                        {list.sources.length} 个源
                      </Text>
                    )}
                  </VStack>
                  <Spacer />
                  <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
                </HStack>
              </NavigationLink>
              <Button
                buttonStyle="plain"
                action={() => removeList(list.url)}
                accessibilityLabel="移除源列表"
              >
                <Image systemName="trash" font={15} foregroundStyle="systemRed" />
              </Button>
            </HStack>
          ))
        )}
      </Section>

      <Section title="说明">
        <Text font="caption" foregroundStyle="secondaryLabel">
          源列表是官方格式的 JSON（包含 name 与 sources 数组），支持相对地址。添加后可在源管理页直接安装其中的图源。
        </Text>
      </Section>
    </List>
  )
}
