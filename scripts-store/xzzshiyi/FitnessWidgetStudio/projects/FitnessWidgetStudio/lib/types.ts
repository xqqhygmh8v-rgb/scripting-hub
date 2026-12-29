export type Hex = `#${string}`
type Trio = [Hex, Hex, Hex]
export type Pigments = {
  bg: Hex, end: Hex, ink: Hex, muted: Hex, line: Hex, pane: Hex,
  acc: Trio, read: Trio, pale: Trio
}
export type Swatch = {
  id: string, name: string, group: string, light: Pigments, dark: Pigments
}
