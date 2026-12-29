import { Button, DatePicker, HStack, List, Picker, Section, SecureField, Text, TextField, Toggle, useState } from "scripting"
import { addManualPlan, addUrlPlan, importBatchPlans, parseSubscriptionInput, PlanView, updatePlanMeta } from "../plans"
import { WARNING } from "../theme"

export type AddKind = "link" | "manual" | "import"

const GB = 1024 ** 3

type FieldProps = { title: string; prompt: string; value: string; onChanged: (value: string) => void; unit?: string; keyboard?: "decimalPad" }

function Field({ title, prompt, value, onChanged, unit, keyboard }: FieldProps) {
  return (
    <HStack>
      <Text>{title}</Text>
      <TextField title={title} labelsHidden prompt={prompt} value={value} onChanged={onChanged} keyboardType={keyboard} multilineTextAlignment="trailing" />
      {unit ? <Text foregroundStyle="secondaryLabel">{unit}</Text> : null}
    </HStack>
  )
}

function LinkField({ prompt, value, onChanged }: { prompt: string; value: string; onChanged: (value: string) => void }) {
  return (
    <HStack>
      <Text>链接</Text>
      <SecureField title="链接" labelsHidden prompt={prompt} value={value} onChanged={onChanged} multilineTextAlignment="trailing" />
    </HStack>
  )
}

export function EveryPicker({ value, onChanged }: { value: number; onChanged: (every: number) => void }) {
  return (
    <Picker title="自动刷新" pickerStyle="menu" value={value} onChanged={(every: number) => onChanged(Number(every))}>
      <Text tag={0}>关闭</Text>
      <Text tag={6}>每 6 小时</Text>
      <Text tag={12}>每 12 小时</Text>
      <Text tag={24}>每天</Text>
    </Picker>
  )
}

type Cycle = { resetDay: number; price: string; expires?: number }

function endOfDay(time: number): number {
  const date = new Date(time)
  date.setHours(23, 59, 59, 0)
  return date.getTime()
}

// Plain functions rather than components, so the list sees the rows directly.
function cycleRows(cycle: Cycle, onChange: (cycle: Cycle) => void) {
  return (
    <>
      <Picker title="每月重置" pickerStyle="menu" value={cycle.resetDay} onChanged={(day: number) => onChange({ ...cycle, resetDay: Number(day) })}>
        {Array.from({ length: 32 }, (_, day) => (
          <Text key={day} tag={day}>
            {day ? `${day} 日` : "不重置"}
          </Text>
        ))}
      </Picker>
      <Field title="每期价格" prompt="选填" unit="元" keyboard="decimalPad" value={cycle.price} onChanged={(price) => onChange({ ...cycle, price })} />
    </>
  )
}

function expiryRows(cycle: Cycle, onChange: (cycle: Cycle) => void) {
  return (
    <>
      <Toggle title="有到期日" value={cycle.expires !== undefined} onChanged={(isOn: boolean) => onChange({ ...cycle, expires: isOn ? endOfDay(Date.now() + 30 * 86_400_000) : undefined })} />
      {cycle.expires === undefined ? null : (
        <DatePicker title="到期日" displayedComponents={["date"]} value={cycle.expires} onChanged={(time: number) => onChange({ ...cycle, expires: endOfDay(time) })} />
      )}
    </>
  )
}

function amountOf(text: string, title: string): number {
  // The decimal pad types a comma in some regions.
  const value = Number(text.trim().replace(",", ".") || "0")
  if (!Number.isFinite(value) || value < 0) throw new Error(`${title}要填数字。`)
  return value
}

const problemSection = (problem: string) =>
  problem ? (
    <Section>
      <Text foregroundStyle={WARNING}>{problem}</Text>
    </Section>
  ) : null

const TITLES: Record<AddKind, string> = { link: "订阅链接", manual: "手动填写", import: "从配置导入" }

