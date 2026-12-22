// index.tsx — 点按桌面小组件后进入的 App 内详情页（液态玻璃风格，可交互）
// 支持：切换主指数 / 切换周期 / 立即刷新 / 30 秒自动刷新 / 预览小中大号小组件。
import {
  Button, HStack, Image, Navigation, ScrollView, Spacer, Text, VStack, ZStack,
  Capsule, RoundedRectangle, Widget, Script, useEffect, useState, useCallback,
} from "scripting"
import {
  SYMBOLS, PERIODS, loadModel, loadPrefs, savePrefs, chartSeries, seriesReturn,
  fmtPrice, fmtSigned, fmtPct, fmtAmount, toneOf, amplitude, clockText,
} from "./data"
import {
  THEME, TONE, GLASS_RIM, SHADOW, SHADOW_SOFT, SHADOW_NONE, INK, INK_INVERSE,
  BackdropFill, Glass, Sparkline, PctPill, StatusPill,
} from "./ui"

function StatCell({ label, value, color }: any) {
  return <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity" }}>
    <Text font={10} lineLimit={1} foregroundStyle="secondaryLabel">{label}</Text>
    <Text font={14} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.72} foregroundStyle={color || "label"}>{value}</Text>
  </VStack>
}

function ActionButton({ title, icon, action, disabled = false, prominent = false }: any) {
  const fg = prominent ? INK_INVERSE : "label"
  return <Button action={action} buttonStyle="plain" disabled={!!disabled} frame={{ maxWidth: "infinity" }}>
    <HStack
      spacing={5}
      padding={{ top: 10, bottom: 10, leading: 8, trailing: 10 }}
      frame={{ maxWidth: "infinity" }}
      background={{ style: prominent ? INK : THEME.soft, shape: { type: "rect", cornerRadius: 12, style: "continuous" } }}
      overlay={<RoundedRectangle cornerRadius={12} style="continuous" stroke={{ shapeStyle: GLASS_RIM, strokeStyle: { lineWidth: 1 } }} />}
    >
      <Image systemName={icon} resizable scaleToFit frame={{ width: 12, height: 12 }} foregroundStyle={fg} />
      <Text font={11} fontWeight="semibold" lineLimit={1} minScaleFactor={0.8} foregroundStyle={fg}>{title}</Text>
    </HStack>
  </Button>
}

function AppRow({ row, period, active, onPick }: any) {
  const quote = row.quote
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const pct = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  const chg = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "--"
  return <Button action={() => onPick(row.index)} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
    <HStack
      spacing={8}
      padding={{ top: 8, bottom: 8, leading: 8, trailing: 8 }}
      frame={{ maxWidth: "infinity" }}
      background={{
        style: active ? TONE[tone as "up" | "down" | "flat"].soft : { light: "rgba(255,255,255,0)", dark: "rgba(255,255,255,0)" },
        shape: { type: "rect", cornerRadius: 14, style: "continuous" },
      }}
    >
      <VStack alignment="leading" spacing={1} frame={{ width: 88 }}>
        <Text font={13} fontWeight="semibold" lineLimit={1} foregroundStyle="label">{row.name}</Text>
        <Text font={9} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">{`${row.symbol.toUpperCase()}${quote && quote.isPreviousClose ? " · 昨收" : ""}`}</Text>
      </VStack>
      <Sparkline values={series} tone={tone} width={62} height={26} lineWidth={1.7} dot={false} area={false} />
      <Spacer minLength={2} />
      <VStack alignment="trailing" spacing={1}>
        <Text font={13} fontWeight="bold" monospacedDigit lineLimit={1} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>
        <Text font={10} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{chg}</Text>
      </VStack>
      <PctPill text={pct} tone={tone} font={10} padX={6} padY={3} />
    </HStack>
  </Button>
}

