// Single authoritative theme token table matching Flutter Yours redesign_theme.dart
// and yours_design_tokens.dart (with current working tree workout title 17pt w600).

import type { WorkoutMood } from "../data/models"
import type { ThemeModeSetting } from "../transfer/preferences"

export type HexColor = `#${string}`

export interface YoursPalette {
  brightness: "light" | "dark"
  bg: HexColor
  surface: HexColor
  panel: HexColor
  elevated: HexColor
  fg: HexColor
  muted: HexColor
  subtle: HexColor
  border: HexColor
  accent: HexColor
  accentPressed: HexColor
  accentSoft: HexColor
  danger: HexColor
  dangerSoft: HexColor
  success: HexColor
  warn: HexColor
  controlOverlay: HexColor
  controlOverlayFg: HexColor
  controlOverlayMuted: HexColor
  controlOverlayBorder: HexColor
  segmentedTrack: HexColor
}

export const LIGHT_PALETTE: YoursPalette = {
  brightness: "light",
  bg: "#FFFFFF",
  surface: "#F6F6F7",
  panel: "#F6F6F7",
  elevated: "#FFFFFF",
  fg: "#1F1A17",
  muted: "#6B6B71",
  subtle: "#A2A2A8",
  border: "#E6E6E9",
  accent: "#D86F32",
  accentPressed: "#BF5D26",
  accentSoft: "#D86F3224",
  danger: "#C94A3A",
  dangerSoft: "#C94A3A14",
  success: "#3F8F5B",
  warn: "#B88221",
  controlOverlay: "#EFEFF1",
  controlOverlayFg: "#3A3A40",
  controlOverlayMuted: "#7A7A80",
  controlOverlayBorder: "#E1E1E5",
  segmentedTrack: "#1F1A170F",
}

export const DARK_PALETTE: YoursPalette = {
  brightness: "dark",
  bg: "#17171F",
  surface: "#242431",
  panel: "#1D1D28",
  elevated: "#2B2B39",
  fg: "#F2F0ED",
  muted: "#AAA5B6",
  subtle: "#8B8998",
  border: "#383747",
  accent: "#E8793A",
  accentPressed: "#FF8A4D",
  accentSoft: "#E8793A26",
  danger: "#ED3B4D",
  dangerSoft: "#ED3B4D14",
  success: "#5FAA73",
  warn: "#E2AA45",
  controlOverlay: "#242431",
  controlOverlayFg: "#F2F0ED",
  controlOverlayMuted: "#AAA5B6",
  controlOverlayBorder: "#383747",
  segmentedTrack: "#F2F0ED0F",
}

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
  card: 24,
  input: 14,
  compactInput: 10,
  button: 18,
  status: 999,
  sheet: 28,
  poster: 18,
} as const

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const

export const LAYOUT = {
  pageInset: 16,
  cardPadding: 18,
  componentGap: 16,
  compactGap: 8,
  formGap: 14,
  tabletShortestSide: 700,
  workoutMaxWidth: 460,
  workoutTitleFontSize: 17,
  scrubberHeight: 26,
  posterWidth: 340,
  posterHeight: 544,
  posterExportWidth: 1080,
  posterExportHeight: 1728,
} as const

export const TYPOGRAPHY = {
  pageTitle: 28,
  cardTitle: 18,
  body: 14,
  bodyMuted: 13,
  label: 12,
  metric: 20,
  time: 16,
  button: 15,
  workoutNumber: 38,
  timerNumber: 34,
  sideNavLabel: 12,
} as const

export function brandMarkRadius(size: number): number {
  return size * 0.2237
}

export function getPalette(themeMode: ThemeModeSetting, systemDark = true): YoursPalette {
  if (themeMode === "light") return LIGHT_PALETTE
  if (themeMode === "dark") return DARK_PALETTE
  return systemDark ? DARK_PALETTE : LIGHT_PALETTE
}

export interface MoodVisualSpec {
  key: WorkoutMood
  tint: HexColor
  lightSky: HexColor
  bgTop: HexColor
  bgBottom: HexColor
  symbol: string
}

export const MOOD_VISUALS: Record<WorkoutMood, MoodVisualSpec> = {
  great: {
    key: "great",
    lightSky: "#FAE0C4",
    tint: "#F5B84B",
    bgTop: "#3B2814",
    bgBottom: "#17141A",
    symbol: "sun.max.fill",
  },
  good: {
    key: "good",
    lightSky: "#EEE0CA",
    tint: "#E8793A",
    bgTop: "#322019",
    bgBottom: "#17171F",
    symbol: "leaf.fill",
  },
  meh: {
    key: "meh",
    lightSky: "#CED3DB",
    tint: "#98A1B3",
    bgTop: "#262B36",
    bgBottom: "#161820",
    symbol: "cloud.fog.fill",
  },
  tired: {
    key: "tired",
    lightSky: "#BEC7D3",
    tint: "#5E86C5",
    bgTop: "#1A263A",
    bgBottom: "#12151D",
    symbol: "cloud.rain.fill",
  },
  sore: {
    key: "sore",
    lightSky: "#C1CFE0",
    tint: "#9EC8E8",
    bgTop: "#1F2D3B",
    bgBottom: "#141820",
    symbol: "snowflake",
  },
}
