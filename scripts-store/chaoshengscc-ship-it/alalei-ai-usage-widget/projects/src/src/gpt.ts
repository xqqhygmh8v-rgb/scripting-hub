// ChatGPT / Codex 用量（ChatGPT 官方客户端同款内部接口，未公开、无稳定性承诺）
// GET https://chatgpt.com/backend-api/wham/usage
// GET https://chatgpt.com/backend-api/wham/rate-limit-reset-credits
// 鉴权：Authorization: Bearer <ChatGPT 登录 access token> + ChatGPT-Account-Id
// 注意：不认 OpenAI API Key（sk-），那是另一套计费体系。
// 取数逻辑沿用已实机验证的 GPTUsage 组件，未改动。
import { fetch } from 'scripting'
import {
  classifyWindows,
  remainingPercent,
  resetInLabel,
  resetAtLabel,
  shortDateLabel,
  accountIdFromToken,
  extractToken,
} from './util'
import type { ProviderData } from './config'

export type GptResult =
  | { ok: true; data: ProviderData }
  | { ok: false; reason: 'no-token' | 'expired' | 'network' | 'bad-response'; error: string }

function headers(token: string, accountId: string): Record<string, string> {
  const h: Record<string, string> = {
    Authorization: `Bearer ${token.trim()}`,
    'User-Agent':
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
    originator: 'Codex Desktop',
  }
  const id = accountId.trim() || accountIdFromToken(token) || ''
  if (id) h['ChatGPT-Account-Id'] = id
  return h
}

/** 读取错误响应体摘要（只含服务器错误文案，不含 token），截断防刷屏 */
async function errorSnippet(resp: any): Promise<string> {
  try {
    const txt = await resp.text()
    if (!txt) return ''
    return ` 服务器原话：${String(txt).slice(0, 160)}`
  } catch {
    return ''
  }
}

type ResetCredit = { title: string; expiresLabel: string }

/** 完全重置次数（尽力读取，失败返回空数组，不拖垮主流程） */
async function fetchResetCredits(token: string, accountId: string): Promise<ResetCredit[]> {
  try {
    const resp = await fetch('https://chatgpt.com/backend-api/wham/rate-limit-reset-credits', {
      method: 'GET',
      headers: headers(token, accountId),
    })
    if (!resp.ok) return []
    const body = await resp.json()
    const list: any[] = Array.isArray(body)
      ? body
      : body?.credits ?? body?.items ?? body?.data ?? body?.rate_limit_reset_credits ?? []
    if (!Array.isArray(list)) return []
    return list.map((c: any) => ({
      title: String(c?.title ?? c?.name ?? '完全重置'),
      expiresLabel: shortDateLabel(
        c?.expires_at ?? c?.expiry ?? c?.expiresAt ?? c?.valid_until ?? c?.expire_at,
      ),
    }))
  } catch {
    return []
  }
}

export async function fetchGptData(token: string, accountId: string): Promise<GptResult> {
  const t = extractToken(token)
  if (!t) return { ok: false, reason: 'no-token', error: '尚未填写 token' }
  if (!t.includes('.'))
    return { ok: false, reason: 'bad-response', error: 'token 格式不对（应是一长串以 eyJ 开头的字符）' }
  try {
    const resp = await fetch('https://chatgpt.com/backend-api/wham/usage', {
      method: 'GET',
      headers: headers(t, accountId),
    })
    if (resp.status === 401 || resp.status === 403)
      return {
        ok: false,
        reason: 'expired',
        error: `token 被拒（HTTP ${resp.status}）。${await errorSnippet(resp)}`,
      }
    if (!resp.ok)
      return {
        ok: false,
        reason: 'network',
        error: `请求失败（HTTP ${resp.status}）。${await errorSnippet(resp)}`,
      }
    const body = await resp.json()
    if (!body?.rate_limit)
      return { ok: false, reason: 'bad-response', error: '响应里没有 rate_limit 数据（接口可能已变更）' }

    const windows = classifyWindows(body.rate_limit)
    const creditsBalance =
      body?.credits?.balance !== undefined && body?.credits?.balance !== null
        ? String(body.credits.balance)
        : null
    const planType = typeof body.plan_type === 'string' ? body.plan_type : ''

    const resets = await fetchResetCredits(t, accountId)

    const fiveRemain = remainingPercent(windows.fiveHour)
    const weekRemain = remainingPercent(windows.weekly)

    // 主指标：接口实际返回哪个窗就显示哪个窗，不写死两窗
    const parts: string[] = []
    if (fiveRemain !== null) parts.push(`5h 剩 ${fiveRemain}%`)
    if (weekRemain !== null) parts.push(`周 剩 ${weekRemain}%`)
    const primaryLabel = parts.length > 0 ? parts.join(' · ') : '暂无数据'

    // v1.2 卡片版式（GPT 基线定版）：主数字/进度条跟 5h 窗（主=5h 剩余、辅助=周剩余），
    // 无 5h 窗时跟周窗；重置文案优先取周窗（特大号辅助行拼「周剩余 99% · 周五 09:25 重置」用），
    // 只有 5h 窗时取 5h 倒计时。取数与窗口分类逻辑未动，只改呈现字段的取值口径。
    let percentRemaining: number | null = null
    let resetLabel = ''
    if (weekRemain !== null) resetLabel = windows.weekly ? resetAtLabel(windows.weekly) : ''
    if (fiveRemain !== null) {
      percentRemaining = fiveRemain
      if (weekRemain === null) resetLabel = windows.fiveHour ? resetInLabel(windows.fiveHour) : ''
    } else if (weekRemain !== null) {
      percentRemaining = weekRemain
    }

    const detailParts: string[] = []
    if (planType) detailParts.push(`Codex · ${planType}`)
    else detailParts.push('Codex')
    detailParts.push(`完全重置 ×${resets.length}`)
    if (resets.length > 0 && resets[0].expiresLabel)
      detailParts.push(`最近 ${resets[0].expiresLabel} 到期`)
    if (creditsBalance !== null) detailParts.push(`剩余额度 ${creditsBalance}`)

    return {
      ok: true,
      data: {
        primaryLabel,
        percentRemaining,
        resetLabel,
        detailLabel: detailParts.join(' · '),
      },
    }
  } catch (e: any) {
    return { ok: false, reason: 'network', error: `网络错误：${e?.message ?? e}` }
  }
}
