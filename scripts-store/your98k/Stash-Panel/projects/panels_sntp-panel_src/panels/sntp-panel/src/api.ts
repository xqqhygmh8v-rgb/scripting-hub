import { fetch } from 'scripting'
import {
  ALL_DISPLAY_FIELDS,
  type DisplayField,
  type SntpData,
  type SntpSnapshot,
  type SubStatus,
} from './types'
import {
  clearInfoUrl,
  DEFAULT_COLOR,
  DEFAULT_ICON,
  DEFAULT_TITLE,
  getEntryUrl,
  getInfoUrl,
  getSettings,
  getSnapshot,
  isSnapshotFresh,
  sanitizeText,
  saveSnapshot,
  setInfoUrl,
  validateHexColor,
  validateIcon,
} from './store'

const SURGE_UA = 'Surge/2668 CFNetwork/1494.0.7 Darwin/23.4.0'
const STASH_UA = 'Stash'
const REQUEST_TIMEOUT = 10
const VALID_STATUSES: SubStatus[] = ['active', 'expired', 'exhausted']
const NUMBER_KEYS = ['upload', 'download', 'used', 'total', 'remaining', 'updated_at'] as const

type ResponsePayload = {
  status: number
  text: string
  userinfo: string
  planName: string
  disposition: string
}

class HttpStatusError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function allowInsecure(url: string): boolean {
  return /^http:/i.test(url)
}

function isHttpUrl(url: string): boolean {
  return /^https?:\/\/[^\s"'<>]+$/i.test(url.trim())
}

function headerValue(headers: unknown, name: string): string {
  if (!headers) return ''
  const target = name.toLowerCase()
  if (typeof (headers as { get?: unknown }).get === 'function') {
    const val = (headers as { get: (k: string) => unknown }).get(name)
    return val === null || val === undefined ? '' : String(val).trim()
  }
  if (typeof headers === 'object') {
    for (const [k, v] of Object.entries(headers as Record<string, unknown>)) {
      if (k.toLowerCase() === target && v !== undefined && v !== null) {
        return String(v).trim()
      }
    }
  }
  return ''
}

function extractPlanName(meta?: { planName?: string; disposition?: string }): string {
  const direct = sanitizeText(meta?.planName, '', 200)
  if (direct) return direct

  const disp = typeof meta?.disposition === 'string' ? meta.disposition : ''
  if (disp) {
    const starMatch = disp.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')?([^;\r\n]+)/i)
    const plainMatch = disp.match(/filename\s*=\s*"([^"\r\n]+)"|filename\s*=\s*([^;\r\n]+)/i)
    let rawName = (starMatch?.[1] || plainMatch?.[1] || plainMatch?.[2] || '').trim()
    if (rawName) {
      try {
        rawName = decodeURIComponent(rawName)
      } catch {
        // 保留原文件名
      }
      rawName = rawName.replace(/\.(?:ya?ml|conf|sgmodule|txt)$/i, '').trim()
      const cleaned = sanitizeText(rawName, '', 200)
      if (cleaned) return cleaned
    }
  }
  return '订阅套餐'
}

export function extractScriptUrlFromModule(sgmoduleText: string): string | null {
  if (typeof sgmoduleText !== 'string' || !sgmoduleText) return null
  const match = sgmoduleText.match(/script-path\s*=\s*["']?([^\s,"']+)["']?/i)
  if (!match) return null
  const candidate = match[1].trim()
  return isHttpUrl(candidate) ? candidate : null
}

