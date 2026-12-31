// Service: one playback session per detail page, shared by the
// inline cover and the fullscreen player. State changes notify
// both surfaces. Loading/callbacks/polling live in
// player-session-effects.ts; the cached AVPlayer in player-cache.ts.
// The UI depends only on the PlayerSessionContract in domain/player.

import type {
  PlayerEpisode, PlayerPhase, PlayerSessionContract,
} from "../domain/player"
import type { AVPlayerLike } from "../platform/runtime"
import { getCachedPlayer } from "./player-cache"
import {
  attachCallbacks, clearHideTimer, loadSession, readTimes,
  scheduleHide, startPoll, stopPoll,
} from "./player-session-effects"

/** 一个详情页一个会话：内嵌与全屏共用，状态变更通知两个界面重绘。 */
export class PlayerSession implements PlayerSessionContract {
  owner: object = {}
  videoId = ""
  workId = ""
  title = ""
  episodes: PlayerEpisode[] = []
  onEpisodeChange: ((id: string) => void) | null = null
  player: AVPlayerLike | null = null
  phase: PlayerPhase = "idle"
  playing = false
  buffering = false
  ended = false
  error = ""
  current = 0
  duration = 0
  scrubbing = false
  scrubValue = 0
  controls = true
  speed = 1            // 底部栏选的倍速，持续生效
  speed2 = false       // 长按临时 2 倍速
  portrait: boolean | null = null   // 当前视频是否竖向，全屏方向按它定
  hintPortrait: boolean | null = null   // 封面宽高兜底（单视频才用）
  panelOpen = false   // 全屏选集面板打开时不自动隐藏控件
  inFullscreen = false
  gen = 0
  wantPlay = false
  resumeAt = 0
  streamUrl = ""
  streamHeaders: Record<string, string> = {}
  mounted = false
  listeners = new Set<() => void>()
  pollTimer: ReturnType<typeof setInterval> | null = null
  hideTimer: ReturnType<typeof setTimeout> | null = null

  subscribe(fn: () => void) {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }
  notify() { this.listeners.forEach(fn => { try { fn() } catch { /* ignore */ } }) }

  get episodeIndex() {
    return this.episodes.findIndex(ep => ep.id === this.videoId)
  }
  get currentEpisode() {
    const index = this.episodeIndex
    return index >= 0 ? this.episodes[index] : null
  }
  /** 全屏方向：本地视频尺寸优先，封面兜底，都没有为 null（不锁方向）。 */
  get orientationPortrait(): boolean | null {
    return this.portrait ?? this.hintPortrait
  }

  /** 点播放/点集进全屏前激活：没有小框后详情页不再 attach，
   *  不激活的话 load 完成不会自动播放。 */
  activate() { this.mounted = true }

  /** 外部暂停（返回主界面 pop）后同步状态：图标显示播放三角，
   *  再进来点一次就能继续，不用先点暂停再点播放。 */
  syncPausedOutside() {
    this.wantPlay = false
    this.playing = false
    this.buffering = false
    this.speed2 = false
    this.controls = true
    clearHideTimer(this)
    this.notify()
  }

  setPanelOpen(open: boolean) {
    this.panelOpen = open
    if (open) {
      this.controls = true
      clearHideTimer(this)
    } else {
      scheduleHide(this)
    }
    this.notify()
  }

  /** 详情页挂载：缓存里正是这个视频就接管（暂停态、保留进度、不拉流），
   *  否则停在封面 + 播放按钮，什么都不拉。 */
  attach(videoId: string) {
    this.mounted = true
    if (this.videoId !== videoId) {
      // 选集在详情页里切换时 videoId 先变：已在拉/已就绪的不重置。
      if (this.phase === "idle" || this.phase === "failed") this.videoId = videoId
    }
    const cached = getCachedPlayer()
    if (cached && cached.videoId === this.videoId &&
        (cached.owner === null || cached.owner === this.owner)) {
      cached.owner = this.owner
      cached.session = this
      if (this.player !== cached.player) {
        this.player = cached.player
        this.phase = "ready"
        this.ended = false
        this.error = ""
        this.portrait = cached.portrait
        attachCallbacks(this, cached.player)
        readTimes(this)
      }
      // 图标必须与播放器实际状态一致：返回时已被暂停就显示播放三角，
      // 点一次继续。同一 session 被导航保留时 playing 可能还是旧值。
      const status = (() => {
        try { return cached.player.timeControlStatus } catch { return undefined }
      })()
      const actuallyPlaying = status === "playing" ||
        status === "waitingToPlayAtSpecifiedRate"
      this.wantPlay = actuallyPlaying
      this.playing = actuallyPlaying
      this.buffering = status === "waitingToPlayAtSpecifiedRate"
      if (!actuallyPlaying) this.controls = true
      startPoll(this)
    } else if (this.player && getCachedPlayer()?.player !== this.player) {
      // 缓存已被相关视频占用、本页播放器已释放：回到封面，点播放重拉。
      this.player = null
      this.phase = "idle"
      this.playing = false
      this.current = 0
      this.duration = 0
    }
    this.notify()
  }