export function AddPlanForm({ kind, onSaved, onCancel }: { kind: AddKind; onSaved: (message: string) => void; onCancel: () => void }) {
  const [name, setName] = useState("")
  const [url, setUrl] = useState("")
  const [every, setEvery] = useState(0)
  const [ua, setUa] = useState("Loon")
  const [used, setUsed] = useState("")
  const [total, setTotal] = useState("")
  const [cycle, setCycle] = useState<Cycle>({ resetDay: 0, price: "" })
  const [config, setConfig] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState("")
  const found = kind === "import" ? parseSubscriptionInput(config) : []

  async function save() {
    setIsSaving(true)
    setProblem("")
    try {
      const { resetDay, expires } = cycle
      const price = amountOf(cycle.price, "价格")
      if (kind === "link") {
        await addUrlPlan({ name, url, every, ua, resetDay, price })
        onSaved(`已添加「${name.trim()}」`)
      } else if (kind === "manual") {
        addManualPlan({ name, usedGb: amountOf(used, "已用"), totalGb: amountOf(total, "总量"), expires, resetDay, price })
        onSaved(`已添加「${name.trim()}」`)
      } else {
        const { added, skipped } = importBatchPlans(found, every)
        onSaved(`已导入 ${added.length} 个订阅${skipped.length ? `，跳过 ${skipped.length} 个同名的` : ""}`)
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "没有保存成功，请重试。")
      setIsSaving(false)
    }
  }

  async function paste() {
    const text = await Pasteboard.getString()
    if (text?.trim()) setConfig(text)
    setProblem(text?.trim() ? "" : "剪贴板是空的。")
  }

  const isReady = kind === "import" ? found.length > 0 : Boolean(name.trim() && (kind === "manual" || url.trim()))
  return (
    <List
      navigationTitle={TITLES[kind]}
      navigationBarTitleDisplayMode="inline"
      toolbar={{
        cancellationAction: <Button title="取消" action={onCancel} />,
        confirmationAction: <Button title={isSaving ? "正在添加" : "添加"} disabled={isSaving || !isReady} action={() => void save()} />,
      }}
    >
      {problemSection(problem)}
      {kind === "link" ? (
        <>
          <Section footer={<Text>只支持 HTTPS 链接，保存在钥匙串中。</Text>}>
            <Field title="名称" prompt="例如 主力" value={name} onChanged={setName} />
            <LinkField prompt="https://" value={url} onChanged={setUrl} />
          </Section>
          <Section>
            <EveryPicker value={every} onChanged={setEvery} />
            <Picker title="User-Agent" pickerStyle="menu" value={ua} onChanged={setUa}>
              <Text tag="Loon">Loon</Text>
              <Text tag="ClashMeta">Clash Meta</Text>
              <Text tag="Stash">Stash</Text>
            </Picker>
            {cycleRows(cycle, setCycle)}
          </Section>
        </>
      ) : kind === "manual" ? (
        <>
          <Section footer={<Text>总量留空表示不限流量。</Text>}>
            <Field title="名称" prompt="例如 自建" value={name} onChanged={setName} />
            <Field title="已用" prompt="0" unit="GB" keyboard="decimalPad" value={used} onChanged={setUsed} />
            <Field title="总量" prompt="不限" unit="GB" keyboard="decimalPad" value={total} onChanged={setTotal} />
          </Section>
          <Section>
            {cycleRows(cycle, setCycle)}
            {expiryRows(cycle, setCycle)}
          </Section>
        </>
      ) : (
        <>
          <Section footer={<Text>可以粘贴 Loon 的 [Remote Proxy]、Clash 或 Stash 的 proxy-providers，或每行一个链接。</Text>}>
            <Button title="从剪贴板粘贴" action={() => void paste()} />
            <TextField title="配置" labelsHidden prompt="也可以在这里输入" axis="vertical" lineLimit={{ min: 3, max: 8 }} font="footnote" monospaced value={config} onChanged={setConfig} />
          </Section>
          {found.length ? (
            <Section header={<Text>{`找到 ${found.length} 个订阅`}</Text>} footer={<Text>导入后下拉即可读取用量。</Text>}>
              {found.map((item) => (
                <Text key={item.name}>{item.name}</Text>
              ))}
              <EveryPicker value={every} onChanged={setEvery} />
            </Section>
          ) : null}
        </>
      )}
    </List>
  )
}

export function EditPlanForm({ plan, onSaved, onCancel }: { plan: PlanView; onSaved: () => void; onCancel: () => void }) {
  const inGB = (bytes: number) => (bytes ? String(Math.round((bytes / GB) * 100) / 100) : "")
  const [name, setName] = useState(plan.name)
  const [url, setUrl] = useState("")
  const [removesUrl, setRemovesUrl] = useState(false)
  const [used, setUsed] = useState(inGB(plan.used))
  const [total, setTotal] = useState(inGB(plan.total))
  const [cycle, setCycle] = useState<Cycle>({ resetDay: plan.resetDay, price: plan.price ? String(plan.price) : "", expires: plan.expires })
  const [problem, setProblem] = useState("")

  function save() {
    try {
      const title = name.trim()
      if (!title || /https?:\/\//i.test(title)) throw new Error("请填写名称。")
      const isAmountChanged = used !== inGB(plan.used) || total !== inGB(plan.total) || cycle.expires !== plan.expires
      const amounts = isAmountChanged
        ? {
            // Rounded for display, so amounts that weren't edited keep their exact value.
            used: used === inGB(plan.used) ? plan.used : Math.round(amountOf(used, "已用") * GB),
            total: total === inGB(plan.total) ? plan.total : Math.round(amountOf(total, "总量") * GB),
            expires: cycle.expires,
          }
        : {}
      updatePlanMeta(plan.id, { name: title, resetDay: cycle.resetDay, price: amountOf(cycle.price, "价格"), ...amounts }, removesUrl ? "" : url.trim() || undefined)
      onSaved()
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "没有保存成功，请重试。")
    }
  }

  const hasUrl = plan.hasUrl && !removesUrl
  return (
    <List
      navigationTitle="编辑订阅"
      navigationBarTitleDisplayMode="inline"
      toolbar={{ cancellationAction: <Button title="取消" action={onCancel} />, confirmationAction: <Button title="保存" disabled={!name.trim()} action={save} /> }}
    >
      {problemSection(problem)}
      <Section>
        <Field title="名称" prompt="必填" value={name} onChanged={setName} />
        <LinkField
          prompt={hasUrl ? "已保存" : "https://"}
          value={url}
          onChanged={(value) => {
            setUrl(value)
            if (value) setRemovesUrl(false)
          }}
        />
        {hasUrl ? <Button title="移除链接" role="destructive" action={() => setRemovesUrl(true)} /> : null}
      </Section>
      <Section footer={<Text>{hasUrl ? "下次从链接读取时，用量和到期日会被更新。" : "总量留空表示不限流量。"}</Text>}>
        <Field title="已用" prompt="0" unit="GB" keyboard="decimalPad" value={used} onChanged={setUsed} />
        <Field title="总量" prompt="不限" unit="GB" keyboard="decimalPad" value={total} onChanged={setTotal} />
        {expiryRows(cycle, setCycle)}
      </Section>
      <Section>{cycleRows(cycle, setCycle)}</Section>
    </List>
  )
}
