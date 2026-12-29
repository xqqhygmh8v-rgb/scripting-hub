import { Button, EnvironmentValuesReader, HStack, Image, Picker, RoundedRectangle, Spacer, Text, VStack, Widget, useEffect, useState } from "scripting"
import { palette } from "./appearance"
import { swatches } from "./catalog"
import { current, FAMILIES, groups, saveSettings, selectSwatch, STYLES } from "./settings"
import { FixedRows, Lookbook } from "./lookbook"
import { useSelection } from "./gallery"
import type { PreviewSelection } from "./gallery"
import type { Panel } from "./lookbook"
import type { Settings } from "./settings"

type Props = {
  initialPanel?: Panel
  selection: PreviewSelection
  sampleOnly: boolean
}

export function AppearanceControls({ initialPanel, selection, sampleOnly }: Props) {
  return (
    <VStack spacing={10} alignment="leading">
      <Lookbook initialPanel={initialPanel} selection={selection} sampleOnly={sampleOnly} />
      <PaletteControls selection={selection} sampleOnly={sampleOnly} />
    </VStack>
  )
}

// Save feedback updates this control only, not the 198-color picker or gallery.
function changed(saved:Settings,draft:Settings) {
  if (saved===draft) return false
  return saved.style !== draft.style || saved.openRing !== draft.openRing ||
    FAMILIES.some(f => saved.selected[f.key] !== draft.selected[f.key]) ||
    STYLES.some(s => (saved.palettes[s.id] ?? s.palette) !== (draft.palettes[s.id] ?? s.palette))
}

function ApplyButton({selection,draft}:{selection:PreviewSelection,draft:Settings}) {
  const [state] = useState(()=>({saved:selection.value, version:0, writing:false, refreshPending:false, lastRequestedAt:-Infinity, mounted:true}))
  type Notice="idle"|"saved"|"requesting"|"requested"|"cooldown"|"writeFailed"|"refreshFailed"
  const [notice,publish] = useState<{kind:Notice}>({kind:"idle"})
  useEffect(()=>{state.mounted=true; return ()=>{state.mounted=false}},[state])
  function requestRefresh() {
    const version=state.version
    if (!state.mounted || state.refreshPending || changed(state.saved,selection.value)) return
    if (Date.now()-state.lastRequestedAt<30_000) {publish({kind:notice.kind==="requested" ? "requested" : "cooldown"});return}
    state.refreshPending=true
    publish({kind:"requesting"})
    // Separate, explicit action. This API requests ALL user widget timelines.
    // Never announce that iOS has actually rendered the saved appearance.
    setTimeout(()=>{
      try {
        if (!state.mounted || state.version!==version) return
        if (changed(state.saved,selection.value)) {publish({kind:"saved"});return}
        Widget.reloadUserWidgets()
        state.lastRequestedAt=Date.now()
        publish({kind:"requested"})
      } catch {
        if (state.mounted) publish({kind:"refreshFailed"})
      } finally {
        state.refreshPending=false
      }
    },32)
  }
  function apply() {
    const latest=selection.value
    if (!state.mounted || state.writing || !changed(state.saved,latest)) return
    state.writing=true
    try {
      if (!saveSettings(latest)) {
        publish({kind:"writeFailed"})
        return
      }
      // Update the authoritative snapshot before returning to a queued tap.
      state.saved=latest
      state.version++
      publish({kind:"saved"})
    } finally {
      state.writing=false
    }
  }
  const dirty=changed(state.saved,draft)
  return <VStack spacing={3} alignment="trailing">
    <Button title="应用到桌面" buttonStyle="borderedProminent" disabled={!dirty} action={apply} />
    {notice.kind==="writeFailed" && dirty ? <Text font="caption" foregroundStyle="secondaryLabel">未能保存，可重试。</Text> :
      !dirty ? <VStack spacing={3} alignment="trailing">
        <Text font="caption" foregroundStyle="secondaryLabel">{notice.kind==="refreshFailed" ? "外观已保存，刷新请求失败。" :
          notice.kind==="requested" ? "已请求刷新，显示时间由系统决定。30 秒内不重复提交。" :
          notice.kind==="cooldown" ? "30 秒内不重复请求，桌面等待系统更新。" :
          state.version>0 ? "已保存，等待系统刷新。" : "桌面按系统时机更新。"}</Text>
        <Button title="请求刷新小组件" controlSize="small"
          accessibilityLabel="请求系统刷新用户小组件" disabled={notice.kind==="requesting"} action={requestRefresh} />
      </VStack> : null}
  </VStack>
}

