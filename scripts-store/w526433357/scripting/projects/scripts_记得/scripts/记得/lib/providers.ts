import type { AIProviderConfig, AIProviderId, Settings } from './types'

// models.dev-style provider IDs and metadata; use Chat Completions for all providers.
export const providers: Record<AIProviderId, { name: string; api: string; model: string }> = {
  deepseek: { name: 'DeepSeek', api: 'https://api.deepseek.com', model: 'deepseek-flash' },
  openai: { name: 'OpenAI', api: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' },
  google: { name: 'Gemini', api: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.5-flash' },
  'alibaba-cn': { name: '通义千问', api: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen3-vl-plus' },
  'moonshotai-cn': { name: 'Kimi', api: 'https://api.moonshot.cn/v1', model: 'kimi-k2.6' },
  openrouter: { name: 'OpenRouter', api: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash-lite' },
  custom: { name: '自定义', api: '', model: '' },
}
export const providerIds = Object.keys(providers) as AIProviderId[]

export function selectedProvider(settings: Settings): AIProviderId {
  return providerIds.find(id => id === settings.aiProvider) ?? 'deepseek'
}

export function providerConfig(settings: Settings, id: AIProviderId): Required<AIProviderConfig> {
  const saved = id === 'deepseek' ? settings : settings.aiProviders?.[id]
  return {
    apiKey: saved?.apiKey ?? '',
    model: saved?.model ?? '',
    api: id === 'custom' ? settings.aiProviders?.custom?.api ?? '' : '',
  }
}

export function updateProviderConfig(settings: Settings, id: AIProviderId, config: AIProviderConfig): void {
  const apiKey = config.apiKey?.trim() ?? ''
  const model = config.model?.trim() ?? ''
  if (id === 'deepseek') {
    settings.apiKey = apiKey
    settings.model = model
  } else {
    settings.aiProviders = { ...settings.aiProviders, [id]: { apiKey, model, ...(id === 'custom' ? { api: config.api?.trim() ?? '' } : {}) } }
  }
}

export function chatEndpoint(api: string): string {
  const base = api.trim().replace(/\/+$/, '')
  // Require an unambiguous HTTPS authority, with no userinfo, query, or fragment.
  const match = /^https:\/\/((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.?|\[[0-9a-f:.]+\])(?::([0-9]{1,5}))?(?:\/[a-z0-9._~!$&'()*+,;=:@%/-]*)?$/i.exec(base)
  if (!match || (match[2] && (+match[2] < 1 || +match[2] > 65535))) return ''
  return base.endsWith('/chat/completions') ? base : `${base}/chat/completions`
}

export function editProviderConfig(previous: Required<AIProviderConfig>, patch: AIProviderConfig): Required<AIProviderConfig> {
  const next = { ...previous, ...patch }
  const comparable = (api: string) => chatEndpoint(api) || api.trim()
  if (comparable(previous.api) !== comparable(next.api)) next.apiKey = ''
  return next
}

export function chatConfig(settings: Settings, deepSeekFallback: () => string) {
  const id = selectedProvider(settings)
  const provider = providers[id]
  const config = providerConfig(settings, id)
  return {
    id, name: provider.name,
    endpoint: chatEndpoint(id === 'custom' ? config.api : provider.api),
    model: config.model.trim() || provider.model,
    apiKey: config.apiKey.trim() || (id === 'deepseek' ? deepSeekFallback().trim() : ''),
  }
}

export function chatOptions(id: AIProviderId, model: string) {
  const json = { response_format: { type: 'json_object' } }
  if (id === 'deepseek') return { ...json, thinking: { type: 'disabled' }, temperature: 0.2, max_tokens: 900 }
  if (id === 'openai') return { ...json, max_completion_tokens: 4096 }
  if (id === 'google') return { ...json, max_tokens: 4096 }
  if (id === 'moonshotai-cn' && /^kimi-k2\.[56](?:$|-)/.test(model)) return { thinking: { type: 'disabled' }, max_tokens: 4096 }
  // Compatible gateways and arbitrary models may not implement JSON mode.
  return { max_tokens: 4096 }
}
