/**
 * Konachan 动漫图小组件 · Scripting 版
 * 由 Egern 模块 lab.yaml + lab.js（v8.4-lab）移植而来。
 *
 * 入口：widget.tsx（放在 Scripting 脚本工程根目录）
 * 设置：读取同一工程里的 config.json（用 index.tsx 的设置页写入）
 *       也可以用小组件参数（Edit Widget → Parameter）传一段 JSON 覆盖单项设置
 *
 * 主要逻辑与 Egern 版一致：
 *   - Konachan Moebooru 接口，rating s/q/e，标签 AND/OR，时段过滤
 *   - 按画幅分槽的「洗牌袋」，袋内不重复，库尽时按 LRU 轮换
 *   - 本地 1200 条浏览历史 + 7 天黑名单 + 体积/短边/比例过滤
 *   - 下载到本地文件再渲染（不依赖 AsyncImage，WidgetKit 里更稳）
 */

// FileManager 是全局，不是 'scripting' 的导出（import 它真机是 undefined，加载期就崩）；
// fetch 则相反，是 'scripting' 的导出，要显式 import。
import {
  fetch,
  Image,
  Link,
  Text,
  VStack,
  Widget,
  ZStack,
} from 'scripting'

const SCRIPT_VER = 'v9.0.1-scripting'
const ROOT = FileManager.appGroupDocumentsDirectory + '/konachan-widget'
const IMG_DIR = ROOT + '/images'
const CONFIG_FILE = ROOT + '/config.json'

const MAX_HISTORY = 1200
const HARD_LIMIT_KB = 1200
const DEADLINE_MS = 12000       // 单次渲染联网总预算（小组件等太久会很难看）
const META_TIMEOUT_S = 6
const IMG_TIMEOUT_S = 8
const SEARCH_BUDGET = 8          // 单次 search() 的元数据请求上限
const MAX_REQ_PER_RENDER = 12    // 单次渲染跨 search() 的元数据请求总上限
const EXHAUST_RECHECK_MS = 6 * 3600 * 1000

const HOSTS: Record<string, string> = {
  konachan: 'https://konachan.net/post.json',
  konachanR18: 'https://konachan.com/post.json',
}
const SITE_DOMAIN: Record<string, string> = {
  konachan: 'konachan.net',
  konachanR18: 'konachan.com',
}

/* ------------------------------- 默认设置 ------------------------------- */

const DEFAULT_CONFIG: Record<string, string> = {
  COOLDOWN: '30',
  PIN: 'false',
  SHOW_S: 'true',
  SHOW_Q: 'true',
  SHOW_E: 'false',
  TAGS: '',
  SORT: '随机',
  PERIOD: '三年内',
  RATIO_CUSTOM: 'true',
  RATIO_TOL: '10',
  RATIO_SMALL: '跟随',
  RATIO_MEDIUM: '跟随',
  RATIO_LARGE: '跟随',
  RATIO_XLARGE: '跟随',
  RATIO_MODE: '自动',
  MIN_W: '1024',
  EX_NIPPLE: 'false',
  EX_WHITE: 'true',
  EXCLUDE_EXTRA: '',
  SHOW_INFO: 'false',
  DEBUG: 'false',
}

/* ------------------------------- 文件工具 ------------------------------- */

function ensureDirs() {
  try { FileManager.createDirectorySync(ROOT, true) } catch (e) {}
  try { FileManager.createDirectorySync(IMG_DIR, true) } catch (e) {}
}

function readJsonFile(path: string, fallback: any) {
  try {
    if (!FileManager.existsSync(path)) return fallback
    const txt = FileManager.readAsStringSync(path)
    if (!txt) return fallback
    const v = JSON.parse(txt)
    return v == null ? fallback : v
  } catch (e) {
    return fallback
  }
}

function writeJsonFile(path: string, value: any) {
  try {
    FileManager.writeAsStringSync(path, JSON.stringify(value))
    return true
  } catch (e) {
    return false
  }
}

function baseName(path: string): string {
  return String(path || '').split('/').pop() || ''
}

function dirEntryPath(dir: string, name: string): string {
  return name.startsWith('/') ? name : dir + '/' + name
}

