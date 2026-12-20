// ============================================================
// sourceSettings — 外部 WASM 源 settings.json 与 defaults 存储
// defaults 以 Postcard 编码后的 base64 保存，与 WASM 宿主一致
// ============================================================

import { installedSourceDir } from "../sources/sourcePackage"

export interface SourceSettingItem {
  type: string
  key?: string
  action?: string
  title?: string
  subtitle?: string
  footer?: string
  placeholder?: string
  values?: string[]
  titles?: string[]
  options?: string[]
  defaultValue?: any
  default?: any
  notification?: string
  requires?: string
  requiresFalse?: string
  method?: string
  urlKey?: string
  url?: string
  logoutTitle?: string
  items?: SourceSettingItem[]
  inline?: boolean
  inlineTitle?: boolean
  lineLimit?: number
  secure?: boolean
  refreshes?: string[]
  authToOpen?: boolean
  authToDisable?: boolean
  minimumValue?: number
  maximumValue?: number
  stepValue?: number | null
  external?: boolean
  info?: string
  destructive?: boolean
  confirmTitle?: string
  confirmText?: string
  useEmail?: boolean
  localStorageKeys?: string[]
  clearCookiesOnLogOut?: boolean
  pkce?: boolean
  tokenUrl?: string
  callbackScheme?: string
  icon?: { type: string; name?: string; color?: string; inset?: number; url?: string }
  autocapitalizationType?: number
  keyboardType?: number
  returnKeyType?: number
  autocorrectionDisabled?: boolean
}

export type SettingKind = "string" | "bool" | "int" | "float" | "stringArray"

const DEFAULTS_PREFIX = "aidoku_source_defaults_v1_"

function sourceStorageKey(sourceId: string): string {
  return DEFAULTS_PREFIX + sourceId
}

function encodeBase64(bytes: Uint8Array): string {
  const data = Data.fromUint8Array(bytes)
  return data ? data.toBase64String() : ""
}

function decodeBase64(b64: string): Uint8Array {
  if (!b64) return new Uint8Array(0)
  const data = Data.fromBase64String(b64)
  return (data && data.toUint8Array()) || new Uint8Array(0)
}

function pushVarint(out: number[], n: number): void {
  let v = Math.floor(n)
  if (v < 0) v = 0
  while (v >= 128) {
    out.push((v % 128) | 128)
    v = Math.floor(v / 128)
  }
  out.push(v)
}

function pushZigzag(out: number[], n: number): void {
  const v = Math.trunc(Number(n))
  const u = v >= 0 ? v * 2 : -v * 2 - 1
  pushVarint(out, u)
}

function encodeUtf8(s: string): number[] {
  if (typeof TextEncoder !== "undefined") {
    return Array.from(new TextEncoder().encode(s))
  }
  const data = Data.fromRawString(s, "utf-8")
  if (!data) return []
  const arr = data.toUint8Array()
  return arr ? Array.from(arr) : []
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder("utf-8").decode(bytes)
  }
  const data = Data.fromUint8Array(bytes)
  if (!data) return ""
  return data.toDecodedString("utf8")
}

export function encodePostcardString(s: string): string {
  const out: number[] = []
  const bytes = encodeUtf8(s)
  pushVarint(out, bytes.length)
  for (const b of bytes) out.push(b)
  return encodeBase64(new Uint8Array(out))
}

export function encodePostcardBool(v: boolean): string {
  return encodeBase64(new Uint8Array([v ? 1 : 0]))
}

export function encodePostcardInt(n: number): string {
  const out: number[] = []
  pushZigzag(out, n)
  return encodeBase64(new Uint8Array(out))
}

export function encodePostcardFloat(n: number): string {
  const buf = new ArrayBuffer(4)
  new DataView(buf).setFloat32(0, Number(n), true)
  return encodeBase64(new Uint8Array(buf))
}

export function encodePostcardStringArray(arr: string[]): string {
  const out: number[] = []
  pushVarint(out, arr.length)
  for (const item of arr) {
    const bytes = encodeUtf8(String(item))
    pushVarint(out, bytes.length)
    for (const b of bytes) out.push(b)
  }
  return encodeBase64(new Uint8Array(out))
}

