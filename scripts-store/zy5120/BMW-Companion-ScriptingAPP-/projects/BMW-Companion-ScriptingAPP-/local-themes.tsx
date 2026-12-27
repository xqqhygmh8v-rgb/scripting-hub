import { stopLocalTheme } from "./lab-settings"
import { Button, HStack, Image, ProgressView, Section, Spacer, Text, VStack, useEffect, useRef, useState } from "scripting"
import { FormList, Glyph, GroupTitle, SectionSurface, useLook } from "./lab-visual"
import { deleteLocal, inspectLocal, installLocal, listLocal, useLocal } from "./local-import"

type LocalTheme = ReturnType<typeof listLocal>[number]
type Preview = ReturnType<typeof inspectLocal> & { data: Data; image: UIImage }
const layoutNames = { classic: "经典", signature: "个性", tires: "胎压" }
const maxBytes = 2 * 1024 * 1024

async function pickTheme(): Promise<Data | null> {
  const paths = await DocumentPicker.pickFiles({ types: ["public.json"], allowsMultipleSelection: false })
  if (!paths?.length) return null
  try {
    const info = await FileManager.stat(paths[0])
    if (info.type !== "file" || !(info.size > 0)) throw Error("请选择有效的主题文件。")
    if (info.size > maxBytes) throw Error("主题包超过 2 MB，请在工坊重新导出。")
    const data = await FileManager.readAsData(paths[0])
    if (data.size !== info.size) throw Error("读取不完整，请重新选择文件。")
    return data
  } finally {
    DocumentPicker.stopAcessingSecurityScopedResources()
  }
}

export function LocalThemesPage({ afterChange }: { afterChange: () => void }) {
  const ui = useLook()
  const [items, setItems] = useState<LocalTheme[]>([])
  const [draft, setDraft] = useState<Preview | null>(null)
  const [issue, setIssue] = useState("")
  const [stage, setStage] = useState("")
  const pending = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const refresh = () => {
    try { setItems(listLocal()) } catch { setIssue("暂时无法读取本地主题，请重新打开此页。") }
  }
  const run = async (title: string, task: () => Promise<void>) => {
    if (pending.current) return
    pending.current = true
    setIssue("")
    setStage(title)
    try { await task() }
    catch (error) {
      if (mounted.current) setIssue(error instanceof Error && error.message ? error.message : "操作未完成，请重试。")
    } finally {
      pending.current = false
      if (mounted.current) setStage("")
    }
  }
  const changed = () => {
    afterChange()
    if (mounted.current) { setDraft(null); refresh() }
  }
  const choose = () => run("正在读取", async () => {
    const data = await pickTheme()
    if (!data || !mounted.current) return
    const info = inspectLocal(data)
    const image = UIImage.fromBase64String(info.cover)
    if (!image) throw Error("无法显示封面，请检查主题包。")
    setDraft({ ...info, data, image })
  })
  const remove = (item: LocalTheme) => run("移除主题", async () => {
    const ok = await Dialog.confirm({
      title: "移除「" + item.name + "」？",
      message: "仅移除小助手里的副本。工坊作品和原始文件会保留。",
      cancelLabel: "取消", confirmLabel: "移除",
    })
    if (ok && mounted.current) { deleteLocal(item.id); changed() }
  })
  const known = draft && items.some(item => item.id === draft.id)
  const busy = !!stage
  return <FormList pageProps={{
    ...ui.page, navigationTitle: "本地主题", navigationBarTitleDisplayMode: "inline", onAppear: refresh,
  }}>
    <Section footer={!draft ? <Text font="footnote">选择主题工坊导出的 .bmwtheme.json 文件，可先预览再使用。</Text> : undefined}>
      {draft ? <VStack spacing={12} listRowBackground={<SectionSurface />} padding={{ vertical: 6 }}>
        <Image image={draft.image} resizable scaleToFit renderingMode="original" frame={{ maxWidth: 338 }}
          clipShape={ui.insetShape} accessibilityLabel="主题封面" />
        <VStack spacing={4}>
          <Text font="headline" foregroundStyle={ui.ink} lineLimit={2}>{draft.name}</Text>
          {draft.author ? <Text font="subheadline" foregroundStyle={ui.muted} lineLimit={2}>作者 · {draft.author}</Text> : null}
          <Text font="footnote" foregroundStyle={ui.muted}>
            {layoutNames[draft.layout]}布局 · 跟随系统配色{known ? " · 已导入" : ""}
          </Text>
        </VStack>
        <HStack spacing={16}>
          <Button title="取消" buttonStyle="borderless" frame={{ minHeight: 44 }} disabled={busy}
            action={() => { setDraft(null); setIssue("") }} />
          <Button title={known ? "使用主题" : "导入并使用"} disabled={busy} buttonStyle="borderedProminent"
            action={() => run("正在应用", async () => { await installLocal(draft.data); changed() })} />
        </HStack>
      </VStack> : <Button disabled={busy} title="从文件导入" systemImage="square.and.arrow.down" action={choose} />}
      {!draft && items.some(item=>item.active) ? <Button title="恢复默认外观" disabled={busy}
        action={()=>run("切换外观",async()=>{stopLocalTheme();changed()})}/> : null}
      {busy ? <HStack spacing={10}><ProgressView /><Text font="subheadline" foregroundStyle={ui.muted}>{stage}</Text></HStack> : null}
      {issue ? <Text font="footnote" foregroundStyle={ui.warning}>{issue}</Text> : null}
    </Section>
    <Section header={<GroupTitle title="已导入" />}
      footer={items.length ? <Text font="footnote">轻点主题设为日常外观。开启「节日优先」时，节日主题会优先显示。</Text> : undefined}>
      {items.length === 0 ? <Text font="subheadline" foregroundStyle={ui.muted}>还没有导入主题</Text> : null}
      {items.map(item => <HStack key={item.id} spacing={4}>
        <Button buttonStyle="plain" disabled={busy || !!draft || item.active}
          action={() => run("正在应用", async () => { useLocal(item.id); changed() })}>
          <HStack spacing={10} frame={{ maxWidth: Infinity, minHeight: 48 }} contentShape="rect">
            {item.path ? <Image filePath={item.path} resizable scaleToFit renderingMode="original"
              frame={{ width: 80, height: 38 }} clipShape={{ type: "rect", cornerRadius: 8 }} /> : <Glyph name="photo" />}
            <VStack alignment="leading" spacing={3}>
              <Text font="body" fontWeight="medium" foregroundStyle={ui.ink} lineLimit={2}>{item.name}</Text>
              {item.author ? <Text font="footnote" foregroundStyle={ui.muted} lineLimit={1}>{item.author}</Text> : null}
            </VStack>
            <Spacer minLength={0} />
            {item.active ? <Image systemName="checkmark.circle.fill" foregroundStyle={ui.good} accessibilityLabel="已设为日常" /> : null}
          </HStack>
        </Button>
        <Button buttonStyle="plain" role="destructive" accessibilityLabel={"移除" + item.name}
          disabled={busy || !!draft} action={() => remove(item)}>
          <Image systemName="trash" foregroundStyle={ui.muted} frame={{ width: 44, height: 44 }} contentShape="rect" />
        </Button>
      </HStack>)}
    </Section>
  </FormList>
}
