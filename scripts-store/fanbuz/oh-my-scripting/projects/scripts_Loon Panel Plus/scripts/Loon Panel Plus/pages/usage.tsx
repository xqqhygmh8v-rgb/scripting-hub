import { Button, ContentUnavailableView, HStack, List, Menu, Navigation, NavigationLink, NavigationStack, Picker, Section, Spacer, Text, useState, VStack, Widget } from "scripting"
import { aggregatePlans, expiryLabel, formatMonthDay, listPlanViews, pinPlanPrimary, PlanView, refreshSinglePlan, removePlan, syncDuePlans, updatePlanMeta } from "../plans"
import { fmtAgo, fmtBytes } from "../settings"
import { APP_PALETTE, Paint, WARNING } from "../theme"
import { Bars, DIAL_HEIGHT, planAmount, planAmountLabel, PlanDial, PlanMeter, ValueRow } from "../kit"
import { AppState, toastOf } from "./shared"
import { AddKind, AddPlanForm, EditPlanForm, EveryPicker } from "./usage-forms"

const ADD_KINDS: { kind: AddKind; title: string; icon: string }[] = [
  { kind: "link", title: "订阅链接", icon: "link" },
  { kind: "manual", title: "手动填写", icon: "square.and.pencil" },
  { kind: "import", title: "从配置导入", icon: "doc.on.clipboard" },
]

const isRunningOut = (plan: PlanView) => plan.forecast.kind === "runout" || plan.forecast.kind === "out"

export function UsagePage({ app }: { app: AppState }) {
  const { plans } = app
  const [adding, setAdding] = useState<AddKind | null>(null)

  async function refresh() {
    try {
      await syncDuePlans(true)
      app.refreshPlans()
      Widget.reloadAll()
    } catch (e) {
      app.notify(e instanceof Error ? e.message : "没有刷新成功")
    }
  }

  async function remove(plan: PlanView) {
    if (await confirmRemoval(plan, app)) app.refreshPlans()
  }

  const addButtons = ADD_KINDS.map(({ kind, title, icon }) => <Button key={kind} title={title} systemImage={icon} action={() => setAdding(kind)} />)

  return (
    <List
      navigationTitle="用量"
      toolbar={{
        cancellationAction: app.closeButton,
        primaryAction: (
          <Menu title="添加订阅" systemImage="plus">
            {addButtons}
          </Menu>
        ),
      }}
      toast={toastOf(app)}
      refreshable={refresh}
      overlay={
        plans.length ? undefined : (
          <ContentUnavailableView
            label={<Text>没有订阅</Text>}
            description={<Text>添加订阅后，可以看到剩余流量和每天的用量。</Text>}
            actions={[
              <Menu title="添加订阅" buttonStyle="borderedProminent">
                {addButtons}
              </Menu>,
            ]}
          />
        )
      }
      sheet={{
        isPresented: adding !== null,
        onChanged: (isPresented: boolean) => {
          if (!isPresented) setAdding(null)
        },
        content: (
          <NavigationStack preferredColorScheme="dark">
            <AddPlanForm
              kind={adding ?? "link"}
              onCancel={() => setAdding(null)}
              onSaved={(message) => {
                setAdding(null)
                app.refreshPlans()
                Widget.reloadAll()
                HapticFeedback.notificationSuccess()
                app.notify(message)
              }}
            />
          </NavigationStack>
        ),
      }}
    >
      {plans.length ? sections(app, remove) : null}
    </List>
  )
}