function readVarint(bytes: Uint8Array, state: { i: number }): number {
  let result = 0
  let shift = 1
  while (state.i < bytes.length) {
    const b = bytes[state.i++]
    result += (b & 127) * shift
    if ((b & 128) === 0) break
    shift *= 128
  }
  return result
}

export function decodePostcardString(base64: string): string {
  const bytes = decodeBase64(base64)
  const state = { i: 0 }
  const len = readVarint(bytes, state)
  return decodeUtf8(bytes.subarray(state.i, state.i + len))
}

export function decodePostcardBool(base64: string): boolean {
  const bytes = decodeBase64(base64)
  return bytes.length > 0 && bytes[0] !== 0
}

export function decodePostcardInt(base64: string): number {
  const bytes = decodeBase64(base64)
  const state = { i: 0 }
  const u = readVarint(bytes, state)
  return Math.floor(u / 2) * (u % 2 === 0 ? 1 : -1) - (u % 2 === 1 ? 1 : 0)
}

export function decodePostcardStringArray(base64: string): string[] {
  const bytes = decodeBase64(base64)
  const state = { i: 0 }
  const count = readVarint(bytes, state)
  const out: string[] = []
  for (let n = 0; n < count; n++) {
    const len = readVarint(bytes, state)
    out.push(decodeUtf8(bytes.subarray(state.i, state.i + len)))
    state.i += len
  }
  return out
}

export function settingKindOf(item: SourceSettingItem): SettingKind {
  switch (item.type) {
    case "switch":
    case "toggle":
      return "bool"
    case "stepper":
      return "float"
    case "segment":
      return "int"
    case "editable-list":
    case "multi-select":
    case "multi-single-select":
      return "stringArray"
    default:
      return "string"
  }
}

export function encodeSettingValue(kind: SettingKind, value: any): string {
  switch (kind) {
    case "bool":
      return encodePostcardBool(!!value)
    case "int":
      return encodePostcardInt(Number(value) || 0)
    case "float":
      return encodePostcardFloat(Number(value) || 0)
    case "stringArray":
      return encodePostcardStringArray(Array.isArray(value) ? value.map(String) : [])
    default:
      return encodePostcardString(value == null ? "" : String(value))
  }
}

export function decodeSettingValue(kind: SettingKind, base64: string): any {
  switch (kind) {
    case "bool":
      return decodePostcardBool(base64)
    case "int":
      return decodePostcardInt(base64)
    case "float": {
      const bytes = decodeBase64(base64)
      if (bytes.length < 4) return 0
      return new DataView(bytes.buffer, bytes.byteOffset, 4).getFloat32(0, true)
    }
    case "stringArray":
      return decodePostcardStringArray(base64)
    default:
      return decodePostcardString(base64)
  }
}

export function defaultSettingRaw(item: SourceSettingItem): string | null {
  const kind = settingKindOf(item)
  const rawDefault = item.default !== undefined ? item.default : item.defaultValue
  switch (item.type) {
    case "segment":
      return encodeSettingValue("int", rawDefault != null ? rawDefault : 0)
    case "select":
    case "picker": {
      const values = item.values || []
      const value = rawDefault != null ? rawDefault : values.length > 0 ? values[0] : ""
      return encodeSettingValue("string", value)
    }
    case "switch":
    case "toggle":
      return encodeSettingValue("bool", rawDefault != null ? !!rawDefault : false)
    case "text":
      return encodeSettingValue("string", rawDefault != null ? rawDefault : "")
    case "editable-list":
    case "multi-select":
    case "multi-single-select":
      return encodeSettingValue("stringArray", Array.isArray(rawDefault) ? rawDefault : [])
    case "stepper":
      return encodeSettingValue("float", rawDefault != null ? rawDefault : 0)
    case "login":
    case "button":
    case "link":
    case "page":
      return null
    default:
      if (item.key) return encodeSettingValue(kind, rawDefault != null ? rawDefault : "")
      return null
  }
}

export function readSourceSettingItems(sourceId: string): SourceSettingItem[] {
  try {
    const path = installedSourceDir(sourceId) + "/settings.json"
    if (!FileManager.existsSync(path)) return []
    const raw = FileManager.readAsStringSync(path)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as SourceSettingItem[]
  } catch {
    return []
  }
}