// FNV-1a：吃完整 UTF-16 字符码。不能只取 & 0xff，否则中文参数会丢掉高字节、碰撞明显增多。
function fnv(str: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

// 小组件配置参数只读 Widget.parameter。
// Script.widgetParameter 是「脚本从小组件启动时传入的参数」，语义不同，不作回退，
// 免得把启动参数误当小组件配置。
function widgetParameter(): string {
  return String(Widget.parameter || '').trim()
}

// 每个「尺寸 + 组件参数」一个状态槽：不同尺寸、不同参数不再互相覆盖状态和图片。
function slotId(family: string): string {
  return family + '-' + fnv(widgetParameter())
}

function stateFileOf(slot: string): string {
  return ROOT + '/state-' + slot + '.json'
}

function plainObject(v: any): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

/* ------------------------------- 配置 ------------------------------- */

function parseParam(raw: string): Record<string, string> {
  if (!raw) return {}
  const text = String(raw).trim()
  if (!text) return {}
  // 允许两种写法：JSON 对象，或 "KEY=值; KEY=值"
  try {
    if (text.startsWith('{')) {
      const o = JSON.parse(text)
      const out: Record<string, string> = {}
      Object.keys(o).forEach(k => { out[k] = String(o[k]) })
      return out
    }
  } catch (e) {}
  const out: Record<string, string> = {}
  text.split(/[;；\n]+/).forEach(seg => {
    const i = seg.indexOf('=')
    if (i > 0) out[seg.slice(0, i).trim()] = seg.slice(i + 1).trim()
  })
  return out
}

function mergedSettings(): Record<string, string> {
  const stored = readJsonFile(CONFIG_FILE, {})
  const param = parseParam(widgetParameter())
  return Object.assign({}, DEFAULT_CONFIG, stored, param)
}

const TAG_ALIAS: Record<string, string> = {
  '初音': 'hatsune_miku', '初音未来': 'hatsune_miku', 'miku': 'hatsune_miku',
  '天空': 'sky', '蓝天': 'sky', '云': 'clouds', '白云': 'clouds',
  '风景': 'scenery', '景色': 'scenery', '山': 'mountain', '瀑布': 'waterfall',
  '少女': 'girl', '女孩': 'girl', '妹子': 'girl',
  '猫耳': 'cat_ears', '猫娘': 'catgirl', '兽耳': 'animal_ears', '尾巴': 'tail',
  '泳装': 'swimsuit', '泳衣': 'swimsuit', '比基尼': 'bikini', '泳池': 'swimming_pool',
  '女仆': 'maid', '和服': 'kimono', '浴衣': 'yukata', '制服': 'uniform', '水手服': 'serafuku', '校服': 'school_uniform',
  '樱花': 'cherry_blossoms', '花': 'flower', '花朵': 'flower',
  '黑丝': 'black_pantyhose', '白丝': 'white_pantyhose', '丝袜': 'pantyhose',
  '长发': 'long_hair', '短发': 'short_hair', '双马尾': 'twintails', '马尾': 'ponytail',
  '眼镜': 'glasses', '帽子': 'hat', '翅膀': 'wings',
  '剑': 'sword', '刀': 'katana', '枪': 'gun', '机甲': 'mecha',
  '魔法': 'magic', '魔法少女': 'mahou_shoujo', '天使': 'angel', '恶魔': 'demon', '精灵': 'elf',
  '海': 'ocean', '海边': 'beach', '水': 'water', '湖': 'lake',
  '夜晚': 'night', '夜景': 'night', '星空': 'starry_sky', '月亮': 'moon',
  '雨': 'rain', '雪': 'snow', '秋天': 'autumn', '夏天': 'summer', '冬天': 'winter', '春天': 'spring',
  '烟花': 'fireworks', '花火': 'fireworks', '灯笼': 'lantern',
  '睡衣': 'pajamas', '内衣': 'underwear', '袜': 'socks', '过膝袜': 'thighhighs',
  '萝莉': 'loli', '御姐': 'mature_female', '正太': 'shota',
}

function normalizeTag(tag: string): string {
  const key = String(tag || '').trim()
  if (!key) return ''
  if (TAG_ALIAS[key]) return TAG_ALIAS[key]
  if (TAG_ALIAS[key.toLowerCase()]) return TAG_ALIAS[key.toLowerCase()]
  if (/[\u4e00-\u9fa5]/.test(key)) return ''
  return key.replace(/\s+/g, '_')
}

const BAND_LOOSE: Record<string, [number, number]> = { '横图': [1.35, 99], '方图': [0.75, 1.35], '竖图': [0, 0.75] }
const IDEAL_AR: Record<string, number> = { '横图': 1.78, '方图': 1.33, '竖图': 0.71 }
const DEFAULT_RATIO_BY_FAMILY: Record<string, string> = {
  systemSmall: '方图', systemMedium: '横图', systemLarge: '方图', systemExtraLarge: '横图', systemExtraLargePortrait: '竖图',
}
const RATIO_KEY_BY_FAMILY: Record<string, string> = {
  systemSmall: 'RATIO_SMALL', systemMedium: 'RATIO_MEDIUM',
  systemLarge: 'RATIO_LARGE', systemExtraLarge: 'RATIO_XLARGE', systemExtraLargePortrait: 'RATIO_XLARGE',
}

const SORT_PRESETS: Record<string, { bagSize: number; monthSlice: boolean; variantDedupe: boolean; artistCap: number; repeatPct: number }> = {
  random: { bagSize: 50, monthSlice: true, variantDedupe: true, artistCap: 8, repeatPct: 0 },
  score: { bagSize: 30, monthSlice: true, variantDedupe: true, artistCap: 6, repeatPct: 10 },
  weight: { bagSize: 40, monthSlice: true, variantDedupe: true, artistCap: 8, repeatPct: 0 },
}
const MATURE_DAYS = 14
const WEIGHT_K = 0.4
const PERIOD_LADDER = [1, 3, 7, 14, 30, 90, 180, 365, 730, 1095, 2190]

function ymdDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86400000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function readConfig(family: string) {
  const raw = mergedSettings()
  const s = (k: string, d: string) => {
    const v = raw[k]
    return v === undefined || v === null || String(v).trim() === '' ? d : String(v).trim()
  }
  const bool = (k: string, d: boolean) => {
    const v = s(k, '')
    if (!v) return d
    return /^(1|true|yes|on|开)$/i.test(v)
  }
  const int = (k: string, d: number, min: number, max: number) => {
    const n = parseInt(s(k, ''), 10)
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d
  }

  const allowed: string[] = []
  if (bool('SHOW_S', true)) allowed.push('s')
  if (bool('SHOW_Q', true)) allowed.push('q')
  if (bool('SHOW_E', false)) allowed.push('e')
  if (!allowed.length) allowed.push('s')

  const familyKey = RATIO_KEY_BY_FAMILY[family]
  const perFamily = familyKey ? s(familyKey, '') : ''
  const ratioSel = (perFamily && perFamily !== '跟随') ? perFamily : s('RATIO_MODE', '自动')
  const ratioLabel = ratioSel === '自动' ? (DEFAULT_RATIO_BY_FAMILY[family] || '横图') : ratioSel
  const ratioAny = ratioLabel === '不限'
  const customOn = bool('RATIO_CUSTOM', true)
  const tolPct = Math.min(50, Math.max(5, int('RATIO_TOL', 10, 5, 50)))
  let bandLo = 0, bandHi = 99
  if (!ratioAny) {
    const loose = BAND_LOOSE[ratioLabel] || [0, 99]
    if (!customOn) { bandLo = loose[0]; bandHi = loose[1] } else {
      const ideal = IDEAL_AR[ratioLabel] || 1
      bandLo = ideal * (1 - tolPct / 100)
      bandHi = ideal * (1 + tolPct / 100)
    }
  }

  const sortLabel = s('SORT', '随机')
  const sort = /权重|weight|最新|date/i.test(sortLabel) ? 'weight' : (/热度|score/i.test(sortLabel) ? 'score' : 'random')
  const preset = SORT_PRESETS[sort] || SORT_PRESETS.random

  const periodLabel = s('PERIOD', '三年内')
  const periodDays = ({
    '一天内': 1, '一周内': 7, '一个月内': 30, '三个月内': 90,
    '半年内': 180, '一年内': 365, '两年内': 730, '三年内': 1095, '六年内': 2190,
  } as Record<string, number>)[periodLabel] || 0

  const matureAt = sort === 'weight' ? Date.now() - MATURE_DAYS * 86400000 : 0

  const seg: string[] = []
  const exact: string[] = []
  if (bool('EX_NIPPLE', false)) seg.push('nipples')
  if (bool('EX_WHITE', true)) exact.push('white', 'transparent_background', 'transparent')
  s('EXCLUDE_EXTRA', '').split(/[,，、|]/).map(x => x.trim().toLowerCase().replace(/\s+/g, '_')).filter(Boolean).forEach(t => seg.push(t))

  const tagsInput = s('TAGS', '')
  const tagsOr = /[,，、|]/.test(tagsInput)
  const tags = tagsInput.split(/[\s,，、|]+/).map(x => x.trim()).filter(Boolean).map(normalizeTag).filter(Boolean)

  const ratingTag = (() => {
    if (allowed.length >= 3) return ''
    if (allowed.length === 1) return 'rating:' + allowed[0]
    const missing = ['s', 'q', 'e'].filter(k => allowed.indexOf(k) < 0)[0]
    return missing ? '-rating:' + missing : ''
  })()

  const dateFor = (days: number) => {
    const hi = matureAt ? ymdDaysAgo(MATURE_DAYS) : ''
    if (!hi) return days ? 'date:>' + ymdDaysAgo(days) : ''
    if (!days || days <= MATURE_DAYS) return 'date:<' + hi
    return 'date:' + ymdDaysAgo(days) + '..' + hi
  }

  const c = {
    family,
    tags, tagsOr, tagsJoined: tags.join(tagsOr ? ',' : ' '),
    sort, sortLabel: sort === 'weight' ? '权重' : (sort === 'score' ? '热度' : '随机'),
    preset,
    periodLabel, periodDays,
    dateFilter: dateFor(periodDays),
    dateFor,
    matureAt,
    allowed, ratingTag,
    ratioLabel, ratioAny, bandLo, bandHi, customOn, tolPct,
    minW: int('MIN_W', 1024, 200, 4000),
    cooldownMin: int('COOLDOWN', 30, 0, 24 * 60),
    pin: bool('PIN', false),
    showInfo: bool('SHOW_INFO', false),
    debug: bool('DEBUG', false),
    excludeSeg: Array.from(new Set(seg)),
    excludeExact: Array.from(new Set(exact)),
    maxHistory: MAX_HISTORY,
    deadline: Date.now() + DEADLINE_MS,
    ctr: { trunc: false },   // 本轮搜索是否被预算/期限/全局上限截断
    req: { n: 0 },           // 本轮元数据请求数；Object.assign 的副本共享这两个对象
    slot: slotId(family),
  } as any
  c.filterSig = filterSig(c)
  c.sig = signature(c)
  return c
}

function filterSig(cfg: any): string {
  const parts = [cfg.tagsJoined, cfg.allowed.join(''), cfg.excludeSeg.join(','), cfg.excludeExact.join(','), cfg.minW,
    cfg.customOn ? 'C' + cfg.tolPct : 'L', cfg.periodLabel]
  return fnv(parts.join('|'))
}

function signature(cfg: any): string {
  return [cfg.filterSig, cfg.sort, cfg.periodLabel + (cfg.matureAt ? 'M' : ''),
    cfg.ratioLabel, cfg.customOn ? 'C' + cfg.tolPct : 'L',
    cfg.preset.repeatPct, cfg.preset.bagSize, cfg.preset.monthSlice ? 1 : 0].join('|')
}

/* ------------------------------- 状态 ------------------------------- */

type Entry = {
  uid: string; id: number; site: string; page: string; sample: string
  w: number; h: number; minSide: number; rating: string; score: number
  tags: string; created: number; ar: number; dim: string; sizeKb: number
  file: string; tagFallback?: boolean; periodRelaxed?: boolean; ratioRelaxed?: boolean
  recycled?: boolean
}

function sanitizeState(raw: any) {
  // 非法 JSON 在 readJsonFile 已经退回 {}；这里再挡「合法 JSON、结构不对」，
  // 免得某个字段写坏后每次刷新都在同一处抛错。
  const st = plainObject(raw) ? raw : {}
  const plainMap = (v: any) => {
    const out: any = {}
    if (!plainObject(v)) return out
    Object.keys(v).forEach(k => { if (plainObject(v[k])) out[k] = v[k] })
    return out
  }

  const bags: any = {}
  if (plainObject(st.bags)) {
    Object.keys(st.bags).forEach(k => {
      const b = st.bags[k]
      // sig 或 items 不合格的袋子整只丢弃，选图时会按当前签名重建。
      if (!plainObject(b) || typeof b.sig !== 'string' || !Array.isArray(b.items)) return
      bags[k] = {
        sig: b.sig,
        items: b.items.filter((it: any) => plainObject(it) && it.uid !== undefined),
        blocks: Array.isArray(b.blocks) ? b.blocks.filter((x: any) => plainObject(x) && x.from && x.to) : [],
        noMonth: !!b.noMonth,
        emptyBlocks: Number.isFinite(Number(b.emptyBlocks)) ? Number(b.emptyBlocks) : 0,
        exhaustedAt: Number.isFinite(Number(b.exhaustedAt)) ? Number(b.exhaustedAt) : 0,
      }
    })
  }

  const pools: any = {}
  if (plainObject(st.pools)) {
    Object.keys(st.pools).forEach(k => {
      const p = st.pools[k]
      if (!plainObject(p) || typeof p.sig !== 'string') return
      const page = Number(p.page)
      pools[k] = {
        sig: p.sig,
        page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
        plan: plainObject(p.plan) ? p.plan : null,
      }
    })
  }

  const lastShow: any = {}
  if (plainObject(st.lastShow)) {
    Object.keys(st.lastShow).forEach(k => {
      const n = Number(st.lastShow[k])
      if (Number.isFinite(n)) lastShow[k] = n
    })
  }

  return {
    cache: plainMap(st.cache),
    history: Array.isArray(st.history)
      ? st.history.filter((x: any) => typeof x === 'string' || typeof x === 'number').map(String)
      : [],
    shown: plainMap(st.shown),
    bags,
    pools,
    bad: prunedBad(plainObject(st.bad) ? st.bad : {}),
    lastShow,
    images: Array.isArray(st.images) ? st.images.filter((x: any) => typeof x === 'string') : [],
  } as any
}

function loadState(slot: string) {
  ensureDirs()
  return sanitizeState(readJsonFile(stateFileOf(slot), {}))
}

function prunedBad(o: any) {
  const now = Date.now()
  const out: any = {}
  Object.keys(o).forEach(k => { if (now - (Number(o[k]) || 0) < 7 * 86400000) out[k] = o[k] })
  return out
}

function saveState(slot: string, st: any) {
  writeJsonFile(stateFileOf(slot), st)
}

/* ------------------------------- 网络 ------------------------------- */

function remainingMs(cfg: any) { return cfg.deadline - Date.now() }

async function fetchJson(url: string, timeoutS: number) {
  let resp: any
  try {
    resp = await fetch(url, {
      headers: { 'Accept': 'application/json', 'User-Agent': 'Scripting/KonachanWidget ' + SCRIPT_VER },
      timeout: timeoutS,
    })
  } catch (e) {
    const err: any = new Error('网络不可达 / 超时')
    err.status = 0
    throw err
  }
  const st = resp.status || 0
  if (st === 429) { const e: any = new Error('请求过于频繁（429）'); e.status = 429; throw e }
  if (st === 403) { const e: any = new Error('被拒绝（403），稍后再试'); e.status = 403; throw e }
  if (st >= 400) { const e: any = new Error('接口 HTTP ' + st); e.status = st; throw e }
  let body: any = null
  try { body = await resp.json() } catch (e) { body = null }
  if (!Array.isArray(body)) { const e: any = new Error('接口返回异常'); e.status = 200; throw e }
  return body
}

function mimeOf(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg'
  if (b[0] === 0x89 && b[1] === 0x50) return 'png'
  if (b[0] === 0x47 && b[1] === 0x49) return 'gif'
  if (b.length >= 12 && b[0] === 0x52 && b[8] === 0x57 && b[11] === 0x50) return 'webp'
  return 'jpg'
}

async function downloadImage(url: string, uid: string, referer: string, cfg: any): Promise<{ file: string; sizeKb: number }> {
  // 给写文件和渲染留约 500ms；剩余不足 1.5 秒就别起请求。
  // budget 表示总预算没了，不是这张图坏了：主流程不判坏、不拉黑，并把袋子里的候选图放回去。
  const left = cfg.deadline - Date.now() - 500
  if (left < 1500) {
    const e: any = new Error('图片下载超时'); e.status = 0; e.budget = true; throw e
  }
  const safeUrl = String(url || '').trim()
    .replace(/ /g, '%20')
    .replace(/[^\x21-\x7e]+/g, m => encodeURIComponent(m))
  let resp: any
  try {
    resp = await fetch(safeUrl, {
      headers: {
        'Referer': referer || 'https://konachan.com/',
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      },
      timeout: Math.min(IMG_TIMEOUT_S, left / 1000),
    })
  } catch (e) {
    const err: any = new Error('图片下载超时'); err.status = 0; err.transient = true; throw err
  }
  const st = resp.status || 0
  if (st === 429) { const e: any = new Error('图床限流'); e.status = 429; throw e }
  if (st === 403) { const e: any = new Error('图床拒绝（403）'); e.status = 403; throw e }
  // 只有 404/410（以及下面的 413 体积超限）算真坏图。其他 4xx、5xx 多半是
  // 风控、网关或源站临时问题，按 transient 处理，不能写 7 天黑名单。
  if (st === 404 || st === 410) { const e: any = new Error('图片 HTTP ' + st); e.status = st; e.permanent = true; throw e }
  if (st >= 400) { const e: any = new Error('图片 HTTP ' + st); e.status = st; e.transient = true; throw e }

  let declared = 0
  try { declared = Number(resp.headers.get('content-length')) || 0 } catch (e) {}
  if (declared > HARD_LIMIT_KB * 1024) { const e: any = new Error('图片超过 ' + HARD_LIMIT_KB + 'KB'); e.status = 413; e.permanent = true; throw e }

  let bytes: Uint8Array
  try {
    // fetch 的 timeout 未必管得住读 body，再套一层期限，并留约 500ms 给写文件/渲染；
    // 已经超时就立刻按 budget 收工，不再多等。注意 Promise.race 只是不再等，
    // 并不会取消底层的 arrayBuffer() 下载，真机表现仍要实测。
    const bodyLeft = cfg.deadline - Date.now() - 500
    if (bodyLeft <= 0) {
      const e: any = new Error('图片下载超时'); e.status = 0; e.budget = true; throw e
    }
    // 官方文档说全局 timers 存在，但示例是 App script，widgets 的可用性可能不同；
    // 没有 setTimeout 就不建 guard、直接等 body，别让每次下载都栽在这一行上。
    let timer: any = null
    let guard: Promise<never> | null = null
    if (typeof setTimeout === 'function') {
      guard = new Promise<never>((_, rej) => {
        timer = setTimeout(() => {
          const e: any = new Error('图片下载超时'); e.status = 0; e.budget = true; rej(e)
        }, bodyLeft)
      })
    }
    try {
      const buf = guard ? await Promise.race([resp.arrayBuffer(), guard]) : await resp.arrayBuffer()
      bytes = new Uint8Array(buf as ArrayBuffer)
    } finally {
      if (timer && typeof clearTimeout === 'function') clearTimeout(timer)
    }
  } catch (e: any) {
    if (e && e.budget) throw e
    const err: any = new Error('图片下载中断'); err.status = 0; err.transient = true; throw err
  }
  if (bytes.length && bytes[0] === 0x3c) { const e: any = new Error('图床限流了，稍后重试'); e.status = 0; e.transient = true; throw e }
  const looksImage = (bytes[0] === 0xff && bytes[1] === 0xd8)
    || (bytes[0] === 0x89 && bytes[1] === 0x50)
    || (bytes[0] === 0x47 && bytes[1] === 0x49)
    || (bytes.length >= 12 && bytes[0] === 0x52 && bytes[8] === 0x57 && bytes[11] === 0x50)
  if (bytes.length < 1024) { const e: any = new Error('图片内容异常（响应过短）'); e.status = 0; e.transient = true; throw e }
  if (!looksImage) { const e: any = new Error('图片内容异常'); e.status = 0; e.transient = true; throw e }
  if (bytes.length / 1024 > HARD_LIMIT_KB) { const e: any = new Error('图片超过 ' + HARD_LIMIT_KB + 'KB'); e.status = 413; e.permanent = true; throw e }

  ensureDirs()
  const file = IMG_DIR + '/' + cfg.slot + '_' + uid.replace(/[^a-zA-Z0-9_]/g, '') + '.' + mimeOf(bytes)
  FileManager.writeAsBytesSync(file, bytes)
  return { file, sizeKb: Math.round(bytes.length / 1024) }
}

/* ------------------------------- 过滤 ------------------------------- */

function shortSideOf(it: any): number {
  if (it.minSide) return Number(it.minSide) || 0
  const ow = Number(it.width) || 0, oh = Number(it.height) || 0
  if (ow && oh) return Math.min(ow, oh)
  return 0
}

function hitsExclude(tags: string, segEx: string[], exactEx: string[]): boolean {
  const tokens = String(tags || '').toLowerCase().split(' ').filter(Boolean)
  if (!tokens.length) return false
  for (const k of exactEx) if (tokens.indexOf(k) >= 0) return true
  for (const kw of segEx) {
    if (!kw) continue
    for (const t of tokens) {
      if (t === kw || t.indexOf(kw + '_') === 0
        || (t.length > kw.length && t.lastIndexOf('_' + kw) === t.length - kw.length - 1)
        || t.indexOf('_' + kw + '_') >= 0) return true
    }
  }
  return false
}

function passesFilter(it: any, cfg: any, ratioLoose?: boolean): boolean {
  if (it.rating && cfg.allowed.indexOf(it.rating) < 0) return false
  if ((cfg.excludeSeg.length || cfg.excludeExact.length) && hitsExclude(it.tags, cfg.excludeSeg, cfg.excludeExact)) return false
  if (!cfg.ratioAny) {
    const ar = it.w && it.h ? it.w / it.h : 0
    const loose = ratioLoose && BAND_LOOSE[cfg.ratioLabel] ? BAND_LOOSE[cfg.ratioLabel] : null
    const lo = loose ? loose[0] : cfg.bandLo
    const hi = loose ? loose[1] : cfg.bandHi
    if (ar && (ar < lo || ar > hi)) return false
  }
  const ss = shortSideOf(it)
  if (ss && ss < cfg.minW) return false
  if (it.sampleSize && it.sampleSize / 1024 > HARD_LIMIT_KB) return false
  if (cfg.matureAt && it.created && it.created * 1000 > cfg.matureAt) return false
  // 权重档保留 14 天成熟期；时段 <=14 天时忽略时段下限（和服务端 dateFor 一致），
  // 否则「一天内/一周内」的严格档必然为空、静默退到更长时段。
  if (it.created && it.pd && !(cfg.matureAt && it.pd <= MATURE_DAYS)
    && it.created * 1000 < Date.now() - it.pd * 86400000) return false
  return true
}

function normalizePosts(list: any[], site: string, meta: any): any[] {
  return list.map((p: any) => {
    const w = Number(p.sample_width) || Number(p.width) || 0
    const h = Number(p.sample_height) || Number(p.height) || 0
    const src = String(p.source || '')
    const m = src.match(/pixiv\.net\/(?:[a-z]{2}\/)?artworks\/(\d+)/i)
    return {
      id: p.id,
      site,
      page: 'https://' + (SITE_DOMAIN[site] || 'konachan.com') + '/post/show/' + p.id,
      sample: p.sample_url || '',
      w, h,
      width: Number(p.width) || 0,
      height: Number(p.height) || 0,
      minSide: Math.min(Number(p.width) || 0, Number(p.height) || 0),
      sampleSize: Number(p.sample_file_size) || 0,
      rating: p.rating || '',
      created: Number(p.created_at) || 0,
      score: Number(p.score) || 0,
      creator: p.creator_id || p.author || '',
      parent: p.parent_id || 0,
      srcKey: m ? 'p' + m[1] : '',
      uid: p.md5 ? 'm' + p.md5 : 'i' + site + '_' + p.id,
      tags: p.tags || '',
      meta,
      pd: meta && meta.pd || 0,
    }
  }).filter((it: any) => it.id && it.sample)
}

function shuffleArr<T>(arr: T[]): T[] {
  const a = (arr || []).slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]; a[i] = a[j]; a[j] = t
  }
  return a
}

