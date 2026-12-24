// Muse 用量面板 · 小/中/大/超大号 + 锁屏三尺寸
// 尺寸标准：以 Widget.displaySize 为唯一尺寸来源，所有列宽/条宽由实际宽高推导，
// 不写死像素宽；每种 family 有明确的高度预算，内容超预算时先降字号/间距、再删次要行，
// 绝不让固有尺寸溢出小组件（溢出会被 SwiftUI 居中裁切，表现为上下/左右显示不全）。
import { VStack, HStack, ZStack, Text, Image, Spacer, Capsule, RoundedRectangle, Button, Script, Widget } from 'scripting'
import { fetchUsage, cached, dataUrl, resetCountdown, fmtTokens, fmtBytes, isStale, nextReloadDate, VERSION, type Payload } from './client'
import { RefreshIntent } from './app_intents'

const BLUE = { light: '#2B4BD8', dark: '#8FA8FF' }
const PURPLE = { light: '#6D4BD8', dark: '#B9A5FF' }
const GREEN = { light: '#087F5B', dark: '#60DFAB' }
const AMBER = { light: '#96520A', dark: '#FFC579' }
const RED = { light: '#B42A3D', dark: '#FF898E' }
const INK = { light: '#16213C', dark: '#F2F5FA' }
const MUTED = { light: '#5F7086', dark: '#B0BFD4' }
const CARD = { light: '#EEF2FC', dark: '#252B3D' }
const LINE = { light: '#D5DEF2', dark: '#3D465E' }
const remainColor = (r: number) => r > 50 ? GREEN : r > 20 ? AMBER : RED
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

// compact: 紧凑格（中号/大号高度预算内）；width: 显式列宽，杜绝固有宽度撑爆 HStack
function Cell(p: { icon: string; label: string; value: string; sub?: string; color?: any; width?: number; compact?: boolean }) {
  const c = p.compact
  return (
    <VStack alignment="leading" spacing={c ? 1 : 2} padding={{ horizontal: 7, vertical: c ? 4 : 6 }}
      frame={p.width ? { width: p.width, alignment: 'leading' } : { minWidth: 0, maxWidth: 'infinity', alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={11} style="continuous" fill={CARD} />}>
      <HStack spacing={3}>
        <Image systemName={p.icon} font={c ? 9 : 10} foregroundStyle={p.color ?? BLUE} />
        <Text font={c ? 8.5 : 9} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.7}>{p.label}</Text>
      </HStack>
      <Text font={c ? 12.5 : 14} fontWeight="bold" monospacedDigit foregroundStyle={INK} lineLimit={1} minScaleFactor={0.5}>{p.value}</Text>
      {p.sub ? <Text font={c ? 7.5 : 8} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.65}>{p.sub}</Text> : null}
    </VStack>
  )
}

function Header(p: { data: Payload; small?: boolean; stale?: boolean }) {
  const stamp = new Date(p.data.current.when).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  if (p.small) {
    // 小号宽度 ~155-170pt：只留标题+计划+刷新，版本/同步时间放不下就删，不许截断成 Mu…
    return (
      <HStack spacing={4}>
        <Image systemName="moon.stars.fill" font={12} foregroundStyle={PURPLE} />
        <Text font={12} fontWeight="bold" foregroundStyle={INK} lineLimit={1} minScaleFactor={0.7}>Muse 面板</Text>
        {p.stale ? <Text font={8.5} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1}
          padding={{ horizontal: 5, vertical: 2 }} background={<Capsule fill={AMBER} />}>过期</Text> : null}
        <Spacer minLength={0} />
        <Button buttonStyle="plain" intent={RefreshIntent(undefined)}>
          <Image systemName="arrow.clockwise" font={11} foregroundStyle={BLUE} />
        </Button>
        <Text font={8.5} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.7}
          padding={{ horizontal: 6, vertical: 2 }} background={<Capsule fill={PURPLE} />}>{p.data.current.plan || 'Muse'}</Text>
      </HStack>
    )
  }
  return (
    <HStack spacing={5}>
      <Image systemName="moon.stars.fill" font={12} foregroundStyle={PURPLE} />
      <Text font={12.5} fontWeight="bold" foregroundStyle={INK} lineLimit={1} minScaleFactor={0.7}>Muse 用量面板</Text>
      <Text font={8} foregroundStyle={PURPLE} lineLimit={1}>v{VERSION}</Text>
      <Spacer minLength={0} />
      {p.stale ? <Text font={8.5} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1}
        padding={{ horizontal: 5, vertical: 2 }} background={<Capsule fill={AMBER} />}>已过期</Text> : null}
      <Text font={8.5} foregroundStyle={p.stale ? AMBER : MUTED} lineLimit={1} minScaleFactor={0.7}>{stamp} 同步</Text>
      <Button buttonStyle="plain" intent={RefreshIntent(undefined)}>
        <Image systemName="arrow.clockwise" font={11} foregroundStyle={BLUE} />
      </Button>
      <Text font={8.5} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1} minScaleFactor={0.7}
        padding={{ horizontal: 6, vertical: 2 }} background={<Capsule fill={PURPLE} />}>{p.data.current.plan || 'Muse'}</Text>
    </HStack>
  )
}

