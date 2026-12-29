import { current } from "./settings"
import type { Settings } from "./settings"
import { paletteResolved } from "./appearanceBase"
import type { Tone } from "./appearanceBase"
export * from "./appearanceBase"

export function palette(settings: Settings, scheme: Tone, strong = false) {
  return paletteResolved(current(settings), scheme, strong)
}