export function extractInfoUrlFromScript(jsText: string): string | null {
  if (typeof jsText !== 'string' || !jsText) return null
  const objMatch = jsText.match(/var\s+config\s*=\s*(\{[^\r\n;]+\})/)
  if (objMatch) {
    try {
      const parsed = JSON.parse(objMatch[1]) as { url?: unknown }
      if (typeof parsed.url === 'string' && isHttpUrl(parsed.url)) {
        return parsed.url.trim()
      }
    } catch {
      // 回退到正则提取
    }
  }
  const urlMatch = jsText.match(/"url"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/)
  if (urlMatch) {
    const candidate = urlMatch[1].replace(/\\\//g, '/').trim()
    return isHttpUrl(candidate) ? candidate : null
  }
  return null
}

export function parseUserinfoToSntpData(
  userinfo: string,
  meta?: { planName?: string; disposition?: string; title?: string }
): SntpData | null {
  if (typeof userinfo !== 'string' || !userinfo.trim()) return null
  const readNum = (key: string) => {
    const m = userinfo.match(new RegExp(`(?:^|[;,\\s])${key}\\s*=\\s*([0-9.eE+]+)`, 'i'))
    const n = m ? Number(m[1]) : NaN
    return Number.isFinite(n) && n >= 0 ? n : NaN
  }

  const totalRaw = readNum('total')
  const downRaw = readNum('download')
  if (Number.isNaN(totalRaw) && Number.isNaN(downRaw)) return null

  const up = readNum('upload')
  const expireRaw = readNum('expire')
  const upload = Number.isNaN(up) ? 0 : up
  const download = Number.isNaN(downRaw) ? 0 : downRaw
  const total = Number.isNaN(totalRaw) ? 0 : totalRaw
  const used = upload + download
  const remaining = total > 0 ? Math.max(0, total - used) : 0
  const expire = Number.isNaN(expireRaw) ? 0 : expireRaw
  const nowSec = Math.floor(Date.now() / 1000)

  const expired_at = expire > 0 ? expire : null
  const remaining_days =
    expired_at === null ? null : expired_at <= nowSec ? 0 : Math.ceil((expired_at - nowSec) / 86400)
  const status: SubStatus =
    expired_at !== null && expired_at <= nowSec
      ? 'expired'
      : total > 0 && remaining <= 0
        ? 'exhausted'
        : 'active'

  const plan_name = extractPlanName(meta)
  const title = sanitizeText(meta?.title, plan_name !== '订阅套餐' ? plan_name : DEFAULT_TITLE, 64)

  return {
    title,
    icon: DEFAULT_ICON,
    color: DEFAULT_COLOR,
    display_fields: [...ALL_DISPLAY_FIELDS],
    plan_name,
    upload,
    download,
    used,
    total,
    remaining,
    expired_at,
    remaining_days,
    status,
    updated_at: nowSec,
    pending_available: true,
  }
}

export function parseSntpPayload(body: string): SntpData {
  let root: unknown
  try {
    root = JSON.parse(body)
  } catch {
    throw new Error('订阅信息格式异常，请稍后重试')
  }
  const data = (root as { data?: Record<string, unknown> } | null)?.data
  if (!data || typeof data !== 'object') {
    throw new Error('订阅信息格式异常，请稍后重试')
  }

  for (const key of NUMBER_KEYS) {
    const val = data[key]
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      throw new Error('订阅信息格式异常，请稍后重试')
    }
  }

  if (
    data.expired_at !== null &&
    (typeof data.expired_at !== 'number' || !Number.isFinite(data.expired_at))
  ) {
    throw new Error('订阅信息格式异常，请稍后重试')
  }
  if (
    data.remaining_days !== null &&
    (typeof data.remaining_days !== 'number' || !Number.isFinite(data.remaining_days))
  ) {
    throw new Error('订阅信息格式异常，请稍后重试')
  }
  if (typeof data.status !== 'string' || !VALID_STATUSES.includes(data.status as SubStatus)) {
    throw new Error('订阅信息格式异常，请稍后重试')
  }

  let fields: DisplayField[] = [...ALL_DISPLAY_FIELDS]
  if (data.display_fields !== undefined) {
    if (
      !Array.isArray(data.display_fields) ||
      !data.display_fields.length ||
      !data.display_fields.every(
        (f): f is DisplayField =>
          typeof f === 'string' && ALL_DISPLAY_FIELDS.includes(f as DisplayField)
      )
    ) {
      throw new Error('订阅信息格式异常，请稍后重试')
    }
    fields = [...data.display_fields]
  }

  return {
    title: sanitizeText(data.title, DEFAULT_TITLE, 64),
    icon: validateIcon(data.icon, DEFAULT_ICON),
    color: validateHexColor(data.color, DEFAULT_COLOR),
    display_fields: fields,
    plan_name: sanitizeText(data.plan_name, '未关联套餐', 200),
    upload: data.upload as number,
    download: data.download as number,
    used: data.used as number,
    total: data.total as number,
    remaining: data.remaining as number,
    expired_at: data.expired_at as number | null,
    remaining_days: data.remaining_days as number | null,
    status: data.status as SubStatus,
    updated_at: data.updated_at as number,
    pending_available: data.pending_available !== false,
  }
}

