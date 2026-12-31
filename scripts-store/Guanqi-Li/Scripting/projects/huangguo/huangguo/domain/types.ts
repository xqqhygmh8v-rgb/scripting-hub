// Domain types and service contracts: plain data plus the
// interfaces the UI is allowed to depend on. No layer imports.

export type VideoItem = {
  id: string
  title: string
  cover: string
  episode: string
  score: string
  views: string
  tags: string[]
}

export type TopicItem = {
  path: string
  title: string
  cover: string
  meta: string
  desc: string
}

export type TagItem = { name: string; path: string }

export type HomeData = {
  tags: TagItem[]
  original: VideoItem[]
  recommend: VideoItem[]
  newest: VideoItem[]
  hot: VideoItem[]
  topics: TopicItem[]
}

export type EpisodeItem = { no: number; locked: boolean }

export type DetailData = {
  id: string
  title: string
  cover: string
  score: string
  views: string
  date: string
  status: string
  duration: string
  category: string
  author: string
  tags: TagItem[]
  topics: TagItem[]
  intro: string
  episodes: EpisodeItem[]
  related: VideoItem[]
}

export type PlaybackData = {
  url: string
  headers: Record<string, string>
  playableRanges: [number, number][]
}

export type RankItem = VideoItem & { rank: number }

export type ThumbImage = { width: number; height: number }
export type LoadedImage = { path: string; image?: ThumbImage }

/** Contract the UI uses for covers; implemented in services/image-loader. */
export type ImageLoader = {
  peek(url: string): LoadedImage | null
  load(url: string): Promise<LoadedImage | null>
  boost(url: string): void
}
