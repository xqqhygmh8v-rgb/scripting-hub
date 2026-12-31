import { sessionGet, sessionSet } from "../session_store"
import { PlayerBase } from "./base"
import { STORAGE_KEYS } from "./types"

export function readLease(): {
  owner: string
  token: number
  playing: boolean
  updatedAt: number
} | null {
  const raw = sessionGet<{
    owner?: string
    token?: number
    playing?: boolean
    updatedAt?: number
  }>(STORAGE_KEYS.lease)
  if (!raw || typeof raw.owner !== "string") return null
  return {
    owner: raw.owner,
    token: typeof raw.token === "number" ? raw.token : 0,
    playing: !!raw.playing,
    updatedAt: typeof raw.updatedAt === "number" ? raw.updatedAt : 0,
  }
}

/**
 * Cross-runtime playback lease: Home tab / script-run / widget intents are
 * separate runtimes with separate AVPlayers; the lease in shared storage
 * decides which one may make sound, and the others yield.
 */
export abstract class PlayerLease extends PlayerBase {
  /**
   * If another runtime holds the playback lease and is marked playing, stop
   * local AVPlayer so we never dual-play. Safe to call on appear/resume.
   */
  syncPlaybackLease(): void {
    this.yieldIfForeignLease()
  }

  /** True when this runtime currently owns the cross-entry lease. */
  holdsPlaybackLease(): boolean {
    const lease = readLease()
    return !!lease && lease.owner === this.leaseOwnerId && lease.token === this.leaseToken
  }

  protected bumpSessionRev(): void {
    const rev = Date.now()
    this.lastSeenSessionRev = rev
    sessionSet(STORAGE_KEYS.sessionRev, rev)
  }

  /** Latest session revision written by any runtime (shared Storage). */
  readSessionRev(): number {
    const rev = sessionGet<number>(STORAGE_KEYS.sessionRev)
    return typeof rev === "number" && Number.isFinite(rev) ? rev : 0
  }

  getLastSeenSessionRev(): number {
    return this.lastSeenSessionRev
  }

  protected claimPlaybackLease(): void {
    this.leaseToken = Date.now()
    sessionSet(STORAGE_KEYS.lease, {
      owner: this.leaseOwnerId,
      token: this.leaseToken,
      playing: true,
      updatedAt: Date.now(),
    })
    this.bumpSessionRev()
  }

  protected refreshLeaseHeartbeat(playing: boolean): void {
    if (!this.holdsPlaybackLease() && !playing) return
    if (playing && !this.holdsPlaybackLease()) {
      this.claimPlaybackLease()
      return
    }
    if (!this.holdsPlaybackLease()) return
    sessionSet(STORAGE_KEYS.lease, {
      owner: this.leaseOwnerId,
      token: this.leaseToken,
      playing,
      updatedAt: Date.now(),
    })
    this.bumpSessionRev()
  }

  protected yieldIfForeignLease(): boolean {
    const lease = readLease()
    if (!lease) return false
    if (lease.owner === this.leaseOwnerId && lease.token === this.leaseToken) return false
    // Another runtime claimed playback (or wrote a newer token). Always drop
    // local audio if we are loading/playing so dual-play cannot continue.
    if (this.state === "playing" || this.state === "loading") {
      this.yieldLocalPlayback()
      return true
    }
    // Even when paused, if foreign lease is actively playing, keep local idle
    // of timers so UI can show the shared session as remote-owned.
    if (lease.playing && this.state !== "idle") {
      this.stopProgressTimer()
    }
    return false
  }

  protected yieldLocalPlayback(): void {
    if (this.yieldingForLease) return
    this.yieldingForLease = true
    try {
      // Invalidate in-flight resolve without clearing the shared session keys.
      this.resolveGeneration += 1
      this.sourceReady = false
      this.sourceMusicId = null
      this.player?.pause()
      this.player?.stop()
      this.stopProgressTimer()
      if (this.state === "playing" || this.state === "loading") {
        this.setState("paused")
      }
      MediaPlayer.playbackState = MediaPlayerPlaybackState.paused
    } finally {
      this.yieldingForLease = false
    }
  }

  protected startLeaseWatch(): void {
    if (this.leaseWatchTimer != null) return
    const tick = () => {
      try {
        // Always hydrate from App Group bus — rev alone is not enough if a host
        // process missed an earlier Storage write.
        this.hydrateFromStorage()
        this.yieldIfForeignLease()
        // Keep heartbeat fresh while we own playback so others can detect us.
        if (this.holdsPlaybackLease() && (this.state === "playing" || this.state === "loading")) {
          this.refreshLeaseHeartbeat(true)
        }
      } catch {
        // ignore
      }
      this.leaseWatchTimer = setTimeout(tick, 700)
    }
    this.leaseWatchTimer = setTimeout(tick, 700)
  }

  /**
   * For UI providers: if another runtime bumped the shared session, hydrate and
   * re-align lease. Returns true when local metadata or transport state changed.
   */
  pullSharedSession(): boolean {
    let changed = false
    try {
      const rev = this.readSessionRev()
      if (rev > this.lastSeenSessionRev) {
        changed = this.hydrateFromStorage() || changed
        // hydrate updates lastSeenSessionRev from storage; if still behind, force.
        if (rev > this.lastSeenSessionRev) this.lastSeenSessionRev = rev
        changed = true
      } else if (this.currentMusic == null && this.queue.length === 0) {
        // Cold start with no local session — try once even if rev is 0/stale.
        changed = this.hydrateFromStorage() || changed
      }
      const before = this.state
      this.syncPlaybackLease()
      if (this.state !== before) changed = true
    } catch {
      // best-effort
    }
    return changed
  }

  protected attachInterruptionListener(): void {
    if (this.interruptionAttached) return
    this.interruptionAttached = true
    SharedAudioSession.addInterruptionListener((type) => {
      // When another MeloX runtime activates playback category, this surface
      // receives began and must stop dual audio immediately.
      if (type === "began") {
        if (this.state === "playing" || this.state === "loading") {
          this.yieldLocalPlayback()
        }
      }
    })
  }

  protected async activateExclusiveSession(): Promise<void> {
    try {
      await SharedAudioSession.setCategory("playback", [
        "allowBluetoothA2DP",
        "allowAirPlay",
      ])
      await SharedAudioSession.setActive(true)
    } catch {
      try {
        SharedAudioSession.setCategory("playback", ["allowBluetoothA2DP", "allowAirPlay"])
        SharedAudioSession.setActive(true)
      } catch {
        // best-effort
      }
    }
  }

  /** Release the playback audio session so the system can drop Now Playing. */
  protected async deactivatePlaybackSession(): Promise<void> {
    try {
      await SharedAudioSession.setActive(false, ["notifyOthersOnDeactivation"])
    } catch {
      try {
        await SharedAudioSession.setActive(false)
      } catch {
        // best-effort — some hosts ignore deactivation while minimized
      }
    }
  }
}
