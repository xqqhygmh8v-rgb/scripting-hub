// Service internals for PlayerSession: stream loading, portrait
// probing, AVPlayer callbacks, control-hide timer, progress poll.
// Split out so the session class itself stays readable; these
// functions operate on the session's (public) state fields.

import type { AVPlayerLike } from "../platform/runtime"
import { runtime } from "../platform/runtime"
import { dramaApi } from "./drama-api"
import {
  getCachedPlayer, releaseCachedPlayer, setCachedPlayer,
} from "./player-cache"
import type { PlayerSession } from "./player-session"
import { probeVideoSize } from "./video-size"

export async function loadSession(session: PlayerSession, videoId: string, force: boolean) {
  const gen = ++session.gen
  if (videoId !== session.videoId) session.hintPortrait = null
  session.videoId = videoId
  session.phase = "loading"
  session.playing = false
  session.buffering = false
  session.ended = false
  session.error = ""
  session.wantPlay = true
  session.controls = true
  session.notify()
  const cached = getCachedPlayer()
  if (!force && cached && cached.videoId === videoId &&
      (cached.owner === null || cached.owner === session.owner)) {
    cached.owner = session.owner
    cached.session = session
    session.player = cached.player
    session.phase = "ready"
    session.portrait = cached.portrait
    attachCallbacks(session, cached.player)
    readTimes(session)
    startPoll(session)
    session.resume()
    session.notify()
    return
  }
  releaseCachedPlayer()
  session.player = null
  session.portrait = null
  let stream: string
  let streamHeaders: Record<string, string> = {}
  const streamPortrait: boolean | null = null
  try {
    const episode = session.currentEpisode
    if (!episode) throw new Error("没有集数")
    if (episode.locked) throw new Error("这一集已锁定")
    const playback = await dramaApi.fetchPlayback(session.workId, episode.no)
    stream = playback.url
    streamHeaders = playback.headers
    if (playback.playableRanges.length) {
      session.episodes = session.episodes.map(item => ({
        ...item,
        locked: !playback.playableRanges.some(
          range => item.no >= range[0] && item.no <= range[1]),
      }))
    }
  } catch (error) {
    if (gen === session.gen) {
      session.phase = "failed"
      session.error = error instanceof Error ? error.message : "视频加载失败"
      session.notify()
    }
    return
  }
  if (gen !== session.gen) return
  if (!runtime.AVPlayer) {
        session.phase = "failed"
    session.notify()
    return
  }
  try {
    const audio = (globalThis as { SharedAudioSession?: {
      setCategory(c: string, o: string[]): Promise<void>
      setActive(a: boolean): Promise<void>
      configure?(options: {
        category: string; mode?: string; routeSharingPolicy?: string
      }): Promise<void>
    } }).SharedAudioSession
    // longFormVideo 让系统隔空播放按长视频处理；不支持就退回旧设置。
    if (audio?.configure) {
      await audio.configure({
        category: "playback", mode: "moviePlayback",
        routeSharingPolicy: "longFormVideo",
      })
    } else {
      await audio?.setCategory("playback", [])
    }
    await audio?.setActive(true)
  } catch { /* ignore */ }
  if (gen !== session.gen) return
  const av = new runtime.AVPlayer()
  try { av.allowsExternalPlayback = true } catch { /* ignore */ }
  if (!av.setSource(stream, { headers: streamHeaders })) {
    try { av.dispose() } catch { /* ignore */ }
        if (gen === session.gen) {
      session.phase = "failed"
      session.notify()
    }
    return
  }
  setCachedPlayer({
    videoId, player: av, owner: session.mounted ? session.owner : null,
    session, portrait: streamPortrait,
  })
  session.player = av
  session.streamUrl = stream
  session.streamHeaders = streamHeaders
  // 方向在拉到地址后探轨道并缓存，点全屏直接用。
  session.portrait = streamPortrait
  session.phase = "ready"
  void probePortrait(session, videoId, stream, streamHeaders)
  session.current = 0
  session.duration = 0
  attachCallbacks(session, av)
  startPoll(session)
  if (session.wantPlay && session.mounted) session.resume()
  session.notify()
}

/** 拉到地址后探播放轨道尺寸并缓存，决定全屏方向。 */

export async function probePortrait(
  session: PlayerSession, videoId: string, stream: string,
  headers: Record<string, string> = {},
) {
  if (session.portrait !== null) return
  // 先把清单和第一片拉回本地解 SPS 读真实宽高（链接本身没有尺寸，
  // AVAsset 探 HLS 经常返回空）；探不到再退回 AVAsset。
  const local = await probeVideoSize(stream, headers)
  if (local && session.videoId === videoId && session.portrait === null) {
    session.portrait = local.height > local.width
    const cachedNow = getCachedPlayer()
    if (cachedNow?.videoId === videoId) {
      cachedNow.portrait = session.portrait
    }
    session.notify()
    return
  }
  try {
    if (!runtime.AVAsset || session.portrait !== null) return
    const tracks = await new runtime.AVAsset(stream).loadTracks("video")
    if (!tracks.length) return
    const size = await tracks[0].loadNaturalSize()
    let width = size.width
    let height = size.height
    try {
      const t = await tracks[0].loadPreferredTransform()
      if (Math.abs(t.b) > Math.abs(t.a)) { width = size.height; height = size.width }
    } catch { /* ignore */ }
    if (!width || !height || session.videoId !== videoId) return
    session.portrait = height > width
    const cachedNow = getCachedPlayer()
      if (cachedNow?.videoId === videoId) {
        cachedNow.portrait = session.portrait
    }
    session.notify()
  } catch { /* 探不到就不锁方向，封面兜底 */ }
}


