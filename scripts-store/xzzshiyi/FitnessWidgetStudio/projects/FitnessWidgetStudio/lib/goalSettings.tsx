import { Button, HStack, Image, Spacer, Text, TextField, VStack, useState } from "scripting"
import { formatInt } from "./core"
import { DEFAULT_GOALS, goalFields, parseGoals, saveGoals } from "./goals"
import type { DailyGoals, GoalFields } from "./goals"

type Props = {
  goals: DailyGoals
  onSave: (goals: DailyGoals) => void
  sampleOnly: boolean
  initiallyEditing?: boolean
}

function Summary({ goals }: { goals: DailyGoals }) {
  const hours = Math.floor(goals.sleepMinutes / 60), minutes = goals.sleepMinutes % 60
  const sleep = (hours ? hours + (minutes ? "时" : " 小时") : "") + (minutes ? minutes + "分" : "")
  function item(icon: string, name: string, value: string) {
    return <HStack spacing={4} accessibilityElement="ignore" accessibilityLabel={name + "目标，" + value}>
      <Image systemName={icon} foregroundStyle="secondaryLabel" font={14} />
      <Text font="subheadline" monospacedDigit lineLimit={1} minScaleFactor={0.72}>{value}</Text>
    </HStack>
  }
  return <HStack spacing={6}>
    {item("figure.walk", "步数", formatInt(goals.steps) + " 步")}
    <Spacer minLength={0} />
    {item("moon.fill", "睡眠", sleep)}
    <Spacer minLength={0} />
    {item("drop.fill", "饮水", formatInt(goals.waterMl) + " 毫升")}
  </HStack>
}

// Keep keystrokes local. Only a successful save invalidates the large previews.
export function GoalSettings({ goals, onSave, sampleOnly, initiallyEditing }: Props) {
  const [fields, setFields] = useState<GoalFields | null>(() => initiallyEditing ? goalFields(goals) : null)
  const [notice, setNotice] = useState("")
  const result = fields && parseGoals(fields)
  function edit(next: GoalFields | null) {
    setNotice("")
    setFields(next)
  }
  function save() {
    if (!result || typeof result === "string") return
    if (!sampleOnly && !saveGoals(result)) {
      setNotice("目标未能保存，请重试。")
      return
    }
    onSave(result)
    setFields(null)
    setNotice(sampleOnly ? "示例目标仅在本次预览生效。" : "目标已保存，桌面按系统时机更新。")
  }
  function input(key: keyof GoalFields, title: string, width: number) {
    return <TextField title={title} accessibilityLabel={title} value={fields![key]}
      keyboardType="numberPad" textFieldStyle="roundedBorder" multilineTextAlignment="trailing"
      frame={{ width }} monospacedDigit onChanged={value => {
        setNotice("")
        setFields(previous => previous && { ...previous, [key]: value })
      }} />
  }
  function label(icon: string, text: string) {
    return <HStack spacing={8}>
      <Image systemName={icon} frame={{width:20}} foregroundStyle="secondaryLabel" />
      <Text>{text}</Text>
    </HStack>
  }
  return <VStack spacing={10} alignment="leading">
    <HStack>
      <Text font="title2" bold>每日目标</Text>
      <Spacer />
      {fields ? <Button title="取消" action={() => edit(null)} /> :
        <Button title="编辑" systemImage="pencil" buttonStyle="bordered" controlSize="small"
          accessibilityLabel="编辑每日目标" action={() => edit(goalFields(goals))} />}
    </HStack>
    {fields ? <VStack spacing={10} alignment="leading">
      <HStack spacing={7}>
        {label("figure.walk", "步数")}<Spacer minLength={0} />
        {input("steps", "步数目标", 116)}<Text frame={{width:38,alignment:"leading"}}>步</Text>
      </HStack>
      <HStack spacing={7}>
        {label("moon.fill", "睡眠")}<Spacer minLength={0} />
        {input("hours", "睡眠小时数", 56)}<Text>时</Text>
        {input("minutes", "睡眠分钟数", 56)}<Text frame={{width:38,alignment:"leading"}}>分</Text>
      </HStack>
      <HStack spacing={7}>
        {label("drop.fill", "饮水")}<Spacer minLength={0} />
        {input("waterMl", "饮水目标（毫升）", 116)}<Text frame={{width:38,alignment:"leading"}}>毫升</Text>
      </HStack>
      {typeof result === "string" ? <Text font="footnote" foregroundStyle="systemRed">{result}</Text> :
        <Text font="footnote" foregroundStyle="secondaryLabel">
          {sampleOnly ? "示例模式，仅更新本次预览。" : "所有款式共用这组目标。保存目标不会应用外观修改。"}
        </Text>}
      <HStack>
        <Button title="恢复默认" buttonStyle="bordered" action={() => edit(goalFields(DEFAULT_GOALS))} />
        <Spacer minLength={0} />
        <Button title={sampleOnly ? "预览目标" : "保存目标"} buttonStyle="borderedProminent"
          disabled={typeof result === "string"} action={save} />
      </HStack>
    </VStack> : <Summary goals={goals} />}
    {notice !== "" && <Text font="footnote" foregroundStyle="secondaryLabel">{notice}</Text>}
  </VStack>
}
