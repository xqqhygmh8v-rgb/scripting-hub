// Domain layer: pushed-page values passed between app containers.

import type { Item } from "./types"

export type Push =
  | { type: "item"; item: Item }
  | { type: "category"; tag: string; order?: string }
  | { type: "seriesList"; tag: string; fresh: boolean; title: string }
  | { type: "videoList"; order: string; title: string }

export function pushForItem(item: Item): Push {
  return { type: "item", item }
}