function DetailPage() {
  const [model, setModel] = useState<any>(null)
  const [hero, setHero] = useState(0)
  const [period, setPeriod] = useState(30)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    let alive = true
    loadPrefs().then((p: any) => {
      if (!alive) return
      setHero(p.hero)
      setPeriod(p.period)
    }).catch(() => {})
    loadModel().then((m: any) => {
      if (alive) setModel(m)
    }).catch((e: any) => {
      if (alive) setMsg("加载失败：" + String(e))
    })
    return () => { alive = false }
  }, [])

  // 页面停留时每 30 秒自动刷新（数据层自带 20 秒去重）
  useEffect(() => {
    const id = setTimeout(() => {
      loadModel().then((m: any) => {
        setModel(m)
        setTick((t: number) => t + 1)
      }).catch(() => setTick((t: number) => t + 1))
    }, 30000)
    return () => clearTimeout(id)
  }, [tick])

  const chooseHero = useCallback((index: number) => {
    setHero(index)
    savePrefs({ hero: index, period, updatedAt: Date.now() }).catch(() => {})
    try { Widget.reloadAll() } catch { /* 忽略 */ }
  }, [period])

  const choosePeriod = useCallback((p: number) => {
    setPeriod(p)
    savePrefs({ hero, period: p, updatedAt: Date.now() }).catch(() => {})
    try { Widget.reloadAll() } catch { /* 忽略 */ }
  }, [hero])

  const manualRefresh = useCallback(async () => {
    if (busy) return
    setBusy(true)
    setMsg("")
    try {
      await loadModel({ force: true })
      const m: any = await loadModel()
      setModel(m)
      try { Widget.reloadAll() } catch { /* 忽略 */ }
      setMsg("已刷新行情并同步桌面小组件。")
    } catch (e) {
      setMsg("刷新失败：" + String(e))
    }
    setBusy(false)
  }, [busy])

  const reloadWidgets = useCallback(() => {
    try {
      Widget.reloadAll()
      setMsg("已请求刷新桌面小组件。")
    } catch {
      setMsg("当前环境无法刷新小组件。")
    }
  }, [])

  const preview = useCallback(async (family: string) => {
    try {
      await Widget.preview({ family })
    } catch (e) {
      setMsg("预览失败：" + String(e))
    }
  }, [])

  const rows: any[] = model ? model.rows : []
  const heroRow = rows[hero] || rows[0] || null
  const quote = heroRow ? heroRow.quote : null
  const tone = toneOf(quote)
  const series = quote ? chartSeries(quote, period) : []
  const ret = seriesReturn(series)
  const retTone = ret === null ? "flat" : ret > 0 ? "up" : ret < 0 ? "down" : "flat"
  const changeText = quote ? (quote.isPreviousClose ? "昨收" : fmtSigned(quote.change)) : "--"
  const pctText = quote ? (quote.isPreviousClose ? "0.00%" : fmtPct(quote.changePct)) : "--"
  let lowP = 0
  let highP = 0
  for (const v of series) {
    if (!lowP || v < lowP) lowP = v
    if (v > highP) highP = v
  }
  const fromHigh = quote && highP > 0 ? (quote.price / highP - 1) * 100 : null
  const fromLow = quote && lowP > 0 ? (quote.price / lowP - 1) * 100 : null
  const amp = amplitude(quote)

  return <ZStack
    alignment="topLeading"
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={{ content: <BackdropFill />, alignment: "topLeading" }}
  >
    <ScrollView>
      <VStack alignment="leading" spacing={12} padding={{ top: 6, bottom: 36, horizontal: 16 }} frame={{ maxWidth: "infinity" }}>

        {/* 页头：标题 + 更新时间（不用系统导航栏，避免深色顶栏把渐变背景截断） */}
        <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
          <Text font={22} fontWeight="bold" lineLimit={1} foregroundStyle="label">A股指数看板</Text>
          <Spacer minLength={2} />
          <Text font={10} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">{model ? `更新 ${clockText(model.updatedAt)}` : "加载中…"}</Text>
        </HStack>

        {/* 主指数切换 */}
          <HStack spacing={5} frame={{ maxWidth: "infinity" }}>
            {SYMBOLS.map((item: any, i: number) => {
              const active = i === hero
              return <Button action={() => chooseHero(i)} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
                <HStack
                  spacing={0}
                  padding={{ top: 6, bottom: 6, leading: 4, trailing: 4 }}
                  frame={{ maxWidth: "infinity" }}
                  background={{ style: active ? INK : THEME.soft, shape: "capsule" }}
                  overlay={<Capsule stroke={{ shapeStyle: GLASS_RIM, strokeStyle: { lineWidth: 1 } }} />}
                  shadow={active ? SHADOW_SOFT : SHADOW_NONE}
                >
                  <Text font={11} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={active ? INK_INVERSE : "label"}>{item.short}</Text>
                </HStack>
              </Button>
            })}
          </HStack>

          {/* 主卡片 */}
          <Glass radius={24} padding={16} shadow={SHADOW}>
            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
                <Text font={18} fontWeight="bold" lineLimit={1} foregroundStyle="label">{heroRow ? heroRow.name : "--"}</Text>
                <Text font={10} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">{heroRow ? heroRow.symbol.toUpperCase() : ""}</Text>
                <Spacer minLength={2} />
                {model ? <StatusPill model={model} /> : null}
                {ret !== null
                  ? <Text font={11} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[retTone as "up" | "down" | "flat"].text}>{`近${period}日 ${fmtPct(ret)}`}</Text>
                  : null}
              </HStack>

              <Text font={36} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.55} foregroundStyle="label">{quote ? fmtPrice(quote.price) : "--"}</Text>

              <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                <Text font={13} fontWeight="semibold" monospacedDigit lineLimit={1} foregroundStyle={TONE[tone].text}>{changeText}</Text>
                <PctPill text={pctText} tone={tone} font={12} padX={8} padY={3} />
                <Spacer minLength={2} />
                <Text font={10} monospacedDigit lineLimit={1} foregroundStyle="secondaryLabel">{quote && quote.tradeTime ? `行情 ${quote.tradeTime}` : ""}</Text>
              </HStack>

              {/* 周期切换 */}
              <HStack spacing={2} padding={3} frame={{ maxWidth: "infinity" }} background={{ style: THEME.soft, shape: "capsule" }}>
                {PERIODS.map((p: number) => {
                  const active = p === period
                  return <Button action={() => choosePeriod(p)} buttonStyle="plain" frame={{ maxWidth: "infinity" }}>
                    <HStack
                      spacing={0}
                      padding={{ top: 5, bottom: 5 }}
                      frame={{ maxWidth: "infinity" }}
                      background={{
                        style: active ? { light: "rgba(255,255,255,0.95)", dark: "rgba(130,130,140,0.60)" } : { light: "rgba(255,255,255,0)", dark: "rgba(255,255,255,0)" },
                        shape: "capsule",
                      }}
                      shadow={active ? SHADOW_SOFT : SHADOW_NONE}
                    >
                      <Text font={11} fontWeight={active ? "bold" : "medium"} lineLimit={1} foregroundStyle={active ? "label" : "secondaryLabel"}>{`${p}日`}</Text>
                    </HStack>
                  </Button>
                })}
              </HStack>

              <Sparkline values={series} tone={tone} height={118} lineWidth={2.4} baseline dot />

              <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                <StatCell label="今开" value={quote ? fmtPrice(quote.open) : "--"} />
                <StatCell label="昨收" value={quote ? fmtPrice(quote.prevClose) : "--"} />
                <StatCell label="最高" value={quote ? fmtPrice(quote.high) : "--"} color={TONE.up.text} />
              </HStack>
              <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                <StatCell label="最低" value={quote ? fmtPrice(quote.low) : "--"} color={TONE.down.text} />
                <StatCell label="振幅" value={amp !== null ? `${amp.toFixed(2)}%` : "--"} />
                <StatCell label="成交额" value={quote ? fmtAmount(quote.amount) : "--"} />
              </HStack>

              {series.length >= 2
                ? <Text font={10} lineLimit={2} foregroundStyle="secondaryLabel">
                  {`近${period}日区间 ${fmtPrice(lowP)} – ${fmtPrice(highP)}`
                    + (fromHigh !== null ? ` · 距高点 ${fmtPct(fromHigh)}` : "")
                    + (fromLow !== null ? ` · 距低点 ${fmtPct(fromLow)}` : "")}
                </Text>
                : null}
            </VStack>
          </Glass>

          {/* 全部指数 */}
          <Glass radius={22} padding={{ top: 6, bottom: 6, leading: 6, trailing: 6 }} shadow={SHADOW}>
            <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity" }}>
              <Text font={11} fontWeight="semibold" padding={{ top: 4, bottom: 4, leading: 8 }} foregroundStyle="secondaryLabel">全部指数</Text>
              {rows.map((row: any) => <AppRow row={row} period={period} active={row.index === hero} onPick={chooseHero} />)}
            </VStack>
          </Glass>

          {/* 操作区 */}
          <Glass radius={22} padding={12} shadow={SHADOW}>
            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity" }}>
              <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                <ActionButton title={busy ? "刷新中…" : "立即刷新"} icon="arrow.clockwise" action={manualRefresh} disabled={busy} prominent />
                <ActionButton title="刷新桌面小组件" icon="arrow.triangle.2.circlepath" action={reloadWidgets} />
              </HStack>
              <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                <ActionButton title="小号预览" icon="square" action={() => preview("systemSmall")} />
                <ActionButton title="中号预览" icon="rectangle" action={() => preview("systemMedium")} />
                <ActionButton title="大号预览" icon="rectangle.portrait" action={() => preview("systemLarge")} />
              </HStack>
              <Text font={10} lineLimit={3} foregroundStyle="secondaryLabel">
                {msg || "桌面小组件可直接点按：↻ 立即刷新 · 周期胶囊切换走势 · 双向箭头或列表行切换主指数；点按小组件空白处回到本页。"}
              </Text>
            </VStack>
          </Glass>
        </VStack>
      </ScrollView>
  </ZStack>
}

async function main() {
  try {
    await Navigation.present({ element: <DetailPage /> })
  } finally {
    Script.exit()
  }
}

void main()
