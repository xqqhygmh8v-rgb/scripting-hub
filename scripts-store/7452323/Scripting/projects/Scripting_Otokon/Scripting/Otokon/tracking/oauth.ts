// ============================================================
// oauth — AniList / MyAnimeList OAuth 登录工具
// 对齐官方：OAuthClient.swift / AniListApi.swift / MyAnimeListApi.swift
// ============================================================

import { fetch } from "scripting"
import { TrackerType } from "../types/index"

export const ANILIST_CLIENT_ID = "8912"
export const MYANIMELIST_CLIENT_ID = "50cc1b37e2af29f668b087485ba46a46"

// 回调前缀沿用官方已注册的 URL Scheme，不能改名
export const ANILIST_CALLBACK_PREFIX = "aidoku://anilist-auth"
export const MYANIMELIST_CALLBACK_PREFIX = "aidoku://myanimelist-auth"

export interface OAuthTokenResult {
  accessToken: string
  refreshToken?: string
  tokenType?: string
  expiresIn?: number
  expiresAt?: number
}

function base64Url(bytes: Uint8Array): string {
  const data = Data.fromUint8Array(bytes)
  const raw = data ? data.toBase64String() : ""
  return raw.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "")
}

export function generatePkceVerifier(): string {
  const bytes = new Uint8Array(32)
  try {
    if (typeof crypto !== "undefined" && typeof (crypto as any).getRandomValues === "function") {
      ;(crypto as any).getRandomValues(bytes)
    }
  } catch {
    // ignore, fallback below
  }
  for (let i = 0; i < bytes.length; i++) {
    if (!bytes[i]) bytes[i] = Math.floor(Math.random() * 256)
  }
  return base64Url(bytes)
}

export function buildAniListAuthUrl(verifier: string): string {
  const params = [
    `client_id=${encodeURIComponent(ANILIST_CLIENT_ID)}`,
    "response_type=token",
    `code_challenge=${encodeURIComponent(verifier)}`,
    "code_challenge_method=plain",
  ]
  return `https://anilist.co/api/v2/oauth/authorize?${params.join("&")}`
}

export function buildMyAnimeListAuthUrl(verifier: string): string {
  const params = [
    `client_id=${encodeURIComponent(MYANIMELIST_CLIENT_ID)}`,
    "response_type=code",
    `code_challenge=${encodeURIComponent(verifier)}`,
    "code_challenge_method=plain",
  ]
  return `https://myanimelist.net/v1/oauth2/authorize?${params.join("&")}`
}

export function isTrackerCallbackUrl(type: TrackerType, url: string): boolean {
  const lower = String(url || "").toLowerCase()
  return lower.startsWith(type === TrackerType.AniList ? ANILIST_CALLBACK_PREFIX : MYANIMELIST_CALLBACK_PREFIX)
}

function parseParamString(raw: string, plusAsSpace: boolean = false): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of String(raw || "").split("&")) {
    if (!part) continue
    const idx = part.indexOf("=")
    const key = idx >= 0 ? part.slice(0, idx) : part
    const val = idx >= 0 ? part.slice(idx + 1) : ""
    try {
      const decodedValue = plusAsSpace ? val.replace(/\+/g, " ") : val
      out[decodeURIComponent(key)] = decodeURIComponent(decodedValue)
    } catch {
      out[key] = val
    }
  }
  return out
}

export function parseCallbackParams(url: string): Record<string, string> {
  const raw = String(url || "")
  const hashIdx = raw.indexOf("#")
  const queryIdx = raw.indexOf("?")
  const hash = hashIdx >= 0 ? raw.slice(hashIdx + 1) : ""
  let query = ""
  if (queryIdx >= 0 && (hashIdx < 0 || queryIdx < hashIdx)) {
    query = raw.slice(queryIdx + 1, hashIdx >= 0 ? hashIdx : undefined)
  }
  return { ...parseParamString(query, true), ...parseParamString(hash, false) }
}

