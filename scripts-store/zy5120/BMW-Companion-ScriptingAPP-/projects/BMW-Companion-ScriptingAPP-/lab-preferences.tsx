import { Button, HStack, Image, Link, NavigationLink, Picker, Rectangle, Script, ScrollView,
  Section, Spacer, SVG, Text, VStack, Widget, useMemo, useState, useColorScheme, LazyVStack } from "scripting"
import { WidgetFeedbackPage } from "./widget-feedback-page"
import { ConnectionPage } from "./connection-page"
import { CustomizePage } from "./customize-page"
import { homeStyle, setHomeStyle, type HomeStyle } from "./lab-dashboard"
import { connectionStatusLabel } from "./refresh"
import { CHANGELOG, CURRENT_VERSION, type VersionNote } from "./changelog"
import { DEFAULT_LOW_BAR, LOW_BAR_CHOICES, lowBarFor } from "./domain"
import { loadSettings, loadSnapshot, saveSettings } from "./storage"
import { reloadAfterSync, traceFailure } from "./widget-sync"

import { carGroupURL, FormList, useLook, GroupTitle, Glyph, SectionSurface } from "./lab-visual"

const choices = [
  { id:"A", title:"爱车总览", detail:"大幅车图，下方显示续航和车况。" },
  { id:"B", title:"数字仪表", detail:"弧形表盘，集中显示续航和油电量。" },
  { id:"C", title:"紧凑车况", detail:"车图和续航并排，四轮胎压一目了然。" },
] as const

// 手绘缩略布局只表示结构，不加载真实地图或车图。
function miniature(id:HomeStyle,dark:boolean) {
  const car = '<path d="M-22 0L-19-5L-10-7L-4-12Q5-14 11-11L17-6L22-4V1H-22Z" fill="#5C7189"/><path d="M-7-7L-2-11H8L14-7Z" fill="#D6E5F6"/><g fill="#1B324D"><circle cx="-13" r="3.5"/><circle cx="14" r="3.5"/></g>'
  const content=id==="A"
    ? '<rect x="6" y="6" width="84" height="44" rx="7" fill="#FFF"/><g transform="translate(47 28) scale(1.25)">'+car+'</g><path d="M15 41H81" stroke="#D5E4FA" stroke-width="4"/><path d="M15 41H56" stroke="#1B76E9" stroke-width="4"/><path d="M10 59H40M55 59H86" stroke="#B3C8E4" stroke-width="7"/>'
    : id==="B"
    ? '<path d="M15 44A33 33 0 1 1 81 44" stroke="#485968" fill="none" stroke-width="4"/><path d="M15 44A33 33 0 0 1 57 9" stroke="#78D9FF" fill="none" stroke-width="4"/><path d="M39 24H57" stroke="white" stroke-width="5"/><g transform="translate(48 45)">'+car+'</g><path d="M23 57H73" stroke="#728BA3" stroke-width="3"/>'
    : '<g transform="translate(65 28) scale(0.97)">'+car+'</g><path d="M12 17H32" stroke="#076969" stroke-width="7"/><path d="M11 28H31M10 40H86M10 53H34M62 53H86" stroke="#A7CECA" stroke-width="4"/><path d="M11 28H20M10 40H40M10 53H19M62 53H70" stroke="#138582" stroke-width="4"/><rect x="43" y="47" width="10" height="17" rx="4" fill="#607F85"/>'
  const paper=dark
    ? (id==="A"?"#1F3650":id==="B"?"#1C2B3D":"#173734")
    : (id==="A"?"#EBF2FB":id==="B"?"#E4EFFC":"#ECF7F6")
  const drawing=dark
    ? content.replace("#FFF","#29415D").replace("#1B76E9","#86BAFF").replace("#076969","#70DFD6").replace("#138582","#70DFD6")
    : content.replace("#78D9FF","#0871BC").replace("#485968","#A5C1DF").replace('stroke="white"','stroke="#1F3550"')
  return '<svg width="96" height="69" viewBox="0 0 96 69" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round"><rect width="96" height="69" rx="10" fill="'+paper+'"/>'+drawing+'</svg>'
}

