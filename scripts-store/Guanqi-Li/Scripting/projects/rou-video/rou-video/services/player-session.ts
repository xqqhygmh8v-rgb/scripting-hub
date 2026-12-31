// Service layer: player session core — attach/detach to the cached
// player, stream loading (prepare/release), episode switching.
// Playback controls (resume/pause/seek/speed/polling) are in
// player-controls.ts as the PlayerSession subclass.

import type { PlayerPhase } from "../domain/player"
import type { Episode } from "../domain/types"
import { runtime } from "../platform/runtime"
import type { AVPlayerInstance } from "../platform/runtime"
import { prepareStream, releaseStream } from "../proxy"
import { configureAudioSession } from "./audio-session"
import { playerCache, releaseCachedPlayer } from "./player-cache"
import { probeCoverPortrait, probeStreamPortrait } from "./player-probe"

// ---------- 手搓播放器（v2.0.0） ----------
// 画面用 AVPlayerView layer 模式（只有画面、没有系统控件），控件全部手搓
// 叠在画面上。打开详情不拉流：封面 + 播放按钮，点播放才走 proxy 解包链
// 拉流并在内嵌播放器里播。全屏是 Navigation.present 的横屏 modal，和
// 内嵌共用同一个 AVPlayer 实例（PlayerSession 持有），进出全屏不重拉、
// 进度接着。绝不在 onDisappear 暂停/释放（全屏触发 disappear，v1.2.0
// 的坑）；退出详情靠 destination() 的 pop 信号暂停，缓存保留进度，
// 再进同一视频不重拉、点播放接着播；换视频/切集才释放旧的。
/** 一个详情页一个会话：内嵌与全屏共用，状态变更通知两个界面重绘。 */
export class PlayerSessionCore {
  owner: object = {}
  videoId = ""
  title = ""
  episodes: Episode[] = []
  onEpisodeChange: ((id: string) => void) | null = null
  player: AVPlayerInstance | null = null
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
  protected gen = 0
  protected wantPlay = false
  protected resumeAt = 0
  protected streamUrl = ""
  protected mounted = false
  private listeners = new Set<() => void>()
  protected pollTimer: ReturnType<typeof setInterval> | null = null
  protected hideTimer: ReturnType<typeof setTimeout> | null = null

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

  /** 外部暂停（返回主界面 pop）后同步状态：图标显示播放三角，
   *  再进来点一次就能继续，不用先点暂停再点播放。 */
  syncPausedOutside() {
    this.wantPlay = false
    this.playing = false
    this.buffering = false
    this.speed2 = false
    this.controls = true
    this.clearHideTimer()
    this.notify()
  }

