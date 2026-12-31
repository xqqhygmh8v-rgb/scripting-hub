// Service layer: PlayerSession — playback controls on top of the
// session core (player-session.ts): AVPlayer callbacks, resume/pause
// intent, seek, speed (incl. long-press 2x), control auto-hide and
// the status poll. UI depends on the domain contract, not this file.

import type { PlayerSessionContract } from "../domain/player"
import type { AVPlayerInstance } from "../platform/runtime"
import { playerCache } from "./player-cache"
import { PlayerSessionCore } from "./player-session"

export class PlayerSession extends PlayerSessionCore
  implements PlayerSessionContract {
  protected override attachCallbacks(av: AVPlayerInstance) {
    av.onReadyToPlay = () => {
      if (this.player !== av) return
      // 播放器一就绪就确认方向（拉流时没读到的在这里补探一次）。
      if (this.portrait === null && this.streamUrl) {
        void this.probePortrait(this.videoId, this.streamUrl)
      }
      this.readTimes()
      if (this.wantPlay && this.mounted && !this.playing) this.resume()
      this.notify()
    }
    av.onTimeControlStatusChanged = (status: string) => {
      if (this.player !== av) return
      // 用户意图为准：已暂停却报在播（长按松手写 rate 等误恢复），
      // 立刻再暂停，图标不被状态回调带偏。
      if (!this.wantPlay &&
          (status === "playing" ||
           status === "waitingToPlayAtSpecifiedRate")) {
        try { av.pause() } catch { /* ignore */ }
        this.playing = false
        this.buffering = false
        this.notify()
        return
      }
      this.buffering = status === "waitingToPlayAtSpecifiedRate" &&
        this.wantPlay
      if (status === "playing") this.error = ""
      this.notify()
    }
    av.onEnded = () => {
      if (this.player !== av) return
      this.playing = false
      this.buffering = false
      const next = this.episodes[this.episodeIndex + 1]
      if (next) {
        this.playEpisode(next.id)   // 播完自动下一集
        return
      }
      this.ended = true
      this.controls = true
      this.clearHideTimer()
      this.notify()
    }
    av.onError = () => {
      if (this.player !== av) return
      if (this.current <= 0 && !this.playing) {
        this.phase = "failed"
      } else {
        this.error = "播放卡住了，可点重新拉取"
        this.controls = true
      }
      this.notify()
    }
  }

  override resume() {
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
    this.scheduleHide()
    this.notify()
  }

  override pause() {
    this.wantPlay = false
    this.speed2 = false
    try { this.player?.pause() } catch { /* ignore */ }
    this.playing = false
    this.buffering = false
    this.controls = true
    this.clearHideTimer()
    this.notify()
  }

  override togglePlay() {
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
  override setSpeed(value: number) {
    this.speed = value
    try {
      if (this.player) this.player.defaultRate = value
      if (this.player && this.wantPlay && !this.speed2) {
        this.player.rate = value
      }
    } catch { /* ignore */ }
    this.showControls()
  }

  override seekTo(seconds: number) {
    if (!this.player) return
    const max = this.duration > 0 ? this.duration : seconds
    const target = Math.min(Math.max(0, seconds), max)
    try { this.player.currentTime = target } catch { /* ignore */ }
    this.current = target
    if (target < max) this.ended = false
    this.notify()
  }

  override seekBy(delta: number) {
    this.seekTo((this.scrubbing ? this.scrubValue : this.current) + delta)
    this.showControls()
  }

  override setSpeed2(on: boolean) {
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

  override showControls() {
    this.controls = true
    this.scheduleHide()
    this.notify()
  }

  override toggleControls() {
    this.controls = !this.controls
    if (this.controls) this.scheduleHide()
    else this.clearHideTimer()
    this.notify()
  }

  protected override scheduleHide() {
    this.clearHideTimer()
    if (!this.playing || this.panelOpen) return
    this.hideTimer = setTimeout(() => {
      this.controls = false
      this.notify()
    }, 3000)
  }
  protected override clearHideTimer() {
    if (this.hideTimer) clearTimeout(this.hideTimer)
    this.hideTimer = null
  }

  protected override readTimes() {
    if (!this.player) return
    try {
      const duration = this.player.duration
      if (Number.isFinite(duration) && duration > 0) this.duration = duration
      const current = this.player.currentTime
      if (Number.isFinite(current) && current >= 0) {
        this.current = current
        if (!this.scrubbing) this.scrubValue = current
      }
    } catch { /* ignore */ }
  }

  protected override startPoll() {
    if (this.pollTimer) return
    this.pollTimer = setInterval(() => {
      if (!this.player || playerCache.current?.player !== this.player) return
      const beforeCurrent = Math.floor(this.current)
      const beforeDuration = Math.floor(this.duration)
      const beforePlaying = this.playing
      this.readTimes()
      try {
        const status = this.player.timeControlStatus
        if (status) {
          // 轮询只同步缓冲状态，不覆盖用户暂停/播放意图。
          this.buffering = this.wantPlay &&
            status === "waitingToPlayAtSpecifiedRate"
          if (!this.wantPlay && status === "playing") {
            try { this.player.pause() } catch { /* ignore */ }
          }
          // 系统层面暂停（返回/来电等）后同步图标；起播后 1.5 秒内
          // 状态可能短暂报 paused，不误判。
          if (this.wantPlay && status === "paused" &&
              Date.now() - this.resumeAt > 1500 && !this.ended) {
            this.syncPausedOutside()
          }
        }
      } catch { /* ignore */ }
      if (Math.floor(this.current) !== beforeCurrent ||
          Math.floor(this.duration) !== beforeDuration ||
          this.playing !== beforePlaying) {
        this.notify()
      }
    }, 500)
  }
  protected override stopPoll() {
    if (this.pollTimer) clearInterval(this.pollTimer)
    this.pollTimer = null
  }
}