async function fetchResponse(url: string, headers: Record<string, string>): Promise<ResponsePayload> {
  let res: Awaited<ReturnType<typeof fetch>>
  try {
    res = await fetch(url, {
      timeout: REQUEST_TIMEOUT,
      allowInsecureRequest: allowInsecure(url),
      headers,
    })
  } catch {
    throw new Error('暂时无法读取订阅信息，请检查网络后重试')
  }
  if (!res.ok) {
    if (res.status === 429) {
      throw new HttpStatusError(429, '刷新过于频繁，请稍后重试')
    }
    throw new HttpStatusError(res.status, `接口返回 ${res.status}，请检查链接是否有效`)
  }
  let text = ''
  try {
    text = await res.text()
  } catch {
    throw new Error('读取响应内容失败，请稍后重试')
  }
  return {
    status: res.status,
    text,
    userinfo: headerValue((res as { headers?: unknown }).headers, 'subscription-userinfo'),
    planName: headerValue((res as { headers?: unknown }).headers, 'plan-name'),
    disposition: headerValue((res as { headers?: unknown }).headers, 'content-disposition'),
  }
}

function diagnoseUnrecognizedBody(text: string): string {
  const sample = text.trim()
  if (/签名验证失败|signature/i.test(sample)) {
    return '签名验证失败，请重新从官网复制面板链接'
  }
  if (/<!doctype|<html/i.test(sample)) {
    return '返回了网页内容，可能触发了验证或链接已失效'
  }
  return '未在返回内容中识别到面板脚本或流量头，请检查链接类型'
}

async function fetchInfo(infoUrl: string): Promise<SntpData> {
  const res = await fetchResponse(infoUrl, { Accept: 'application/json' })
  return parseSntpPayload(res.text)
}

async function fetchFromScript(scriptUrl: string): Promise<SntpData> {
  const scriptRes = await fetchResponse(scriptUrl, { 'User-Agent': SURGE_UA })
  const infoUrl = extractInfoUrlFromScript(scriptRes.text)
  if (!infoUrl) {
    if (/签名验证失败|signature/i.test(scriptRes.text)) {
      throw new Error('签名验证失败，请重新从官网复制面板链接')
    }
    throw new Error('未在脚本中解析到只读信息接口')
  }
  setInfoUrl(infoUrl)
  return fetchInfo(infoUrl)
}

function tryDirectPayload(res: ResponsePayload): SntpData | null {
  if (res.userinfo) {
    const fromHeader = parseUserinfoToSntpData(res.userinfo, {
      planName: res.planName,
      disposition: res.disposition,
    })
    if (fromHeader) return fromHeader
  }
  try {
    return parseSntpPayload(res.text)
  } catch {
    // 非 SNTP JSON
  }
  if (res.text.length > 0 && res.text.length < 1000) {
    const fromBody = parseUserinfoToSntpData(res.text, {
      planName: res.planName,
      disposition: res.disposition,
    })
    if (fromBody) return fromBody
  }
  return null
}

async function resolveAndFetchFromEntry(entryUrl: string): Promise<SntpData> {
  if (/([?&])flag=surge_panel_info(&|$)/i.test(entryUrl)) {
    const res = await fetchResponse(entryUrl, { Accept: 'application/json' })
    const fromDirect = tryDirectPayload(res)
    if (fromDirect) return fromDirect
    throw new Error(diagnoseUnrecognizedBody(res.text))
  }

  if (/([?&])flag=surge_panel_script(&|$)/i.test(entryUrl)) {
    return fetchFromScript(entryUrl)
  }

  if (/([?&])flag=surge_panel(&|$)/i.test(entryUrl)) {
    const modRes = await fetchResponse(entryUrl, { 'User-Agent': SURGE_UA })
    const scriptUrl = extractScriptUrlFromModule(modRes.text)
    if (scriptUrl) {
      return fetchFromScript(scriptUrl)
    }
    const direct = tryDirectPayload(modRes)
    if (direct) return direct
    const infoUrl = extractInfoUrlFromScript(modRes.text)
    if (infoUrl) {
      setInfoUrl(infoUrl)
      return fetchInfo(infoUrl)
    }
    throw new Error(diagnoseUnrecognizedBody(modRes.text))
  }

  // 普通机场订阅链接或其他面板链接：先用 Range 取 1 字节快速读 Subscription-Userinfo 头
  let res = await fetchResponse(entryUrl, { 'User-Agent': STASH_UA, Range: 'bytes=0-0' })
  if (res.userinfo) {
    const fromHeader = parseUserinfoToSntpData(res.userinfo, {
      planName: res.planName,
      disposition: res.disposition,
    })
    if (fromHeader) return fromHeader
  }

  // 若服务端返回 206 部分内容但无流量头，则不带 Range 拉取正文以识别 JSON / .sgmodule / .js
  if (res.status === 206) {
    res = await fetchResponse(entryUrl, { 'User-Agent': SURGE_UA })
  }

  const direct = tryDirectPayload(res)
  if (direct) return direct

  const scriptUrl = extractScriptUrlFromModule(res.text)
  if (scriptUrl) {
    return fetchFromScript(scriptUrl)
  }

  const infoUrl = extractInfoUrlFromScript(res.text)
  if (infoUrl) {
    setInfoUrl(infoUrl)
    return fetchInfo(infoUrl)
  }

  throw new Error(diagnoseUnrecognizedBody(res.text))
}