function Bar(p: { ratio: number; width: number; color: any; height?: number }) {
  const w = Math.max(10, p.width)
  return (
    <ZStack alignment="leading">
      <Capsule fill={LINE} frame={{ width: w, height: p.height ?? 6 }} />
      <Capsule fill={p.color} frame={{ width: Math.max(5, w * clamp(p.ratio, 0, 1)), height: p.height ?? 6 }} />
    </ZStack>
  )
}

async function main() {
  const family = String(Widget.family)
  const small = family === 'systemSmall'
  const large = family === 'systemLarge'
  const extra = family === 'systemExtraLarge' || family === 'systemExtraLargePortrait'
  // 实际显示尺寸（pt）；拿不到时按 family 给保守默认值
  const W = Number((Widget as any).displaySize?.width) || (small ? 160 : extra ? 360 : 340)
  const H = Number((Widget as any).displaySize?.height) || (small ? 160 : large ? 360 : extra ? 540 : 160)
  const wide = W > 500 // iPad 超大号横向：走双列，不把竖版硬塞进矮宽框
  const pad = small ? 9 : 10
  const inner = W - pad * 2
  const gap = 7
  const col2 = Math.floor((inner - gap) / 2)
  const col3 = Math.floor((inner - gap * 2) / 3)
  const next = { policy: 'after', date: nextReloadDate() }

  if (!dataUrl()) {
    await Widget.present(
      <VStack spacing={8} padding={14} widgetURL={Script.createRunURLScheme((Script as any).name || 'MusePanelShare')}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
        <Text font={14} fontWeight="bold" lineLimit={1} minScaleFactor={0.7}>Muse 用量面板</Text>
        <Text font={12} foregroundStyle={MUTED}>还没绑定数据。点这里打开设置，复制提示词发给你的 Muse，拿到数据地址后粘贴保存。</Text>
      </VStack>, next)
    return
  }
  let data = cached()
  let fetchFailed = false
  try { data = await fetchUsage() } catch { fetchFailed = true }
  if (!data) {
    await Widget.present(
      <VStack spacing={8} padding={14} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
        <Text font={14} fontWeight="bold" lineLimit={1} minScaleFactor={0.7}>🌙 Muse 用量面板</Text>
        <Text font={12} foregroundStyle={MUTED}>拉不到用量数据，检查网络后点刷新。</Text>
      </VStack>, next)
    return
  }
  const c = data.current
  const s = data.space
  const remain = Math.max(0, 100 - c.usedPct)
  const countdown = resetCountdown(c.resetText)
  const stale = isStale(data, fetchFailed)
  const today = s?.daily?.[s.daily.length - 1]
  const todayTokens = today ? today.chat + today.background + today.other + (today.space || 0) : undefined
  const yesterday = s?.daily?.[s.daily.length - 2]
  const yTokens = yesterday ? yesterday.chat + yesterday.background + yesterday.other + (yesterday.space || 0) : undefined

  // 锁屏三尺寸：单色渲染，只给最关键数字，不套卡片背景
  if (family.startsWith('accessory')) {
    const remainText = remain.toFixed(0) + '%'
    if (family === 'accessoryInline') {
      await Widget.present(
        <HStack spacing={4} widgetURL={Script.createRunURLScheme((Script as any).name || 'MusePanelShare')}>
          <Image systemName="moon.stars.fill" font={13} />
          <Text font={15} fontWeight="semibold" lineLimit={1}>Muse 剩余 {remainText}{stale ? ' · 过期' : ''}</Text>
        </HStack>, next)
    } else if (family === 'accessoryCircular') {
      await Widget.present(
        <VStack spacing={0} frame={Widget.displaySize}
          widgetURL={Script.createRunURLScheme((Script as any).name || 'MusePanelShare')}
          widgetBackground={{ style: 'regularMaterial', shape: 'circle' }}>
          <Image systemName="moon.stars.fill" font={11} />
          <Text font={17} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6}>{remainText}</Text>
          <Text font={8} lineLimit={1}>{stale ? '已过期' : '剩余'}</Text>
        </VStack>, next)
    } else {
      await Widget.present(
        <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}
          widgetURL={Script.createRunURLScheme((Script as any).name || 'MusePanelShare')}>
          <HStack spacing={4}>
            <Image systemName="moon.stars.fill" font={11} />
            <Text font={12} fontWeight="bold" lineLimit={1}>Muse 剩余 {remainText}</Text>
            {stale ? <Text font={10} fontWeight="semibold" lineLimit={1}>· 已过期</Text> : null}
          </HStack>
          <Text font={11} lineLimit={1} minScaleFactor={0.7}>{countdown}</Text>
          <Text font={11} lineLimit={1} minScaleFactor={0.7}>今日 {fmtTokens(todayTokens)} token · 追加 {c.extraLeftYi == null ? '—' : c.extraLeftYi + '亿'}</Text>
        </VStack>, next)
    }
    return
  }

  // width 显式传入：条宽 = 列宽 - 内边距，百分比大字可缩放，侧注 minWidth:0 可压缩
  const remainCard = (width: number, font: number) => (
    <VStack alignment="leading" spacing={3} padding={{ horizontal: 9, vertical: 7 }}
      frame={{ width, alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={14} style="continuous" fill={CARD} />}>
      <Text font={9.5} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.7}>每周额度剩余</Text>
      <HStack spacing={6}>
        <Text font={font} fontWeight="bold" monospacedDigit foregroundStyle={remainColor(remain)}
          lineLimit={1} minScaleFactor={0.55}>{remain.toFixed(0)}%</Text>
        <VStack alignment="leading" spacing={2} frame={{ minWidth: 0, maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={10} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.65}>已用 {c.usedPct.toFixed(0)}%</Text>
          <Text font={10} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.65}>{countdown}</Text>
        </VStack>
      </HStack>
      <Bar ratio={remain / 100} width={width - 18} color={remainColor(remain)} height={7} />
    </VStack>
  )

  const resetRow = (width: number) => (
    <HStack spacing={4} padding={{ horizontal: 7, vertical: 5 }}
      frame={{ width, alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={11} style="continuous" fill={CARD} />}>
      <Image systemName="calendar" font={9} foregroundStyle={BLUE} />
      <Text font={8.5} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.65}>重置</Text>
      <Spacer minLength={0} />
      <Text font={10.5} fontWeight="bold" monospacedDigit foregroundStyle={INK} lineLimit={1} minScaleFactor={0.55}>
        {c.resetText.replace(' at ', ' ')}
      </Text>
    </HStack>
  )

  if (small) {
    const tight = H < 165
    await Widget.present(
      <VStack spacing={tight ? 5 : 6} padding={pad} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
        <Header data={data} small stale={stale} />
        {remainCard(inner, tight ? 28 : 32)}
        <HStack spacing={6}>
          <Cell compact width={Math.floor((inner - 6) / 2)} icon="sun.max.fill" label="今日 token" value={fmtTokens(todayTokens)} color={AMBER} />
          <Cell compact width={Math.floor((inner - 6) / 2)} icon="plus.circle.fill" label="追加剩余" value={c.extraLeftYi == null ? '—' : c.extraLeftYi + '亿'} color={PURPLE} />
        </HStack>
      </VStack>, next)
    return
  }

  if (!large && !extra) {
    // 中号高度预算 ~160pt：标题18 + 顶行~72 + 底行36 + 间距/内边距，底行不带副行
    await Widget.present(
      <VStack spacing={5} padding={pad} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
        <Header data={data} stale={stale} />
        <HStack spacing={gap}>
          {remainCard(col2, 26)}
          <VStack spacing={5} frame={{ width: col2, alignment: 'leading' }}>
            <Cell compact width={col2} icon="plus.circle.fill" label="追加额度剩余" value={c.extraLeftYi == null ? '—' : c.extraLeftYi + '亿 token'}
              sub={c.extraUsedPct != null ? '已用 ' + c.extraUsedPct.toFixed(0) + '%' : undefined} color={PURPLE} />
            {resetRow(col2)}
          </VStack>
        </HStack>
        <HStack spacing={gap}>
          <Cell compact width={col3} icon="sun.max.fill" label="今日 token" value={fmtTokens(todayTokens)} color={AMBER} />
          <Cell compact width={col3} icon="sum" label="累计 token" value={fmtTokens(s?.totals?.totalTokens)} color={BLUE} />
          <Cell compact width={col3} icon="cloud.fill" label="云存储已用" value={fmtBytes(s?.cloud?.usedBytes)} color={GREEN} />
        </HStack>
      </VStack>, next)
    return
  }

  // 大号 / 超大号：按实际高度分三档，档位决定字号、柱高、行数与是否保留次要行
  const roomy = H >= 500
  const compactH = !roomy && H < 370
  const hourly = (s?.hourlyToday || []).map(h => ({ hour: h.hour, total: h.chat + h.background + h.other + (h.space || 0) }))
  const hourMax = Math.max(1, ...hourly.map(h => h.total))
  const daily = (s?.daily || []).map(d => ({ date: d.date.slice(5).replace('-', '/'), total: d.chat + d.background + d.other + (d.space || 0) }))
  const dayMax = Math.max(1, ...daily.map(d => d.total))
  const cats = s?.totals?.byCategory
  const catTotal = Math.max(1, (cats?.chat || 0) + (cats?.background || 0) + (cats?.other || 0) + (cats?.space || 0))
  const cloud = s?.cloud
  const cloudRatio = cloud && cloud.totalBytes ? cloud.usedBytes / cloud.totalBytes : 0
  const dailyRows = daily.slice(roomy ? -4 : -3)
  const cloudRows = (cloud?.categories || []).slice(0, roomy ? 5 : 3)
  const barMaxH = roomy ? 44 : compactH ? 18 : 22
  const hourBarW = (width: number) => hourly.length
    ? clamp(Math.floor((width - 18 - 3 * (hourly.length - 1)) / hourly.length), 4, 18) : 14

  const hourlyCard = (width: number) => (
    <VStack alignment="leading" spacing={4} padding={{ horizontal: 9, vertical: 7 }}
      frame={{ width, alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={14} style="continuous" fill={CARD} />}>
      <HStack spacing={4}>
        <Image systemName="clock.fill" font={11} foregroundStyle={BLUE} />
        <Text font={11.5} fontWeight="semibold" foregroundStyle={INK} lineLimit={1} minScaleFactor={0.7}>今日逐时 token</Text>
        <Spacer minLength={0} />
        <Text font={8.5} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.7}>峰值 {fmtTokens(hourMax)}/时</Text>
      </HStack>
      {hourly.length ? (
        <HStack spacing={3} alignment="bottom">
          {hourly.map(h => (
            <VStack spacing={2}>
              <RoundedRectangle cornerRadius={3} style="continuous" fill={h.total === hourMax ? AMBER : BLUE}
                frame={{ width: hourBarW(width), height: Math.max(3, h.total / hourMax * barMaxH) }} />
              <Text font={7} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.6}>{h.hour}</Text>
            </VStack>
          ))}
        </HStack>
      ) : <Text font={10} foregroundStyle={MUTED}>暂无逐时数据</Text>}
    </VStack>
  )

  const dailyCard = (width: number) => (
    <VStack alignment="leading" spacing={3} padding={{ horizontal: 9, vertical: 7 }}
      frame={{ width, alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={14} style="continuous" fill={CARD} />}>
      <Text font={11.5} fontWeight="semibold" foregroundStyle={INK} lineLimit={1} minScaleFactor={0.7}>逐日 token</Text>
      {dailyRows.map(d => (
        <HStack spacing={5}>
          <Text font={9.5} foregroundStyle={MUTED} lineLimit={1} frame={{ width: 34, alignment: 'leading' }}>{d.date}</Text>
          <Bar ratio={d.total / dayMax} width={width - 18 - 34 - 42 - 10} color={PURPLE} height={6} />
          <Text font={9.5} foregroundStyle={INK} monospacedDigit lineLimit={1} minScaleFactor={0.6}
            frame={{ width: 42, alignment: 'trailing' }}>{fmtTokens(d.total)}</Text>
        </HStack>
      ))}
      {!compactH ? (
        <Text font={8.5} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.6}>
          分类：聊天 {Math.round((cats?.chat || 0) / catTotal * 100)}% · 后台 {Math.round((cats?.background || 0) / catTotal * 100)}% · 其他 {Math.round((cats?.other || 0) / catTotal * 100)}%
        </Text>
      ) : null}
    </VStack>
  )

  const cloudCard = (width: number) => (
    <VStack alignment="leading" spacing={3} padding={{ horizontal: 9, vertical: 7 }}
      frame={{ width, alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={14} style="continuous" fill={CARD} />}>
      <HStack spacing={4}>
        <Image systemName="cloud.fill" font={11} foregroundStyle={GREEN} />
        <Text font={11.5} fontWeight="semibold" foregroundStyle={INK} lineLimit={1} minScaleFactor={0.7}>云存储</Text>
        <Spacer minLength={0} />
        <Text font={9} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.55}>
          {fmtBytes(cloud?.usedBytes)}{cloud?.totalBytes ? ' / ' + fmtBytes(cloud.totalBytes) : ''}
        </Text>
      </HStack>
      <Bar ratio={Math.max(0.02, cloudRatio)} width={width - 18} color={GREEN} height={6} />
      {cloudRows.map(cat => (
        <HStack spacing={5}>
          <Text font={9.5} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.6}
            frame={{ width: 48, alignment: 'leading' }}>{cat.label}</Text>
          <Bar ratio={cat.bytes / Math.max(1, cloud?.usedBytes || 1)} width={width - 18 - 48 - 44 - 10} color={BLUE} height={5} />
          <Text font={9.5} foregroundStyle={INK} monospacedDigit lineLimit={1} minScaleFactor={0.6}
            frame={{ width: 44, alignment: 'trailing' }}>{fmtBytes(cat.bytes)}</Text>
        </HStack>
      ))}
      {!compactH && s?.media ? (
        <Text font={8.5} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.6}>
          媒体资产：图片 {s.media.imageCount} · 视频 {s.media.videoCount}
        </Text>
      ) : null}
    </VStack>
  )

  const miniStat = (label: string, value: string, color: any) => (
    <HStack spacing={3} frame={{ width: Math.floor((inner - 16 - 12) / 3), alignment: 'leading' }}>
      <Text font={8} foregroundStyle={MUTED} lineLimit={1} minScaleFactor={0.6}>{label}</Text>
      <Text font={11.5} fontWeight="bold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.5}>{value}</Text>
    </HStack>
  )
  const activityCard = s?.activity ? (roomy ? (
    <VStack spacing={7} frame={{ width: inner, alignment: 'leading' }}>
      <HStack spacing={gap}>
        <Cell width={col3} icon="message.fill" label="今日消息" value={String(s.activity.msgsToday ?? '—')} color={BLUE} />
        <Cell width={col3} icon="flame.fill" label="活跃天数" value={(s.activity.activeDays ?? '—') + ' 天'} color={AMBER} />
        <Cell width={col3} icon="target" label="进行中目标" value={String(s.activity.goalsActive ?? '—')} color={GREEN} />
      </HStack>
      <HStack spacing={gap}>
        <Cell width={col3} icon="clock.arrow.circlepath" label="定时任务" value={String(s.activity.cronCount ?? '—')}
          sub={s.activity.cronNextText} color={PURPLE} />
        <Cell width={col3} icon="square.grid.2x2.fill" label="空间" value={String(s.activity.spacesCount ?? '—')} color={BLUE} />
        <Cell width={col3} icon="bubble.left.and.bubble.right.fill" label="对话总数" value={String(s.activity.chatsCount ?? '—')} color={AMBER} />
      </HStack>
    </VStack>
  ) : (
    <VStack spacing={4} padding={{ horizontal: 8, vertical: 6 }}
      frame={{ width: inner, alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={14} style="continuous" fill={CARD} />}>
      <HStack spacing={6}>
        {miniStat('💬消息', String(s.activity.msgsToday ?? '—'), BLUE)}
        {miniStat('🔥活跃', (s.activity.activeDays ?? '—') + '天', AMBER)}
        {miniStat('◎目标', String(s.activity.goalsActive ?? '—'), GREEN)}
      </HStack>
      {!compactH ? (
        <HStack spacing={6}>
          {miniStat('⏰定时', String(s.activity.cronCount ?? '—') + (s.activity.cronNextText ? '·' + s.activity.cronNextText.replace(' 用量同步', '').replace('约', '') : ''), PURPLE)}
          {miniStat('▦空间', String(s.activity.spacesCount ?? '—'), BLUE)}
          {miniStat('💭对话', String(s.activity.chatsCount ?? '—'), AMBER)}
        </HStack>
      ) : null}
    </VStack>
  )) : null

  if (wide) {
    // iPad 超大号（矮而宽）：左右双列，各列独立预算高度
    const leftW = Math.floor((inner - gap) * 0.46)
    const rightW = inner - gap - leftW
    await Widget.present(
      <VStack spacing={6} padding={pad} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
        <Header data={data} stale={stale} />
        <HStack spacing={gap} alignment="top">
          <VStack spacing={6} frame={{ width: leftW, alignment: 'leading' }}>
            {remainCard(leftW, 34)}
            <HStack spacing={6}>
              <Cell compact width={Math.floor((leftW - 6) / 2)} icon="sun.max.fill" label="今日 token" value={fmtTokens(todayTokens)} color={AMBER} />
              <Cell compact width={Math.floor((leftW - 6) / 2)} icon="sum" label="累计 token" value={fmtTokens(s?.totals?.totalTokens)} color={BLUE} />
            </HStack>
            <HStack spacing={6}>
              <Cell compact width={Math.floor((leftW - 6) / 2)} icon="plus.circle.fill" label="追加剩余" value={c.extraLeftYi == null ? '—' : c.extraLeftYi + '亿'} color={PURPLE} />
              <Cell compact width={Math.floor((leftW - 6) / 2)} icon="calendar" label="重置时间" value={c.resetText.replace(' at ', ' ')} color={BLUE} />
            </HStack>
          </VStack>
          <VStack spacing={6} frame={{ width: rightW, alignment: 'leading' }}>
            {hourlyCard(rightW)}
            <HStack spacing={gap}>{dailyCard(Math.floor((rightW - gap) / 2))}{cloudCard(Math.floor((rightW - gap) / 2))}</HStack>
          </VStack>
        </HStack>
      </VStack>, next)
    return
  }

  await Widget.present(
    <VStack spacing={roomy ? 7 : 5} padding={pad} frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'leading' }}>
      <Header data={data} stale={stale} />
      <HStack spacing={gap}>
        {remainCard(col2, roomy ? 38 : 30)}
        <VStack spacing={5} frame={{ width: col2, alignment: 'leading' }}>
          <Cell compact={!roomy} width={col2} icon="plus.circle.fill" label="追加额度剩余" value={c.extraLeftYi == null ? '—' : c.extraLeftYi + '亿 token'}
            sub={c.extraUsedPct != null ? '已用 ' + c.extraUsedPct.toFixed(0) + '%' : undefined} color={PURPLE} />
          {roomy
            ? <Cell width={col2} icon="calendar" label="重置时间" value={c.resetText.replace(' at ', ' ')} sub={countdown} color={BLUE} />
            : resetRow(col2)}
        </VStack>
      </HStack>
      <HStack spacing={gap}>
        <Cell compact={!roomy} width={col3} icon="sun.max.fill" label="今日 token" value={fmtTokens(todayTokens)}
          sub={roomy && yTokens ? '昨日 ' + fmtTokens(yTokens) : undefined} color={AMBER} />
        <Cell compact={!roomy} width={col3} icon="sum" label="累计 token" value={fmtTokens(s?.totals?.totalTokens)}
          sub={roomy && s?.totals ? '输入 ' + fmtTokens(s.totals.inputTokens) + ' · 输出 ' + fmtTokens(s.totals.outputTokens) : undefined} color={BLUE} />
        <Cell compact={!roomy} width={col3} icon="list.number" label="记录数" value={String(s?.totals?.records ?? '—')}
          sub={roomy && s?.totals?.firstRecordAt ? '始于 ' + s.totals.firstRecordAt.slice(5, 10) : undefined} color={PURPLE} />
      </HStack>
      {hourlyCard(inner)}
      <HStack spacing={gap} alignment="top">{dailyCard(col2)}{cloudCard(col2)}</HStack>
      {activityCard}
    </VStack>, next)
}

main().catch(async () => {
  try {
    await Widget.present(
      <VStack padding={14} spacing={6}>
        <Text font={14} fontWeight="bold" lineLimit={1} minScaleFactor={0.7}>Muse 用量面板</Text>
        <Text font={11}>渲染异常，打开脚本查看</Text>
      </VStack>,
      { policy: 'after', date: nextReloadDate() })
  } catch {}
})