function StyleChooser({style,choose}:{style:HomeStyle;choose:(id:HomeStyle)=>void}) {
  const ui=useLook(style)
  const dark=useColorScheme()==="dark"
  return <HStack spacing={6} alignment="top" frame={{maxWidth:Infinity}}
    padding={{horizontal:12,vertical:12}} background={ui.hero} clipShape={ui.shape}
    listRowInsets={0} listRowBackground={<Rectangle fill="clear"/>}>
    {choices.map(item=><Button key={item.id} frame={{maxWidth:Infinity}} buttonStyle="plain" action={()=>choose(item.id)}
      accessibilityLabel={item.title} accessibilityValue={item.id===style?"已选":"未选"}>
      <VStack spacing={6} padding={{horizontal:2,vertical:7}} frame={{maxWidth:Infinity}}
        contentShape="rect" clipShape={{type:"rect",cornerRadius:13,style:"continuous"}}>
        <SVG code={miniature(item.id,dark)} resizable scaleToFit renderingMode="original" accessibilityHidden
          frame={{maxWidth:103,minHeight:58,maxHeight:58}}/>
        <Text font="footnote" fontWeight="semibold" lineLimit={2} minScaleFactor={0.8} multilineTextAlignment="center"
          foregroundStyle={item.id===style?ui.accent:ui.ink}>{item.title}</Text>
        <Image systemName={item.id===style?"checkmark.circle.fill":"circle"} font="subheadline"
          foregroundStyle={item.id===style?ui.accent:ui.muted}/>
      </VStack>
    </Button>)}
  </HStack>
}

function pressurePreference() {
  const snapshot = loadSnapshot()
  const settings = loadSettings()
  const key = (snapshot.vin || (snapshot.source === "fixture" ? snapshot.localVehicleId : settings.selectedVin) || "").toUpperCase()
  return { key, bar: lowBarFor(settings, key) }
}

export function SettingsPage() {
  const settings0 = loadSettings()
  const [style, setStyle] = useState(() => homeStyle())
  const chooseHome = (value: string) => {
    if (setHomeStyle(value)) setStyle(homeStyle())
    else void Dialog?.alert?.({ title:"未能保存首页样式", message:"请稍后重试。", buttonLabel:"好" })
  }
  const [connectionLabel, setConnectionLabel] = useState(() => connectionStatusLabel())
  const [pressure, setPressure] = useState(pressurePreference)
  const persistPressure = (bar: number) => {
    if (!pressure.key || bar === pressure.bar || !LOW_BAR_CHOICES.includes(bar)) return
    const settings = loadSettings()
    const tireLowBarByVin = { ...settings.tireLowBarByVin, [pressure.key]: bar }
    try {
      saveSettings({ ...settings, tireLowBarByVin }, true)
    } catch {
      void Dialog.alert({ title:"未能保存低胎压提醒", message:"请稍后重试。", buttonLabel:"好" })
      return
    }
    setPressure({ ...pressure, bar })
    void reloadAfterSync(loadSnapshot(), "appearance").catch(error => traceFailure("appearance", error))
  }
  // 组件刷新间隔（分钟）：快照超过该时长未更新时，组件渲染时自动拉新
  const [refreshMinutes, setRefreshMinutes] = useState(settings0.refreshIntervalMinutes ?? 30)
  const persistRefreshMinutes = (value: number) => {
    setRefreshMinutes(value)
    saveSettings({ ...loadSettings(), refreshIntervalMinutes: value })
    Widget.reloadAll()
  }
  // 油耗显示：选择显示的类别（上次行程 / 本月平均）
  const [fuelConsumptionMode, setFuelConsumptionMode] = useState<"lastTrip" | "monthly">(settings0.fuelConsumptionMode ?? "lastTrip")
  const persistFuelConsumptionMode = (value: "lastTrip" | "monthly") => {
    setFuelConsumptionMode(value)
    saveSettings({ ...loadSettings(), fuelConsumptionMode: value })
    Widget.reloadAll()
  }

  const customizeDestination = useMemo(() => <CustomizePage />, [])
  const connectionDestination = useMemo(() => <ConnectionPage />, [])

  const feedbackDestination = useMemo(() => <WidgetFeedbackPage />, [])

  const aboutDestination = useMemo(() => <AboutPage />, [])
  const ui=useLook(style)
  return <FormList pageProps={{...ui.page, navigationTitle:"设置", navigationBarTitleDisplayMode:"inline",
    onAppear:()=>{setConnectionLabel(connectionStatusLabel());setStyle(homeStyle());setPressure(pressurePreference())}}}>
    <Section header={<GroupTitle title="首页样式"/>}
      footer={<Text font="footnote">{choices.find(item=>item.id===style)?.detail ?? ""}</Text>}>
      <StyleChooser style={style} choose={chooseHome}/>
    </Section>
    <Section>
      <NavigationLink destination={connectionDestination}>
        <HStack spacing={11} frame={{minHeight:30}}>
          <Glyph name="car.fill"/>
          <Text>车辆与账号</Text><Spacer/>
          <Text font="subheadline" foregroundStyle={ui.muted}>{connectionLabel}</Text>
        </HStack>
      </NavigationLink>
      <NavigationLink destination={customizeDestination}>
        <HStack spacing={11} frame={{minHeight:30}}>
          <Glyph name="paintpalette.fill"/>
          <Text>外观与组件</Text><Spacer/>
          <Text font="footnote" foregroundStyle={ui.muted}>主题与车图</Text>
        </HStack>
      </NavigationLink>
    </Section>
    <Section header={<GroupTitle title="车况与刷新"/>}
      footer={<Text font="footnote">达到间隔后，系统下次唤醒组件时刷新车况。低胎压提醒仅对当前车辆生效，低于所选值时提醒，原车告警始终保留。</Text>}>
      <Picker title="刷新间隔" systemImage="arrow.clockwise" pickerStyle="menu"
        value={String(refreshMinutes)} onChanged={(value:string)=>persistRefreshMinutes(Number(value))}>
        <Text tag="15">15 分钟</Text><Text tag="30">30 分钟</Text>
        <Text tag="60">60 分钟</Text><Text tag="120">2 小时</Text>
      </Picker>
      <Picker title="油耗显示" systemImage="flame.fill" pickerStyle="menu"
        value={fuelConsumptionMode} onChanged={(value:string)=>persistFuelConsumptionMode(value==="monthly"?"monthly":"lastTrip")}>
        <Text tag="lastTrip">上次行程</Text><Text tag="monthly">本月平均</Text>
      </Picker>
      <Picker title="低胎压提醒" systemImage="tirepressure" pickerStyle="menu" disabled={!pressure.key}
        value={pressure.bar.toFixed(1)} onChanged={(value:string)=>persistPressure(Number(value))}>
        {LOW_BAR_CHOICES.map(bar => <Text key={bar} tag={bar.toFixed(1)}>
          {bar.toFixed(1) + " bar" + (bar === DEFAULT_LOW_BAR ? "（默认）" : "")}
        </Text>)}
      </Picker>
    </Section>
    <Section>
      <NavigationLink destination={feedbackDestination}>
        <HStack spacing={11} frame={{minHeight:30}}>
          <Glyph name="bubble.left"/>
          <Text>小组件问题反馈</Text><Spacer minLength={0}/>
        </HStack>
      </NavigationLink>
      <NavigationLink destination={aboutDestination}>
        <HStack spacing={11} frame={{minHeight:30}}>
          <Glyph name="info.circle"/>
          <Text>关于</Text><Spacer/>
          <Text font="subheadline" foregroundStyle={ui.muted}>{CURRENT_VERSION}</Text>
        </HStack>
      </NavigationLink>
    </Section>
  </FormList>
}

