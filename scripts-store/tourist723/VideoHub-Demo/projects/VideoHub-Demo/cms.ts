// ============ 苹果CMS（MacCMS v10）源解析层 ============
// 订阅格式多（apiyuan / TVBox 的 sites / 本站导出的 sources），解析规则必须
// 单独成层才能离线单测；而且 Scripting 里没有 URL 类，地址拆分必须自己做。
//
// ⚠ 这一层只做纯文本/纯 JSON 解析，不发任何网络请求。

/** 归一时要剥掉的协议参数（大小写不敏感）。 */
export const CMS_QUERY_KEYS = ['ac', 'ids', 'wd', 'pg', 't', 'at', 'pagesize', 'page']

/** 拆 http(s) 地址；非 http(s) 或畸形返回 null。 */
export function parseUrlParts(raw) {
  let s = String(raw == null ? '' : raw).trim()
  if (!s) return null
  let scheme = 'http'
  const m = /^([a-z][a-z0-9+.-]*):\/\//i.exec(s)
  if (m) scheme = m[1].toLowerCase()
  else if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return null
  // 协议后多余的斜杠要丢掉：订阅里常见 https:///host/（笔误），
  // 浏览器的 URL 解析会把它规范成 https://host/，这里保持同样行为。
  s = s.replace(/^(?:[a-z][a-z0-9+.-]*:)?\/+/i, '')
  if (scheme !== 'http' && scheme !== 'https') return null
  const slash = s.indexOf('/')
  // 域名统一小写（等价于 new URL 的规范化），避免同一站点因大小写被当成两个源。
  const host = (slash >= 0 ? s.slice(0, slash) : s).toLowerCase()
  // 主机名合法性：订阅里混着 "http://:https://xx"、"http://@site https://xx"
  // 这类脏地址，浏览器 URL 解析会直接抛错，这里同样拒收。
  if (!/^[a-z0-9._-]+(?::\d{1,5})?$/i.test(host)) return null
  let rest = slash >= 0 ? s.slice(slash) : '/'
  if (!host) return null
  const hi = rest.indexOf('#')
  if (hi >= 0) rest = rest.slice(0, hi)
  const qi = rest.indexOf('?')
  const path = qi >= 0 ? rest.slice(0, qi) : rest
  const query = qi >= 0 ? rest.slice(qi + 1) : ''
  return { scheme, host, path, query }
}

export function parseQueryPairs(query) {
  const out = []
  String(query || '').split('&').forEach(seg => {
    if (!seg) return
    const ei = seg.indexOf('=')
    const k = ei >= 0 ? seg.slice(0, ei) : seg
    const v = ei >= 0 ? seg.slice(ei + 1) : ''
    try {
      out.push([decodeURIComponent(k), decodeURIComponent(v)])
    } catch (e) {
      out.push([k, v])
    }
  })
  return out
}

export function buildQuery(pairs) {
  return pairs.map(p => encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1])).join('&')
}

function urlHasAc(u) {
  const p = parseUrlParts(u)
  if (!p) return /[?&]ac=/i.test(String(u || ''))
  return parseQueryPairs(p.query).some(pair => pair[0].toLowerCase() === 'ac')
}

/** 看起来像苹果CMS v10 接口（path 里有 api.php / provide/vod，或自带 ac= 参数）。 */
export function isCmsApiUrl(raw) {
  const p = parseUrlParts(String(raw == null ? '' : raw))
  if (!p) return false
  const path = (p.path || '').toLowerCase()
  if (path.indexOf('api.php') >= 0 || path.indexOf('provide/vod') >= 0) return true
  return urlHasAc(p.scheme + '://' + p.host + p.path + (p.query ? '?' + p.query : ''))
}

/**
 * 把订阅/站点给的接口地址归一成「基地址」。
 *
 * 例：http://api.example.com/api.php/provide/vod?ac=detail&wd= → http://api.example.com/api.php/provide/vod
 *     只剥协议参数，其余 query（token 之类）保留；path 里带 {cate} 模板的拒收。
 */
