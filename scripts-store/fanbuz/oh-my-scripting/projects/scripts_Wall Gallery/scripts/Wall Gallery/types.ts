export type Source = "bing" | "wallhaven"
export type StoryLanguage = "zh-CN" | "en-US" | "ja-JP" | "en-GB" | "de-DE"
export type CanvasPreset = "device" | "phone" | "desktop" | "mac" | "wide"
export type Variant = "landscape" | "portrait"
export type Sort = "toplist" | "date_added" | "random" | "relevance"
export type Category = 0 | 1 | 2

type Photo = {
  id: string
  title: string
  width: number
  height: number
  colors: string[]
  pageURL: string
}

export type Wallpaper = Photo & (
  | { source: "bing"; base: string; date: string; copyright: string; story?: string; downloadable: boolean }
  | { source: "wallhaven"; thumb: string; original: string; bytes: number }
)

export type ExploreFilter = {
  query: string
  canvas: CanvasPreset
  color?: string
  minimum: "" | "1920x1080" | "2560x1440" | "3840x2160"
  sort: Sort
  categories: string
}

export type Settings = {
  canvas: CanvasPreset
  story: StoryLanguage
  widgetMode: "bing" | "favorites"
  cleanFrame: boolean
  widgetButtons: boolean
}

export type Favorite = { wallpaper: Wallpaper; addedAt: number; thumb?: string; variant?: Variant }
export type WidgetEntry = { wallpaper: Wallpaper; file: string; variant?: Variant }
export type WidgetQueue = { updatedAt: number; signature: string; entries: WidgetEntry[] }
export type DeckUndo = { wallpaper: Wallpaper; addedFavorite: boolean; favoriteAddedAt?: number }
export type ViewerSnapshot = { items: Wallpaper[]; initialId: string; initialVariant?: Variant; initialPreview?: string }
export type GalleryActions = {
  open: (wallpaper: Wallpaper, items: Wallpaper[], variant?: Variant, preview?: string) => void
  close: () => void
  favorite: (wallpaper: Wallpaper, on: boolean, variant?: Variant) => Favorite | undefined
  isFavorite: (id: string) => boolean
  undoFavorite: (id: string, addedAt: number) => void
}