function AboutPage() {
  const [visible,setVisible]=useState(false)
  const ui=useLook()
  return <FormList pageProps={{...ui.page, navigationTitle:"关于", navigationBarTitleDisplayMode:"inline",
    sheet:{isPresented:visible,onChanged:setVisible,content:<UpdateSheet notes={CHANGELOG} onClose={()=>setVisible(false)}/>}}}>
    <Section>
      <VStack spacing={6} padding={{vertical:17}} frame={{maxWidth:Infinity}} listRowBackground={<SectionSurface/>}>
        <Image systemName="car.2.fill" foregroundStyle={ui.accent} font={36} padding={{bottom:5}} accessibilityHidden/>
        <Text font="title2" fontWeight="semibold" foregroundStyle={ui.ink}>BMW MINI Linker</Text>
        <Text font="subheadline" foregroundStyle={ui.muted}>版本 {CURRENT_VERSION}</Text>
      </VStack>
      <Button title="查看更新日志" systemImage="clock.arrow.circlepath" action={()=>setVisible(true)}/>
    </Section>
    <Section footer={<Text font="footnote">脚本和主题均免费，仅供个人学习交流。请勿用于商业用途。如遇售卖，请及时投诉。</Text>}>
      <HStack spacing={11}><Glyph name="person.circle"/><Text>作者</Text><Spacer/><Text foregroundStyle={ui.muted}>@厦门硬骨头</Text></HStack>
      <Link url={carGroupURL}>
        <HStack spacing={11}><Glyph name="person.2"/><Text foregroundStyle={ui.ink}>加入车友群</Text><Spacer/>
          <Text font="subheadline" foregroundStyle={ui.muted}>QQ 81243329</Text>
          <Image systemName="arrow.up.right" font="footnote"/>
        </HStack>
      </Link>
    </Section>
  </FormList>
}

// 仅 GitHub 过渡版使用。远程资源由 Scripting 在用户确认导入后管理。
const giteeZip = "https://gitee.com/zy5120/bmw-mini-linker/releases/download/stable/BMW-MINI-Linker.zip"
const installURL = "https://www.scripting.fun/import_scripts/?urls=" + encodeURIComponent(JSON.stringify([giteeZip]))