export function hasSourceSettings(sourceId: string): boolean {
  try {
    return FileManager.existsSync(installedSourceDir(sourceId) + "/settings.json")
  } catch {
    return false
  }
}

/** 源配置声明必须登录时才展示登录/设置入口。 */
export function sourceRequiresAuth(sourceId: string): boolean {
  try {
    const path = installedSourceDir(sourceId) + "/source.json"
    if (!FileManager.existsSync(path)) return false
    const raw = FileManager.readAsStringSync(path)
    if (!raw) return false
    const parsed = JSON.parse(raw)
    return !!(parsed && parsed.config && parsed.config.requiresAuth)
  } catch {
    return false
  }
}

export interface SourceMeta {
  id: string
  name: string
  version: number
  languages: string[]
  contentRating: number
  urls: string[]
  config: {
    languageSelectType?: string
    allowsBaseUrlSelect?: boolean
    requiresAuth?: boolean
    [key: string]: any
  }
}

/** 读取源包 source.json 的官方元信息（本地源没有 source.json 时返回 null）。 */
export function readSourceMeta(sourceId: string): SourceMeta | null {
  try {
    const path = installedSourceDir(sourceId) + "/source.json"
    if (!FileManager.existsSync(path)) return null
    const raw = FileManager.readAsStringSync(path)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    const info = parsed && typeof parsed === "object" ? (parsed.info || parsed) : null
    if (!info) return null
    const languages = Array.isArray(info.languages)
      ? info.languages.map(String)
      : info.lang
        ? [String(info.lang)]
        : []
    const urls: string[] = []
    const pushUrl = (u: any) => {
      if (typeof u === "string" && u.trim() && !urls.includes(u.trim())) urls.push(u.trim())
    }
    pushUrl(info.url)
    if (Array.isArray(info.urls)) info.urls.forEach(pushUrl)
    return {
      id: String(info.id || sourceId),
      name: String(info.name || sourceId),
      version: Number(info.version || 1),
      languages,
      contentRating: Number(info.contentRating != null ? info.contentRating : 0),
      urls,
      config: parsed.config && typeof parsed.config === "object" ? parsed.config : {},
    }
  } catch {
    return null
  }
}

const LANGUAGE_NAMES: Record<string, string> = {
  zh: "中文",
  "zh-cn": "简体中文",
  "zh-hans": "简体中文",
  "zh-tw": "繁體中文",
  "zh-hant": "繁體中文",
  "zh-hk": "繁體中文",
  ja: "日本語",
  en: "English",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  ru: "Русский",
  pt: "Português",
  it: "Italiano",
  id: "Bahasa Indonesia",
  th: "ไทย",
  vi: "Tiếng Việt",
  ar: "العربية",
}

export function languageDisplayName(code: string): string {
  const key = code.trim().toLowerCase()
  if (LANGUAGE_NAMES[key]) return LANGUAGE_NAMES[key]
  const base = key.split(/[-_]/)[0]
  if (LANGUAGE_NAMES[base]) return LANGUAGE_NAMES[base]
  try {
    const DisplayNames = (Intl as any)?.DisplayNames
    if (DisplayNames) {
      const name = new DisplayNames(["zh-Hans", "en"], { type: "language" }).of(base)
      if (name) return String(name)
    }
  } catch {
    // ignore
  }
  return code
}

function preferredLanguageCode(): string {
  try {
    const locale = (Intl as any)?.DateTimeFormat?.().resolvedOptions?.().locale
    if (typeof locale === "string" && locale) return locale
  } catch {
    // ignore
  }
  return "zh"
}

function preferredLanguagesIn(languages: string[]): string[] {
  const preferred = preferredLanguageCode().toLowerCase()
  const base = preferred.split(/[-_]/)[0]
  const exact = languages.filter((l) => l.toLowerCase() === preferred)
  if (exact.length > 0) return exact
  return languages.filter((l) => l.toLowerCase().split(/[-_]/)[0] === base)
}