function weightedShuffle(arr: any[], k: number): any[] {
  const kk = Number.isFinite(k) ? k : WEIGHT_K
  return arr.map(it => {
    const w = Math.pow(Math.max(0, Number(it.score) || 0) + 1, kk)
    return { it, key: Math.pow(Math.random(), 1 / w) }
  }).sort((a, b) => b.key - a.key).map(x => x.it)
}

function dedupeVariants(list: any[], doVariant: boolean, artistCap: number): any[] {
  const srcSeen: any = {}
  const artistSeen: any = {}
  const out: any[] = []
  for (const it of list) {
    if (doVariant) {
      if (it.parent) continue
      if (it.srcKey) {
        if (srcSeen[it.srcKey]) continue
        srcSeen[it.srcKey] = 1
      }
    }
    const cap = Number(artistCap) || 0
    if (cap > 0) {
      const who = String(it.creator || '')
      if (who) {
        const n = artistSeen[who] || 0
        if (n >= cap) continue
        artistSeen[who] = n + 1
      }
    }
    out.push(it)
  }
  return out
}

/* ------------------------------- 时间块 ------------------------------- */

function monthKeys(days: number): string[] {
  const out: string[] = []
  const now = new Date()
  const oldest = new Date(Date.now() - Math.max(1, days) * 86400000)
  let y = now.getFullYear(), m = now.getMonth()
  for (let i = 0; i < 400; i++) {
    if (y < oldest.getFullYear() || (y === oldest.getFullYear() && m < oldest.getMonth())) break
    out.push(y + '-' + String(m + 1).padStart(2, '0'))
    m--; if (m < 0) { m = 11; y-- }
  }
  return out
}

