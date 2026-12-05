// ChatGPT / Codex 用量接口（ChatGPT 官方客户端同款内部接口，未公开、无稳定性承诺）
// GET https://chatgpt.com/backend-api/wham/usage
// GET https://chatgpt.com/backend-api/wham/rate-limit-reset-credits
// 鉴权：Authorization: Bearer <ChatGPT 登录 access token> + ChatGPT-Account-Id
// 注意：不认 OpenAI API Key（sk-），那是另一套计费体系。
import { fetch } from 'scripting'
import { classifyWindows, shortDateLabel, accountIdFromToken, extractToken, ClassifiedWindows } from './util'
import type { ResetCredit, UsageCache } from './config'

export type UsageResult =
  | { ok: true; cache: UsageCache }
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

export async function fetchUsage(token: string, accountId: string): Promise<UsageResult> {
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

    const windows: ClassifiedWindows = classifyWindows(body.rate_limit)
    const creditsBalance =
      body?.credits?.balance !== undefined && body?.credits?.balance !== null
        ? String(body.credits.balance)
        : null

    const resets = await fetchResetCredits(t, accountId)

    return {
      ok: true,
      cache: {
        planType: typeof body.plan_type === 'string' ? body.plan_type : '',
        windows,
        creditsBalance,
        resets,
        updatedAt: Date.now(),
      },
    }
  } catch (e: any) {
    return { ok: false, reason: 'network', error: `网络错误：${e?.message ?? e}` }
  }
}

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