/** 与官方 Source.getExtraSettings 一致：多语言选择与基础地址选择。 */
export function readSourceExtraSettings(sourceId: string): SourceSettingItem[] {
  const meta = readSourceMeta(sourceId)
  if (!meta) return []
  const out: SourceSettingItem[] = []
  if (meta.languages.length > 1) {
    const single = meta.config.languageSelectType === "single"
    const titles = meta.languages.map(languageDisplayName)
    const preferred = preferredLanguagesIn(meta.languages)
    if (single) {
      out.push({
        type: "group",
        title: "语言",
        items: [
          {
            type: "select",
            key: "language",
            title: "语言",
            values: meta.languages,
            titles,
            default: preferred[0] || meta.languages[0],
            notification: "language",
            refreshes: ["content"],
          },
        ],
      })
    } else {
      out.push({
        type: "group",
        title: "语言",
        items: [
          {
            type: "multi-select",
            key: "languages",
            title: "语言",
            values: meta.languages,
            titles,
            default: preferred,
            notification: "languages",
            refreshes: ["content"],
          },
        ],
      })
    }
  }
  if (meta.config.allowsBaseUrlSelect && meta.urls.length > 1) {
    out.push({
      type: "group",
      title: "默认网址",
      items: [
        {
          type: "select",
          key: "url",
          title: "默认网址",
          values: meta.urls,
          default: meta.urls[0],
          refreshes: ["content"],
        },
      ],
    })
  }
  return out
}

export function getSourceDefaultsRaw(sourceId: string): Record<string, string> {
  try {
    const raw = Storage.get<string>(sourceStorageKey(sourceId))
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    const out: Record<string, string> = {}
    for (const k of Object.keys(parsed)) {
      if (typeof parsed[k] === "string" && parsed[k]) out[k] = parsed[k]
    }
    return out
  } catch {
    return {}
  }
}

export function saveSourceDefaultsRaw(sourceId: string, map: Record<string, string>): void {
  const clean: Record<string, string> = {}
  for (const k of Object.keys(map)) {
    if (typeof map[k] === "string" && map[k]) clean[k] = map[k]
  }
  Storage.set(sourceStorageKey(sourceId), JSON.stringify(clean))
}

export function setSourceDefaultRaw(sourceId: string, key: string, base64: string): Record<string, string> {
  const map = getSourceDefaultsRaw(sourceId)
  if (base64) map[key] = base64
  else delete map[key]
  saveSourceDefaultsRaw(sourceId, map)
  return map
}

export function removeSourceDefaultKeys(sourceId: string, keys: string[]): Record<string, string> {
  const map = getSourceDefaultsRaw(sourceId)
  for (const key of keys) {
    if (!key) continue
    delete map[key]
    delete map[key + ".username"]
    delete map[key + ".password"]
    delete map[key + ".keys"]
    delete map[key + ".values"]
    delete map[key + ".cookies"]
    delete map[key + ".codeVerifier"]
    const lsPrefix = key + ".ls."
    for (const k of Object.keys(map)) {
      if (k.startsWith(lsPrefix)) delete map[k]
    }
  }
  delete map["username"]
  delete map["password"]
  delete map["token"]
  saveSourceDefaultsRaw(sourceId, map)
  return map
}

/** 清除某个源的全部设置默认值（官方重置设置行为）。 */
export function resetSourceDefaults(sourceId: string): void {
  try {
    const key = sourceStorageKey(sourceId)
    if (typeof (Storage as any).remove === "function") (Storage as any).remove(key)
    else Storage.set(key, "")
  } catch {
    // ignore
  }
}

export function readSourceAllStaticSettings(sourceId: string): SourceSettingItem[] {
  return [...readSourceExtraSettings(sourceId), ...readSourceSettingItems(sourceId)]
}

/** 官方 getSettings 行为：静态设置（含语言/基础地址）+ 动态设置。 */
export function combineSourceSettings(
  sourceId: string,
  dynamicSettings?: SourceSettingItem[] | null,
): SourceSettingItem[] {
  const base = readSourceAllStaticSettings(sourceId)
  if (Array.isArray(dynamicSettings) && dynamicSettings.length > 0) {
    return [...base, ...dynamicSettings]
  }
  return base
}

