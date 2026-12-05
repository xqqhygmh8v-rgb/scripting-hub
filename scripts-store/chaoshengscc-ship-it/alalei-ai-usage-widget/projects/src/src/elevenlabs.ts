// ElevenLabs 用量（官方 API）
// GET https://api.elevenlabs.io/v1/user/subscription
// 鉴权：请求头 xi-api-key: <API Key>
// 响应关键字段：character_count（本周期已用字符）、character_limit（周期上限）、
// next_character_count_reset_unix（下次重置，epoch 秒）、tier（套餐名）
import { fetch } from 'scripting'
import { clampPct, fmtInt, fmtResetAtLabel } from './util'
import type { ProviderData } from './config'

export type ElevenlabsResult =
  | { ok: true; data: ProviderData }
  | { ok: false; reason: 'no-key' | 'expired' | 'network' | 'bad-response'; error: string }

export async function fetchElevenlabsData(apiKey: string): Promise<ElevenlabsResult> {
  const key = apiKey.trim()
  if (!key) return { ok: false, reason: 'no-key', error: '尚未填写 API Key' }
  try {
    const resp = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
      method: 'GET',
      headers: { 'xi-api-key': key },
    })
    if (resp.status === 401 || resp.status === 403)
      return { ok: false, reason: 'expired', error: `Key 被拒（HTTP ${resp.status}），可能已失效` }
    if (!resp.ok)
      return { ok: false, reason: 'network', error: `请求失败（HTTP ${resp.status}）` }
    const body = await resp.json()
    const used = Number(body?.character_count)
    const limit = Number(body?.character_limit)
    if (!isFinite(used) || !isFinite(limit))
      return { ok: false, reason: 'bad-response', error: '响应里没有字符用量数据（接口可能已变更）' }

    const remaining = Math.max(0, limit - used)
    const pct = limit > 0 ? clampPct((remaining / limit) * 100) : null
    const resetUnix = Number(body?.next_character_count_reset_unix ?? 0)
    const tier = typeof body?.tier === 'string' ? body.tier : ''

    return {
      ok: true,
      data: {
        primaryLabel: pct !== null ? `字符剩余 ${pct}%` : `字符剩余 ${fmtInt(remaining)}`,
        percentRemaining: pct,
        resetLabel: resetUnix > 0 ? fmtResetAtLabel(resetUnix * 1000) : '',
        detailLabel:
          `已用 ${fmtInt(used)} / ${fmtInt(limit)} 字符` + (tier ? ` · ${tier}` : ''),
      },
    }
  } catch (e: any) {
    return { ok: false, reason: 'network', error: `网络错误：${e?.message ?? e}` }
  }
}