function sections(app: AppState, onRemove: (plan: PlanView) => void) {
  const { plans } = app
  const { today, month } = aggregatePlans(plans)
  const hasHistory = month.days.some((day) => day.v !== null)
  return (
    <>
      <Section>
        <VStack alignment="leading" spacing={16} padding={{ vertical: 8 }}>
          <HStack spacing={12}>
            <Figure label="今天" value={fmtBytes(today)} />
            <Figure label={month.label} value={fmtBytes(month.total)} />
          </HStack>
          {hasHistory ? (
            <Bars values={month.days.map((day) => day.v)} palette={APP_PALETTE} height={64} highlight={month.days.length - 1} axis={month.days.length > 1 ? ["1日", "今天"] : ["今天"]} />
          ) : (
            <Text font="footnote" foregroundStyle="secondaryLabel">
              从明天起，这里会显示每天的用量。
            </Text>
          )}
        </VStack>
      </Section>
      <Section header={<Text>订阅</Text>} footer={<Text>{plans.length > 1 ? "排在第一的是首选订阅，会显示在小组件中。向右轻扫可以更换。" : "下拉以刷新用量。"}</Text>}>
        {plans.map((plan, index) => (
          <NavigationLink
            key={plan.id}
            destination={<PlanPage app={app} id={plan.id} />}
            leadingSwipeActions={
              index
                ? {
                    actions: [
                      <Button
                        title="设为首选"
                        tint="systemOrange"
                        action={() => {
                          pinPlanPrimary(plan.id)
                          app.refreshPlans()
                          Widget.reloadAll()
                        }}
                      />,
                    ],
                  }
                : undefined
            }
            trailingSwipeActions={{ allowsFullSwipe: false, actions: [<Button title="删除" role="destructive" action={() => onRemove(plan)} />] }}
          >
            <PlanRow plan={plan} />
          </NavigationLink>
        ))}
      </Section>
    </>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }} accessibilityElement="combine">
      <Text font="subheadline" foregroundStyle="secondaryLabel">
        {label}
      </Text>
      <Text font="title" fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.7}>
        {value}
      </Text>
    </VStack>
  )
}

function PlanRow({ plan }: { plan: PlanView }) {
  const note = plan.err || (plan.t <= 0 ? "下拉以读取用量" : isRunningOut(plan) || !plan.deadline ? plan.forecast.text : expiryLabel(plan))
  const color: Paint = plan.err || isRunningOut(plan) ? WARNING : "secondaryLabel"
  return (
    <VStack alignment="leading" spacing={8} padding={{ vertical: 4 }} accessibilityElement="combine">
      <HStack alignment="firstTextBaseline" spacing={6}>
        <Text fontWeight="semibold" lineLimit={1}>
          {plan.name}
        </Text>
        <Spacer />
        <Text font="subheadline" foregroundStyle="secondaryLabel">
          {planAmountLabel(plan)}
        </Text>
        <Text fontWeight="semibold" monospacedDigit layoutPriority={1}>
          {planAmount(plan)}
        </Text>
      </HStack>
      <PlanMeter plan={plan} palette={APP_PALETTE} count={44} />
      <Text font="footnote" foregroundStyle={color} monospacedDigit lineLimit={2}>
        {note}
      </Text>
    </VStack>
  )
}

async function confirmRemoval(plan: PlanView, app: AppState): Promise<boolean> {
  const isConfirmed = await Dialog.confirm({ title: `删除「${plan.name}」？`, message: "链接和用量记录会一并删除。", confirmLabel: "删除", cancelLabel: "取消" })
  if (!isConfirmed) return false
  try {
    removePlan(plan.id)
  } catch (e) {
    app.notify(e instanceof Error ? e.message : "没有删除成功")
    return false
  }
  Widget.reloadAll()
  return true
}

