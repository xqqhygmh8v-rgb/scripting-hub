// Pure, Node-testable helpers for Profile, Data Management, Skills, and About
// matching Flutter Yours:
// - lib/redesign/pages/profile/profile_page.dart
// - lib/redesign/pages/profile/profile_page/profile_cards.dart
// - lib/redesign/pages/profile/skills_page.dart

import { t, type AppLocale } from "../l10n/index"

export const APP_VERSION = "1.0.2"
export const OFFICIAL_WEBSITE_URL = "https://yours-app.uk"
export const PRIVACY_POLICY_URL = "https://yours-app.uk/privacy-policy.html"
export const GITHUB_REPO_URL = "https://github.com/Maqiaogongmin/yours-app"
export const SKILLS_REPO_URL = "https://github.com/Maqiaogongmin/YoursVault/tree/main/skills"

const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function toDate(value: string | number | null | undefined): Date | null {
  if (value == null || value === "") return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Matches Flutter profile_page.dart:282-298 — hidden when days <= 0 or no firstDay. */
export function formatProfileSinceText(
  firstWorkoutDayKey: string | null,
  days: number,
  locale: AppLocale
): string | null {
  if (!firstWorkoutDayKey || days <= 0) return null
  const parts = firstWorkoutDayKey.trim().split("-")
  if (parts.length !== 3) return null
  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  if (locale === "zh" || locale === "ja") {
    return t(locale, "profileSinceDate", {
      date: `${year}.${pad2(month)}.${pad2(day)}`,
    })
  }
  return t(locale, "profileSinceDate", {
    date: `${EN_MONTHS[month - 1]} ${day}, ${year}`,
  })
}

/** Formats as `MM-DD HH:mm` (matching Flutter `_dataManagementDateText`). */
export function formatDataManagementDate(value: string | number | null | undefined): string {
  const d = toDate(value)
  if (!d) return ""
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** Formats as `HH:mm` (matching Flutter `_dataManagementHmText`). */
export function formatDataManagementHm(value: string | number | null | undefined): string {
  const d = toDate(value)
  if (!d) return ""
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** Formats as `MM-DD` (matching Flutter `YoursSkillsPage._formatMonthDay`). */
export function formatMonthDay(value: string | number | null | undefined): string {
  const d = toDate(value)
  if (!d) return ""
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** Matches Flutter `_shortBackupTrailing` in profile_page.dart:332-343. */
export function formatShortBackupTrailing(
  iso: string | null | undefined,
  nowDate: Date,
  locale: AppLocale
): string | null {
  const d = toDate(iso)
  if (!d) return null
  const sameDay =
    d.getFullYear() === nowDate.getFullYear() &&
    d.getMonth() === nowDate.getMonth() &&
    d.getDate() === nowDate.getDate()
  const formatted = sameDay
    ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
    : `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  return t(locale, "profileBackedUpAt", { time: formatted })
}

/** Matches Flutter `skills_page.dart:123-131` prompt assembly. */
export function buildSkillsFullPrompt(userText: string, locale: AppLocale): string {
  const trimmed = userText.trim().replace(/[。.]+$/, "")
  const prefix = t(locale, "skillsPromptPrefix")
  const middle = t(locale, "skillsPromptMiddle")
  const end = t(locale, "skillsPromptEnd")
  if (!trimmed) {
    return `${prefix}$yours-agent${middle}`
  }
  return `${prefix}$yours-agent${middle}${trimmed}${end}`
}

/** Extracts display hostname from a URL string (matching `about_sheet.dart:_hostLabel`). */
export function urlHostLabel(url: string): string | null {
  const match = url.trim().match(/^https?:\/\/([^/?#]+)/i)
  return match && match[1] ? match[1] : null
}