function monthRange(key: string) {
  const [y, m] = key.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return { from: key + '-01', to: key + '-' + String(last).padStart(2, '0') }
}

function blockKeys(days: number) {
  const months = monthKeys(days)
  const lo = ymdDaysAgo(Math.max(1, days))
  const hi = ymdDaysAgo(0)
  const out: any[] = []
  for (let i = 0; i < months.length; i += 3) {
    const chunk = months.slice(i, i + 3)
    const newest = chunk[0], oldest = chunk[chunk.length - 1]
    const a = monthRange(oldest), b = monthRange(newest)
    let from = a.from
    if (i + 3 >= months.length && a.from < lo) from = lo
    const to = b.to > hi ? hi : b.to
    if (from > to) continue
    out.push({ from, to, label: oldest === newest ? oldest : oldest.slice(2) + '~' + newest.slice(2) })
  }
  return out
}

function clipRange(cfg: any, rg: any) {
  if (!cfg.matureAt) return rg
  const hi = ymdDaysAgo(MATURE_DAYS)
  const to = rg.to < hi ? rg.to : hi
  if (rg.from > to) return null
  return { from: rg.from, to }
}

/* ------------------------------- 搜索 ------------------------------- */

function buildTagString(cfg: any, useTags: boolean): string {
  const orderName = cfg.sort === 'weight' ? 'random' : (cfg.sort || 'random')
  const parts = ['order:' + orderName]
  if (useTags && cfg.tags.length) {
    const META = /^(?:[qse]$|(?:ratio|unlocked|deleted|ext|user|sub|vote|fav|md5|rating|width|height|mpixels|score|source|id|date|pool|parent|order|change|holds|pending|shown|limit):)/i
    const isPlain = (t: string) => !/^[~-]/.test(t) && !META.test(t) && t.indexOf('*') < 0
    const useOr = cfg.tagsOr && cfg.tags.filter(isPlain).length > 1
    cfg.tags.forEach((t: string) => parts.push(useOr && isPlain(t) ? '~' + t : t))
  }
  if (cfg.ratingTag) parts.push(cfg.ratingTag)
  if (cfg.dateFilter) parts.push(cfg.dateFilter)
  return parts.join(' ')
}

