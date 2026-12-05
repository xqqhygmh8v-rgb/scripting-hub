// Antigravity / Gemini 额度（Google Cloud Code 内部接口，链路已于 2026-12-05 实测打通）
// 1) POST https://oauth2.googleapis.com/token —— refresh token 换 access token（1 小时有效，组件每次刷新现换，用户无感）
// 2) POST https://daily-cloudcode-pa.googleapis.com/v1internal:loadCodeAssist —— 取 cloudaicompanionProject
// 3) POST https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary —— 取各组额度桶
// client id/secret 是 Antigravity 官方客户端的公开常量（agy 二进制与多个开源项目中公开发布），不是任何个人凭证。
// 用户的个人凭证只有 refresh token 一样：只存本机、只发往 googleapis.com。
import { fetch } from 'scripting'
import { clampPct, countdownLabel, fmtResetAtLabel, extractRefreshToken } from './util'
import type { ProviderData } from './config'

const CLIENT_ID = '1[REDACTED_SECRET]'
const CLIENT_SECRET = '[REDACTED_SECRET]'
const USER_AGENT = 'antigravity/cli/1.0.9 windows/amd64'
const API_BASE = 'https://daily-cloudcode-pa.googleapis.com/v1internal'

export type AntigravityResult =
  | { ok: true; data: ProviderData }
  | { ok: false; reason: 'no-token' | 'expired' | 'network' | 'bad-response'; error: string }

type StepFail = { ok: false; reason: 'expired' | 'network' | 'bad-response'; error: string }
type TokenStep = { ok: true; accessToken: string } | StepFail
type ProjectStep = { ok: true; project: string } | StepFail

function fail(reason: StepFail['reason'], error: string): StepFail {
  return { ok: false, reason, error }
}

async function refreshAccessToken(refreshToken: string): Promise<TokenStep> {
  const body =
    `client_id=${encodeURIComponent(CLIENT_ID)}` +
    `&client_secret=${encodeURIComponent(CLIENT_SECRET)}` +
    `&refresh_token=${encodeURIComponent(refreshToken)}` +
    `&grant_type=refresh_token`
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (resp.status === 400 || resp.status === 401 || resp.status === 403)
    return fail('expired', `refresh token 被拒（HTTP ${resp.status}），可能已被回收，请重新粘贴`)
  if (!resp.ok) return fail('network', `换 token 失败（HTTP ${resp.status}）`)
  const j = await resp.json()
  if (!j?.access_token) return fail('bad-response', '换 token 响应里没有 access_token')
  return { ok: true, accessToken: String(j.access_token) }
}

async function loadProject(accessToken: string): Promise<ProjectStep> {
  const resp = await fetch(`${API_BASE}:loadCodeAssist`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({ metadata: { ideType: 'ANTIGRAVITY' } }),
  })
  if (resp.status === 401 || resp.status === 403)
    return fail('expired', `loadCodeAssist 被拒（HTTP ${resp.status}）`)
  if (!resp.ok) return fail('network', `loadCodeAssist 失败（HTTP ${resp.status}）`)
  const j = await resp.json()
  const p = j?.cloudaicompanionProject
  const project = typeof p === 'string' ? p : typeof p?.id === 'string' ? p.id : ''
  if (!project) return fail('bad-response', 'loadCodeAssist 响应里没有 cloudaicompanionProject')
  return { ok: true, project }
}

type Bucket = {
  key: string
  label: string
  isFiveHour: boolean
  pct: number
  resetMs: number
}

function bucketLabel(b: any): { label: string; isFiveHour: boolean } {
  const id = String(b?.bucketId ?? '')
  const name = String(b?.displayName ?? '')
  const probe = `${id} ${name}`.toLowerCase()
  if (probe.includes('5h') || probe.includes('five')) return { label: '5h', isFiveHour: true }
  if (probe.includes('weekly') || probe.includes('week')) return { label: '周', isFiveHour: false }
  return { label: name || id || '额度', isFiveHour: false }
}

function parseBuckets(group: any): Bucket[] {
  const list: any[] = Array.isArray(group?.buckets) ? group.buckets : []
  const out: Bucket[] = []
  for (const b of list) {
    const frac = Number(b?.remainingFraction)
    if (!isFinite(frac)) continue
    const { label, isFiveHour } = bucketLabel(b)
    const resetMs = b?.resetTime ? Date.parse(String(b.resetTime)) : NaN
    out.push({
      key: String(b?.bucketId ?? label),
      label,
      isFiveHour,
      pct: clampPct(frac * 100),
      resetMs: isNaN(resetMs) ? 0 : resetMs,
    })
  }
  return out
}

function shortGroupName(displayName: string): string {
  if (/claude/i.test(displayName) && /gpt/i.test(displayName)) return 'Claude/GPT 组'
  return displayName
}

export async function fetchAntigravityData(refreshTokenInput: string): Promise<AntigravityResult> {
  const refreshToken = extractRefreshToken(refreshTokenInput)
  if (!refreshToken)
    return { ok: false, reason: 'no-token', error: '尚未填写 refresh token' }
  try {
    const t = await refreshAccessToken(refreshToken)
    if (!t.ok) return t
    const p = await loadProject(t.accessToken)
    if (!p.ok) return p

    const resp = await fetch(`${API_BASE}:retrieveUserQuotaSummary`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${t.accessToken}`,
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify({ project: p.project }),
    })
    if (resp.status === 401 || resp.status === 403)
      return fail('expired', `额度接口被拒（HTTP ${resp.status}）`)
    if (!resp.ok) return fail('network', `额度接口失败（HTTP ${resp.status}）`)
    const body = await resp.json()
    const groups: any[] = Array.isArray(body?.groups) ? body.groups : []
    if (groups.length === 0)
      return fail('bad-response', '额度响应里没有 groups（接口可能已变更）')

    // 主行 = Gemini 组（找不到时用第一组）；桶按接口实际返回动态拼，不写死
    const mainGroup =
      groups.find((g) => /gemini/i.test(String(g?.displayName ?? ''))) ?? groups[0]
    const mainBuckets = parseBuckets(mainGroup)
    if (mainBuckets.length === 0)
      return fail('bad-response', 'Gemini 组里没有可用的额度桶')

    const parts = mainBuckets.map((b) => `${b.label} 剩 ${b.pct}%`)
    const tightest = mainBuckets.reduce((a, b) => (b.pct < a.pct ? b : a), mainBuckets[0])
    const resetLabel = tightest.resetMs
      ? tightest.isFiveHour
        ? countdownLabel(tightest.resetMs)
        : fmtResetAtLabel(tightest.resetMs)
      : ''

    // 次要行：其余组各取最紧的桶报一个数（如 Antigravity 内的 Claude/GPT 组）
    const detailParts: string[] = []
    for (const g of groups) {
      if (g === mainGroup) continue
      const bs = parseBuckets(g)
      if (bs.length === 0) continue
      const min = bs.reduce((a, b) => (b.pct < a.pct ? b : a), bs[0])
      detailParts.push(`${shortGroupName(String(g?.displayName ?? '其他组'))} ${min.label} 剩 ${min.pct}%`)
    }

    return {
      ok: true,
      data: {
        primaryLabel: parts.join(' · '),
        percentRemaining: tightest.pct,
        resetLabel,
        detailLabel: detailParts.join(' · '),
      },
    }
  } catch (e: any) {
    return { ok: false, reason: 'network', error: `网络错误：${e?.message ?? e}` }
  }
}
