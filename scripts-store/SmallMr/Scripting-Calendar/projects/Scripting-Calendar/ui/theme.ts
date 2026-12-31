export type CalendarColor =
  | string
  | {
      light: string
      dark: string
    }

export type CalendarPalette = {
  ink: CalendarColor
  header: CalendarColor
  muted: CalendarColor
  faint: CalendarColor
  outside: CalendarColor
  weekend: CalendarColor
  event: CalendarColor
  eventDot: CalendarColor
  red: CalendarColor
  selected: CalendarColor
  work: CalendarColor
  white: CalendarColor
}

export type StaticCalendarPalette = {
  ink: string
  header: string
  muted: string
  faint: string
  outside: string
  weekend: string
  event: string
  eventDot: string
  red: string
  selected: string
  work: string
  white: string
}

const WEIGHT_STEPS = [
  'ultraLight',
  'thin',
  'light',
  'regular',
  'medium',
  'semibold',
  'bold'
]

export function shiftWeight(base: string, step: number) {
  const index = WEIGHT_STEPS.indexOf(base)
  if (index < 0) return base
  const next = Math.min(
    WEIGHT_STEPS.length - 1,
    Math.max(0, index + Math.round(step))
  )
  return WEIGHT_STEPS[next]
}

const LIGHT_PALETTE: StaticCalendarPalette = {
  ink: '#2F2F34',
  header: 'rgba(28,28,30,0.84)',
  muted: '#707075',
  faint: '#A1A1A7',
  outside: '#C9C9CE',
  weekend: '#6E6E74',
  event: '#7C9DA9',
  eventDot: '#9BB5BE',
  red: '#E65356',
  selected: '#4E7291',
  work: '#455B6B',
  white: '#FFFFFF'
}

const DARK_PALETTE: StaticCalendarPalette = {
  ink: 'rgba(246,246,247,0.92)',
  header: 'rgba(246,246,247,0.88)',
  muted: 'rgba(246,246,247,0.64)',
  faint: 'rgba(246,246,247,0.46)',
  outside: 'rgba(246,246,247,0.28)',
  weekend: 'rgba(246,246,247,0.70)',
  event: '#A7C6D0',
  eventDot: '#84AAB5',
  red: '#E65356',
  selected: '#6E93B0',
  work: '#607E90',
  white: '#FFFFFF'
}

const NAMED_COLORS: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  blue: [0, 0, 255],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  yellow: [255, 255, 0],
  orange: [255, 165, 0],
  purple: [128, 0, 128],
  pink: [255, 192, 203]
}

function parseRgb(color: string): [number, number, number] | null {
  const value = color.trim().toLowerCase()
  const named = NAMED_COLORS[value]
  if (named) return named

  if (/^#([0-9a-f]{3}|[0-9a-f]{4})$/.test(value)) {
    const hex = value.slice(1)
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16)
    ]
  }

  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/.test(value)) {
    return [
      parseInt(value.slice(1, 3), 16),
      parseInt(value.slice(3, 5), 16),
      parseInt(value.slice(5, 7), 16)
    ]
  }

  const match = value.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/
  )
  if (match) {
    return [
      Math.max(0, Math.min(255, Number(match[1]))),
      Math.max(0, Math.min(255, Number(match[2]))),
      Math.max(0, Math.min(255, Number(match[3])))
    ]
  }
  return null
}

export function paletteFor(background: string): StaticCalendarPalette {
  const rgb = parseRgb(background) ?? [248, 248, 250]
  const luminance = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255
  return luminance < 0.48 ? DARK_PALETTE : LIGHT_PALETTE
}

export function adaptivePalette(
  light: StaticCalendarPalette,
  dark: StaticCalendarPalette
): CalendarPalette {
  const adapt = (lightColor: string, darkColor: string): CalendarColor => ({
    light: lightColor,
    dark: darkColor
  })
  return {
    ink: adapt(light.ink, dark.ink),
    header: adapt(light.header, dark.header),
    muted: adapt(light.muted, dark.muted),
    faint: adapt(light.faint, dark.faint),
    outside: adapt(light.outside, dark.outside),
    weekend: adapt(light.weekend, dark.weekend),
    event: adapt(light.event, dark.event),
    eventDot: adapt(light.eventDot, dark.eventDot),
    red: adapt(light.red, dark.red),
    selected: adapt(light.selected, dark.selected),
    work: adapt(light.work, dark.work),
    white: adapt(light.white, dark.white)
  }
}