export function cmsBaseFromApi(raw) {
  const s = String(raw == null ? '' : raw).trim().replace(/^['"]+|['"]+$/g, '')
  if (!s) return ''
  const p = parseUrlParts(s)
  if (!p) return ''
  let decoded = p.path
  try {
    decoded = decodeURIComponent(decoded)
  } catch (e) {
    /* 保留原串 */
  }
  if (/[{}]/.test(p.path) || /[{}]/.test(decoded)) return ''
  const kept = parseQueryPairs(p.query).filter(pair => {
    if (CMS_QUERY_KEYS.indexOf(pair[0].toLowerCase()) >= 0) return false
    return !/[{}]/.test(pair[0]) && !/[{}]/.test(pair[1])
  })
  return p.scheme + '://' + p.host + p.path + (kept.length ? '?' + buildQuery(kept) : '')
}

export function firstStr() {
  for (let i = 0; i < arguments.length; i++) {
    const v = arguments[i]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

/** 组合请求头（只收 UA / Referer，避免把订阅里的任意字段当头发出去）。 */
function mkHeaders(ua, referer) {
  const h = {}
  const u = String(ua == null ? '' : ua).trim()
  const r = String(referer == null ? '' : referer).trim()
  if (u) h['User-Agent'] = u
  if (r) h['Referer'] = r
  return Object.keys(h).length ? h : undefined
}

/** 模板参数名别名（与 runtime.py 的 TPL_ALIASES 同口径）。 */
const TPL_ALIASES = { wd: ['wd', 'key', 'keyword', 'keywords', 'search', 'name'], ids: ['ids', 'id', 'vid', 'vod_id'] }

/** 只有半套地址的官链：把 ?wd= 换成 ?ids=（或反过来）当另一半模板。 */
function tplSwap(url, from, to) {
  const s = String(url || '').trim()
  if (!s) return ''
  const fromAl = TPL_ALIASES[from] || [from]
  const toName = (TPL_ALIASES[to] || [to])[0]
  let out = s
  for (const a of fromAl) out = out.replace(new RegExp('\\{' + a + '\\}', 'gi'), '{' + toName + '}')
  if (out !== s) return out
  const p = parseUrlParts(s.startsWith('//') ? 'http:' + s : s)
  if (!p) return ''
  const pairs = parseQueryPairs(p.query)
  let hit = false
  for (let i = 0; i < pairs.length; i++) {
    const k = pairs[i][0]
    if (!hit && String(pairs[i][1]).trim() === '' && fromAl.indexOf(k.toLowerCase()) >= 0) {
      pairs[i] = [toName, pairs[i][1]]
      hit = true
    }
  }
  if (!hit) return ''
  return p.scheme + '://' + p.host + p.path + (pairs.length ? '?' + buildQuery(pairs) : '')
}

/**
 * 地址类型：ac=标准苹果CMS协议；tpl=自定义模板（?wd= / ?ids= / 占位符）。
 * 判据不能只看有没有 ac：没有查询串的地址是标准基地址，不是模板。
 */
function apiKind(u) {
  const s = String(u || '')
  if (urlHasAc(s)) return 'ac'
  const p = parseUrlParts(s.startsWith('//') ? 'http:' + s : s)
  if (!p) return 'tpl'
  return p.query && p.query !== '?' ? 'tpl' : 'ac'
}

/**
 * 订阅里的接口条目（searchurl/detailurl）的请求规格识别，三种官链变体区别对待：
 *   1. 纯模板接口（iyf / 人人）：两个地址都不带 ac，只认 ?wd= / ?ids=
 *   2. 双基地址（官链|Mac）：详情走另一个只认 ids 的别名
 *   3. 半套地址：按同脚本常用参数（wd/ids）推另一半模板
 */
/**
 * 归一化订阅条目里的 URL。真实订阅存在各种怪癖：
 *   ":https://api.example.com/..." —— 模板残留的前导冒号
 *   "https://api.example.com/..." 外层带引号、前后空格
 *   " http://... " 首尾空白
 * 只做安全清洗（去空白/引号/前导冒号），不拼协议、不补全 host。
 */
export function normalizeApiUrl(raw) {
  let s = String(raw == null ? '' : raw).trim().replace(/^['"\s]+|['"\s]+$/g, '')
  s = s.replace(/^:+(?=(?:https?|\/\/):?\/?\/?)/i, '')
  return s
}

export function apiSpecOf(it) {
  if (!it || typeof it !== 'object' || Array.isArray(it)) return null
  const s = normalizeApiUrl(firstStr(it.searchurl, it.searchUrl))
  const d = normalizeApiUrl(firstStr(it.detailurl, it.detailUrl))
  const useS = !!s && /^(?:https?:)?\/\//i.test(s)
  const useD = !!d && /^(?:https?:)?\/\//i.test(d)
  if (!useS && !useD) return null
  const sBase = useS ? cmsBaseFromApi(s) : ''
  const dBase = useD ? cmsBaseFromApi(d) : ''
  const sKind = useS && sBase ? apiKind(s) : ''
  const dKind = useD && dBase ? apiKind(d) : ''
  if (!sBase && !dBase) return null
  if (!sBase) {
    return dKind === 'tpl'
      ? { base: dBase, search: tplSwap(d, 'ids', 'wd'), detail: d, searchOnly: true }
      : { base: dBase, search: '', detail: '', searchOnly: false }
  }
  if (!dBase) {
    return sKind === 'tpl'
      ? { base: sBase, search: s, detail: tplSwap(s, 'wd', 'ids'), searchOnly: true }
      : { base: sBase, search: '', detail: '', searchOnly: false }
  }
  if (sKind === 'tpl' && dKind === 'tpl') return { base: sBase, search: s, detail: d, searchOnly: true }
  const base = sKind === 'ac' ? sBase : dBase
  const spec = { base, search: sKind === 'tpl' ? s : '', detail: dKind === 'tpl' ? d : '', searchOnly: false }
  if (sKind === 'ac' && dKind === 'ac' && sBase !== dBase) spec.detail = d
  return spec
}

/**
 * 解析订阅/配置，产出可直接使用的 CMS 源（按基地址去重）。
 * 识别形态：[…] / {apiyuan:[…]} / {sites:[…]} / {sources:[…]} / 单对象 / 嵌套 {data|config|list}。
 */
// ============ 老站源条目 → website_v2 规则 ============
// 字段映射：容器推导 / 相对 XPath / 搜索模板 / 分组选集。
// 早期实现在浏览器里用 new URL；Scripting 没有 URL 类，siteRoot 改用 parseUrlParts。
/**
 * 判定老站源条目。
 *
 * 第三方订阅里的这类条目有两种形态，都不能漏：
 *   1. 有 websearchurl（可搜索站）：websearchurl 是搜索页 URL，searchname/searchid 是 XPath；
 *   2. 无 websearchurl（仅详情站）：只有 searchUrl + searchid（详情 URL 模板，含 #/## 占位）
 *      + detaillist/detailjs 详情 XPath。早期实现的硬条件会漏掉这一整类，
 *      实际占整份订阅的相当一部分。这里放宽：只要有详情 XPath 或 XPath 字段即认。
 * 有小写 searchurl/detailurl/api 的仍是苹果CMS条目，交给 CMS 通道。
 *
 * 注意：zhanyuan / apiyuan / sites 是订阅文件里的既有字段名，属于兼容协议，
 * 不是本项目的命名。
 */
export function isLegacySource(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false
  if (entry.searchurl || entry.detailurl || entry.api) return false
  const hasDetail = typeof entry.detaillist === 'string' && entry.detaillist.trim().length > 0
  const hasSearchXPath = /^\s*\/\//.test(String(entry.searchname || '')) || /^\s*\/\//.test(String(entry.searchid || ''))
  const hasSearchURL = /^https?:\/\//i.test(firstStr(entry.websearchurl))
  if (!hasDetail && !hasSearchXPath && !hasSearchURL) return false
  // 至少要有站台地址或详情 XPath，避免把无关对象误判成站源
  return hasDetail || hasSearchXPath || hasSearchURL
}

function elementPath(xp) {
  return String(xp == null ? '' : xp).trim()
    .replace(/\/text\(\)\s*$/, '')
    .replace(/\/@[A-Za-z_][\w:.-]*\s*$/, '')
    .trim()
}

/** 从字段 XPath 拆出「元素路径」和「属性名」，用于封面多属性兜底。 */
function fieldAttrPath(xp) {
  const s = String(xp == null ? '' : xp).trim()
  const m = s.match(/^(.*)\/@([A-Za-z_][\w:.-]*)\s*$/)
  if (m) return { path: m[1].trim(), attr: m[2] }
  return { path: elementPath(s), attr: '' }
}

/** 推导「一条搜索结果」的容器 XPath（与早期实现一致）。 */
export function deriveItemSelector(fields) {
  const pic = elementPath(fields.pic)
  if (pic) {
    const at = pic.search(/\/li\b/)
    if (at >= 0) return pic.slice(0, at + 3)
  }
  const id = elementPath(fields.id)
  if (id.startsWith('//')) return id + '/..'
  const name = elementPath(fields.name)
  if (name.startsWith('//')) return name + '/..'
  return ''
}

/**
 * 把整页绝对 XPath 改成相对列表项求值。
 * 早期实现的 relXPath 只处理「字段以 itemSel 开头」和「字段是 //…」两种，
 * 但第三方订阅里 deriveItemSelector 常产出以 `/..` 结尾的容器（如
 * `//div[@class=&&&module-card-item-title&&&]/a/..`），而字段是
 * `//div[...]/a/strong/text()` —— 两者前缀不同（`/a/..` vs `/a/`），
 * 早期实现会生成 `.//div[...]/a/strong/text()`，在 div 节点上求值恒为空，
 * 表现为「源导入了但搜索 0 条」。这里把 `/..` 剥掉再比前缀，产出 `./strong/text()`。
 */
export function relXPath(sel, itemSel) {
  const s = String(sel == null ? '' : sel).trim()
  if (!s) return ''
  const bases = [itemSel]
  // 容器是 `.../a/..` 时，实际节点是 a 的父元素；字段路径里仍含 `/a`，
  // 所以要把末尾两段 `/a/..` 一起剥掉再比前缀：
  //   itemSel=//div/a/..  字段=//div/a/strong/text()  →  ./a/strong/text()
  if (itemSel && /\/\.\.$/.test(itemSel)) bases.push(itemSel.replace(/\/[^\/]+\/\.\.$/, ''))
  for (const base of bases) {
    if (base && s.startsWith(base)) {
      const rest = s.slice(base.length)
      return rest ? '.' + rest : '.'
    }
  }
  if (s.startsWith('//')) return '.' + s
  return s
}

function searchTemplate(raw) {
  const s = String(raw == null ? '' : raw).trim()
  if (!s) return ''
  if (/\{(?:keyword|wd|q|k|word)[^}]*\}/i.test(s)) return s
  if (/[=?&]$/.test(s)) return s + '{keyword:url}'
  if (s.includes('?')) return s + '&wd={keyword:url}'
  return s + '?wd={keyword:url}'
}

function siteRoot(entry) {
  const direct = firstStr(entry.searchUrl, entry.searchurl)
  if (/^https?:\/\//i.test(direct)) {
    const p = parseUrlParts(direct)
    if (p) return p.scheme + '://' + p.host
  }
  const p = parseUrlParts(firstStr(entry.websearchurl))
  return p ? p.scheme + '://' + p.host : ''
}

/** 单条老站源 → website_v2 规则。 */
export function legacyToRule(entry, opts = {}) {
  if (!isLegacySource(entry)) return null
  const root = siteRoot(entry)
  const name = firstStr(entry.name) || String(opts.name || '') || ('站源' + (opts.index != null ? opts.index + 1 : ''))
  const ua = firstStr(entry.searchUA, entry.playUA)
  const playUA = firstStr(entry.playUA) || ua

  // searchid 有两种语义：XPath（//div/a/@href，搜索结果 id）与详情 URL 模板
  //（http://host/detail/#.html，仅详情站）。后者必须以 http 开头、含 # 占位，
  // 绝不能当 XPath 塞进规则（否则 relXPath 变成 .//http://… 必然 0 结果）。
  const isFieldXPath = (v) => {
    const s = String(v == null ? '' : v).trim()
    if (!s || /^https?:\/\//i.test(s)) return false
    return /^(\/\/|\.\/|\/)/.test(s)
  }
  const fields = {
    name: isFieldXPath(entry.searchname) ? String(entry.searchname).trim() : '',
    id: isFieldXPath(entry.searchid) ? String(entry.searchid).trim() : '',
    pic: isFieldXPath(entry.searchpic) ? String(entry.searchpic).trim() : '',
    remark: isFieldXPath(entry.searchstarr) ? String(entry.searchstarr).trim() : '',
  }
  const itemSelector = deriveItemSelector(fields)
  const rel = (v) => relXPath(v, itemSelector)

  // 没有 websearchurl 的「仅详情站」不生成 search 段；v2 引擎会把它当不可搜源
  //（searchContent 直接返回空），全源搜索时跳过而不误报失败。
  const searchURL = searchTemplate(entry.websearchurl)
  const search = { url: searchURL, method: 'GET', response: 'html' }
  if (itemSelector) search.itemSelector = itemSelector
  if (fields.name) search.title = { selector: rel(fields.name), attribute: 'text' }
  if (fields.id) search.id = { selector: rel(fields.id), attribute: 'href', transforms: [{ type: 'absoluteURL' }] }
  // 封面兜底：订阅里的 searchpic 常写死 //img/@data-original，站点换成
  // data-src / src 就取空。保留原 XPath 作主选择器，再按元素路径换属性兜底，
  // 最后用容器内第一张 img 兜底。v2 引擎的 fallbacks 会继承 absoluteURL。
  if (fields.pic) {
    const cp = fieldAttrPath(fields.pic)
    const elem = rel(cp.path)
    search.cover = {
      selector: rel(fields.pic),
      attribute: 'src',
      transforms: [{ type: 'absoluteURL' }],
      fallbacks: [
        { selector: elem + '/@data-src', attribute: 'src' },
        { selector: elem + '/@data-original', attribute: 'src' },
        { selector: elem + '/@src', attribute: 'src' },
        { selector: './/img/@data-original', attribute: 'src' },
        { selector: './/img/@data-src', attribute: 'src' },
        { selector: './/img/@src', attribute: 'src' },
      ],
    }
  }
  if (fields.remark) search.remark = { selector: rel(fields.remark), attribute: 'text' }

  // 早期实现兜底取页面第一个 h1；这里扩展支持订阅里的 detailtitle（没有则与早期实现相同）。
  const detail = {
    url: '{detailURL}',
    method: 'GET',
    response: 'html',
    title: { selector: firstStr(entry.detailtitle) || '//h1//text()', attribute: 'text' },
  }

  const playback = {}
  const groupSel = String(entry.detaillist == null ? '' : entry.detaillist).trim()
  if (groupSel) playback.episodeGroupSelector = groupSel
  // 有的订阅把 detailxl 直接写成选择器字符串（不是 field 对象）；v2 引擎的 _as_field 会归一化。
  if (firstStr(entry.detailxl)) playback.episodeGroupName = firstStr(entry.detailxl)
  // detailjs/detailjsurl 虽写成绝对 XPath，语义上是在每个 detaillist 容器里求值。
  if (firstStr(entry.detailjs)) {
    playback.episodeName = { selector: relXPath(firstStr(entry.detailjs), groupSel), attribute: 'text' }
  }
  if (firstStr(entry.detailjsurl)) {
    playback.episodeURL = {
      selector: relXPath(firstStr(entry.detailjsurl), groupSel),
      attribute: 'href',
      transforms: [{ type: 'absoluteURL' }],
    }
  }
  // 播放页真实流多藏在第三方 iframe 且加密；通用引擎不臆造地址（与早期实现一致）。
  const h = {}
  if (playUA) h['User-Agent'] = playUA
  if (root) h.Referer = root + '/'
  if (Object.keys(h).length) playback.headers = h

  const rule = {
    schema: 'any.website-source/v2',
    type: 'website_v2',
    name,
    siteURL: root || firstStr(entry.websearchurl),
    categories: [],
    detail,
    playback,
  }
  // 仅详情站：search 段留空 URL，v2 引擎 searchContent 会直接返回空列表，
  // 桥侧据此把它记为「不可搜」跳过，不再每次全源搜索都去请求必然失败的 URL。
  rule.search = searchURL ? search : { url: '', method: 'GET', response: 'html' }
  if (ua) rule.siteHeaders = { 'User-Agent': ua }
  return rule
}

/** 从任意订阅 JSON 里取出全部老站源条目并转成 v2 规则。 */
export function expandLegacySources(data, opts = {}) {
  const group = String(opts.group == null ? '' : opts.group).trim()
  const entries = []
  const collect = (arr) => {
    if (!Array.isArray(arr)) return
    arr.forEach((it) => { if (isLegacySource(it)) entries.push(it) })
  }
  if (Array.isArray(data)) collect(data)
  else if (data && typeof data === 'object') {
    collect(data.zhanyuan)
    if (isLegacySource(data)) entries.push(data)
  }
  const out = []
  const seen = new Set()
  entries.forEach((it, idx) => {
    const key = String(it.websearchurl || '').toLowerCase()
    if (key && seen.has(key)) return
    const rule = legacyToRule(it, { index: entries.length > 1 ? idx : null })
    if (!rule) return
    if (key) seen.add(key)
    const item = { name: rule.name, type: 'website_v2', url: rule.siteURL || '', rule }
    if (group) item.group = group
    out.push(item)
  })
  return out
}

export function expandCmsSources(data, fallbackName) {
  const fallback = String(fallbackName == null ? '' : fallbackName).trim() || 'CMS 源'
  const out = []
  const seen = {}
  const push = (name, api, ua, referer, tpl) => {
    const base = cmsBaseFromApi(api)
    if (!base) return
    const key = base.toLowerCase()
    if (seen[key]) return
    seen[key] = true
    const item = {
      name: String(name == null ? '' : name).trim() || fallback,
      type: 'cms',
      url: base,
      headers: mkHeaders(ua, referer),
      cmsSearch: '',
      cmsDetail: '',
      cmsSearchOnly: false
    }
    if (tpl) {
      if (tpl.search) item.cmsSearch = tpl.search
      if (tpl.detail) item.cmsDetail = tpl.detail
      if (tpl.searchOnly) item.cmsSearchOnly = true
    }
    out.push(item)
  }
  const pushApi = (it, idx, multi) => {
    if (!it || typeof it !== 'object') return
    const spec = apiSpecOf(it)
    const api = (spec && spec.base) || firstStr(it.detailurl, it.searchurl, it.api, it.url)
    const name = firstStr(it.name, it.title) || (multi && idx != null ? fallback + String(idx + 1) : fallback)
    push(name, api, firstStr(it.detailua, it.searchua, it.ua), firstStr(it.detailreferer, it.referer), spec)
  }
  const restoreSpec = it => {
    const s = firstStr(it.cmsSearch)
    const d = firstStr(it.cmsDetail)
    if (!s && !d) return null
    return { search: s, detail: d, searchOnly: it.cmsSearchOnly === true }
  }
  const pushSite = (it, idx, multi) => {
    if (!it || typeof it !== 'object') return
    if (it.type !== undefined && it.type !== null && String(it.type).trim() !== '0') return
    const api = firstStr(it.api, it.apiUrl, it.url)
    if (!api) return
    if ((it.type === undefined || it.type === null) && !isCmsApiUrl(api)) return
    const fb = multi && idx != null ? fallback + String(idx + 1) : fallback
    push(firstStr(it.name, it.title) || fb, api, firstStr(it.ua, it.userAgent), firstStr(it.referer))
  }
  const pushOwn = (it, idx) => {
    push(
      firstStr(it.name) || fallback + String(idx + 1),
      it.url,
      firstStr(it.headers && it.headers['User-Agent'], it.headers && it.headers['user-agent']),
      firstStr(it.headers && it.headers['Referer'], it.headers && it.headers['referer']),
      restoreSpec(it)
    )
  }
  /** 判断一个 JSON 对象是否是老站源条目。 */
  const isLegacyEntry = (it) => {
    if (!it || typeof it !== 'object') return false
    // 有 searchurl/detailurl/api 的交给 CMS 通道
    if (it.searchurl || it.detailurl || it.api) return false
    if (!firstStr(it.websearchurl)) return false
    return typeof it.searchname === 'string' || typeof it.searchid === 'string' || typeof it.detaillist === 'string'
  }
  /** 老站源条目转成 website_v2 规则。 */
  const pushLegacy = (it, idx, multi) => {
    if (!isLegacyEntry(it)) return
    const name = firstStr(it.name, it.title) || (multi && idx != null ? fallback + String(idx + 1) : fallback)
    const rule = legacyToRule(it, { name, index: multi && idx != null ? idx : null })
    if (!rule) return
    out.push({ name, type: 'website_v2', url: rule.siteURL || '', rule })
  }
  const walk = (j, depth) => {
    if (!j || depth > 3) return
    if (Array.isArray(j)) {
      const multi = j.length > 1
      j.forEach((it, i) => {
        if (!it || typeof it !== 'object') return
        if (isLegacyEntry(it)) pushLegacy(it, i, multi)
        else if (it.detailurl || it.searchurl) pushApi(it, i, multi)
        else if (it.api || it.url) pushSite(it, i, multi)
        // 既不是站源也不是接口条目：可能是包着一层数组的容器（{sites:[{apiyuan:[…]}]}），
        // 递归进去。原来直接丢给 pushSite，它找不到 api 就静默跳过，整段源就没了。
        else walk(it, depth + 1)
      })
      return
    }
    if (typeof j !== 'object') return
    // 顶层可以同时有 zhanyuan + apiyuan（第三方的「可用源合集」就是这样一份文件）。
    // 以前每个分支都 return，只吃第一个命中的数组，另一类条目全部丢失 ——
    // 用户看到的「导入的源远少于源内数据」就是这个。
    // 现在三个数组都遍历，只有「一个都没命中」时才往下层走。
    let hit = false
    if (Array.isArray(j.zhanyuan) && j.zhanyuan.length) {
      const multi = j.zhanyuan.length > 1
      j.zhanyuan.forEach((it, i) => {
        if (isLegacyEntry(it)) pushLegacy(it, i, multi)
      })
      hit = true
    }
    if (Array.isArray(j.apiyuan) && j.apiyuan.length) {
      const multi = j.apiyuan.length > 1
      j.apiyuan.forEach((it, i) => pushApi(it, i, multi))
      hit = true
    }
    if (Array.isArray(j.sites) && j.sites.length) {
      const multi = j.sites.length > 1
      j.sites.forEach((it, i) => pushSite(it, i, multi))
      hit = true
    }
    if (Array.isArray(j.sources) && j.sources.length) {
      j.sources.forEach((it, i) => {
        if (!it || typeof it !== 'object') return
        if (String(it.type || '') === 'cms' && firstStr(it.url)) pushOwn(it, i)
      })
      hit = true
    }
    if (hit) return
    if (j.detailurl || j.searchurl) {
      pushApi(j)
      return
    }
    if (j.api && (j.type === undefined || j.type === null || String(j.type).trim() === '0')) {
      pushSite(j)
      return
    }
    if (String(j.type || '') === 'cms' && firstStr(j.url)) {
      pushOwn(j, null)
      return
    }
    for (const k of ['data', 'config', 'list']) if (j[k] && typeof j[k] === 'object') walk(j[k], depth + 1)
  }
  walk(data, 0)
  return out
}

/** 绝对化候选地址（相对路径按 base 解析），非 http(s) 一律丢。 */
export function absUrl(raw, base) {
  const s = String(raw == null ? '' : raw).trim()
  if (!s || s.startsWith('#') || /^(javascript|data|mailto|tel):/i.test(s)) return ''
  if (/^\/\//.test(s)) return 'https:' + s
  if (/^https?:\/\//i.test(s)) return s
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return ''
  if (!base) return ''
  const b = parseUrlParts(base)
  if (!b) return ''
  if (s.startsWith('/')) return b.scheme + '://' + b.host + s
  const dir = b.path.replace(/[^/]*$/, '')
  return b.scheme + '://' + b.host + dir + s
}

/** 看起来像「订阅文件」的链接（目录页里的直链）。 */
export const SUB_FILE_RE = /\.(json|txt|list|m3u)(?:$|[?#])/i

/** TVBox / CatVod 多仓：{urls:[…]} 的子仓地址。 */
export function subscriptionChildren(data) {
  const out = []
  if (!data || typeof data !== 'object' || !Array.isArray(data.urls)) return out
  data.urls.forEach(it => {
    let url = ''
    let nm = ''
    if (typeof it === 'string') url = it.trim()
    else if (it && typeof it === 'object') {
      url = firstStr(it.url, it.api, it.apiUrl, it.sub, it.link)
      nm = firstStr(it.name, it.title)
    }
    if (url) out.push({ name: nm, url })
  })
  return out
}

/**
 * 从目录网页（HTML）里找出「可能装着订阅列表」的目标。
 *   apis：页面脚本里的数据接口（fetch / axios / $.get / $.ajax），只收同源地址；
 *   links：<a href> 里像订阅文件的直链。
 */
export function extractDirectoryTargets(html, baseUrl) {
  const text = String(html == null ? '' : html)
  const base = String(baseUrl == null ? '' : baseUrl).trim()
  const apis = []
  const links = []
  const bp = parseUrlParts(base)
  const origin = bp ? bp.scheme + '://' + bp.host : ''
  const addApi = raw => {
    const a = absUrl(raw, base)
    if (!a || apis.indexOf(a) >= 0) return
    if (/\.(css|js|png|jpg|jpeg|gif|svg|webp|woff2?|ttf|ico)(?:$|[?#])/i.test(a)) return
    if (origin) {
      const ap = parseUrlParts(a)
      if (!ap || ap.scheme + '://' + ap.host !== origin) return
    }
    if (apis.length < 8) apis.push(a)
  }
  const addLink = raw => {
    const a = absUrl(raw, base)
    if (!a || !SUB_FILE_RE.test(a) || links.indexOf(a) >= 0) return
    if (links.length < 200) links.push(a)
  }
  const reApi = [
    /(?:fetch|axios(?:\.(?:get|post))?|\$\.(?:getJSON|get|post))\s*\(\s*['"]([^'"<>]{1,500})['"]/gi,
    /\.ajax\s*\(\s*(?:\{[\s\S]{0,240}?)?url\s*:\s*['"]([^'"<>]{1,500})['"]/gi,
    /url\s*:\s*['"]([^'"<>]{1,500}?(?:\.php|\.json|\/api\/)[^'"<>]{0,300})['"]/gi
  ]
  for (const re of reApi) {
    let m
    while ((m = re.exec(text))) addApi(m[1])
  }
  const reHref = /<a\s[^>]*href\s*=\s*['"]([^'"<>]{1,500})['"]/gi
  let h
  while ((h = reHref.exec(text))) addLink(h[1])
  return { apis, links }
}

/**
 * 目录接口返回的 JSON → 可勾选的订阅项 {name,url}。
 * 兼容 [ {name,url} ] / {data:[…]} / {list:[…]} / {items:[…]} / {urls:[…]}。
 */
export function directoryItems(data) {
  let arr = null
  if (Array.isArray(data)) arr = data
  else if (data && typeof data === 'object') {
    for (const k of ['data', 'list', 'items', 'urls', 'sites']) {
      if (Array.isArray(data[k])) {
        arr = data[k]
        break
      }
    }
  }
  if (!arr) return []
  const out = []
  const seen = {}
  for (const it of arr) {
    let url = ''
    let nm = ''
    if (typeof it === 'string') url = it.trim()
    else if (it && typeof it === 'object') {
      url = firstStr(it.url, it.link, it.api, it.apiUrl, it.searchurl, it.detailurl, it.sub)
      nm = firstStr(it.name, it.title, it.label)
    }
    const a = absUrl(url, '')
    if (!a || seen[a]) continue
    seen[a] = true
    out.push({ name: nm || a, url: a })
  }
  return out
}