function PaletteControls({selection,sampleOnly}: Props) {
  const draft = useSelection(selection,s=>[s.style,current(s).swatch.id,s.openRing].join("-"))
  const { style, swatch } = current(draft)

  // Browse groups without implicitly picking the first swatch in each one.
  const [browsing,setBrowsing] = useState<{forDraft:Settings,group:string} | null>(null)
  const group = browsing?.forDraft===draft ? browsing.group : swatch.group
  const colors = swatches.filter(s => s.group === group)
  function update(next: Settings) {
    if (browsing) setBrowsing(null)
    selection.update(next)
  }
  function choose(id: string) {
    const target = swatches.find(s => s.id === id)
    if (target && target.id !== current(selection.value).swatch.id) update(selectSwatch(selection.value, target))
    else setBrowsing(null)
  }
  return (
    <VStack spacing={10} alignment="leading">
      <HStack spacing={6}>
        <Text font="subheadline" bold>配色</Text>
        <Picker title="色系" pickerStyle="menu" value={group}
          onChanged={(v:string)=>setBrowsing({forDraft:selection.value,group:v})}>
          {groups.map(g=><Text key={g} tag={g}>{g}</Text>)}
        </Picker>
        <Spacer minLength={0} />
        {group === swatch.group
          ? <Text font="caption" foregroundStyle="secondaryLabel">{swatch.id+" "+swatch.name}</Text>
          : <Button title={swatch.id+" "+swatch.name} systemImage="arrow.uturn.backward"
              controlSize="small" action={()=>setBrowsing(null)} />}
      </HStack>
      <EnvironmentValuesReader keys={["colorScheme"]}>
        {env => (
          <FixedRows columns={4} key={group} items={colors.map(s=>{
              const p = palette(selectSwatch(draft,s),env.colorScheme)
              const selected = s.id === swatch.id
              return (
                <Button key={s.id} buttonStyle="plain" action={()=>choose(s.id)}
                  accessibilityLabel={"配色 "+s.id+" "+s.name+(selected ? "，已选" : "")}>
                  <VStack spacing={5} padding={7} frame={{maxWidth:"infinity"}}
                    background={<RoundedRectangle cornerRadius={12} fill={p.background} />}
                    overlay={<RoundedRectangle cornerRadius={12}
                      stroke={{shapeStyle:selected ? p.ink : p.line,strokeStyle:{lineWidth:selected ? 2 : 0.75}}} />}>
                    <HStack spacing={2}>
                      {p.acc.map((color,i)=><RoundedRectangle key={String(i)} cornerRadius={4}
                        fill={color} frame={{maxWidth:"infinity",height:14}} />)}
                    </HStack>
                    <HStack spacing={2} foregroundStyle={p.ink}>
                      {selected && <Image systemName="checkmark" onAppear={selection.trace ? ()=>selection.trace?.(style.id,"colorMs") : undefined} font={10} bold />}
                      <Text font={12} fontWeight={selected ? "bold" : "medium"} lineLimit={1} minScaleFactor={0.65}>{s.name}</Text>
                    </HStack>
                  </VStack>
                </Button>
              )
            })} />
        )}
      </EnvironmentValuesReader>
      <HStack spacing={8}>
        <Button title="恢复原配" buttonStyle="bordered" controlSize="small" action={() => choose(current(selection.value).style.palette)} />
        {style.id === "U6" && <Button title="一点蓝" buttonStyle="bordered" controlSize="small" action={() => choose("P192")} />}
        <Spacer minLength={0} />
        {!sampleOnly && <ApplyButton selection={selection} draft={draft} />}
      </HStack>
      <Text font="footnote" foregroundStyle="secondaryLabel">
        {sampleOnly ? "所有缩略图使用示例数据。" :
          "收藏会立即保存样式和配色。点「应用到桌面」才会更新 Studio 小号和中号。"}
      </Text>
    </VStack>
  )
}
