// DeepSeek 余额（官方 API）
// GET https://api.deepseek.com/user/balance
// 鉴权：Authorization: Bearer <API Key>
// 响应：{ is_available, balance_infos: [{ currency, total_balance, granted_balance, topped_up_balance }] }
// total_balance = granted_balance（赠送）+ topped_up_balance（充值）；接口不提供「已用」数，只按实际字段展示拆分。
import { fetch } from 'scripting'
import { fmtMoney, currencySymbol } from './util'
import type { ProviderData } from './config'

export type DeepseekResult =
  | { ok: true; data: ProviderData }
  | { ok: false; reason: 'no-key' | 'expired' | 'network' | 'bad-response'; error: string }

export async function fetchDeepseekData(apiKey: string): Promise<DeepseekResult> {
  const key = apiKey.trim()
  if (!key) return { ok: false, reason: 'no-key', error: '尚未填写 API Key' }
  if (!key.startsWith('sk-'))
    return { ok: false, reason: 'bad-response', error: 'API Key 应以 sk- 开头' }
  try {
    const resp = await fetch('https://api.deepseek.com/user/balance', {
      method: 'GET',
      headers: { Authorization: `Bearer ${key}` },
    })
    if (resp.status === 401 || resp.status === 403)
      return { ok: false, reason: 'expired', error: `Key 被拒（HTTP ${resp.status}），可能已失效` }
    if (!resp.ok)
      return { ok: false, reason: 'network', error: `请求失败（HTTP ${resp.status}）` }
    const body = await resp.json()
    if (body?.is_available === false)
      return { ok: false, reason: 'bad-response', error: '账户当前不可用（接口返回 is_available=false）' }
    const info = Array.isArray(body?.balance_infos) ? body.balance_infos[0] : null
    if (!info || info.total_balance === undefined || info.total_balance === null)
      return { ok: false, reason: 'bad-response', error: '响应里没有余额数据（接口可能已变更）' }

    const total = Number(info.total_balance)
    const granted = Number(info.granted_balance ?? 0)
    const toppedUp = Number(info.topped_up_balance ?? 0)
    if (!isFinite(total))
      return { ok: false, reason: 'bad-response', error: '余额字段不是数字（接口可能已变更）' }
    const sym = currencySymbol(typeof info.currency === 'string' ? info.currency : undefined)

    return {
      ok: true,
      data: {
        primaryLabel: `${sym}${fmtMoney(total)}`,
        percentRemaining: null, // 余额类没有总额百分比概念，不画进度条
        resetLabel: '',
        detailLabel: `充值 ${sym}${fmtMoney(toppedUp)} · 赠送 ${sym}${fmtMoney(granted)}`,
      },
    }
  } catch (e: any) {
    return { ok: false, reason: 'network', error: `网络错误：${e?.message ?? e}` }
  }
}
