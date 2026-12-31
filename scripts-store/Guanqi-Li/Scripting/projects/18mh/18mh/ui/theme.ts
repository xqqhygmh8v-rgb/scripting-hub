// Visual constants only.

import type { Kind } from "../domain/types"

export const ACCENT = "#e93d82"

export function coverHeight(kind: Kind): number {
  return kind === "mv" || kind === "cartoon" ? 96 : 148
}