function variantCfg(cfg: any, meta: any) {
  const c = Object.assign({}, cfg)
  const pd = meta.pd || 0
  if (pd !== (cfg.dateFilter ? cfg.periodDays : 0) && !cfg.monthLock) {
    c.periodDays = pd
    c.dateFilter = c.dateFor(pd)
  }
  if (meta.rl) {
    c.customOn = false
    const loose = BAND_LOOSE[cfg.ratioLabel]
    c.bandLo = loose ? loose[0] : 0
    c.bandHi = loose ? loose[1] : 99
  }
  c.filterSig = cfg.filterSig
  c.sig = cfg.sig
  return c
}

function buildAttempts(cfg: any, plan: any) {
  const strict = { pd: cfg.dateFilter ? cfg.periodDays : 0, rl: 0, tf: 0 }
  const withTags = cfg.tags.length > 0
  const list: any[] = []
  const same = (a: any, b: any) => a && b && (a.pd || 0) === (b.pd || 0) && (a.rl ? 1 : 0) === (b.rl ? 1 : 0) && (a.tf ? 1 : 0) === (b.tf ? 1 : 0)
  if (plan && !same(plan, strict)) list.push({ cfg: variantCfg(cfg, plan), useTags: !plan.tf, meta: plan })
  list.push({ cfg, useTags: true, meta: strict })
  if (withTags) list.push({ cfg, useTags: false, meta: Object.assign({}, strict, { tf: 1 }) })
  if (cfg.customOn && !cfg.ratioAny) {
    list.push({ cfg: variantCfg(cfg, Object.assign({}, strict, { rl: 1 })), useTags: withTags, meta: Object.assign({}, strict, { rl: 1 }) })
  }
  if (cfg.dateFilter && !cfg.monthLock) {
    PERIOD_LADDER.filter(d => d > (cfg.periodDays || 0)).slice(0, 3).forEach(d => {
      list.push({ cfg: Object.assign({}, cfg, { dateFilter: cfg.dateFor(d), periodDays: d }), useTags: withTags, meta: Object.assign({}, strict, { pd: d }) })
    })
    list.push({ cfg: Object.assign({}, cfg, { dateFilter: cfg.dateFor(0), periodDays: 0 }), useTags: withTags, meta: Object.assign({}, strict, { pd: 0 }) })
  }
  return list
}

async function search(cfg: any, page: number, plan: any, badSet: Set<string>, historySet: Set<string>) {
  const host = cfg.allowed.some((k: string) => k === 'q' || k === 'e') ? 'konachanR18' : 'konachan'
  const pg = Math.max(1, page | 0)
  const stalePool: any[] = []
  let maxRaw = 0
  let lastErr: any = null
  let okOnce = false
  let budget = SEARCH_BUDGET

  const allAttempts = buildAttempts(cfg, plan)
  const attempts = cfg.lightRetry ? allAttempts.slice(0, 1) : allAttempts
  for (const a of attempts) {
    if (budget <= 0 || remainingMs(cfg) < 1800 || cfg.req.n >= MAX_REQ_PER_RENDER) {
      cfg.ctr.trunc = true   // 不是没图了，是本轮没预算了
      break
    }
    budget--
    cfg.req.n++
    const url = HOSTS[host] + '?tags=' + encodeURIComponent(buildTagString(a.cfg, a.useTags)) + '&limit=100&page=' + pg
    try {
      const data = await fetchJson(url, Math.min(META_TIMEOUT_S, Math.max(2, remainingMs(cfg) / 1000 - 0.5)))
      okOnce = true
      const rawLen = Array.isArray(data) ? data.length : 0
      if (rawLen > maxRaw) maxRaw = rawLen
      const items = normalizePosts(data, host, a.meta)
        .filter(it => passesFilter(it, a.cfg, a.meta.rl))
        .filter(it => !badSet.has(String(it.uid)))
      if (!items.length) continue
      const fresh = items.filter(it => !historySet.has(String(it.uid)))
      if (fresh.length) {
        return { ok: true, items, fresh, host, raw: maxRaw, meta: a.meta, plan: sameMeta(a.meta, { pd: cfg.dateFilter ? cfg.periodDays : 0, rl: 0, tf: 0 }) ? null : a.meta }
      }
      stalePool.push(...items)
    } catch (e: any) {
      lastErr = e
      if (e && e.status === 429) break
    }
  }
  if (lastErr && (!okOnce || lastErr.status === 429)) throw lastErr
  return { ok: false, items: [], fresh: [], stale: stalePool, host, raw: maxRaw, meta: null, plan: null }
}

function sameMeta(a: any, b: any) {
  if (!a || !b) return false
  return (a.pd || 0) === (b.pd || 0) && (a.rl ? 1 : 0) === (b.rl ? 1 : 0) && (a.tf ? 1 : 0) === (b.tf ? 1 : 0)
}

/* ------------------------------- 选图 ------------------------------- */

