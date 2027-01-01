// Surge Radar v2.5.1 应用内界面（Scripting App）
// 复刻 zinhan666/LoonRadar v8.3.6 应用内四页（概览/测速/诊断/设置），数据层换 Surge（./data）
// 密钥仅存本机（data.saveKey），界面不回显；保存设置后 Widget.reloadAll()
import * as Runtime from 'scripting'
import { HStack, Spacer, Navigation, NavigationStack, ScrollView, Script, Widget, VStack, Text, SecureField, Button, useState, RoundedRectangle, ColorPicker } from 'scripting'
import * as Data from './data'

const {
  parseParams, loadSurge, loadIp, loadPlatforms, SITES, loadDns,
  loadSettings, saveSettings, saveKey, loadKey,
  trafficRange, speedTest, loadSpeed, fmtBytes, flowBytes, trafficPercent,
  BG_SWATCHES, normHex, canvasStyle,
} = Data as any

const VERSION = 'v2.5.1'
const GROUP_STORE_KEY = 'surge-radar-group-v2'
const DEEP_STORE_KEY = 'surge-radar-last-deep-v2'
const RANGES = ['当前隧道', '今日', '近 24 小时']
const ALL_SITES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const store: any = (globalThis as any).Storage

function storedGroup(): string {
  try {
    const g = store?.get(GROUP_STORE_KEY)
    if (typeof g === 'string' && g) return g
  } catch {}
  try {
    const p: any = parseParams?.()
    if (p && typeof p.group === 'string' && p.group) return p.group
  } catch {}
  return 'Global'
}
function persistGroup(name: string) {
  try { store?.set(GROUP_STORE_KEY, name) } catch {}
}
function defaultSettings(): any {
  const base = { style: 'map', skin: 'auto', regionOnly: false, masked: false, placeDetail: true, showVersion: true, showClock: true, classic: false, range: 0, includeDirect: false, bg: null, bgEnd: null, pageLinked: true, page: null, pageEnd: null, modeRule: null, modeDirect: null, modeProxy: null }
  try { return { ...base, ...(loadSettings?.() || {}) } } catch { return base }
}
function fb(n: any): string {
  try { const s = flowBytes?.(n); if (typeof s === 'string' && s) return s } catch {}
  try { const s = fmtBytes?.(n); if (typeof s === 'string' && s) return s } catch {}
  const v = Number(n)
  if (!isFinite(v) || v < 0) return '--'
  if (v < 1024) return v.toFixed(0) + ' B'
  if (v < 1024 * 1024) return (v / 1024).toFixed(1) + ' KB'
  if (v < 1024 * 1024 * 1024) return (v / 1024 / 1024).toFixed(1) + ' MB'
  return (v / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}
function pct(part: any, total: any): string {
  try { const s = trafficPercent?.(part, total); if (typeof s === 'string' && s) return s } catch {}
  const t = Number(total)
  if (!isFinite(t) || t <= 0) return '--'
  return (Number(part) / t * 100).toFixed(1) + '%'
}
function num(n: any): string {
  const v = Number(n)
  return isFinite(v) ? Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '--'
}
function clock(ts: any): string {
  const v = Number(ts)
  if (!isFinite(v) || v <= 0) return '--:--'
  const d = new Date(v)
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}
function stamp(ts: any): string {
  const v = Number(ts)
  return isFinite(v) && v > 0 ? new Date(v).toLocaleString('zh-CN') : '—'
}
function stateText(s: any): string {
  const t = String(s ?? '')
  const map: Record<string, string> = {
    ok: '可用', available: '可用', unlocked: '解锁', reachable: '可达',
    blocked: '受限', limited: '受限', partial: '部分可用', login: '待登录',
    verify: '待验证', unknown: '未知', fail: '失败', failed: '失败', error: '失败', pending: '待检测',
  }
  return map[t.toLowerCase()] || t || '待检测'
}
function maskIp(ip: any): string {
  const t = String(ip ?? '')
  if (!t) return '—'
  if (t.includes(':')) return t.split(':').slice(0, 2).join(':') + ':…'
  const p = t.split('.')
  return p.length === 4 ? p[0] + '.' + p[1] + '.*.*' : t
}
// data.ts 若无 listGroups，自己防御式读 Surge 本机 API 的策略组列表
// 真实结构（surge-ios skill 实测）：GET /v1/policy_groups 返回对象
// { 组名: [ {name, ...成员}, ... ], ... }，组名在键上，不是数组。
function groupNamesFrom(j: any): string[] {
  const isGroupItem = (x: any) => typeof x === 'string' ||
    (x && typeof x.name === 'string' && (!x.type || /group|select|smart|url-test|fallback|load-balance/i.test(String(x.type))))
  const fromArray = (raw: any[]) => raw.filter(isGroupItem).map((x: any) => String(x?.name ?? x)).filter(Boolean)
  let names: string[] = []
  if (Array.isArray(j)) {
    names = fromArray(j)
  } else if (j && typeof j === 'object') {
    const nested = j['policy-groups'] ?? j.policy_groups ?? j.groups ?? j.policies
    if (Array.isArray(nested)) names = fromArray(nested)
    else if (nested && typeof nested === 'object') names = Object.keys(nested)
    else names = Object.keys(j) // { 组名: [成员...] } 本体
  }
  return Array.from(new Set(names.map(s => s.trim()).filter(Boolean)))
}
async function fetchGroups(key: string): Promise<string[]> {
  if (!key) throw Error('尚未保存 Surge 密钥，请先在概览页验证并保存。')
  try {
    const fn = (Data as any).listGroups
    if (typeof fn === 'function') {
      const r = await fn(key)
      const names = groupNamesFrom(r)
      if (names.length) return names
    }
  } catch {}
  let res: any
  try {
    res = await fetch('http://127.0.0.1:6170/v1/policy_groups', { headers: { 'X-Key': key } })
  } catch {
    throw Error('连不上 Surge 本机 API（127.0.0.1:6170），请确认 Surge 正在运行且 http-api 已开启。')
  }
  if (!res.ok) throw Error('Surge 本机 API 返回 HTTP ' + res.status + (res.status === 401 || res.status === 403 ? '，多半是密钥不对，请重新验证保存。' : '。'))
  const j: any = await res.json().catch(() => null)
  if (j == null) throw Error('Surge 本机 API 返回内容无法解析（非 JSON）。')
  const names = groupNamesFrom(j)
  if (!names.length) throw Error('Surge 本机 API 返回为空，没有策略组数据。')
  return names
}

let activeSpeed = false

function Setup() {
  const dismiss = Navigation.useDismiss()
  const [tab, go] = useState(0)
  const [opened, open] = useState('')
  const [busy, setBusy] = useState(false)
  const [task, start] = useState('')
  const [note, setNote] = useState('')
  const [ready, setReady] = useState(!!loadKey?.())
  const [editing, edit] = useState(false)
  const [input, change] = useState('')
  const [keyNote, setKeyNote] = useState(loadKey?.() ? '已保存密钥。仅在更换时需要重新输入。' : '请粘贴 Surge 配置 http-api 行中 @ 前面的密钥。')
  const [group, select] = useState(storedGroup())
  const [groups, list] = useState<string[]>([])
  const [groupNote, groupFeedback] = useState('')
  const [surge, setSurge] = useState<any>(null)
  const [ip, setIp] = useState<any>(null)
  const [plats, setPlats] = useState<any[] | null>(null)
  const [dns, setDns] = useState<any>(null)
  const [snapAt, setSnapAt] = useState(0)
  const [settings, setSettings] = useState<any>(defaultSettings())
  const [range, setRange] = useState([0, 1, 2].includes(Number(settings.range)) ? Number(settings.range) : 0)
  const [traffic, setTraffic] = useState<any>(null)
  const [flowNote, flowStatus] = useState('')
  const [limit, selectLimit] = useState(64)
  const [record, setRecord] = useState<any>(null)
  const [lastDeep, setLastDeep] = useState<any>(() => { try { const v = loadSpeed?.(); if (v && Number(v.mib) > 4) return v } catch {} try { return store?.get(DEEP_STORE_KEY) || null } catch { return null } })
  const [speedNote, notify] = useState('')
  const [progress, tick] = useState(-1)
  const [copyNote, setCopyNote] = useState('')

  const wide = { maxWidth: 'infinity' as const, alignment: 'center' as const }
  const tint = { light: '#1664C0', dark: '#77BCFF' }
  const surface = { light: '#EFF5FE', dark: '#232E41' }
  const sep = { light: '#D7E4F5', dark: '#33445F' }
  const muted = { light: '#52657D', dark: '#B1C3DA' }
  const hint = (s: string) => <Text font={13} foregroundStyle={muted}>{s}</Text>
  const pill = (label: string, selected = false) =>
    <Text font={14} fontWeight="semibold" lineLimit={1} minScaleFactor={0.72} frame={wide} foregroundStyle={selected ? '#FFFFFF' : tint} padding={{ vertical: 13 }} background={<RoundedRectangle cornerRadius={14} style="continuous" fill={selected ? '#1664C0' : { light: '#E2EEFF', dark: '#263B59' }} />}>{label}</Text>
  const card = (title: string, body: any, tag = '') =>
    <VStack alignment="leading" spacing={8} padding={{ horizontal: 16, vertical: 14 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }} background={<RoundedRectangle cornerRadius={28} style="continuous" fill={surface} />}>
      <HStack><Text font={17} fontWeight="bold">{title}</Text><Spacer />{tag ? <Text font={12} foregroundStyle={tint} fontWeight="semibold">{tag}</Text> : null}</HStack>
      {body}
    </VStack>
  const line = (name: string, value: string, fn: () => any) =>
    <Button buttonStyle="plain" action={() => { if (!busy) return fn() }}>
      <VStack spacing={0} frame={{ maxWidth: 'infinity' }}>
        <HStack spacing={8} padding={{ vertical: 11 }} frame={{ maxWidth: 'infinity' }}>
          <Text font={15}>{name}</Text><Spacer /><Text font={13} foregroundStyle={muted}>{value}</Text>
        </HStack>
        <RoundedRectangle cornerRadius={0} frame={{ maxWidth: 'infinity', height: 0.5 }} fill={sep} />
      </VStack>
    </Button>
  const fold = (label: string, body: () => any, summary = '') =>
    <VStack alignment="leading" spacing={8}>
      {line(label, opened === label ? '收起 ⌃' : summary + ' ﹀', () => open(opened === label ? '' : label))}
      {opened === label ? body() : null}
    </VStack>
  const flip = (label: string, on: boolean, fn: () => any) => line(label, on ? '✓ 已开 · 关闭' : '已关 · 开启', fn)
  const action = (name: string, fn: () => any, main = false) =>
    <Button buttonStyle="plain" action={() => { if (!busy) return fn() }}>{pill(busy && task === name ? '处理中…' : name, main)}</Button>
  const kv = (name: string, value: string) =>
    <HStack spacing={12}><Text font={14} foregroundStyle={muted}>{name}</Text><Spacer minLength={4} /><Text font={15} fontWeight="medium">{value}</Text></HStack>

  async function job(title: string, run: () => Promise<string>, send: (s: string) => void = setNote) {
    if (busy) return
    setBusy(true); start(title); send('正在' + title + '…')
    try {
      const msg = await run()
      try { await Widget.reloadAll(); send(msg + ' · 已请求桌面刷新') }
      catch { send(msg + ' · 桌面重载失败，可稍后重试') }
    } catch { send('操作未完成，请检查 Surge 连接后重试') }
    finally { setBusy(false); start('') }
  }
  async function pullSurge(key = loadKey?.(), grp = group) {
    const s = await loadSurge(key, grp)
    setSurge(s)
    if (s?.ok) setSnapAt(Number(s.ts) || Date.now())
    return s
  }
  async function pullTraffic(scope = range, current?: any) {
    const t = await trafficRange(scope, current?.ok ? current : undefined)
    setTraffic(t)
    return t
  }
  async function refreshBase(): Promise<string> {
    const key = loadKey?.()
    const [s, i, p] = await Promise.all([
      pullSurge(key).catch(() => null),
      loadIp().catch(() => null),
      loadPlatforms(ALL_SITES).catch(() => null),
    ])
    if (i) setIp(i)
    if (Array.isArray(p)) setPlats(p)
    await pullTraffic(range, s).catch(() => null)
    return s?.ok ? '基础数据已刷新' : '未连上 Surge，请核对密钥与 http-api 是否开启'
  }
  async function checkFull(ipOnly: boolean): Promise<string> {
    const [i, p, s] = await Promise.all([
      loadIp(true).catch(() => null),
      ipOnly ? loadPlatforms(ALL_SITES).catch(() => null) : loadPlatforms(ALL_SITES, true).catch(() => null),
      pullSurge().catch(() => null),
    ])
    if (i) setIp(i)
    if (Array.isArray(p)) setPlats(p)
    await pullTraffic(range, s).catch(() => null)
    const where = i ? [i.countryName || i.country, i.city].filter(Boolean).join(' · ') : ''
    return (ipOnly ? 'IP 复查完成' : '完整联网检测完成') + (where ? ' · ' + where : '') + (s?.ok ? '' : ' · Surge 未连通')
  }
  async function ranking(scope: number): Promise<string> {
    const s = await pullSurge().catch(() => null)
    const t = await pullTraffic(scope, s)
    return t && (Number(t.total) > 0 || (t.rows || []).length) ? '已更新' + RANGES[scope] + '排行' : '未取得新排行，请核对采集时间'
  }
  function switchRange(scope: number) {
    if (busy || scope === range) return
    setRange(scope)
    configure({ range: scope }, false)
    job('刷新排行', () => ranking(scope), flowStatus)
  }
  function configure(patch: any, reload = true) {
    const next = { ...settings, ...patch }
    setSettings(next)
    try { saveSettings(next) } catch {}
    if (reload) { try { void Widget.reloadAll() } catch {} }
  }
  async function save() {
    if (busy) return
    const token = input.trim()
    if (!token) return setKeyNote('请先粘贴 Surge 密钥。')
    setBusy(true); start('验证并保存密钥')
    try {
      const s = await loadSurge(token, group)
      if (!s?.ok) throw Error('connect')
      await saveKey(token)
      setReady(true); edit(false); change(''); setSurge(s); setSnapAt(Date.now())
      setKeyNote('已连接 Surge，密钥已保存到本机。请在测速页选择测速组。')
      try { await Widget.reloadAll() } catch {}
      void refreshBase().then(() => Widget.reloadAll()).catch(() => {})
    } catch {
      setKeyNote('连接失败，请核对密钥（配置 http-api 行 @ 前面那串），并确认 Surge 正在运行、http-api 已开启（127.0.0.1:6170）。')
    } finally { setBusy(false); start('') }
  }
  async function loadGroups() {
    if (busy) return
    setBusy(true)
    try {
      const names = await fetchGroups(loadKey?.())
      list(names)
      groupFeedback('点击下方组名设为测速目标，不会切换 Surge 策略。')
    } catch (e: any) { groupFeedback('读取策略组失败：' + String(e?.message || e || '未知原因')) }
    finally { setBusy(false) }
  }
  function pickGroup(name: string) {
    if (busy || activeSpeed) return
    persistGroup(name); select(name); list([])
    groupFeedback('测速组已保存。可在下方手动测速。')
    job('刷新基础数据', async () => { await pullSurge(loadKey?.(), name).catch(() => null); return '已切换测速组为 ' + name }, groupFeedback)
  }
  async function speedAction(mib: number) {
    if (busy || activeSpeed) return
    if (!loadKey?.()) { notify('请先验证并保存 Surge 密钥。'); return }
    activeSpeed = true
    setBusy(true); start(mib === 4 ? '轻测' : '深测'); setRecord(null)
    let pending = true
    const t0 = Date.now()
    const pulse = () => {
      if (!pending) return
      const sec = Math.floor((Date.now() - t0) / 1000)
      tick(sec)
      if (sec < 23) (globalThis as any).setTimeout?.(pulse, 1000)
    }
    try {
      notify(mib === 4 ? '正在轻测…' : '正在测速，请保持此页面打开')
      if (mib > 4) pulse()
      const r = await speedTest(mib, mib === 4 ? 4 : 10, (p: any) => {
        const sec = typeof p === 'number' ? p : Number(p?.elapsed ?? NaN) / 1000
        if (isFinite(sec)) tick(Math.floor(sec))
      })
      pending = false; tick(-1)
      if (r && isFinite(Number(r.mbps))) {
        setRecord(r)
        if (mib > 4) { setLastDeep(r); try { store?.set(DEEP_STORE_KEY, r) } catch {} }
        notify((mib === 4 ? '轻测' : '深测') + '完成 · ' + Number(r.mbps).toFixed(1) + ' Mbps · 已写入卡片缓存')
        try { await Widget.reloadAll() } catch {}
      } else notify('测速未取得结果，请检查当前节点后重试')
    } catch { notify('测速未完成，请检查 Surge 连接与当前节点') }
    finally { pending = false; tick(-1); activeSpeed = false; setBusy(false); start('') }
  }
  async function copyText(text: string) {
    try {
      const p = (Runtime as any).Pasteboard ?? (globalThis as any).Pasteboard
      const fn = p?.setString ?? p?.setText
      if (!fn) throw Error()
      const ok = await fn.call(p, text)
      setCopyNote(ok === false ? '复制失败，请手动记录' : '已复制脱敏摘要')
    } catch { setCopyNote('当前环境无法复制，请手动记录') }
  }
  function summaryText(): string {
    const s = surge || {}
    const i = ip || {}
    return [
      'Surge Radar ' + VERSION + ' 脱敏摘要 · ' + stamp(snapAt || Date.now()),
      'API：' + (s.ok ? '已连通' : '未连通') + ' · 模式：' + (s.mode || '—'),
      '测速组：' + group + ' › ' + (s.groupSelected || s.node || '—'),
      '延迟：' + (isFinite(Number(s.latency)) ? Math.round(Number(s.latency)) + ' ms' : '—'),
      '内存：' + fb(s.mem) + (isFinite(Number(s.memRatio)) ? '（' + (Number(s.memRatio) * 100).toFixed(0) + '%）' : ''),
      '活跃连接：' + num(s.active) + ' · 请求总数：' + num(s.requests) + ' · DNS 缓存：' + num(s.dnsCache),
      '出口：' + [i.countryName || i.country, i.city].filter(Boolean).join(' · ') + ' · ' + maskIp(i.ip),
      '网络：' + [i.asn, i.isp, i.kind].filter(Boolean).join(' · '),
      '纯净度估算：' + (i.score ?? '—') + ' · 风险：' + (i.risk ?? '—') + ' · 核对：' + (i.verification || '—'),
    ].join('\n')
  }

  // 首次打开且已存密钥时自动拉一次基础数据
  useState(() => {
    if (loadKey?.()) (globalThis as any).setTimeout?.(() => { void job('刷新基础数据', refreshBase) }, 60)
    return 0
  })

  function setupCard() {
    return card('连接 Surge', <VStack alignment="leading" spacing={10}>
      {ready
        ? line('Surge 密钥', editing ? '取消更换 ⌃' : '已保存 · 更换 ›', () => { edit(!editing); change('') })
        : hint('第一步　在 Surge 配置的 [General] 里找到 http-api 行，复制 @ 前面那串密钥，粘贴到下方。')}
      {!ready || editing ? <VStack spacing={9}>
        <SecureField title="Surge 密钥" prompt="粘贴 http-api 密钥" value={input} onChanged={change} padding={13} background={<RoundedRectangle cornerRadius={14} style="continuous" fill={{ light: '#F2F2F7', dark: '#142133' }} />} />
        {action('验证并保存密钥', save, true)}
        {hint('密钥仅发往本机 127.0.0.1:6170，仅存本机，保存后不回显。')}
      </VStack> : null}
      {hint(keyNote)}
    </VStack>, ready ? '已配置' : '首次使用')
  }
  function platformRows() {
    if (!plats) return hint('暂无平台检测结果，点「完整联网检测」后查看。')
    return <VStack alignment="leading" spacing={0}>
      {ALL_SITES.map(i => {
        const p = plats[i] || {}
        const name = (SITES?.[i]?.name) || ('平台 ' + (i + 1))
        return <VStack key={String(i)} spacing={2} padding={{ vertical: 9 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <HStack spacing={8}>
            <Text font={15} fontWeight="semibold">{name}</Text>
            <Text font={12} foregroundStyle={muted}>{i < 6 ? '流媒体' : 'AI'}</Text>
            <Spacer />
            <Text font={13} fontWeight="bold" foregroundStyle={tint}>{stateText(p.state) + (p.area ? ' · ' + p.area : '') + (p.old ? ' · 旧记录' : '')}</Text>
          </HStack>
          {p.reason ? <Text font={12} foregroundStyle={muted}>{String(p.reason)}</Text> : null}
        </VStack>
      })}
    </VStack>
  }
  function flowRows() {
    const rows: any[] = Array.isArray(traffic?.rows) ? traffic.rows : []
    if (!rows.length) return hint('暂无节点明细，请刷新排行。')
    return <VStack alignment="leading" spacing={0}>
      {rows.slice(0, 12).map((r, i) =>
        <VStack key={String(i)} alignment="leading" spacing={5} padding={{ vertical: 10 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={15} fontWeight="semibold">{String(r?.name ?? '—')}</Text>
          <HStack spacing={6}>
            <Text font={13} fontWeight="bold">{pct(Number(r?.down || 0) + Number(r?.up || 0), traffic?.total)}</Text>
            <Spacer />
            <Text font={13} monospacedDigit foregroundStyle={{ light: '#1260AF', dark: '#83C2FF' }}>{'↓ ' + fb(r?.down)}</Text>
            <Text font={13} monospacedDigit foregroundStyle={{ light: '#7041AC', dark: '#C3A5FF' }}>{'↑ ' + fb(r?.up)}</Text>
          </HStack>
        </VStack>)}
    </VStack>
  }
  function overview() {
    const age = snapAt ? Math.floor((Date.now() - snapAt) / 60000) : -1
    return <VStack alignment="leading" spacing={14}>
      {card('基础快照', <VStack alignment="leading" spacing={10}>
        <Text font={26} fontWeight="bold" monospacedDigit>{snapAt ? clock(snapAt) : '暂无近期数据'}</Text>
        {hint('最近完整快照' + (surge?.mode ? ' · ' + surge.mode + ' 模式' : '') + (surge?.node ? ' · 当前节点 ' + surge.node : '') + '。分项时间见诊断页。')}
        {line('Surge 连接检查', surge?.ok ? '已连通 · 查看详情 ›' : '查看详情 ›', () => go(2))}
        {action('刷新基础数据', () => job('刷新基础数据', refreshBase), true)}
        <HStack spacing={8}>
          {action('复查 IP', () => job('复查 IP', () => checkFull(true)))}
          {action('完整联网检测', () => job('完整联网检测', () => checkFull(false)))}
        </HStack>
        {hint('联网检测会访问 IP 服务及平台公开页面，服务方可见出口 IP，建议使用 Wi-Fi。')}
        {note ? <Text font={14} foregroundStyle={tint}>{note}</Text> : null}
        {fold('平台检测依据', platformRows, plats ? '12 个平台' : '待检测')}
      </VStack>, age < 0 ? '待刷新' : age === 0 ? '刚刚采集' : age + ' 分钟前' + (age >= 20 ? ' · 建议刷新' : ''))}
      {card('节点流量', <VStack alignment="leading" spacing={10}>
        <HStack spacing={5}>{RANGES.map((label, i) =>
          <Button key={String(i)} buttonStyle="plain" action={() => switchRange(i)}>{pill((range === i ? '✓ ' : '') + label, range === i)}</Button>)}
        </HStack>
        <Text font={24} fontWeight="bold" monospacedDigit>{traffic ? fb(traffic.total) : '—'}</Text>
        <Text font={14} monospacedDigit>{traffic ? '↓ ' + fb(traffic.down) + '    ↑ ' + fb(traffic.up) : '暂无当前隧道的排行，请刷新。'}</Text>
        {traffic ? hint([RANGES[range], stamp(traffic.at), traffic.note].filter(Boolean).join(' · ')) : null}
        {flip('节点流量计入直连', !!settings.includeDirect, () => { configure({ includeDirect: !settings.includeDirect }); job('刷新排行', () => ranking(range), flowStatus) })}
        {action('刷新排行', () => job('刷新排行', () => ranking(range), flowStatus))}
        {flowNote ? hint(flowNote) : null}
        {flowRows()}
        {hint('口径：当前隧道为 Surge 本次运行的累计流量；今日与近 24 小时按流量快照差分（约 10 分钟一条，刚开始用时快照不足会注明起算时刻），隧道重启计数器回退不会算出负数。占比按本范围总量计算，默认不计入直连（DIRECT 与 REJECT 系不进排行），总量与占比按代理节点重算；打开「节点流量计入直连」后含 DIRECT。节点总量为下载与上传之和，蓝色下载、紫色上传。分享截图前请检查节点名。')}
      </VStack>, RANGES[range])}
    </VStack>
  }
  function speedPanel(r: any, title: string) {
    const per: number[] = Array.isArray(r?.perSecond) ? r.perSecond.map((v: any) => Number(v) || 0) : []
    const peak = Number(r?.peak) || Math.max(0, ...per)
    const table = (first: number) =>
      <HStack spacing={4}>{per.slice(first, first + 5).map((v, i) =>
        <VStack key={String(first + i)} spacing={2} frame={wide}>
          <Text font={11} foregroundStyle="#85858C">{first + i + 1 + 's'}</Text>
          <Text font={14} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.6}>{v > 0 ? v.toFixed(1) : '—'}</Text>
        </VStack>)}</HStack>
    return <VStack spacing={10} padding={14} frame={wide} background={<RoundedRectangle cornerRadius={20} style="continuous" fill={{ light: '#FFFFFF', dark: '#162132' }} />}>
      <HStack><Text font={13} fontWeight="semibold">{title}</Text><Spacer /><Text font={12} foregroundStyle={tint}>{stamp(r?.at)}</Text></HStack>
      <Text font={30} fontWeight="bold" foregroundStyle={tint} monospacedDigit>{Number(r?.mbps || 0).toFixed(1) + ' Mbps'}</Text>
      {per.length ? <HStack spacing={4} alignment="bottom">{per.map((v, i) =>
        <VStack key={String(i)} frame={wide}>
          <RoundedRectangle cornerRadius={4} style="continuous" frame={{ width: 15, height: v <= 0 || peak <= 0 ? 2 : Math.max(3, 52 * v / peak) }} fill={v <= 0 ? '#8998AC' : v === peak ? '#20B58C' : tint} />
        </VStack>)}</HStack> : null}
      {per.length ? <Text font={11} foregroundStyle={tint}>逐秒估算 · Mbps</Text> : null}
      {per.length ? table(0) : null}
      {per.length > 5 ? table(5) : null}
      <Text font={13} fontWeight="semibold">{fb(r?.bytes) + ' · ' + Number(r?.seconds || 0).toFixed(1) + ' 秒 · 峰值 ' + peak.toFixed(1) + ' Mbps'}</Text>
      <Text font={11} foregroundStyle={muted}>总量仅计有效正文，全程均速含连接及收尾时间；逐秒值按分块耗时分摊估算。</Text>
    </VStack>
  }
  function speedPage() {
    return <VStack alignment="leading" spacing={12}>
      {card('测速策略组', <VStack alignment="leading" spacing={9}>
        <Text font={16} fontWeight="semibold">{group}</Text>
        {hint('仅用于测速和地区显示，不切换 Surge 策略。当前选中：' + (surge?.groupSelected || surge?.node || '—'))}
        {action(groups.length ? '收起列表 ↑' : '读取并选择测速组 ›', () => groups.length ? list([]) : loadGroups())}
        {groups.map((name, i) => <VStack key={String(i)}>{line(name, group === name ? '✓ 已选' : '选择 ›', () => pickGroup(name))}</VStack>)}
        {groupNote ? hint(groupNote) : null}
      </VStack>)}
      {card('网络测速', <VStack alignment="leading" spacing={10}>
        {action('测节点延迟', () => job('测节点延迟', async () => {
          const s = await pullSurge()
          return s?.ok
            ? (s.node || group) + ' · ' + (isFinite(Number(s.latency)) ? Math.round(Number(s.latency)) + ' ms' : '延迟未取得')
            : '未连上 Surge，请核对密钥'
        }, notify))}
        <Text font={13}>Cloudflare 下载测速，经当前测速组出口。可能消耗蜂窝及代理流量，另有协议开销，建议在 Wi-Fi 下深测。</Text>
        <HStack spacing={7}>{[32, 64, 128].map(n =>
          <Button key={String(n)} buttonStyle="plain" action={() => { if (!busy && !activeSpeed) { selectLimit(n); notify('已选择 ' + n + ' MiB') } }}>
            <Text font={14} fontWeight="semibold" foregroundStyle={limit === n ? '#FFFFFF' : tint} frame={wide} padding={{ vertical: 10 }} background={<RoundedRectangle cornerRadius={12} style="continuous" fill={limit === n ? '#176BD1' : surface} />}>{(limit === n ? '✓ ' : '') + n + ' MiB'}</Text>
          </Button>)}</HStack>
        <Button buttonStyle="plain" action={() => speedAction(limit)}>
          <Text font={16} fontWeight="bold" foregroundStyle="#FFFFFF" frame={wide} padding={13} background={<RoundedRectangle cornerRadius={14} style="continuous" fill="#176BD1" />}>{progress >= 0 ? '已等待 ' + progress + ' 秒 · 正在检测' : '开始 10 秒深测 · 最多 ' + limit + ' MiB'}</Text>
        </Button>
        <HStack spacing={7}>
          {action('轻测 · 4 MiB', () => speedAction(4))}
          {action('上次深测', () => {
            if (lastDeep) { setRecord(lastDeep); notify('最近有效深测 · ' + stamp(lastDeep.at)) }
            else notify('暂无深测记录，先跑一次 10 秒深测')
          })}
        </HStack>
        {speedNote ? <Text font={13} foregroundStyle={tint}>{speedNote}</Text> : null}
        {record ? speedPanel(record, '测速结果') : null}
        <Text font={12} foregroundStyle={muted}>深测到达预算即结束，最后一个请求可能略超 10 秒。小组件上的下载按钮始终执行轻测（最多 4 MiB），最近成功值同步到卡片，失败保留历史。</Text>
      </VStack>)}
    </VStack>
  }
  function diagnosticsPage() {
    const s = surge || {}
    const i = ip || {}
    const audit: any[] = Array.isArray(i.audit) ? i.audit : []
    const dnsText = dns ? 'A ' + (dns.aOk ? '正常' : '失败') + ' · AAAA ' + (dns.aaaaOk ? '正常' : '失败') + (dns.old ? ' · 旧记录' : '') + (dns.ts ? ' · ' + clock(dns.ts) : '') : ''
    return <VStack alignment="leading" spacing={13}>
      {card('Surge 连接检查', <VStack alignment="leading" spacing={9}>
        {kv('API 连通', s.ok ? '已连通（127.0.0.1:6170）' : '未连通')}
        {kv('运行模式', s.mode || '—')}
        {kv('内存', fb(s.mem) + (isFinite(Number(s.memRatio)) ? ' · ' + (Number(s.memRatio) * 100).toFixed(0) + '%' : ''))}
        {kv('活跃连接', num(s.active))}
        {kv('请求总数', num(s.requests))}
        {kv('DNS 缓存', num(s.dnsCache) + ' 条')}
        {dnsText ? kv('DNS 解析', dnsText) : null}
        {kv('测速组选中', (s.groupSelected || s.node || '—') + (isFinite(Number(s.latency)) ? ' · ' + Math.round(Number(s.latency)) + ' ms' : ''))}
        {kv('小组件尺寸', (() => { try { return String(store?.get('surge-radar-widget-debug-v1') || '暂无记录，刷新一次小组件后查看') } catch { return '暂无记录' } })())}
        {kv('最近按钮点击', (() => { try { return String(store?.get('surge-radar-last-tap') || '暂无记录，点一次小组件按钮后查看') } catch { return '暂无记录' } })())}
        {hint('仅检查本机接口。连接数和请求数口径不同；内存占比为隧道已用量占上限的比例。')}
        {action('重新检查', () => job('检查连接', async () => {
          const [r, d] = await Promise.all([pullSurge().catch(() => null), loadDns?.().catch(() => null)])
          if (d != null) setDns(d)
          return r?.ok ? 'Surge 已连通 · ' + (r.mode || '') + ' 模式' : '未连上 Surge，请核对密钥与 http-api'
        }), true)}
        {action('复制脱敏摘要', () => copyText(summaryText()))}
        {copyNote ? hint(copyNote) : null}
        {note ? <Text font={14} foregroundStyle={tint}>{note}</Text> : null}
      </VStack>, snapAt ? clock(snapAt) + ' 采集' : '待检查')}
      {card('IP 核对依据', <VStack alignment="leading" spacing={9}>
        {kv('出口 IP', settings.masked ? maskIp(i.ip) : (i.ip || '—'))}
        {kv('地区', [i.countryName || i.country, i.city].filter(Boolean).join(' · ') || '—')}
        {kv('网络', [i.asn, i.isp].filter(Boolean).join(' · ') || '—')}
        {kv('类型', i.kind || '—')}
        {kv('纯净度估算', (i.score ?? '—') + (i.risk != null ? ' · 风险 ' + i.risk : ''))}
        {kv('核对状态', i.verification || '—')}
        {kv('数据来源', i.source || '—')}
        {kv('采样时间', stamp(i.ts))}
        {audit.length ? <VStack alignment="leading" spacing={5}>
          <Text font={14} fontWeight="semibold">核对明细</Text>
          {audit.map((a, k) => <Text key={String(k)} font={13} foregroundStyle={muted}>{typeof a === 'string' ? a : String(a?.text ?? a?.note ?? JSON.stringify(a))}</Text>)}
        </VStack> : hint('暂无核对明细，点「复查 IP」后查看。')}
        {action('复查 IP', () => job('复查 IP', () => checkFull(true)))}
      </VStack>)}
      {card('平台检测依据', <VStack alignment="leading" spacing={9}>
        {hint('前 6 个为流媒体、后 6 个为 AI 服务。状态与地区来自公开页面探测，理由为判定依据。')}
        {platformRows()}
        {action('完整联网检测', () => job('完整联网检测', () => checkFull(false)))}
      </VStack>)}
      {card('数据说明', <VStack alignment="leading" spacing={9}>
        {fold('检测频率与缓存', () => <VStack alignment="leading" spacing={8}>
          <Text font={13}>基础信息常规刷新目标约 10 分钟，出口 IP 约 1 小时，平台可用/待登录约 6 小时、可达/部分/受限约 3 小时，失败按原因退避。实际时间由 iOS 调度，手动刷新不受缓存限制。下载测速仅手动触发。</Text>
          <Text font={12} foregroundStyle={muted}>IP 核对优先使用 ippure 与 ipquery 等来源，服务方可见来源 IP。仅在地址相同且地区、ASN 无冲突时补全缺失属性，评分只取主来源。机构类型和 ASN 类型均不能证明是住宅 IP。</Text>
        </VStack>)}
        {fold('评分口径', () => <VStack alignment="leading" spacing={8}>
          <Text font={13}>纯净度为估算值：ippure 以其风险分换算，ipquery 以 100 减去风险分，两者口径不同、分数不可直接横比。网络归属、住宅用途和风险分分别判断，最终以目标服务的实际反应为准。</Text>
          <Text font={12} foregroundStyle={muted}>核对状态只统计同一出口的独立来源。地址不同的结果分开处理，地区、ASN 或可比标记冲突时显示有分歧。双源一致也不保证住宅属性。</Text>
        </VStack>)}
        {fold('地区判定说明', () => <VStack alignment="leading" spacing={8}>
          <Text font={13}>「解锁」仅指样本片名或播放器，「可用」指样本曲目或地区支持，仅「可达」不计入成功。验证、待登录、跳转、部分和未知计入待核，旧记录不计入已测。登录入口可达不代表已登录，匿名检测不验证账号、订阅或实际播放。</Text>
          <Text font={12} foregroundStyle={muted}>平台地区来自各服务公开页面的地区响应，与出口 IP 地区分开显示；≈ 表示同策略取样、同节点样本或节点推断，不作为出口结论。检测会加载公开页面，建议在 Wi-Fi 下首次运行。手动测速 6 小时后标为历史，24 小时后显示待测速。</Text>
        </VStack>)}
      </VStack>)}
    </VStack>
  }

  function swatchRow(key: string, endKey: string) {
    return <HStack spacing={4}>
      {(BG_SWATCHES as [string, string][]).map(([label, color]) => {
        const selected = settings[key] === color && !settings[endKey]
        return <Button key={label} buttonStyle="plain"
          action={() => configure({ [key]: color, [endKey]: null })}>
          <VStack spacing={5} frame={wide}>
            <Text frame={{ width: 30, height: 30, alignment: 'center' }} font={15}
              fontWeight="bold" foregroundStyle="#FFFFFF"
              background={{ style: color, shape: 'circle' }}>{selected ? '✓' : ' '}</Text>
            <Text font={11} foregroundStyle={selected ? tint : muted}
              lineLimit={1} minScaleFactor={0.74}>{label}</Text>
          </VStack>
        </Button>
      })}
    </HStack>
  }
  function colorRow(title: string, key: string, fallback: string) {
    const value = settings[key] || fallback
    return <HStack spacing={10} padding={{ vertical: 2 }}>
      <RoundedRectangle cornerRadius={11} frame={{ width: 22, height: 22 }} fill={value} />
      <ColorPicker title={title} value={value} supportsOpacity={false}
        onChanged={(color: any) => {
          const hex = normHex(color)
          if (hex) configure({ [key]: hex })
        }} />
    </HStack>
  }
  function paletteCard(key: string, endKey: string) {
    return <VStack alignment="leading" spacing={10}>
      {swatchRow(key, endKey)}
      {colorRow('自定义底色', key, '#8652EE')}
      {flip('渐变第二色', !!settings[endKey],
        () => configure({ [endKey]: settings[endKey] ? null : '#EF569C' }))}
      {settings[endKey] ? colorRow('渐变颜色', endKey, '#EF569C') : null}
    </VStack>
  }
  function appearanceCard() {
    return card('外观', <VStack alignment="leading" spacing={12}>
      <Text font={14} fontWeight="semibold">主题</Text>
      <HStack spacing={5}>{['auto', 'light', 'dark'].map((v, i) =>
        <Button key={v} buttonStyle="plain" action={() => configure({ skin: v })}>{pill((settings.skin === v ? '✓ ' : '') + ['跟随系统', '浅色', '深色'][i], settings.skin === v)}</Button>)}</HStack>
      <Text font={14} fontWeight="semibold">小组件背景</Text>
      {paletteCard('bg', 'bgEnd')}
      <Text font={14} fontWeight="semibold">设置页背景</Text>
      {flip('跟随小组件', settings.pageLinked !== false,
        () => configure({ pageLinked: settings.pageLinked === false }))}
      {settings.pageLinked === false ? paletteCard('page', 'pageEnd') : null}
      <Text font={14} fontWeight="semibold">模式颜色</Text>
      {colorRow('规则模式', 'modeRule', '#1468C5')}
      {colorRow('全局直连', 'modeDirect', '#097E63')}
      {colorRow('全局代理', 'modeProxy', '#6752B1')}
      <Button buttonStyle="plain" action={() => configure({
        skin: 'auto', bg: null, bgEnd: null, page: null, pageEnd: null,
        pageLinked: true, modeRule: null, modeDirect: null, modeProxy: null,
      })}>{pill('恢复默认配色')}</Button>
      {hint('不选背景就是现在的默认样子。背景只轻染底色，卡片和文字会自动配对比度，深浅色各一份。')}
    </VStack>)
  }
  function settingsPage() {
    return <VStack alignment="leading" spacing={14}>
      {setupCard()}
      {appearanceCard()}
      {card('出口 IP 与地图', <VStack alignment="leading" spacing={9}>
        <HStack spacing={5}>{['map', 'info', 'ip'].map((s, i) =>
          <Button key={s} buttonStyle="plain" action={() => configure({ style: s })}>{pill((settings.style === s ? '✓ ' : '') + ['地图增强', '综合信息', '独立地图'][i], settings.style === s)}</Button>)}</HStack>
        {hint('默认应用于大号和竖屏。地图增强可点地区行或地图直接复查出口 IP；综合信息保留仪表；独立地图隐藏流量和服务区。')}
        {flip('只显示地区示意图', !!settings.regionOnly, () => configure({ regionOnly: !settings.regionOnly }))}
        {flip('显示城市与 ASN', settings.placeDetail !== false, () => configure({ placeDetail: settings.placeDetail === false }))}
        {flip('脱敏 IP', !!settings.masked, () => configure({ masked: !settings.masked }))}
        {hint('开启脱敏后，组件与本页只显示遮蔽后的 IP。地图不访问外部服务，标记仅表示出口城市或地区的大致位置。')}
        {hint('组件参数格式：密钥;测速组;样式。样式可填 ip（独立地图）/ map（地图增强）/ info（综合信息），再加 media 把底部服务区换成流媒体、加 classic 启用竖屏双行，如「密钥;Global;map media」。参数留空则用已存密钥与本页设置。')}
      </VStack>)}
      {card('小组件显示', <VStack alignment="leading" spacing={9}>
        {flip('版本号', !!settings.showVersion, () => configure({ showVersion: !settings.showVersion }))}
        {flip('标题栏时间', !!settings.showClock, () => configure({ showClock: !settings.showClock }))}
        {flip('竖屏双行', !!settings.classic, () => configure({ classic: !settings.classic }))}
        {hint('竖屏双行以最大行缩放显示各节点相对流量，蓝色下载、紫色上传；关闭时为单行排行与分布条。仅改一个竖屏组件可在其参数里加 classic。')}
        {hint('标题栏时间显示快照采集时刻；数据过旧或不完整时组件会给出提示色。保存后已请求桌面刷新，实际重绘由系统调度。')}
      </VStack>)}
      {card('桌面绑定', <VStack alignment="leading" spacing={9}>
        {hint('1. 长按桌面空白处进入编辑，点左上角「+」添加小组件。')}
        {hint('2. 搜索并选择「Surge Radar」，挑一个尺寸添加到桌面。')}
        {hint('3. 长按组件 → 编辑小组件，参数留空即用已存密钥、测速组与本页设置；需要单独实例时再填「密钥;测速组;样式」。')}
        {hint('提交刷新仅代表请求已发出，桌面换图由系统调度；某个尺寸长期停在旧画面时，可尝试重新添加该组件。')}
        {action('请求刷新所有尺寸', () => job('请求刷新所有尺寸', async () => '已请求，请稍后查看桌面'))}
        {note ? <Text font={14} foregroundStyle={tint}>{note}</Text> : null}
      </VStack>)}
      {card('定时维护说明', <VStack alignment="leading" spacing={9}>
        {hint('无需快捷指令也能用，系统唤醒组件时会自动补测到期项目。想要更规律的刷新，可配快捷指令自动化：')}
        {hint('1. 打开「快捷指令」，新建快捷指令，添加「Run Script」后台操作。')}
        {hint('2. 选择「Surge Radar」，输入留空（不要填写密钥，也不要选 Run Script in App）。')}
        {hint('3. 在「自动化」里新建个人自动化，按时段或间隔触发刚建的快捷指令。')}
        {hint('也可以直接在快捷指令里搜索 Surge Radar 的刷新、IP、测速等动作，单独编排。维护可能使用蜂窝流量，不会自动下载测速。')}
      </VStack>)}
    </VStack>
  }

  const pageBg = canvasStyle(
    settings.pageLinked === false ? settings.page : settings.bg,
    settings.pageLinked === false ? settings.pageEnd : settings.bgEnd,
    settings.skin || 'auto')
  return <NavigationStack preferredColorScheme={settings.skin === 'light' || settings.skin === 'dark' ? settings.skin : undefined}>
    <ScrollView background={pageBg ?? undefined}><VStack alignment="leading" spacing={14} padding={16}>
    <HStack>
      <Text font={21} fontWeight="bold">Surge Radar</Text>
      <Text font={12} foregroundStyle={tint}>{VERSION}</Text>
      <Spacer />
      <Button title="关闭" action={() => { if (!busy) dismiss() }} />
    </HStack>
    {ready ? <HStack spacing={5}>{['概览', '测速', '诊断', '设置'].map((label, i) =>
      <Button key={label} buttonStyle="plain" action={() => { if (!busy) { go(i); open(''); edit(false); change('') } }}>{pill(label, i === tab)}</Button>)}
    </HStack> : null}
    {busy ? hint('处理中，请稍候…') : null}
    {!ready ? setupCard() : tab === 0 ? overview() : tab === 1 ? speedPage() : tab === 2 ? diagnosticsPage() : settingsPage()}
  </VStack></ScrollView></NavigationStack>
}

const TAP_LABELS: any = { base: '刷新', latency: '重测延迟', download: '下载轻测', ip: 'IP 检测', media: '流媒体检测', ai: 'AI 检测', range: '切换范围', board: '节点排行' }
async function runTap(task: string) {
  const key = loadKey?.()
  const group = storedGroup()
  const settings = defaultSettings()
  const note = (phase: string) => { try { store?.set('surge-radar-last-tap', `${TAP_LABELS[task] || task} · ${phase} · ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`) } catch {} }
  note('收到点击')
  try {
    if (task === 'base') {
      const [surge] = await Promise.all([
        key ? loadSurge(key, group).catch(() => null) : Promise.resolve(null),
        loadIp().catch(() => null),
        loadPlatforms(ALL_SITES).catch(() => null),
      ])
      try { await trafficRange(settings.range || 0, surge?.ok ? surge : undefined) } catch {}
    } else if (task === 'latency') { if (key) await loadSurge(key, group, true) }
    else if (task === 'download') await speedTest(4, 4)
    else if (task === 'ip') await loadIp(true)
    else if (task === 'media') await loadPlatforms([0,1,2,3,4,5], true)
    else if (task === 'ai') await loadPlatforms([6,7,8,9,10,11], true)
    else if (task === 'range' || task === 'board') {
      let range = settings.range || 0
      if (task === 'range') { range = (range + 1) % 3; try { saveSettings({ ...settings, range }) } catch {} }
      const surge = key ? await loadSurge(key, group).catch(() => null) : null
      try { await trafficRange(range, surge?.ok ? surge : undefined) } catch {}
    }
    note('执行结束')
  } catch { note('执行异常') }
  try { await Widget.reloadAll() } catch {}
}
function TapPage(p: { task: string }) {
  const [state, setState] = useState('执行中…')
  const dismiss = Navigation.useDismiss()
  const started = { done: false }
  if (!started.done) {
    started.done = true
    runTap(p.task).then(() => setState('完成，桌面小组件已刷新')).catch(() => setState('执行异常'))
  }
  return (
    <NavigationStack><VStack spacing={14} padding={24}>
      <Text font={18} fontWeight="bold">{'Surge Radar · ' + (TAP_LABELS[p.task] || p.task)}</Text>
      <Text font={14}>{state}</Text>
      <Button title="关闭" action={() => dismiss()} />
    </VStack></NavigationStack>
  )
}

async function main() {
  try {
    const q: any = (Script as any).queryParameters
    if (q?.view === 'tap' && q?.task) {
      await Navigation.present({ element: <TapPage task={String(q.task)} />, modalPresentationStyle: 'fullScreen' })
    } else {
      await Navigation.present({ element: <Setup />, modalPresentationStyle: 'fullScreen' })
    }
  } catch {
    await (globalThis as any).Dialog?.alert({ title: 'Surge Radar ' + VERSION, message: '设置页面启动失败。请在 Scripting 内运行此脚本，并检查应用版本。' })
  }
  Script.exit()
}
void main()