function PlanPage({ app, id }: { app: AppState; id: string }) {
  const dismiss = Navigation.useDismiss()
  const [isBusy, setIsBusy] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const plan = app.plans.find((item) => item.id === id) ?? listPlanViews().find((item) => item.id === id)
  if (!plan) return <ContentUnavailableView title="订阅已删除" systemImage="tray" />

  async function run(change: () => unknown) {
    if (isBusy) return
    setIsBusy(true)
    try {
      await change()
      app.refreshPlans()
      Widget.reloadAll()
    } catch (e) {
      app.notify(e instanceof Error ? e.message : "没有完成，请重试")
    } finally {
      setIsBusy(false)
    }
  }

  const isLimited = plan.total > 0
  const days = plan.daily.slice(-30)
  const hasHistory = days.some((value) => value !== null)

  return (
    <List
      navigationTitle={plan.name}
      navigationBarTitleDisplayMode="inline"
      toolbar={{ primaryAction: <Button title="编辑" action={() => setIsEditing(true)} /> }}
      toast={toastOf(app)}
      refreshable={plan.hasUrl ? () => run(() => refreshSinglePlan(plan.id)) : undefined}
      sheet={{
        isPresented: isEditing,
        onChanged: setIsEditing,
        content: (
          <NavigationStack preferredColorScheme="dark">
            <EditPlanForm
              plan={plan}
              onCancel={() => setIsEditing(false)}
              onSaved={() => {
                setIsEditing(false)
                app.refreshPlans()
                Widget.reloadAll()
              }}
            />
          </NavigationStack>
        ),
      }}
    >
      <Section>
        <VStack spacing={4} padding={{ top: 8 }} frame={{ maxWidth: "infinity" }} listRowBackground={<VStack />} listRowSeparator="hidden">
          <VStack frame={{ width: 208, height: 208 * DIAL_HEIGHT, alignment: "top" }}>
            <PlanDial plan={plan} size={208} palette={APP_PALETTE} />
          </VStack>
          <Text font="headline" foregroundStyle={isRunningOut(plan) ? WARNING : "label"}>
            {plan.forecast.text}
          </Text>
          <Text font="subheadline" foregroundStyle={plan.err ? WARNING : "secondaryLabel"} multilineTextAlignment="center">
            {plan.err || (plan.t > 0 ? `${fmtAgo(plan.t)}更新` : "还没有读取用量")}
          </Text>
        </VStack>
      </Section>

      {hasHistory ? (
        <Section header={<Text>近 30 天</Text>}>
          <VStack padding={{ vertical: 8 }}>
            <Bars values={days} palette={APP_PALETTE} height={72} highlight={days.length - 1} axis={["30 天前", "今天"]} />
          </VStack>
          <ValueRow title="今天" value={fmtBytes(plan.today)} />
          {plan.forecast.avg > 0 ? <ValueRow title="日均" value={fmtBytes(plan.forecast.avg)} /> : null}
        </Section>
      ) : null}

      <Section header={<Text>套餐</Text>}>
        {isLimited ? <ValueRow title="总量" value={fmtBytes(plan.total)} /> : null}
        <ValueRow title="已用" value={fmtBytes(plan.used)} />
        {plan.up > 0 ? <ValueRow title="下载 / 上传" value={`${fmtBytes(plan.down)} / ${fmtBytes(plan.up)}`} /> : null}
        {plan.deadline ? <ValueRow title={plan.deadlineWord} value={formatMonthDay(plan.deadline)} /> : null}
        {plan.budget ? <ValueRow title="每天可用" value={fmtBytes(plan.budget.today)} /> : null}
        {plan.price > 0 ? <ValueRow title="每期价格" value={`¥${plan.price}`} /> : null}
      </Section>

      {plan.hasUrl ? (
        <Section footer={<Text>自动刷新关闭时，只有下拉才会联网读取用量。</Text>}>
          <EveryPicker value={plan.every} onChanged={(every) => void run(() => updatePlanMeta(plan.id, { every }))} />
          <Picker title="User-Agent" pickerStyle="menu" value={plan.ua} onChanged={(ua: string) => void run(() => updatePlanMeta(plan.id, { ua }))}>
            <Text tag="Loon">Loon</Text>
            <Text tag="ClashMeta">Clash Meta</Text>
            <Text tag="Stash">Stash</Text>
          </Picker>
        </Section>
      ) : null}

      <Section>
        {app.plans[0]?.id === plan.id ? null : <Button title="设为首选订阅" action={() => void run(() => pinPlanPrimary(plan.id))} />}
        <Button
          title="删除订阅"
          role="destructive"
          action={async () => {
            if (!(await confirmRemoval(plan, app))) return
            dismiss()
            app.refreshPlans()
          }}
        />
      </Section>
    </List>
  )
}
