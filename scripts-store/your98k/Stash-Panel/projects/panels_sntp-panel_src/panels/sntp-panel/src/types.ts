export type DisplayField =
  | 'plan_name'
  | 'expired_at'
  | 'remaining_days'
  | 'remaining'
  | 'used'
  | 'total'
  | 'status'
  | 'updated_at'

export const ALL_DISPLAY_FIELDS: DisplayField[] = [
  'plan_name',
  'expired_at',
  'remaining_days',
  'remaining',
  'used',
  'total',
  'status',
  'updated_at',
]

export type SubStatus = 'active' | 'expired' | 'exhausted'

export type SntpData = {
  title: string
  icon: string
  color: string
  display_fields: DisplayField[]
  plan_name: string
  upload: number
  download: number
  used: number
  total: number
  remaining: number
  expired_at: number | null
  remaining_days: number | null
  status: SubStatus
  updated_at: number
  pending_available: boolean
}

export type SntpSnapshot = {
  data?: SntpData
  fetchedAt: number
  error?: string
  stale: boolean
}

export type ProgressMode = 'remaining' | 'used'

export type SntpSettings = {
  title: string
  icon: string
  color: string
  refreshMinutes: number
  followRemoteFields: boolean
  progressMode: ProgressMode
}

export type WidgetFamilyName =
  | 'systemSmall'
  | 'systemMedium'
  | 'systemLarge'
  | 'accessoryCircular'
  | 'accessoryRectangular'
  | 'accessoryInline'
