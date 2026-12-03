import { STRINGS, Strings, Lang } from './strings'

declare const Device: {
  preferredLanguages?: string[]
  systemLanguageTag?: string
  systemLanguageCode?: string
} | undefined

export type { Strings, Lang }
export type LangPref = 'auto' | Lang

export const LANG_OPTIONS: { value: LangPref; labelKey: keyof Strings }[] = [
  { value: 'auto', labelKey: 'langAuto' },
  { value: 'zh-Hans', labelKey: 'langZhHans' },
  { value: 'zh-Hant', labelKey: 'langZhHant' },
  { value: 'ja', labelKey: 'langJa' },
  { value: 'en', labelKey: 'langEn' },
]

export function isLang(value: unknown): value is Lang {
  return value === 'zh-Hans' || value === 'zh-Hant' || value === 'ja' || value === 'en'
}

// Resolve a BCP-47 tag (e.g. zh-Hant-TW, ja-JP, en-US) to one of the four supported languages.
export function tagToLang(tag: string): Lang | null {
  const value = tag.trim().toLowerCase().replace(/_/g, '-')
  if (!value) return null
  if (value.startsWith('zh')) {
    if (/(^|-)hant($|-)/.test(value) || /(^|-)tw($|-)/.test(value) || /(^|-)hk($|-)/.test(value) || /(^|-)mo($|-)/.test(value)) return 'zh-Hant'
    return 'zh-Hans'
  }
  if (value.startsWith('ja')) return 'ja'
  if (value.startsWith('en')) return 'en'
  return null
}

export function detectLang(): Lang {
  try {
    const device = typeof Device !== 'undefined' ? Device : null
    const tags: string[] = Array.isArray(device?.preferredLanguages) ? device.preferredLanguages : []
    for (const tag of tags) {
      const lang = tagToLang(tag)
      if (lang) return lang
    }
    const system = device?.systemLanguageTag || device?.systemLanguageCode || ''
    return tagToLang(system) || 'zh-Hans'
  } catch {
    return 'zh-Hans'
  }
}

export function resolveLang(pref?: string | null): Lang {
  return isLang(pref) ? pref : detectLang()
}

let current: Lang | null = null

export function setLang(lang: Lang): void { current = lang }
export function getLang(): Lang {
  if (!current) current = detectLang()
  return current
}

export function t(key: keyof Strings, vars?: Record<string, string | number>): string {
  const dict = STRINGS[getLang()] || STRINGS['zh-Hans']
  let text: string = dict[key] || STRINGS['zh-Hans'][key] || String(key)
  if (vars) {
    for (const name of Object.keys(vars)) {
      text = text.split(`{${name}}`).join(String(vars[name]))
    }
  }
  return text
}
