import { Button, HStack, Image, Picker, Section, Spacer, Text, VStack, useState } from "scripting"
import { FormList, useLook, GroupTitle, SectionSurface } from "./lab-visual"
import { findings, symptoms } from "./widget-findings"
import { resubmitWidget, traceFailure } from "./widget-sync"
import { FAMILY_NAMES, readReport, type FamilyKey } from "./widget-report"

const families = Object.keys(FAMILY_NAMES) as FamilyKey[]

function mostRecent(): FamilyKey {
  let id: FamilyKey = "systemMedium", at = 0
  for (const family of families) {
    if (family === "preview") continue
    const recent = readReport(family).latest
    if (recent && recent.at > at) { at = recent.at; id = family }
  }
  return at || !readReport("preview").latest ? id : "preview"
}

function Line({ label, value }: { label: string; value: string }) {
  const ui=useLook()
  if(label.length+value.length>14)return (
    <VStack alignment="leading" spacing={4} frame={{maxWidth:Infinity,alignment:"leading"}}>
      <Text font="footnote" foregroundStyle={ui.muted}>{label}</Text>
      <Text font="subheadline" foregroundStyle={ui.ink} textSelection>{value}</Text>
    </VStack>
  )
  return (
    <HStack spacing={10} alignment="firstTextBaseline">
      <Text font="subheadline" foregroundStyle={ui.muted} layoutPriority={1}>{label}</Text>
      <Spacer minLength={0} />
      <Text font="subheadline" foregroundStyle={ui.ink} multilineTextAlignment="trailing" textSelection>{value}</Text>
    </HStack>
  )
}

export function WidgetFeedbackPage() {
  const [family, selectFamily] = useState<FamilyKey>(mostRecent)
  const [symptom, selectSymptom] = useState(symptoms[0])
  const [message, setMessage] = useState("")
  const [selected, select] = useState<"latest" | "previous" | "issue">("latest")
  const [report, setReport] = useState(() => readReport(family))
  const reload = (id: FamilyKey) => {
    setMessage("")
    selectFamily(id)
    select("latest")
    setReport(readReport(id))
  }
  const previous = report.previous && report.previous.at !== report.latest?.at
  const issue = report.issue && report.issue.at !== report.latest?.at
  const captions = { latest: "最近一次", previous: "上一次", issue: "上次异常" }
  const change = (id: typeof selected) => { select(id); setMessage("") }
  const info = findings(family, symptom, report[selected], selected !== "latest")
  const copy = async () => {
    // 只复制下方能看到的脱敏字段。附带相邻记录方便对照刷新前后的差异。
    const sections = ["BMW MINI 小助手 · " + symptom, captions[selected] + "\n" + info.text]
    for (const id of ["latest","previous","issue"] as const) {
      const run = report[id]
      if (!run || id === selected || run.at === report[selected]?.at) continue
      if (id === "issue" && run.at === report.previous?.at) continue
      sections.push(captions[id] + "\n" + findings(family, symptom, run, id !== "latest").text)
    }
    sections.push("只记录脚本执行过程，不含系统崩溃日志。图片统计不含地图，像素估算不代表进程内存。")
    try {
      const text = sections.join("\n\n")
      if (typeof Pasteboard !== "undefined") await Pasteboard.setString(text)
      else await Clipboard.copyText(text)
      setMessage("已复制，可直接粘贴给开发者。")
    } catch { setMessage("无法复制，可将本页截图发给开发者。") }
  }
  const submit = async () => {
    if (message === "正在提交…") return
    setMessage("正在提交…")
    try {
      await resubmitWidget()
      setMessage("已请求系统重绘，车况时间保持不变。稍后可重新读取记录。")
    } catch (error) {
      traceFailure("retry", error)
      setMessage("提交失败，请返回车况页下拉刷新。")
    }
  }
  const ui=useLook()
  return (
    <FormList pageProps={{...ui.page, navigationTitle:"小组件问题反馈", navigationBarTitleDisplayMode:"inline",
      onAppear:() => reload(family),
      toolbar:{topBarTrailing:[<Button title="重新读取记录" systemImage="arrow.clockwise"
        accessibilityLabel="重新读取记录" action={()=>reload(family)}/>]}}}>
      <Section>
        <Picker title="组件" systemImage="square.grid.2x2" pickerStyle="menu" value={family} onChanged={(value: string) => reload(value as FamilyKey)}>
          {families.map(id => <Text key={id} tag={id}>{FAMILY_NAMES[id]}</Text>)}
        </Picker>
        <Picker title="现象" systemImage="bubble.left" pickerStyle="menu" value={symptom}
          onChanged={(value: string) => { selectSymptom(value); setMessage("") }}>
          {symptoms.map(item => <Text key={item} tag={item}>{item}</Text>)}
        </Picker>
      </Section>
      <Section header={<GroupTitle title="本机诊断"/>} footer={<Text font="footnote">复制时附带可见的前次和异常记录，不含账号、车牌、位置或原始网络日志。不会自动发送。</Text>}>
        {previous || issue ? <Picker title="诊断记录" pickerStyle="segmented" labelsHidden value={selected}
          onChanged={(id:string)=>{if(id==="latest" || id==="previous" || id==="issue")change(id)}}>
          <Text tag="latest">最近一次</Text>
          {previous && (!issue || report.previous?.at!==report.issue?.at) ? <Text tag="previous">上一次</Text> : null}
          {issue ? <Text tag="issue">上次异常</Text> : null}
        </Picker> : null}
        <VStack alignment="leading" spacing={10} padding={{vertical:8}} listRowBackground={<SectionSurface/>}>
          <HStack spacing={6}>
            <Image systemName={info.finding.warning ? "exclamationmark.circle" : "info.circle"}
              foregroundStyle={info.finding.warning ? ui.warning : ui.accent} />
            <Text font="headline" fontWeight="semibold">{info.finding.title}</Text>
          </HStack>
          <Text font="subheadline" foregroundStyle={ui.muted}>{info.finding.hint}</Text>
          <HStack frame={{height:0.5}} background={ui.rule}><Spacer/></HStack>
          <Line label={info.title} value={captions[selected]} />
          {info.finding.title !== info.status ? <Line label="运行结果" value={info.status} /> : null}
        </VStack>
        <Button title="复制诊断报告" systemImage="doc.on.doc" action={copy} />
        {message ? <Text font="footnote" foregroundStyle={ui.muted}>{message}</Text> : null}
      </Section>
      {family !== "preview" ? <Section footer={<Text font="footnote">补齐本机小图并重新提交已有车况，保留同步时间。建议先复制报告。</Text>}>
        <Button title="重新提交到桌面" systemImage="arrow.triangle.2.circlepath" action={submit} disabled={message==="正在提交…"} />
      </Section> : null}
      {info.blocks.filter(block => block.rows.length > 0).map(block => (
        <Section key={block.title} header={<GroupTitle title={block.title}/>}
          footer={block.title === "图片用量" ? <Text font="footnote">只统计可读取的图片，不含地图。像素按单份 RGBA 估算，无法据此确定进程峰值或内存溢出。</Text> :
            block.title === "刷新时间" ? <Text font="footnote">申请时间由脚本提供，实际运行和重绘由系统安排。同尺寸的多个组件共用记录。</Text> : undefined}>
          <VStack spacing={12} padding={{ vertical: 6 }}>
            {block.rows.map(([label,value],i) => <Line key={i} label={label} value={value} />)}
          </VStack>
        </Section>
      ))}
    </FormList>
  )
}