  setPanelOpen(open: boolean) {
    this.panelOpen = open
    if (open) {
      this.controls = true
      this.clearHideTimer()
    } else {
      this.scheduleHide()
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
    const cached = playerCache.current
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
        this.attachCallbacks(cached.player)
        this.readTimes()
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
      this.startPoll()
    } else if (this.player && playerCache.current?.player !== this.player) {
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
    this.stopPoll()
    this.clearHideTimer()
    if (this.player && playerCache.current?.player === this.player) {
      try { this.player.pause() } catch { /* ignore */ }
      if (playerCache.current.owner === this.owner) playerCache.current.owner = null
    }
    this.syncPausedOutside()
  }

  /** 点内嵌播放按钮：已就绪就接着播（播完则从头），否则拉流后播。 */
  pressPlay(videoId: string) {
    if (this.phase === "ready" && this.player && this.videoId === videoId &&
        playerCache.current?.player === this.player) {
      if (this.ended) this.seekTo(0)
      this.resume()
      return
    }
    void this.load(videoId, false)
  }

  /** 重新拉取：停掉当前、绕过清单缓存强制重拉当前视频/集、从头播。
   *  拉取中也能点，gen 让旧请求回来时直接作废，不盖新状态。 */
  refetch() {
    if (!this.videoId) return
    void this.load(this.videoId, true)
  }

  playEpisode(id: string) {
    if (id === this.videoId &&
        (this.phase === "ready" || this.phase === "loading")) return
    this.onEpisodeChange?.(id)
    void this.load(id, false)
  }

  stepEpisode(delta: number) {
    const index = this.episodeIndex
    const next = this.episodes[index + delta]
    if (next) this.playEpisode(next.id)
  }

  async load(videoId: string, force: boolean) {
    const gen = ++this.gen
    if (videoId !== this.videoId) this.hintPortrait = null
    this.videoId = videoId
    this.phase = "loading"
    this.playing = false
    this.buffering = false
    this.ended = false
    this.error = ""
    this.wantPlay = true
    this.controls = true
    this.notify()
    const cached = playerCache.current
    if (!force && cached && cached.videoId === videoId &&
        (cached.owner === null || cached.owner === this.owner)) {
      cached.owner = this.owner
      cached.session = this
      this.player = cached.player
      this.phase = "ready"
      this.portrait = cached.portrait
      this.attachCallbacks(cached.player)
      this.readTimes()
      this.startPoll()
      this.resume()
      this.notify()
      return
    }
    releaseCachedPlayer()
    this.player = null
    this.portrait = null
    let stream: string
    let streamPortrait: boolean | null = null
    try {
      const prepared = await prepareStream(videoId, force)
      stream = prepared.url
      streamPortrait = prepared.portrait
    } catch {
      if (gen === this.gen) {
        this.phase = "failed"
        this.notify()
      }
      return
    }
    if (gen !== this.gen) { releaseStream(); return }
    if (!runtime.AVPlayer) {
      releaseStream()
      this.phase = "failed"
      this.notify()
      return
    }
    await configureAudioSession()
    if (gen !== this.gen) { releaseStream(); return }
    const av = new runtime.AVPlayer()
    try { av.allowsExternalPlayback = true } catch { /* ignore */ }
    if (!av.setSource(stream)) {
      try { av.dispose() } catch { /* ignore */ }
      releaseStream()
      if (gen === this.gen) {
        this.phase = "failed"
        this.notify()
      }
      return
    }
    playerCache.current = {
      videoId, player: av, owner: this.mounted ? this.owner : null,
      session: this, portrait: streamPortrait,
    }
    this.player = av
    this.streamUrl = stream
    // 方向在拉流时已从本地第一片读好并缓存（prepareStream），
    // 点全屏直接用；极端情况下没拿到才在就绪后探轨道兜底。
    this.portrait = streamPortrait
    this.phase = "ready"
    if (streamPortrait === null) void this.probePortrait(videoId, stream)
    this.current = 0
    this.duration = 0
    this.attachCallbacks(av)
    this.startPoll()
    if (this.wantPlay && this.mounted) this.resume()
    this.notify()
  }

  /** 本地分片没读到尺寸时的兜底：探播放轨道（见 player-probe）。
   *  方向在拉流时已从本地第一片读好并缓存，这只是兜底。 */
  protected async probePortrait(videoId: string, stream: string) {
    if (this.portrait !== null) return
    const portrait = await probeStreamPortrait(stream)
    if (portrait === null || this.videoId !== videoId) return
    this.portrait = portrait
    if (playerCache.current?.videoId === videoId) {
      playerCache.current.portrait = this.portrait
    }
    this.notify()
  }

  /** 封面宽高兜底（只单视频调用；剧集封面是海报不能代表每集）。
   *  本地尺寸拿到后以本地为准，这里只填 hintPortrait。 */
  async probeCoverHint(cover: string) {
    if (!cover || this.hintPortrait !== null) return
    const portrait = await probeCoverPortrait(cover)
    if (portrait !== null) {
      this.hintPortrait = portrait
      this.notify()
    }
  }

  // Playback controls live in player-controls.ts (subclass). These
  // declarations keep the core's calls typed; the subclass overrides
  // every one of them.
  protected attachCallbacks(_av: AVPlayerInstance): void { /* override */ }
  protected readTimes(): void { /* override */ }
  protected startPoll(): void { /* override */ }
  protected stopPoll(): void { /* override */ }
  protected scheduleHide(): void { /* override */ }
  protected clearHideTimer(): void { /* override */ }
  resume(): void { /* override */ }
  pause(): void { /* override */ }
  togglePlay(): void { /* override */ }
  setSpeed(_value: number): void { /* override */ }
  seekTo(_seconds: number): void { /* override */ }
  seekBy(_delta: number): void { /* override */ }
  setSpeed2(_on: boolean): void { /* override */ }
  showControls(): void { /* override */ }
  toggleControls(): void { /* override */ }
}