function recycleFromHistory(st: any, cfg: any, holdId: string): Entry | null {
  const history: string[] = st.history
  for (let i = 0; i < history.length; i++) {
    const id = String(history[i])
    if (id === holdId || st.bad[id]) continue
    const raw = st.shown[id]
    if (!raw || !raw.s) continue
    const adult = raw.d !== undefined ? Number(raw.d) === 1 : raw.site === 'konachanR18'
    const it: any = {
      uid: id,
      id: raw.i || 0,
      site: adult ? 'konachanR18' : 'konachan',
      sample: raw.s,
      page: 'https://' + (adult ? 'konachan.com' : 'konachan.net') + '/post/show/' + (raw.i || 0),
      w: raw.w || 0,
      h: raw.h || 0,
      minSide: raw.m || 0,
      sampleSize: raw.z ? raw.z * 1024 : 0,
      created: raw.t || 0,
      rating: raw.r || '',
      tags: '',
      score: raw.score || 0,
      pd: raw.p || 0,
      meta: { pd: raw.p || 0, rl: raw.x ? 1 : 0, tf: raw.g ? 1 : 0 },
    }
    if (raw.f !== undefined && raw.f !== cfg.filterSig) continue
    if (raw.l !== undefined && raw.l !== cfg.ratioLabel) continue
    if (raw.g && cfg.tagsJoined) continue
    if (raw.r && cfg.allowed.indexOf(raw.r) < 0) continue
    if (!passesFilter(Object.assign({}, it, { sampleSize: it.sampleSize / 1 }), cfg, raw.x === undefined ? true : !!raw.x)) continue
    it.ar = raw.w && raw.h ? +(raw.w / raw.h).toFixed(2) : 0
    it.dim = raw.w && raw.h ? `${raw.w}×${raw.h}` : ''
    it.sizeKb = raw.z || 0
    return it as Entry
  }
  return null
}

function makeEntry(it: any, cfg: any, img: any, recycled: boolean): Entry {
  const w = it.w || 0, h = it.h || 0
  return {
    uid: String(it.uid),
    id: it.id,
    site: it.site,
    page: it.page,
    sample: it.sample,
    w, h,
    minSide: it.minSide || 0,
    rating: it.rating,
    score: it.score,
    tags: (it.tags || '').split(' ').slice(0, 6).join(' '),
    created: it.created,
    ar: w && h ? +(w / h).toFixed(2) : 0,
    dim: w && h ? `${w}×${h}` : '',
    sizeKb: img.sizeKb,
    file: img.file,
    recycled,
    tagFallback: !!it.meta && !!it.meta.tf,
    periodRelaxed: it.meta ? (it.meta.pd || 0) !== (cfg.dateFilter ? cfg.periodDays : 0) : false,
    ratioRelaxed: !!it.meta && !!it.meta.rl,
  }
}

function pruneImages(st: any, keepExtra: string[], slot: string) {
  // 按文件名比较，不按完整路径字符串：同一文件可能以不同路径形式出现。
  const keepNames = new Set(
    keepExtra.concat(Object.keys(st.cache).map(k => st.cache[k] && st.cache[k].file).filter(Boolean))
      .map((p: string) => baseName(p))
  )
  let names: string[] = []
  try { names = FileManager.readDirectorySync(IMG_DIR) } catch (e) { names = [] }

  const own: any[] = []
  const alive: string[] = []
  for (const name of names) {
    const base = baseName(name)
    const path = dirEntryPath(IMG_DIR, name)
    if (keepNames.has(base)) { alive.push(path); continue }
    if (base.indexOf(slot + '_') === 0) {
      let at = 0
      try {
        const s: any = FileManager.statSync(path)
        at = Number(s.modificationDate) || Number(s.creationDate) || 0
      } catch (e) {}
      own.push({ path, at })
      continue
    }
    // 旧版图片名只有清洗过的 uid（字母/数字/下划线 + 扩展名，没有槽名里的连字符）；
    // 只清这种无槽前缀的旧图。带连字符的都是某个槽的图，别人的槽一律不碰。
    if (/^[a-zA-Z0-9_]+\.(jpg|png|gif|webp)$/i.test(base)) {
      try { FileManager.removeSync(path) } catch (e) {}
    }
  }

  // 自己槽的非缓存图只留最新 8 张（按修改时间，退回创建时间）。
  own.sort((a, b) => b.at - a.at)
  own.forEach((f, i) => {
    if (i < 8) alive.push(f.path)
    else { try { FileManager.removeSync(f.path) } catch (e) {} }
  })
  st.images = alive
}

/* ------------------------------- 主流程 ------------------------------- */

async function chooseImage(st: any, cfg: any) {
  const now = Date.now()
  const bad = new Set(Object.keys(st.bad))
  const historySet = new Set(st.history.map(String))

  const bagKey = cfg.ratioLabel
  let bag = st.bags[bagKey]
  if (!bag || bag.sig !== cfg.sig) bag = { sig: cfg.sig, items: [], blocks: [], noMonth: false, emptyBlocks: 0, exhaustedAt: 0 }
  const poolKey = cfg.ratioLabel
  let pool = st.pools && st.pools[poolKey]
  if (!pool || pool.sig !== cfg.sig) pool = { sig: cfg.sig, page: 1, plan: null }

  const exhaustCd = bag.exhaustedAt && (now - bag.exhaustedAt) < EXHAUST_RECHECK_MS
  let candidate: any = null
  let recycled = false
  let fromBag = false   // 候选图到底是不是从袋子里 shift 出来的（budget 时靠它决定要不要放回）
  let lastError = ''
  let errorStatus = 0

  // ① 回放：按比例抽一张最久没出现的
  if (cfg.preset.repeatPct > 0 && st.history.length && Math.random() * 100 < cfg.preset.repeatPct) {
    const it = recycleFromHistory(st, cfg, st.cache[cfg.family] ? String(st.cache[cfg.family].uid) : '')
    if (it) { candidate = it; recycled = true }
  }

  // ② 库尽冷却期：只轮换，不发请求
  if (!candidate && exhaustCd) {
    const it = recycleFromHistory(st, cfg, st.cache[cfg.family] ? String(st.cache[cfg.family].uid) : '')
    if (it) { candidate = it; recycled = true }
  }

  // ③ 袋子为空则补货
  let searches = 0
  let sawStale = false
  while (!candidate && !exhaustCd && searches < 4 && Date.now() < cfg.deadline) {
    if (!bag.items.length) {
      const acc: any[] = []
      const maxPages = bag.exhaustedAt ? 1 : 3
      let pages = 0
      let rawMax = 0
      let failed = false
      let shifted: any = null

      while (pages < maxPages && acc.length < cfg.preset.bagSize && searches < 5 && Date.now() < cfg.deadline) {
        let c = cfg
        if (cfg.preset.monthSlice && cfg.periodDays > 0 && !bag.noMonth) {
          if (!Array.isArray(bag.blocks) || !bag.blocks.length) bag.blocks = shuffleArr(blockKeys(cfg.periodDays))
          let rg = null
          while (bag.blocks.length && !rg) {
            shifted = bag.blocks.shift()
            rg = clipRange(cfg, shifted)
          }
          if (rg) {
            c = Object.assign({}, cfg, { dateFilter: 'date:' + rg.from + '..' + rg.to, monthLock: true })
            shifted = rg
          } else shifted = null
        }
        // 有库尽记录但冷却已过：只做 1 页 1 档的轻量重搜，不跑整条放宽链。
        if (bag.exhaustedAt) c = Object.assign({}, c, { lightRetry: true })
        const page = (cfg.sort === 'random' || cfg.sort === 'weight') ? 1 : Math.max(1, pool.page || 1)
        try {
          const res = await search(c, page, pool.plan, bad, historySet)
          searches++
          pages++
          shifted = null
          if (res.ok) { pool.plan = res.plan || null; }
          pool.sig = cfg.sig
          if (cfg.sort === 'score') pool.page = (page >= (c.monthLock ? 14 : 40)) ? 1 : page + 1
          const got = res.ok && res.fresh.length ? res.fresh : (res.items || [])
          rawMax = Math.max(rawMax, res.raw || 0)
          const unseen = got.filter((it: any) => !historySet.has(String(it.uid)) && !bad.has(String(it.uid)))
          const add = unseen.length ? unseen : (res.stale || []).slice(0, 3)
          if (!unseen.length && ((res.stale && res.stale.length) || (got && got.length))) sawStale = true
          if (!add.length) continue
          const have = new Set(acc.map(it => String(it.uid)))
          add.forEach((it: any) => { if (!have.has(String(it.uid))) { have.add(String(it.uid)); acc.push(it) } })
        } catch (e: any) {
          lastError = (e && e.message) || '搜索失败'
          errorStatus = (e && e.status) || 0
          if (shifted) bag.blocks.unshift(shifted)
          failed = true
          break
        }
      }

      if (!acc.length && bag.exhaustedAt) break
      if (failed && !acc.length) break
      if (!acc.length && !failed && !cfg.ctr.trunc && cfg.preset.monthSlice && cfg.periodDays > 0 && !bag.noMonth && sawStale) {
        bag.emptyBlocks = (bag.emptyBlocks || 0) + 1
        if (bag.emptyBlocks >= 3) { bag.noMonth = true; bag.emptyBlocks = 0 }
        bag.items = []
        continue
      }
      bag.emptyBlocks = 0
      const uniq = dedupeVariants(acc, cfg.preset.variantDedupe, cfg.preset.artistCap)
      const ready = cfg.sort === 'weight' ? weightedShuffle(uniq, WEIGHT_K) : shuffleArr(uniq)
      bag.items = ready.slice(0, cfg.preset.bagSize)
      if (!bag.items.length) break
    }
    while (bag.items.length && !candidate) {
      const next = bag.items.shift()
      if (!next) continue
      if (bad.has(String(next.uid)) || historySet.has(String(next.uid))) continue
      candidate = next
      fromBag = true
    }
    if (bag.exhaustedAt && !candidate) break
  }

  // 搜完还是空 → LRU 轮换并标记库尽
  if (!candidate) {
    const it = recycleFromHistory(st, cfg, st.cache[cfg.family] ? String(st.cache[cfg.family].uid) : '')
    if (it) { candidate = it; recycled = true }
    // 断网不算库尽；被截断时只有确实「拿到了图但全看过」才算。
    // 真空结果（没截断、也没旧图）同样要上锁，否则每次刷新都跑满一轮请求。
    if (!exhaustCd && !lastError && (!cfg.ctr.trunc || sawStale)) bag.exhaustedAt = now
  } else if (!recycled && bag.exhaustedAt) {
    bag.exhaustedAt = 0
  }

  st.bags[bagKey] = bag
  st.pools[poolKey] = pool
  return { candidate, recycled, fromBag, lastError, errorStatus }
}

