// Localization helper supporting system | zh | en | ja and placeholder substitution.

import { L10N_MESSAGES, type AppLocale, type LocaleSetting } from "./messages"

export type { AppLocale, LocaleSetting }
export { L10N_MESSAGES }

export function resolveLocale(setting: LocaleSetting, systemLang?: string): AppLocale {
  if (setting === "zh" || setting === "en" || setting === "ja") return setting
  const lang = (systemLang ?? "zh").toLowerCase()
  if (lang.startsWith("ja")) return "ja"
  if (lang.startsWith("en")) return "en"
  return "zh"
}

export function t(
  locale: AppLocale,
  key: string,
  params?: Record<string, string | number>
): string {
  const template =
    L10N_MESSAGES[locale]?.[key] ??
    L10N_MESSAGES.zh[key] ??
    L10N_MESSAGES.en[key] ??
    key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name) => {
    const val = params[name]
    return val === undefined ? match : String(val)
  })
}

export function localeLabel(locale: LocaleSetting): string {
  switch (locale) {
    case "system":
      return "跟随系统"
    case "zh":
      return "简体中文"
    case "en":
      return "English"
    case "ja":
      return "日本語"
  }
}

export function uiText(locale: AppLocale, zh: string, en: string, ja: string): string {
  if (locale === "en") return en
  if (locale === "ja") return ja
  return zh
}

export function moodLabel(
  mood: "great" | "good" | "meh" | "tired" | "sore",
  locale: AppLocale
): string {
  return t(locale, "mood" + mood[0].toUpperCase() + mood.slice(1))
}
