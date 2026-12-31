import { Track } from "../models"
import { LyricLine } from "../netease/types"
import { PlayMode, PlayerState } from "../../domain/playback"

export type { PlayMode, PlayerState }

export type PlayerEvent = {
  onStateChange?: (state: PlayerState) => void
  onMusicChange?: (music: Track | null) => void
  onProgressChange?: (current: number, duration: number) => void
  onQueueChange?: (queue: Track[]) => void
  onPlayModeChange?: (mode: PlayMode) => void
  onLyricsChange?: (lines: LyricLine[]) => void
  onError?: (error: string) => void
}

/** Shared-session storage keys. Values are persisted across runtimes and
 * app versions — never rename them. */
export const STORAGE_KEYS = {
  queue: "melox_player_queue",
  index: "melox_player_index",
  music: "melox_player_current",
  mode: "melox_player_mode",
  lease: "melox_playback_lease",
  nowPlaying: "melox_now_playing",
  /** Bumped on every session write so other runtimes can cheaply poll. */
  sessionRev: "melox_session_rev",
  /** Live transport position for non-owner UIs (script page while Home plays). */
  progress: "melox_playback_progress",
} as const

export function friendlyPlaybackError(error: unknown): string {
  const raw = String(error ?? "")
  const lower = raw.toLowerCase()
  if (
    raw.includes("需要登录") ||
    raw.includes("未登录") ||
    raw.includes("登录") ||
    lower.includes("login") ||
    raw.includes("code 301")
  ) {
    return "需要登录后才能播放"
  }
  if (raw.includes("VIP") || lower.includes("vip") || raw.includes("会员")) {
    return "需要会员权限，无法播放"
  }
  if (raw.includes("版权") || lower.includes("copyright") || raw.includes("无版权")) {
    return "因版权限制无法播放"
  }
  if (raw.includes("登录") || lower.includes("login") || raw.includes("cookie")) {
    return "登录状态失效，请重新登录后重试"
  }
  if (raw.includes("没有可用播放地址") || raw.includes("无法播放")) {
    return raw.replace(/^Error:\s*/, "").replace(/^NeteaseAPIError:\s*/, "")
  }
  if (raw.includes("网络") || lower.includes("network") || lower.includes("timeout")) {
    return "网络异常，播放失败"
  }
  const cleaned = raw.replace(/^Error:\s*/, "").replace(/^NeteaseAPIError:\s*/, "").trim()
  return cleaned || "播放失败"
}
