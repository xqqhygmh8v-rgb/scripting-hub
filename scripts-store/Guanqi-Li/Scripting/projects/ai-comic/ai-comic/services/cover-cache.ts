// Service: cover image download queue + LRU cache.
// Implements the domain CoverLoader contract used by the UI.

import type { CoverLoader } from "../domain/types"

type CoverJob = {
  url: string
  subscribers: number
  promise: Promise<UIImage | null>
  finish: (image: UIImage | null) => void
  started: boolean
}

export class CoverCache implements CoverLoader {
  private readonly images = new Map<string, UIImage>()
  private readonly jobs = new Map<string, CoverJob>()
  private readonly waiting: CoverJob[] = []
  private running = 0
  private controller = new AbortController()

  watch(url: string) {
    const image = this.images.get(url)
    if (image) {
      this.images.delete(url)
      this.images.set(url, image)
      return { promise: Promise.resolve(image), release: () => {} }
    }

    let job = this.jobs.get(url)
    if (!job) {
      let finish: CoverJob["finish"] = () => {}
      const promise = new Promise<UIImage | null>(resolve => { finish = resolve })
      job = { url, subscribers: 0, promise, finish, started: false }
      this.jobs.set(url, job)
      this.waiting.push(job)
    }
    const watched = job
    watched.subscribers++
    this.pump()
    return {
      promise: watched.promise,
      release: () => {
        watched.subscribers--
        if (watched.subscribers === 0 && !watched.started && this.jobs.get(url) === watched) {
          this.jobs.delete(url)
          const index = this.waiting.indexOf(watched)
          if (index >= 0) this.waiting.splice(index, 1)
          watched.finish(null)
        }
      },
    }
  }

  clear() {
    this.controller.abort()
    this.controller = new AbortController()
    for (const job of this.waiting) job.finish(null)
    this.waiting.length = 0
    this.jobs.clear()
    this.images.clear()
  }

  private pump() {
    while (this.running < 4 && this.waiting.length) {
      const job = this.waiting.shift()!
      job.started = true
      this.running++
      const { signal } = this.controller
      void this.fetchCover(job.url, signal).then(image => {
        if (this.jobs.get(job.url) === job) this.jobs.delete(job.url)
        if (image && !signal.aborted) {
          this.images.set(job.url, image)
          if (this.images.size > 64) {
            const oldest = this.images.keys().next().value
            if (oldest !== undefined) this.images.delete(oldest)
          }
        }
        job.finish(image)
      }).finally(() => {
        this.running--
        this.pump()
      })
    }
  }

  private async fetchCover(url: string, signal: AbortSignal): Promise<UIImage | null> {
    try {
      const response = await fetch(url, {
        headers: { "Cache-Control": "no-cache, no-store" },
        timeout: 15,
        signal,
      })
      if (!response.ok || signal.aborted) return null
      const data = await response.data()
      if (signal.aborted) return null
      const image = UIImage.fromData(data)
      if (!image || (image.width <= 360 && image.height <= 540)) return image
      return image.preparingThumbnail({ width: 360, height: 540 }) ?? image
    } catch {
      return null
    }
  }
}