function UpgradeNotice() {
  const ui = useLook()
  const [status, setStatus] = useState<"idle" | "opening" | "failed" | "copied" | "manual">("idle")
  const openUpdate = async () => {
    if (status === "opening") return
    setStatus("opening")
    // 优先尝试外部 Safari，不支持专用协议时交给系统默认浏览器。
    for (const url of ["x-safari-" + installURL, installURL]) {
      try {
        if (await Safari.openURL(url)) {
          setStatus("idle")
          return
        }
      } catch {}
    }
    setStatus("failed")
  }
  const copySource = async () => {
    try {
      if (typeof Pasteboard !== "undefined") await Pasteboard.setString(giteeZip)
      else await Clipboard.copyText(giteeZip)
      setStatus("copied")
    } catch { setStatus("manual") }
  }
  return <VStack alignment="leading" spacing={10} padding={16}
    frame={{maxWidth:Infinity,alignment:"leading"}} background={ui.hero} clipShape={ui.shape}>
    <Text font="headline" foregroundStyle={ui.ink}>请切换到 Gitee 接收后续更新</Text>
    <Text font="subheadline" foregroundStyle={ui.ink}>这是 GitHub 最后一版。请允许网页打开 Scripting，确认更新原来的 BMW MINI Linker，无需删除脚本。</Text>
    <Button title="用 Safari 更新" systemImage="safari" buttonStyle="borderedProminent"
      action={openUpdate} disabled={status === "opening"} frame={{minHeight:44}}/>
    {status === "failed" ? <Text font="subheadline" foregroundStyle={ui.warning}>未能打开更新页，请复制下方地址手动更新。</Text> : null}
    <Button title="复制 Gitee 更新地址" systemImage="doc.on.doc" action={copySource}
      disabled={status === "opening"} frame={{minHeight:44}}/>
    {status === "manual" ? <Text font="footnote" foregroundStyle={ui.ink} textSelection>{giteeZip}</Text> : null}
    <Text font="footnote" foregroundStyle={ui.muted}>{status === "copied" ? "已复制。在 Scripting 里长按小助手 → 远程资源，粘贴地址并更新。" :
      status === "manual" ? "请长按复制上方地址，在小助手的「远程资源」中粘贴并更新。" :
      "版本号可能相同。更新后长按小助手 → 远程资源，确认地址以 https://gitee.com/ 开头。若仍是 GitHub，请复制地址替换并更新。"}</Text>
  </VStack>
}

export function UpdateSheet({ notes,onClose }: { notes: VersionNote[]; onClose:()=>void }) {
  const ui=useLook()
  let migrated = false
  try { migrated = Script.metadata?.remoteResource?.url?.split(/[?#]/)[0] === giteeZip } catch {}
  return (
    <VStack spacing={0} tint={ui.accent} presentationBackground={ui.background}
      frame={{ maxWidth: Infinity, maxHeight: Infinity, alignment: "top" }}
      presentationDetents={["large"]}
      presentationDragIndicator="visible"
    >
      <HStack spacing={8} padding={{ horizontal:16, top:14, bottom:4 }} frame={{maxWidth:640,minHeight:52}}>
        <Text font="title2" fontWeight="semibold" foregroundStyle={ui.ink}>更新日志</Text>
        <Spacer minLength={0}/>
        <Button title="完成" action={onClose} fontWeight="semibold" frame={{minWidth:44,minHeight:44}}/>
      </HStack>
      <ScrollView frame={{maxWidth:Infinity,maxHeight:Infinity}}>
        <VStack spacing={0} frame={{maxWidth:Infinity}}>
        <LazyVStack alignment="leading" spacing={14} padding={{horizontal:16, top:8, bottom:24}} frame={{maxWidth:640}}>
          {migrated ? null : <UpgradeNotice/>}
          {notes.map((note,position) => (
            <VStack key={note.version} alignment="leading" spacing={9} padding={16}
              frame={{maxWidth:Infinity,alignment:"leading"}} background={migrated && position===0?ui.hero:ui.panel} clipShape={ui.shape}>
              <Text font="footnote" fontWeight="semibold" foregroundStyle={ui.accent}>版本 {note.version}</Text>
              <Text font="headline">{note.title}</Text>
              {note.notes.map((line, index) => (
                <HStack key={index} spacing={8} alignment="firstTextBaseline">
                  <Text font="footnote" foregroundStyle={ui.accent} frame={{minWidth:10}} layoutPriority={1} accessibilityHidden>•</Text>
                  <Text font="subheadline" foregroundStyle={ui.ink}>{line}</Text>
                </HStack>
              ))}
            </VStack>
          ))}
        </LazyVStack>
        </VStack>
      </ScrollView>
    </VStack>
  )
}
