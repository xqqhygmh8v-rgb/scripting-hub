// Service: in-memory reader image/chapter cache with size trimming.

import type { ReaderChapter } from "../domain/types"

type ReaderImage = { image: UIImage; estimatedBytes: number }

export class ReaderCache {
  readonly chapters = new Map<number, ReaderChapter>()
  readonly images = new Map<string, ReaderImage>()
  readonly ratios = new Map<string, number>()
  private estimatedBytes = 0

  store(url: string, image: UIImage) {
    const ratio = image.width > 0 && image.height > 0 ? image.height / image.width : 1.5
    const bytes = image.width * image.height * (image.scale || 1) ** 2 * 4
    this.estimatedBytes += bytes - (this.images.get(url)?.estimatedBytes ?? 0)
    this.images.delete(url)
    this.images.set(url, { image, estimatedBytes: bytes })
    this.ratios.set(url, ratio)
  }

  touch(url: string) {
    const image = this.images.get(url)
    if (image) {
      this.images.delete(url)
      this.images.set(url, image)
    }
  }

  trim(protectedURLs: ReadonlySet<string>): string[] {
    const evicted: string[] = []
    for (const [url, entry] of this.images) {
      if (this.images.size <= 18 && this.estimatedBytes <= 96 * 1024 * 1024) break
      if (!protectedURLs.has(url)) {
        this.images.delete(url)
        this.estimatedBytes -= entry.estimatedBytes
        evicted.push(url)
      }
    }
    return evicted
  }
}
