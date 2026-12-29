import { HStack, Spacer, Text, VStack } from "scripting"
import { expiryLabel, PlanView } from "../plans"
import { fmtBytes } from "../settings"
import { Bars, dialAbove, dialBeside, DIAL_HEIGHT, planAmount, planAmountLabel, PlanDial, PlanMeter } from "../kit"
import { Canvas, clusterHeight, FILL, NoPlans, Readout, WidgetCtx } from "./frame"

const isRunningOut = (plan: PlanView) => plan.forecast.kind === "runout" || plan.forecast.kind === "out"
const outlook = (plan: PlanView) => plan.err || (isRunningOut(plan) || !plan.deadline ? plan.forecast.text : expiryLabel(plan))
const outlookPaint = ({ palette }: WidgetCtx, plan: PlanView) => (plan.err || isRunningOut(plan) ? palette.warning : palette.secondary)

function PlanName({ ctx, plan, alignment }: { ctx: WidgetCtx; plan: PlanView; alignment: "center" | "leading" }) {
  return (
    <VStack alignment={alignment} spacing={1} frame={{ maxWidth: "infinity", alignment }}>
      <Text font={alignment === "center" ? "subheadline" : "title3"} fontWeight="semibold" foregroundStyle={ctx.palette.primary} lineLimit={1} minScaleFactor={0.75}>
        {plan.name}
      </Text>
      <Text font="caption" monospacedDigit foregroundStyle={outlookPaint(ctx, plan)} lineLimit={1} minScaleFactor={0.8}>
        {outlook(plan)}
      </Text>
    </VStack>
  )
}

export function GaugeFrame({ ctx, plan, size }: { ctx: WidgetCtx; plan: PlanView; size: number }) {
  return (
    <VStack frame={{ width: size, height: size * DIAL_HEIGHT, alignment: "top" }}>
      <PlanDial plan={plan} size={size} palette={ctx.palette} />
    </VStack>
  )
}

export function UsageSmall({ ctx }: { ctx: WidgetCtx }) {
  const plan = ctx.plans[0]
  if (!plan) return <NoPlans ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="usage">
      <GaugeFrame ctx={ctx} plan={plan} size={dialAbove(ctx.innerHeight)} />
      <Spacer minLength={0} />
      <PlanName ctx={ctx} plan={plan} alignment="center" />
    </Canvas>
  )
}

function UsageCluster({ ctx, plan }: { ctx: WidgetCtx; plan: PlanView }) {
  const height = clusterHeight(ctx)
  return (
    <HStack spacing={20} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }}>
      <GaugeFrame ctx={ctx} plan={plan} size={dialBeside(height)} />
      <VStack alignment="leading" spacing={0} frame={{ ...FILL, alignment: "leading" }}>
        <PlanName ctx={ctx} plan={plan} alignment="leading" />
        <Spacer minLength={0} />
        <Bars values={plan.daily.slice(-14)} palette={ctx.palette} height={48} highlight={13} axis={["14 天", `今天 ${fmtBytes(plan.today)}`]} />
      </VStack>
    </HStack>
  )
}

export function UsageMedium({ ctx }: { ctx: WidgetCtx }) {
  const plan = ctx.plans[0]
  if (!plan) return <NoPlans ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="usage">
      <UsageCluster ctx={ctx} plan={plan} />
    </Canvas>
  )
}

export function PlanRow({ ctx, plan }: { ctx: WidgetCtx; plan: PlanView }) {
  const { palette } = ctx
  return (
    <VStack spacing={6} accessibilityElement="combine">
      <HStack spacing={8} font="subheadline">
        <Text fontWeight="semibold" foregroundStyle={palette.primary} lineLimit={1}>
          {plan.name}
        </Text>
        <Spacer minLength={0} />
        <Text font="caption" foregroundStyle={palette.secondary} lineLimit={1}>
          {planAmountLabel(plan)}
        </Text>
        <Text fontWeight="semibold" monospacedDigit foregroundStyle={palette.primary} lineLimit={1} layoutPriority={1}>
          {planAmount(plan)}
        </Text>
      </HStack>
      <PlanMeter plan={plan} palette={palette} count={48} />
    </VStack>
  )
}

export function UsageLarge({ ctx }: { ctx: WidgetCtx }) {
  const { plans, overview } = ctx
  const plan = plans[0]
  if (!plan) return <NoPlans ctx={ctx} />
  const { month } = overview
  const others = plans.slice(1, 3)
  return (
    <Canvas ctx={ctx} page="usage">
      <UsageCluster ctx={ctx} plan={plan} />
      <Spacer minLength={0} />
      <HStack spacing={12}>
        <Readout ctx={ctx} label={`${month.label}已用`} value={fmtBytes(month.total)} font="title2" />
        <Readout ctx={ctx} label="日均" value={fmtBytes(month.avg)} font="title2" />
        <Readout ctx={ctx} label="较上月" value={month.change === null ? "--" : `${month.change >= 0 ? "+" : "−"}${Math.abs(Math.round(month.change * 100))}%`} font="title2" />
      </HStack>
      <Spacer minLength={0} />
      {others.length ? (
        <VStack spacing={14}>
          {others.map((other) => (
            <PlanRow key={other.id} ctx={ctx} plan={other} />
          ))}
        </VStack>
      ) : (
        <Bars values={month.days.map((day) => day.v)} palette={ctx.palette} height={72} highlight={month.days.length - 1} axis={["1日", "今天"]} />
      )}
    </Canvas>
  )
}

/** Every subscription at a glance. With only one there is room for its details. */
export function PlansMedium({ ctx }: { ctx: WidgetCtx }) {
  if (ctx.plans.length < 2) return <UsageMedium ctx={ctx} />
  const plans = ctx.plans.slice(0, 3)
  return (
    <Canvas ctx={ctx} page="usage">
      <VStack spacing={plans.length > 2 ? 12 : 24} frame={FILL}>
        {plans.map((plan) => (
          <PlanRow key={plan.id} ctx={ctx} plan={plan} />
        ))}
      </VStack>
    </Canvas>
  )
}

export function TodaySmall({ ctx }: { ctx: WidgetCtx }) {
  const { plans, overview } = ctx
  if (!plans.length) return <NoPlans ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="usage">
      <Readout ctx={ctx} label="今天已用" value={fmtBytes(overview.today)} font="title" />
      <Spacer minLength={0} />
      <Bars values={overview.hourly} palette={ctx.palette} height={44} spacing={2} highlight={new Date().getHours()} axis={["0时", "12时", "24时"]} />
    </Canvas>
  )
}
