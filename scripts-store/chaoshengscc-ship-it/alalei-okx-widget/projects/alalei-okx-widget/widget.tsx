import {
  Widget,
  ZStack,
  VStack,
  HStack,
  Image,
  Text,
  Capsule,
  Canvas,
  CanvasRenderingContext,
} from 'scripting'
import {
  loadConfig,
  loadCache,
  saveCache,
  bgPath,
  formatPrice,
  formatPct,
  formatTime,
  formatVolCcy,
  symbolOf,
  OkxCache,
} from './config'
import { fetchTicker, fetchCloses, Ticker } from './api'

const UP = '#2EBD85'
const DOWN = '#F6465D'
const SUB = '#9AA4B2'
const WHITE = '#FFFFFF'

function loadBg() {
  return UIImage.fromFile(bgPath)
}

function Sparkline({
  x,
  y,
  width,
  height,
  values,
  color,
}: {
  x: number
  y: number
  width: number
  height: number
  values: number[]
  color: string
}) {
  if (values.length < 2) return <ZStack />
  const vmin = Math.min(...values)
  const vmax = Math.max(...values)
  const span = Math.max(vmax - vmin, 0.0001)
  const flat = vmax - vmin < 0.0001
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: height * 0.15 + (flat ? 0.5 : 1 - (v - vmin) / span) * height * 0.7,
  }))
  const drawCurve = (c: CanvasRenderingContext) => {
    c.beginPath()
    c.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2
      const my = (pts[i].y + pts[i + 1].y) / 2
      c.quadraticCurveTo(pts[i].x, pts[i].y, mx, my)
    }
    c.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y)
  }
  return (
    <ZStack
      padding={{ top: y, leading: x }}
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
    >
      <Canvas
        opaque={false}
        draw={(c) => {
          drawCurve(c)
          c.strokeStyle = color
          c.lineWidth = Math.max(2, width * 0.014)
          c.lineJoin = 'round'
          c.lineCap = 'round'
          c.stroke()
          const last = pts[pts.length - 1]
          c.beginPath()
          c.arc(last.x, last.y, width * 0.024, 0, Math.PI * 2)
          c.fillStyle = color
          c.fill()
          c.beginPath()
          c.arc(last.x, last.y, width * 0.011, 0, Math.PI * 2)
          c.fillStyle = '#FFFFFF'
          c.fill()
        }}
        frame={{ width, height }}
      />
    </ZStack>
  )
}

function ChangePill({ pct, scale }: { pct: number; scale: number }) {
  const up = pct >= 0
  const color = up ? UP : DOWN
  return (
    <HStack
      spacing={scale * 0.012}
      padding={{ vertical: scale * 0.014, horizontal: scale * 0.03 }}
      background={{
        style: up ? 'rgba(46,189,133,0.18)' : 'rgba(246,70,93,0.18)',
        shape: { type: 'rect', cornerRadius: scale * 0.035 },
      }}
    >
      <Text font={scale * 0.042} fontWeight={'bold'} foregroundStyle={color} lineLimit={1}>
        {up ? '▲' : '▼'} {formatPct(pct)}
      </Text>
    </HStack>
  )
}