export function attachCallbacks(session: PlayerSession, av: AVPlayerLike) {
  av.onReadyToPlay = () => {
    if (session.player !== av) return
    // 播放器一就绪就确认方向（拉流时没读到的在这里补探一次）。
    if (session.portrait === null && session.streamUrl) {
      void probePortrait(session, session.videoId, session.streamUrl, session.streamHeaders)
    }
    readTimes(session)
    if (session.wantPlay && session.mounted && !session.playing) session.resume()
    session.notify()
  }
  av.onTimeControlStatusChanged = (status: string) => {
    if (session.player !== av) return
    // 用户意图为准：已暂停却报在播（长按松手写 rate 等误恢复），
    // 立刻再暂停，图标不被状态回调带偏。
    if (!session.wantPlay &&
        (status === "playing" ||
         status === "waitingToPlayAtSpecifiedRate")) {
      try { av.pause() } catch { /* ignore */ }
      session.playing = false
      session.buffering = false
      session.notify()
      return
    }
    session.buffering = status === "waitingToPlayAtSpecifiedRate" &&
      session.wantPlay
    if (status === "playing") session.error = ""
    session.notify()
  }
  av.onEnded = () => {
    if (session.player !== av) return
    session.playing = false
    session.buffering = false
    const next = session.episodes[session.episodeIndex + 1]
    if (next && !next.locked) {
      session.playEpisode(next.id)   // 播完自动下一集
      return
    }
    if (next?.locked) session.error = "下一集已锁定"
    session.ended = true
    session.controls = true
    clearHideTimer(session)
    session.notify()
  }
  av.onError = () => {
    if (session.player !== av) return
    if (session.current <= 0 && !session.playing) {
      session.phase = "failed"
    } else {
      session.error = "播放卡住了，可点重新加载"
      session.controls = true
    }
    session.notify()
  }
}


export function scheduleHide(session: PlayerSession) {
  clearHideTimer(session)
  // 拖进度条时绝不自动收回：控件一收回拖动手势就被取消，
  // 松手跳转丢了，进度条还卡在拖到的位置（真机反馈）。
  if (!session.playing || session.panelOpen || session.scrubbing) return
  session.hideTimer = setTimeout(() => {
    if (session.scrubbing || session.panelOpen) {
      scheduleHide(session)
      return
    }
    session.controls = false
    session.notify()
  }, 3000)
}
export function clearHideTimer(session: PlayerSession) {
  if (session.hideTimer) clearTimeout(session.hideTimer)
  session.hideTimer = null
}

export function readTimes(session: PlayerSession) {
  if (!session.player) return
  try {
    const duration = session.player.duration
    if (Number.isFinite(duration) && duration > 0) session.duration = duration
    const current = session.player.currentTime
    if (Number.isFinite(current) && current >= 0) {
      session.current = current
      if (!session.scrubbing) session.scrubValue = current
    }
  } catch { /* ignore */ }
}

export function startPoll(session: PlayerSession) {
  if (session.pollTimer) return
  session.pollTimer = setInterval(() => {
    if (!session.player || getCachedPlayer()?.player !== session.player) return
    const beforeCurrent = Math.floor(session.current)
    const beforeDuration = Math.floor(session.duration)
    const beforePlaying = session.playing
    readTimes(session)
    try {
      const status = session.player.timeControlStatus
      if (status) {
        // 轮询只同步缓冲状态，不覆盖用户暂停/播放意图。
        session.buffering = session.wantPlay &&
          status === "waitingToPlayAtSpecifiedRate"
        if (!session.wantPlay && status === "playing") {
          try { session.player.pause() } catch { /* ignore */ }
        }
        // 系统层面暂停（返回/来电等）后同步图标；起播后 1.5 秒内
        // 状态可能短暂报 paused，不误判。
        if (session.wantPlay && status === "paused" &&
            Date.now() - session.resumeAt > 1500 && !session.ended) {
          session.syncPausedOutside()
        }
      }
    } catch { /* ignore */ }
    if (Math.floor(session.current) !== beforeCurrent ||
        Math.floor(session.duration) !== beforeDuration ||
        session.playing !== beforePlaying) {
      session.notify()
    }
  }, 500)
}
export function stopPoll(session: PlayerSession) {
  if (session.pollTimer) clearInterval(session.pollTimer)
  session.pollTimer = null
}