export function buildSourceInitialDefaults(
  sourceId: string,
  items?: SourceSettingItem[],
): Record<string, string> {
  const map = { ...getSourceDefaultsRaw(sourceId) }
  const list = items || readSourceAllStaticSettings(sourceId)
  const walk = (sourceList: SourceSettingItem[]) => {
    for (const item of sourceList) {
      if (item.type === "group" || item.type === "page") {
        walk(item.items || [])
        continue
      }
      if (!item.key) continue
      if (item.type === "login") continue
      if (map[item.key] != null) continue
      const raw = defaultSettingRaw(item)
      if (raw) map[item.key] = raw
    }
  }
  walk(list)
  return map
}

/** 按官方 parseRequires 语法（&&、==）评估设置项条件。 */
export function evaluateRequires(
  expression: string | undefined,
  lookup: Record<string, string>,
): boolean {
  if (!expression) return true
  const statements = expression
    .split("&&")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
  let result = true
  for (const statement of statements) {
    const parts = statement.split("==")
    const rawKey = parts[0].trim()
    if (!rawKey) continue
    if (rawKey === "true") {
      result = result && true
      continue
    }
    const value = lookup[rawKey]
    let statementResult = false
    if (parts.length === 2) {
      const target = parts[1].trim()
      const boolTrue = value != null && value !== "" && value !== "0" && value !== "false"
      if (value === target) statementResult = true
      else if (boolTrue && (target === "true" || target === "1")) statementResult = true
      else if (!boolTrue && (target === "false" || target === "0")) statementResult = true
    } else {
      statementResult = value != null && value !== "" && value !== "0" && value !== "false"
    }
    result = result && statementResult
  }
  return result
}

/** 构造 requires / requiresFalse 求值用的明文键值表（含默认值与未在设置中声明的键）。 */
export function buildSettingValueLookup(
  items: SourceSettingItem[],
  defaultsMap: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (list: SourceSettingItem[]) => {
    for (const item of list) {
      if (item.type === "group" || item.type === "page") {
        walk(item.items || [])
        continue
      }
      if (!item.key) continue
      if (item.type === "login") {
        const marker = defaultsMap[item.key]
        if (marker) {
          try {
            out[item.key] = decodePostcardString(marker) || "1"
          } catch {
            out[item.key] = "1"
          }
        }
        continue
      }
      const raw = defaultsMap[item.key] != null ? defaultsMap[item.key] : defaultSettingRaw(item)
      if (raw == null) continue
      try {
        const kind = settingKindOf(item)
        const value = decodeSettingValue(kind, raw)
        if (kind === "bool") out[item.key] = value ? "1" : "0"
        else if (kind === "stringArray") out[item.key] = Array.isArray(value) ? value.join(",") : ""
        else out[item.key] = value == null ? "" : String(value)
      } catch {
        out[item.key] = ""
      }
    }
  }
  walk(items)
  for (const key of Object.keys(defaultsMap)) {
    if (out[key] != null) continue
    const raw = defaultsMap[key]
    if (!raw) continue
    if (raw === encodePostcardBool(true)) out[key] = "1"
    else if (raw === encodePostcardBool(false)) out[key] = "0"
    else {
      try {
        out[key] = decodePostcardString(raw)
      } catch {
        out[key] = raw
      }
    }
  }
  return out
}

export function getSettingValue(sourceId: string, item: SourceSettingItem): any {
  if (!item.key) return null
  const map = getSourceDefaultsRaw(sourceId)
  const raw = map[item.key] || defaultSettingRaw(item)
  if (raw == null) return null
  return decodeSettingValue(settingKindOf(item), raw)
}

export function isSourceLoggedIn(sourceId: string, loginKey: string): boolean {
  const map = getSourceDefaultsRaw(sourceId)
  const marker = map[loginKey]
  if (marker) {
    try {
      if (decodePostcardString(marker)) return true
    } catch {
      // ignore
    }
  }
  return !!(map["username"] && map["password"])
}

const settingsListeners = new Set<(sourceId: string) => void>()

export function subscribeSourceSettingsChanged(listener: (sourceId: string) => void): () => void {
  settingsListeners.add(listener)
  return () => {
    settingsListeners.delete(listener)
  }
}

export function notifySourceSettingsChanged(sourceId: string): void {
  settingsListeners.forEach((fn) => {
    try {
      fn(sourceId)
    } catch {
      // ignore
    }
  })
}