function WidgetView({
  primary,
  secondary,
  closes,
  status,
  updatedAt,
}: {
  primary: Ticker | null
  secondary: Ticker | null
  closes: number[]
  status: '在线' | '缓存'
  updatedAt: number
}) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const bg = loadBg()
  const pct = primary?.changePct ?? 0
  const lineColor = pct >= 0 ? UP : DOWN

  return (
    <ZStack alignment={'topLeading'}>
      <Image image={bg!} resizable frame={{ width: W, height: H }} clipped />

      {/* 头部 */}
      <HStack
        spacing={W * 0.03}
        padding={{ top: H * 0.055, leading: W * 0.07 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      >
        <Text font={W * 0.075} fontWeight={'heavy'} foregroundStyle={WHITE} lineLimit={1}>
          OKX
        </Text>
        <Text font={W * 0.038} foregroundStyle={SUB} lineLimit={1}>
          现货 · USDT
        </Text>
      </HStack>

      {/* 状态徽标 */}
      <ZStack
        padding={{ top: H * 0.06, trailing: W * 0.06 }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topTrailing' }}
      >
        <HStack
          spacing={W * 0.014}
          padding={{ vertical: H * 0.012, horizontal: W * 0.028 }}
          background={{
            style: 'rgba(255,255,255,0.10)',
            shape: { type: 'rect', cornerRadius: W * 0.04 },
          }}
        >
          <Capsule
            fill={status === '在线' ? UP : '#E8B33C'}
            frame={{ width: W * 0.022, height: W * 0.022 }}
          />
          <Text font={W * 0.036} fontWeight={'semibold'} foregroundStyle={WHITE} lineLimit={1}>
            {status} {updatedAt > 0 ? formatTime(updatedAt) : ''}
          </Text>
        </HStack>
      </ZStack>

      {/* 主币：符号 + 涨跌 */}
      <HStack
        spacing={W * 0.04}
        padding={{ top: H * 0.155, leading: W * 0.07 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      >
        <Text font={W * 0.062} fontWeight={'bold'} foregroundStyle={WHITE} lineLimit={1}>
          {primary ? symbolOf(primary.instId) : 'BTC'}
        </Text>
        {primary ? <ChangePill pct={pct} scale={W} /> : <ZStack />}
      </HStack>

      {/* 主币价格 */}
      <HStack
        spacing={W * 0.02}
        padding={{ top: H * 0.235, leading: W * 0.07 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      >
        <Text font={W * 0.07} fontWeight={'heavy'} foregroundStyle={SUB}>
          $
        </Text>
        <Text font={W * 0.125} fontWeight={'heavy'} fontDesign={'rounded'} foregroundStyle={WHITE} lineLimit={1}>
          {primary ? formatPrice(primary.last) : '--'}
        </Text>
      </HStack>

      {/* 24h 走势（1H K线收盘价） */}
      <Sparkline
        x={W * 0.07}
        y={H * 0.40}
        width={W * 0.86}
        height={H * 0.19}
        values={closes}
        color={lineColor}
      />

      {/* 24h 高 / 低 */}
      <HStack
        spacing={W * 0.06}
        padding={{ top: H * 0.625, leading: W * 0.07 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      >
        <Text font={W * 0.037} foregroundStyle={SUB} lineLimit={1}>
          24h高 ${primary ? formatPrice(primary.high24h) : '--'}
        </Text>
        <Text font={W * 0.037} foregroundStyle={SUB} lineLimit={1}>
          24h低 ${primary ? formatPrice(primary.low24h) : '--'}
        </Text>
      </HStack>

      {/* 分隔线 */}
      <ZStack
        padding={{ top: H * 0.685, leading: W * 0.07 }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <Capsule fill={'rgba(255,255,255,0.14)'} frame={{ width: W * 0.86, height: 1 }} />
      </ZStack>

      {/* 副币一行 */}
      {secondary ? (
        <HStack
          spacing={W * 0.04}
          padding={{ top: H * 0.715, leading: W * 0.07 }}
          frame={{ maxWidth: 'infinity', alignment: 'leading' }}
        >
          <Text font={W * 0.05} fontWeight={'bold'} foregroundStyle={WHITE} lineLimit={1}>
            {symbolOf(secondary.instId)}
          </Text>
          <Text font={W * 0.05} fontDesign={'rounded'} foregroundStyle={WHITE} lineLimit={1}>
            ${formatPrice(secondary.last)}
          </Text>
          <Text
            font={W * 0.042}
            fontWeight={'semibold'}
            foregroundStyle={secondary.changePct >= 0 ? UP : DOWN}
            lineLimit={1}
          >
            {formatPct(secondary.changePct)}
          </Text>
        </HStack>
      ) : (
        <ZStack />
      )}

      {/* 页脚：主币 24h 成交额 */}
      <HStack
        spacing={W * 0.04}
        padding={{ top: H * 0.845, leading: W * 0.07 }}
        frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      >
        <Text font={W * 0.036} foregroundStyle={SUB} lineLimit={1}>
          {primary ? symbolOf(primary.instId) : 'BTC'} 24h 成交额
        </Text>
        <Text font={W * 0.036} fontWeight={'semibold'} foregroundStyle={WHITE} lineLimit={1}>
          {primary ? formatVolCcy(primary.volCcy24h) : '--'}
        </Text>
      </HStack>
    </ZStack>
  )
}

const REFRESH_MINUTES = 15

async function present() {
  const config = loadConfig()
  const primaryId = config.primary
  const secondaryId = primaryId === 'BTC-USDT' ? 'ETH-USDT' : 'BTC-USDT'

  let cache: OkxCache | null = loadCache()
  let status: '在线' | '缓存' = '缓存'

  const [p, s, closes] = await Promise.all([
    fetchTicker(primaryId),
    fetchTicker(secondaryId),
    fetchCloses(primaryId, 24),
  ])

  if (p && s) {
    status = '在线'
    const tickers: Record<string, Ticker> = { [primaryId]: p, [secondaryId]: s }
    const closesMap: Record<string, number[]> = {}
    if (closes.length >= 2) closesMap[primaryId] = closes
    else if (cache?.closes?.[primaryId]) closesMap[primaryId] = cache.closes[primaryId]
    cache = { tickers, closes: closesMap, updatedAt: Date.now() }
    saveCache(cache)
  }

  const primary = p ?? cache?.tickers?.[primaryId] ?? null
  const secondary = s ?? cache?.tickers?.[secondaryId] ?? null
  const spark =
    closes.length >= 2 ? closes : cache?.closes?.[primaryId] ?? []

  Widget.present(
    <WidgetView
      primary={primary}
      secondary={secondary}
      closes={spark}
      status={status}
      updatedAt={cache?.updatedAt ?? 0}
    />,
    {
      reloadPolicy: {
        policy: 'after',
        date: new Date(Date.now() + REFRESH_MINUTES * 60 * 1000),
      },
    },
  )
}

present()