/* ------------------------------- 渲染 ------------------------------- */

function linesFor(entry: any, cfg: any) {
  const lines: any[] = []
  if (cfg.showInfo && entry.dim) {
    lines.push(
      <Text font="caption" fontWeight="semibold" foregroundStyle="white" lineLimit={1}
        shadow={{ color: 'rgba(0,0,0,0.6)', radius: 3, x: 0, y: 1 }}>
        {entry.dim + (entry.score ? ' · ' + entry.score + ' 分' : '')}
      </Text>
    )
  }
  if (cfg.debug) {
    const s = `${SCRIPT_VER} ${entry.site} ${entry.ar || '-'} ${cfg.ratioLabel} ${entry.rating || '-'}`
      + `${entry.sizeKb ? ' ' + entry.sizeKb + 'KB' : ''} ${cfg.sortLabel}${cfg.dateFilter ? '/' + cfg.periodLabel : ''}`
      + (entry.recycled ? ' 库尽轮换' : '')
      + `${entry.tagFallback ? ' ⚠标签' : ''}${entry.periodRelaxed ? ' ⚠时段' : ''}${entry.ratioRelaxed ? ' ⚠画幅' : ''}`
    lines.push(
      <Text font="caption2" foregroundStyle="rgba(255,255,255,0.6)" lineLimit={1}>{s}</Text>
    )
  }
  return lines
}

function renderImage(entry: any, cfg: any) {
  const lines = linesFor(entry, cfg)
  const body = (
    <ZStack alignment="bottomLeading" frame={Widget.displaySize}>
      <Image filePath={entry.file} resizable scaleToFill clipped
        widgetAccentedRenderingMode="fullColor" frame={Widget.displaySize} />
      {lines.length > 0 ? (
        <VStack alignment="leading" spacing={2}
          padding={{ top: 34, leading: 12, bottom: 10, trailing: 12 }}
          frame={{ maxWidth: 'infinity', alignment: 'bottomLeading' }}
          background={{
            stops: [
              { color: 'rgba(0,0,0,0)', location: 0 },
              { color: 'rgba(0,0,0,0.10)', location: 0.32 },
              { color: 'rgba(0,0,0,0.45)', location: 0.64 },
              { color: 'rgba(0,0,0,0.88)', location: 1 },
            ],
            startPoint: 'top',
            endPoint: 'bottom',
          }}>
          {lines}
        </VStack>
      ) : null}
    </ZStack>
  )

  if (!entry.page) return body
  // systemSmall 里 Link 不生效，整块点击要靠 widgetURL；其余尺寸继续用 Link。
  // widgetURL 是 CommonViewProps 的 string prop，整个层级只许一个。
  if (cfg.family === 'systemSmall') {
    return (
      <ZStack widgetURL={entry.page} frame={Widget.displaySize}>
        {body}
      </ZStack>
    )
  }
  return <Link url={entry.page}>{body}</Link>
}

function renderError(message: string, family: string = Widget.family as string) {
  const body = (
    <VStack alignment="leading" spacing={8} padding={16}
      frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      background="#1C1C1E">
      <Image systemName="exclamationmark.triangle.fill" foregroundStyle="#FF9F0A"
        frame={{ width: 24, height: 24 }} />
      <Text font="headline" fontWeight="bold" foregroundStyle="white">加载失败</Text>
      <Text font="caption" foregroundStyle="rgba(255,255,255,0.6)" lineLimit={3}>{message}</Text>
      <Text font="caption2" foregroundStyle="rgba(255,255,255,0.35)" lineLimit={1}>轻点打开 Konachan</Text>
    </VStack>
  )
  // 默认参数保证顶层 .catch()（那儿没有 family 变量）也能直接调用。
  if (family === 'systemSmall') {
    return (
      <ZStack widgetURL="https://konachan.com/" frame={Widget.displaySize}>
        {body}
      </ZStack>
    )
  }
  return <Link url="https://konachan.com/">{body}</Link>
}

function renderAccessory(entry: any, family: string) {
  if (family === 'accessoryCircular') {
    return entry && entry.file
      ? <Image filePath={entry.file} resizable scaleToFill clipped frame={{ width: 60, height: 60 }} clipShape="circle" />
      : <Image systemName="photo.artframe" frame={{ width: 28, height: 28 }} />
  }
  return (
    <VStack alignment="leading" spacing={1} padding={8}>
      <Text font="caption" fontWeight="semibold" lineLimit={1}>{(entry && entry.dim) || 'Konachan'}</Text>
      <Text font="caption2" lineLimit={1}>{(entry && entry.site) || '等待刷新'}</Text>
    </VStack>
  )
}