function safeErrorMessage(err: unknown): string {
  if (err instanceof HttpStatusError) return err.message
  if (err instanceof Error) {
    const msg = err.message
    // 绝不向外暴露任何 URL、token、sign 或 nonce
    if (/https?:\/\/|token=|sign=|nonce=/i.test(msg)) {
      return '暂时无法读取订阅信息，请稍后重试'
    }
    return msg
  }
  return '暂时无法读取订阅信息，请稍后重试'
}

export async function loadSubscription(force = false): Promise<SntpSnapshot> {
  const entryUrl = getEntryUrl()
  if (!/^https?:\/\//i.test(entryUrl)) {
    return { fetchedAt: 0, error: '未配置面板链接', stale: false }
  }

  const settings = getSettings()
  const cached = getSnapshot()
  if (!force && isSnapshotFresh(cached, settings.refreshMinutes) && cached?.data) {
    return cached
  }

  const isDirectInfo = /([?&])flag=surge_panel_info(&|$)/i.test(entryUrl)
  const cachedInfoUrl = isDirectInfo ? entryUrl : getInfoUrl()

  try {
    let data: SntpData
    if (cachedInfoUrl) {
      try {
        data = await fetchInfo(cachedInfoUrl)
      } catch (err) {
        // 429 限流或直连 JSON 入口时不回源重试，避免加剧限流
        if (isDirectInfo || (err instanceof HttpStatusError && err.status === 429)) {
          throw err
        }
        // 签名可能过期，清除旧 infoUrl 后回源重新换取一次
        clearInfoUrl()
        data = await resolveAndFetchFromEntry(entryUrl)
      }
    } else {
      data = await resolveAndFetchFromEntry(entryUrl)
    }

    const next: SntpSnapshot = {
      data,
      fetchedAt: Date.now(),
      stale: false,
    }
    saveSnapshot(next)
    return next
  } catch (err) {
    const message = safeErrorMessage(err)
    const fallback: SntpSnapshot = {
      data: cached?.data,
      fetchedAt: cached?.fetchedAt || Date.now(),
      error: message,
      stale: Boolean(cached?.data),
    }
    if (cached?.data) {
      saveSnapshot(fallback)
    }
    return fallback
  }
}

export function formatBytes(value: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB']
  let amount = Math.max(0, Number(value) || 0)
  let index = 0
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024
    index++
  }
  return `${amount.toFixed(index === 0 ? 0 : 2)} ${units[index]}`
}

export function formatBytesCompact(value: number): string {
  const units = ['B', 'K', 'M', 'G', 'T', 'P']
  let amount = Math.max(0, Number(value) || 0)
  let index = 0
  while (amount >= 1024 && index < units.length - 1) {
    amount /= 1024
    index++
  }
  if (index === 0) return `${Math.round(amount)}B`
  const digits = amount >= 100 ? 0 : amount >= 10 ? 1 : 2
  return `${amount.toFixed(digits)}${units[index]}`
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

export function formatDateTime(unixSec: number): string {
  const d = new Date(unixSec * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function formatShortDate(unixSec: number): string {
  const d = new Date(unixSec * 1000)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function formatClock(ms: number): string {
  if (!ms) return '--:--'
  const d = new Date(ms)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function statusLabel(status: SubStatus): string {
  if (status === 'expired') return '已到期'
  if (status === 'exhausted') return '流量已用尽'
  return '正常'
}

export function sampleSntpData(): SntpData {
  const G = 1024 ** 3
  const nowSec = Math.floor(Date.now() / 1000)
  return {
    title: DEFAULT_TITLE,
    icon: DEFAULT_ICON,
    color: DEFAULT_COLOR,
    display_fields: [...ALL_DISPLAY_FIELDS],
    plan_name: '标准流量套餐（示例）',
    upload: Math.round(8.4 * G),
    download: Math.round(64.1 * G),
    used: Math.round(72.5 * G),
    total: 200 * G,
    remaining: Math.round(127.5 * G),
    expired_at: nowSec + 24 * 86400,
    remaining_days: 24,
    status: 'active',
    updated_at: nowSec - 120,
    pending_available: true,
  }
}
