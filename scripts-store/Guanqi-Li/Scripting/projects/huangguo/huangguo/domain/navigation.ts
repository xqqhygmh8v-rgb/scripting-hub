import type { VideoItem } from "./types"

/** A pushed page inside a tab's navigation stack. */
export type Push =
  | { type: "detail"; item: VideoItem }
  | { type: "list"; title: string; path: string; panel?: string; tagPath?: boolean }
  | { type: "topic"; title: string; path: string }

export type ListOption = {
  value: string
  label: string
  pathForPage: (page: number) => string
  panel?: string
}