// 锁屏组件自己通常没有缓存，要借其他槽的当前图。
// 必须遍历自己槽和所有 state-*.json 的全部缓存，先按分级筛掉不合格的，
// 再取 lastShow（退回缓存 at）最新的一张；不能借到第一张就停，
// 否则目录顺序里第一张是 q、当前只允许 s 时，后面的 s 永远借不到。
// 分级缺失的缓存不借：锁屏上宁可没图，也不能猜它的分级。
function newestAllowedCachedEntry(ownState: any, cfg: any): any {
  const states: any[] = [ownState]
  try {
    for (const name of FileManager.readDirectorySync(ROOT)) {
      const base = baseName(name)
      if (!/^state-.*\.json$/.test(base)) continue
      if (base === baseName(stateFileOf(cfg.slot))) continue
      states.push(sanitizeState(readJsonFile(dirEntryPath(ROOT, name), {})))
    }
  } catch (e) {}

  let best: any = null
  let bestAt = -1
  for (const s of states) {
    for (const k of Object.keys(s.cache || {})) {
      const c = s.cache[k]
      if (!plainObject(c) || !c.file || !FileManager.existsSync(c.file)) continue
      if (!c.rating || cfg.allowed.indexOf(c.rating) < 0) continue
      const at = Math.max(Number((s.lastShow || {})[k]) || 0, Number(c.at) || 0)
      if (at > bestAt) { best = c; bestAt = at }
    }
  }
  return best
}

/* ------------------------------- 入口 ------------------------------- */

async function main() {
  const family = Widget.family
  const cfg = readConfig(family)
  const st = loadState(cfg.slot)
  const now = Date.now()

  if (family === 'accessoryInline') {
    Widget.present(<Text font="caption" lineLimit={1}>Konachan</Text>)
    return
  }
  if (family === 'accessoryCircular' || family === 'accessoryRectangular') {
    const cached = newestAllowedCachedEntry(st, cfg)
    Widget.present(renderAccessory(cached, family))
    return
  }

  const cache: any = st.cache[family]
  const cachedOk = cache && cache.file && FileManager.existsSync(cache.file)
  const lastShow = Number(st.lastShow[family] || 0) || 0
  const cooldownMs = cfg.cooldownMin > 0 ? cfg.cooldownMin * 60000 : 0
  const remaining = cooldownMs - (now - lastShow)
  const stale = !cache || cache.sig !== cfg.sig

  if (cfg.pin && cachedOk) {
    Widget.present(renderImage(cache, cfg), { policy: 'after', date: new Date(now + Math.max(remaining, 15 * 60000)) })
    return
  }

  if (cachedOk && remaining > 0 && !stale) {
    Widget.present(renderImage(cache, cfg), { policy: 'after', date: new Date(now + remaining) })
    return
  }

  // 选图
  const picked = await chooseImage(st, cfg)
  let candidate: any = picked.candidate
  let lastError = picked.lastError
  let errorStatus = picked.errorStatus
  let img: any = null
  let badSet = new Set(Object.keys(st.bad))
  const historySet = new Set(st.history.map(String))
  let tries = 0
  let retriedSame = false
  // 准确追踪当前候选图的来源：回放图失败后换成袋子图时，这两个都要跟着变。
  // 不再保留 transientHits 计数：总共 3 次下载机会、每张 transient 图还要重试一次，
  // 「>=3 张 transient」根本到不了，是死保护。
  let candidateFromBag = !!picked.fromBag
  let candidateRecycled = !!picked.recycled

  while (!img && candidate && tries < 3 && Date.now() < cfg.deadline) {
    tries++
    const referer = 'https://' + (SITE_DOMAIN[candidate.site] || 'konachan.com') + '/'
    try {
      img = await downloadImage(candidate.sample, String(candidate.uid), referer, cfg)
    } catch (e: any) {
      lastError = (e && e.message) || '图片下载失败'
      errorStatus = (e && e.status) || 0
      if (errorStatus === 429 || errorStatus === 403) break
      if (e && e.budget) {
        // 预算没了：不判坏、不拉黑；只有确实从袋子里拿的图才放回去（回放图不进袋子）。
        const bg = st.bags[cfg.ratioLabel]
        if (candidateFromBag && bg && Array.isArray(bg.items)
          && !bg.items.some((it: any) => String(it.uid) === String(candidate.uid))) {
          bg.items.unshift(candidate)
        }
        break
      }
      if (e && e.permanent) {
        // 只有 404/410/413 写 7 天黑名单。
        st.bad[String(candidate.uid)] = now
        badSet.add(String(candidate.uid))
        retriedSame = false
      } else {
        // 超时、其他 4xx/5xx、HTML、过短、非图片、中断，以及没分类的异常：
        // 先原样重试一次，还不行只在本轮排除，绝不写黑名单。
        if (!retriedSame) { retriedSame = true; continue }
        badSet.add(String(candidate.uid))
        retriedSame = false
      }
      candidate = null
      candidateFromBag = false
      candidateRecycled = false
      const bag = st.bags[cfg.ratioLabel]
      while (bag && Array.isArray(bag.items) && bag.items.length && !candidate) {
        const next = bag.items.shift()
        if (next && !badSet.has(String(next.uid)) && !historySet.has(String(next.uid))) {
          candidate = next
          candidateFromBag = true
        }
      }
    }
  }

  if (!img || !candidate) {
    saveState(cfg.slot, st)
    const wait = errorStatus === 429 ? 45 : (errorStatus === 403 ? 20 : 10)
    // 下载失败回退也要验分级：关掉 q/e 后，旧缓存不能再冒出来（PIN 是用户主动锁定，不动）。
    const fallbackOk = cachedOk && cache.rating && cfg.allowed.indexOf(cache.rating) >= 0
    if (fallbackOk) {
      Widget.present(renderImage(cache, cfg), { policy: 'after', date: new Date(now + wait * 60000) })
    } else {
      const msg = lastError || (cfg.tags.length ? '「' + cfg.tagsJoined + '」在 Konachan 没有结果，试试更常见的标签（例如 landscape、hatsune_miku）' : '没有取到图片，稍后会自动重试')
      const d = new Date(now + Math.min(wait, 15) * 60000)
      Widget.present(renderError(msg, family), { policy: 'after', date: d })
    }
    return
  }

  const entry = makeEntry(candidate, cfg, img, candidateRecycled)
  entry.uid = String(candidate.uid)

  // 写缓存与历史
  st.cache[family] = Object.assign({}, entry, { sig: cfg.sig, filterSig: cfg.filterSig, at: now })
  const hi = st.history.findIndex((x: any) => String(x) === String(candidate.uid))
  if (hi >= 0) st.history.splice(hi, 1)
  st.history.push(String(candidate.uid))
  while (st.history.length > cfg.maxHistory) st.history.shift()

  st.shown[String(candidate.uid)] = {
    s: candidate.sample, w: candidate.w, h: candidate.h, m: candidate.minSide,
    i: candidate.id, r: candidate.rating, l: cfg.ratioLabel, f: cfg.filterSig,
    z: entry.sizeKb, t: candidate.created, score: candidate.score,
    p: candidate.pd || 0, g: entry.tagFallback ? 1 : 0, x: entry.ratioRelaxed ? 1 : 0,
    d: candidate.site === 'konachanR18' ? 1 : 0,
  }
  const keepShown: any = {}
  st.history.forEach((id: any) => { const k = String(id); if (st.shown[k]) keepShown[k] = st.shown[k] })
  st.shown = keepShown

  st.lastShow[family] = now
  pruneImages(st, [entry.file], cfg.slot)
  saveState(cfg.slot, st)

  const refreshMs = (cfg.cooldownMin > 0 ? cfg.cooldownMin : 15) * 60000
  Widget.present(renderImage(entry, cfg), { policy: 'after', date: new Date(now + refreshMs) })
}

main()
  .catch((e: any) => {
    const d = new Date(Date.now() + 15 * 60000)
    try {
      Widget.present(renderError(String((e && e.message) || e || '未知错误')), { policy: 'after', date: d })
    } catch (_) {}
  })
// present 后上下文即销毁（官方 Quick Start），真实 widget 脚本都不在 present 后 Script.exit()；
// 状态已在 present 前落盘，这里不再加 finally。