  /** 离开详情：只暂停断声，播放器留缓存供再进同一视频复用。 */
  detach() {
    this.mounted = false
    this.wantPlay = false
    stopPoll(this)
    clearHideTimer(this)
    if (this.player && getCachedPlayer()?.player === this.player) {
      try { this.player.pause() } catch { /* ignore */ }
      const cachedNow = getCachedPlayer()
      if (cachedNow && cachedNow.owner === this.owner) cachedNow.owner = null
    }
    this.syncPausedOutside()
  }

  /** 点内嵌播放按钮：已就绪就接着播（播完则从头），否则拉流后播。 */
  pressPlay(videoId: string) {
    if (this.phase === "ready" && this.player && this.videoId === videoId &&
        getCachedPlayer()?.player === this.player) {
      if (this.ended) this.seekTo(0)
      this.resume()
      return
    }
    void this.load(videoId, false)
  }

  /** 重新加载：停掉当前、绕过清单缓存强制重拉当前视频/集、从头播。
   *  拉取中也能点，gen 让旧请求回来时直接作废，不盖新状态。 */
  refetch() {
    if (!this.videoId) return
    void this.load(this.videoId, true)
  }

  playEpisode(id: string) {
    const episode = this.episodes.find(item => item.id === id)
    if (episode?.locked) {
      this.error = "第" + episode.no + "集已锁定"
      this.controls = true
      this.notify()
      return
    }
    if (id === this.videoId &&
        (this.phase === "ready" || this.phase === "loading")) return
    this.onEpisodeChange?.(id)
    return this.load(id, false)
  }

  stepEpisode(delta: number) {
    const index = this.episodeIndex
    const next = this.episodes[index + delta]
    if (next) this.playEpisode(next.id)
  }


  load(videoId: string, force: boolean): Promise<void> {
    return loadSession(this, videoId, force)
  }

  resume() {
    if (!this.player) return
    this.wantPlay = true
    this.resumeAt = Date.now()
    this.ended = false
    // 用 defaultRate 定起播速度，不直接写 rate：给暂停中的播放器写
    // 非零 rate 等于恢复播放，正是 v2.0.0 暂停失效的根因（长按手势
    // 松手回调无条件把 rate 写回 1，刚暂停就被顶回去播）。
    try {
      this.player.defaultRate = this.speed2 ? 2 : this.speed
    } catch { /* ignore */ }
    try { this.player.play() } catch { /* ignore */ }
    this.playing = true
    scheduleHide(this)
    this.notify()
  }

  pause() {
    this.wantPlay = false
    this.speed2 = false
    try { this.player?.pause() } catch { /* ignore */ }
    this.playing = false
    this.buffering = false
    this.controls = true
    clearHideTimer(this)
    this.notify()
  }

  togglePlay() {
    if (this.phase !== "ready" || !this.player) return
    // 以播放器实际状态为准：已被外部暂停时点一次就继续。
    let status: string | undefined
    try { status = this.player.timeControlStatus } catch { /* ignore */ }
    if (this.wantPlay && status !== "paused") this.pause()
    else {
      if (this.ended) this.seekTo(0)
      this.resume()
    }
  }

  /** 底部栏倍速：选了持续生效。只在正在播时写 rate，暂停时只记下，
   *  下次起播用 defaultRate 带上，绝不靠写 rate 把暂停顶成播放。 */
  setSpeed(value: number) {
    this.speed = value
    try {
      if (this.player) this.player.defaultRate = value
      if (this.player && this.wantPlay && !this.speed2) {
        this.player.rate = value
      }
    } catch { /* ignore */ }
    this.showControls()
  }

  seekTo(seconds: number) {
    if (!this.player) return
    const max = this.duration > 0 ? this.duration : seconds
    const target = Math.min(Math.max(0, seconds), max)
    try { this.player.currentTime = target } catch { /* ignore */ }
    this.current = target
    if (target < max) this.ended = false
    this.notify()
  }

  seekBy(delta: number) {
    this.seekTo((this.scrubbing ? this.scrubValue : this.current) + delta)
    this.showControls()
  }

  setSpeed2(on: boolean) {
    if (on && !this.wantPlay) return   // 暂停时长按不误播
    this.speed2 = on
    // 松手回到所选倍速；暂停状态绝不写 rate，否则等于恢复播放。
    try {
      if (this.player && this.wantPlay) {
        this.player.rate = on ? 2 : this.speed
      }
    } catch { /* ignore */ }
    this.notify()
  }

  showControls() {
    this.controls = true
    scheduleHide(this)
    this.notify()
  }

  toggleControls() {
    this.controls = !this.controls
    if (this.controls) scheduleHide(this)
    else clearHideTimer(this)
    this.notify()
  }
}