export function parseAniListCallback(url: string): OAuthTokenResult {
  const params = parseCallbackParams(url)
  if (params.error) {
    throw new Error(params.error_description || params.error)
  }
  const accessToken = params.access_token
  if (!accessToken) throw new Error("AniList 未返回访问令牌")
  const expiresIn = params.expires_in ? Number(params.expires_in) : undefined
  return {
    accessToken,
    tokenType: params.token_type || "Bearer",
    expiresIn,
    expiresAt:
      expiresIn && Number.isFinite(expiresIn) ? Date.now() + expiresIn * 1000 : undefined,
  }
}

export function parseMyAnimeListCallbackCode(url: string): string {
  const params = parseCallbackParams(url)
  if (params.error) {
    throw new Error(params.error_description || params.error)
  }
  const code = params.code
  if (!code) throw new Error("MyAnimeList 未返回授权码")
  return code
}

function parseTokenJson(json: any): OAuthTokenResult {
  if (!json || typeof json !== "object") throw new Error("无效的登录响应")
  const accessToken = String(json.access_token || "")
  if (!accessToken) throw new Error(String(json.error_description || json.error || "未获取到访问令牌"))
  const expiresIn = json.expires_in != null ? Number(json.expires_in) : undefined
  return {
    accessToken,
    refreshToken: json.refresh_token ? String(json.refresh_token) : undefined,
    tokenType: json.token_type ? String(json.token_type) : undefined,
    expiresIn,
    expiresAt:
      expiresIn && Number.isFinite(expiresIn) ? Date.now() + expiresIn * 1000 : undefined,
  }
}

export async function exchangeMyAnimeListCode(
  code: string,
  verifier: string,
): Promise<OAuthTokenResult> {
  const body = [
    "grant_type=authorization_code",
    `client_id=${encodeURIComponent(MYANIMELIST_CLIENT_ID)}`,
    `code=${encodeURIComponent(code)}`,
    `code_verifier=${encodeURIComponent(verifier)}`,
  ].join("&")
  const resp = await fetch("https://myanimelist.net/v1/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  })
  let json: any = null
  try {
    json = await (resp as any).json()
  } catch {
    json = null
  }
  if (!resp.ok) throw new Error(String(json?.error_description || json?.error || `HTTP ${resp.status}`))
  return parseTokenJson(json)
}

export async function refreshMyAnimeListToken(refreshToken: string): Promise<OAuthTokenResult> {
  const body = [
    "grant_type=refresh_token",
    `client_id=${encodeURIComponent(MYANIMELIST_CLIENT_ID)}`,
    `refresh_token=${encodeURIComponent(refreshToken)}`,
  ].join("&")
  const resp = await fetch("https://myanimelist.net/v1/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  })
  let json: any = null
  try {
    json = await (resp as any).json()
  } catch {
    json = null
  }
  if (!resp.ok) throw new Error(String(json?.error_description || json?.error || `HTTP ${resp.status}`))
  return parseTokenJson(json)
}

export async function fetchAniListViewer(
  accessToken: string,
): Promise<{ id?: string; name?: string } | null> {
  try {
    const resp = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ query: "query { Viewer { id name } }" }),
    })
    const json: any = await (resp as any).json()
    const viewer = json?.data?.Viewer
    if (!viewer) return null
    return {
      id: viewer.id != null ? String(viewer.id) : undefined,
      name: viewer.name ? String(viewer.name) : undefined,
    }
  } catch {
    return null
  }
}

export async function fetchMyAnimeListUser(
  accessToken: string,
): Promise<{ id?: string; name?: string } | null> {
  try {
    const resp = await fetch("https://api.myanimelist.net/v2/users/@me", {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!resp.ok) return null
    const json: any = await (resp as any).json()
    if (!json) return null
    return {
      id: json.id != null ? String(json.id) : undefined,
      name: json.name ? String(json.name) : undefined,
    }
  } catch {
    return null
  }
}
