import { exerciseLabel } from "../assets/exercise-seed"
// Home page: monthly calendar, selected day summary with live mood weather backdrop,
// long-press poster entry, in-place Workout Record Detail editing & hold-to-delete.

import {
  Button,
  Circle,
  GeometryReader,
  HStack,
  Image,
  LazyVGrid,
  RoundedRectangle,
  ScrollView,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  ZStack,
  useState,
  useEffect,
} from "scripting"
import { PageScroll } from "../ui/page-scroll"
import type { CustomExercise, DailyTrainingRecord, SessionWithLogs, WorkoutMood } from "../data/models"
import { formatLocalDateKey } from "../data/models"
import { formatVolume } from "../data/stats"
import type { HistoryChange, LocalTrainingRepository } from "../data/training-repo"
import { t, uiText, type AppLocale } from "../l10n/index"
import { YoursGlassCard, YoursHoldButton } from "../ui/glass"
import { MoodBurstOverlay, useMoodBurstController, YoursMoodPicker } from "../ui/mood-picker"
import { SharePosterSheet } from "../ui/share-poster"
import { LAYOUT, TYPOGRAPHY, type YoursPalette } from "../ui/theme"
import { YoursWeatherScene } from "../ui/weather-scene"
import { ExercisePickerView } from "./exercises"

const CALENDAR_COLUMNS = Array.from({ length: 7 }, () => ({
  size: { type: "flexible" as const, min: 32, max: "infinity" as const },
  spacing: 0,
  alignment: "center" as const,
}))

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

export function HomePage({
  dataRevision,
  selectedDateKey,
  onSelectDate,
  openPosterRequested,
  onOpenPosterRequestHandled,
  activeSessionSummary,
  showCalendar,
  onToggleShowCalendar,
  repo,
  exercises,
  locale,
  palette,
  weatherPaused,
  onOpenActiveWorkout,
  onDataChanged,
}: {
  dataRevision: number
  selectedDateKey: string
  onSelectDate: (dateKey: string) => void
  openPosterRequested: boolean
  onOpenPosterRequestHandled: () => void
  activeSessionSummary: { dayName: string; doneSets: number; totalSets: number } | null
  showCalendar: boolean
  onToggleShowCalendar: (show: boolean) => void
  repo: LocalTrainingRepository
  exercises: CustomExercise[]
  locale: AppLocale
  palette: YoursPalette
  weatherPaused: boolean
  onOpenActiveWorkout: () => void
  onDataChanged: () => Promise<void>
}) {
  const [selY, selM] = selectedDateKey.split("-").map(Number)
  const [calYear, setCalYear] = useState(selY || new Date().getFullYear())
  const [calMonth, setCalMonth] = useState(selM || new Date().getMonth() + 1)
  const [showConfig, setShowConfig] = useState(false)
  const [showDetail, setShowDetail] = useState(false)
  const [showPoster, setShowPoster] = useState(false)

  useEffect(() => {
    if (openPosterRequested) {
      setShowPoster(true)
      onOpenPosterRequestHandled()
    }
  }, [openPosterRequested])

  const [dailyRecords, setDailyRecords] = useState(() => new Map<string, DailyTrainingRecord>())
  const [otherMonth, setOtherMonth] = useState(() => new Map<string, DailyTrainingRecord>())
  const [fallbackMood, setFallbackMood] = useState<WorkoutMood | null>(null)
  const [loadError, setLoadError] = useState("")
  const [retry, setRetry] = useState(0)
  const sameMonth = calYear === selY && calMonth === selM
  useEffect(() => {
    let active = true
    setLoadError("")
    void repo.getMonthRecords(selY, selM).then(rows => {
      if (active) setDailyRecords(rows)
    }).catch(err => { if (active) setLoadError(String(err)) })
    return () => { active = false }
  }, [repo, selY, selM, dataRevision, retry])
  useEffect(() => {
    if (sameMonth || !showCalendar) return
    let active = true
    void repo.getMonthRecords(calYear, calMonth).then(rows => {
      if (active) setOtherMonth(rows)
    }).catch(err => { if (active) setLoadError(String(err)) })
    return () => { active = false }
  }, [repo, calYear, calMonth, sameMonth, showCalendar, dataRevision, retry])

  const weekdays = t(locale, "homeWeekdays").split(/[,、]/)
  const day = Number(selectedDateKey.slice(-2))
  const weekday = weekdays[(new Date(selY, selM - 1, day).getDay() + 6) % 7]
  const record = dailyRecords.get(selectedDateKey) ?? null
  const todayKey = formatLocalDateKey(Math.floor(Date.now() / 1000))
  const totalDays = daysInMonth(calYear, calMonth)
  const firstDayJs = new Date(calYear, calMonth - 1, 1).getDay()
  const leadingBlanks = (firstDayJs + 6) % 7 // Monday first

  const cells: (number | null)[] = []
  for (let i = 0; i < leadingBlanks; i++) cells.push(null)
  for (let d = 1; d <= totalDays; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (number | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7))
  }

  function shiftMonth(delta: number) {
    let m = calMonth + delta
    let y = calYear
    if (m < 1) {
      m = 12
      y -= 1
    } else if (m > 12) {
      m = 1
      y += 1
    }
    setCalYear(y)
    setCalMonth(m)
  }

  const needsMood = !record?.mood && !showCalendar
  useEffect(() => {
    if (!needsMood) return
    let active = true
    void repo.latestMood(new Date()).then(value => {
      if (active) setFallbackMood(value)
    }).catch(err => { if (active) setLoadError(String(err)) })
    return () => { active = false }
  }, [repo, needsMood, todayKey, dataRevision, retry])
  if (loadError) return <Button title={`${loadError} ↻`} action={() => setRetry(n => n + 1)} />

  if (showDetail || showPoster) {
    return (
      <RecordPage
        paused={weatherPaused}
        key={selectedDateKey}
        dateKey={selectedDateKey}
        repo={repo}
        exercises={exercises}
        locale={locale}
        palette={palette}
        record={record}
        poster={showPoster}
        onPoster={setShowPoster}
        onClose={() => {
          setShowDetail(false)
          setShowPoster(false)
        }}
        onChanged={onDataChanged}
      />
    )
  }
  const mood = record?.mood ?? (needsMood ? fallbackMood : null)
  const isFutureDay = selectedDateKey > todayKey
  const isInProgressToday = Boolean(activeSessionSummary && selectedDateKey === todayKey)
  const hasRecord = Boolean(record)
  const activeOrRecorded = hasRecord || isInProgressToday
  const showDayDetails = !isFutureDay || activeOrRecorded
  const datePrefix = t(locale, "homeDateMonthDayWeekday", { month: selM, day, weekday })
  const statusSuffix = isInProgressToday
    ? ` · ${t(locale, "homeInProgress")}`
    : record?.incomplete
      ? ` · ${t(locale, "homeIncomplete")}`
      : ""
  const displayTitle = activeOrRecorded
    ? (record?.dayNames.join(" · ") || activeSessionSummary?.dayName || t(locale, "homeDefaultRecordName"))
    : t(locale, "homeRest")
  const userNoteText = record?.userNotes?.filter((n) => n.trim().length > 0).join(" · ") ?? ""
  const freeOnly = Boolean(record && record.setCount === 0 && record.freeRecordCount > 0)
  const [todayY, todayM] = todayKey.split("-").map(Number)
  const showTodayChip =
    selectedDateKey !== todayKey || calMonth !== todayM || calYear !== todayY

  const HERO_TOP_PAD = 12
  const HERO_HEIGHT = 158
  const DAY_CARD_TOP_Y = HERO_TOP_PAD + HERO_HEIGHT + LAYOUT.componentGap

  return (
    <GeometryReader frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      {(viewportGeo) => {
        const viewW = Math.max(320, viewportGeo.size.width)
        const viewH = Math.max(680, viewportGeo.size.height)
        return (
        <ZStack>
          <ZStack
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            background={palette.bg}
            ignoresSafeArea={{ regions: "container", edges: "all" }}
            allowsHitTesting={false}
          >
            {mood ? (
              <YoursWeatherScene
                key={mood}
                light={palette.brightness === "light"}
                mood={mood}
                paused={weatherPaused}
                showMoodEmojis={showCalendar}
                ledgeTop={(showCalendar ? DAY_CARD_TOP_Y : viewH) + viewportGeo.safeAreaInsets.top}
                ledgeInset={LAYOUT.pageInset}
              />
            ) : null}
          </ZStack>
          <ScrollView
            tint={palette.accent}
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          >
            <ZStack
              alignment="topLeading"
              frame={{ width: viewW, minHeight: viewH, alignment: "topLeading" }}
            >
              {/* Layer 2: Hero (158) + gap (16) + Day Card (exact y = DAY_CARD_TOP_Y) + Calendar */}
              <VStack
                alignment="leading"
                spacing={LAYOUT.componentGap}
                padding={{
                  horizontal: LAYOUT.pageInset,
                  top: HERO_TOP_PAD,
                  bottom: 28,
                }}
                frame={{ width: viewW, alignment: "topLeading" }}
              >
                {/* Hero header: giant date numeral (when calendar visible & no mood) + gear button */}
                <HStack alignment="top" frame={{ height: showCalendar ? HERO_HEIGHT : 44 }}>
                  {showCalendar && !mood ? (
                    <Text
                      font={Math.min(205, (viewW - 2 * LAYOUT.pageInset - 60) / 1.2)}
                      fontWeight="black"
                      fontWidth="condensed"
                      fixedSize={true}
                      foregroundStyle={activeOrRecorded ? palette.accent : palette.fg}
                      opacity={activeOrRecorded ? 0.4 : 0.08}
                      monospacedDigit={true}
                      frame={{ height: HERO_HEIGHT }}
                    >
                      {String(day)}
                    </Text>
                  ) : null}
                  <Spacer />
                  <Button
                    action={() => {
                      HapticFeedback.selection()
                      setShowConfig(!showConfig)
                    }}
                    buttonStyle="plain"
                  >
                    <ZStack frame={{ width: 44, height: 44 }}>
                      <Image
                        systemName="gearshape"
                        font={19}
                        foregroundStyle={palette.muted}
                      />
                    </ZStack>
                  </Button>
                </HStack>

                {/* Merged HomeDayWidget (Day Card + Calendar hidden together when showCalendar is false) */}
                {showCalendar ? (
                  <VStack
                    alignment="leading"
                    spacing={0}
                    padding={{ horizontal: 20, vertical: 18 }}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                    glassEffect={{
                      glass: UIGlass.regular()
                        .tint(
                          palette.brightness === "light"
                            ? "rgba(255, 255, 255, 0.58)"
                            : "rgba(36, 36, 49, 0.48)",
                        )
                        .interactive(true),
                      shape: { type: "rect", cornerRadius: 28, style: "continuous" },
                    }}
                    overlay={
                      <RoundedRectangle
                        cornerRadius={28}
                        style="continuous"
                        fill="clear"
                        stroke={{
                          shapeStyle:
                            palette.brightness === "dark"
                              ? "rgba(255, 255, 255, 0.16)"
                              : "rgba(255, 255, 255, 0.85)",
                          strokeStyle: { lineWidth: 1 },
                        }}
                        allowsHitTesting={false}
                      />
                    }
                    shadow={{
                      color:
                        palette.brightness === "dark"
                          ? "rgba(0, 0, 0, 0.32)"
                          : "rgba(0, 0, 0, 0.10)",
                      radius: 26,
                      y: 12,
                    }}
                    onTapGesture={
                      hasRecord
                        ? () => setShowDetail(true)
                        : isInProgressToday
                          ? onOpenActiveWorkout
                          : undefined
                    }
                    onLongPressGesture={hasRecord ? () => setShowPoster(true) : undefined}
                  >
            <Text font={12} fontWeight="heavy" foregroundStyle={palette.muted}>
              {`${datePrefix}${statusSuffix}`}
            </Text>

            {showDayDetails ? (
              <VStack alignment="leading" spacing={14} padding={{ top: 6 }} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text
                  font={24}
                  fontWeight="heavy"
                  lineLimit={2}
                  foregroundStyle={activeOrRecorded ? palette.fg : palette.muted}
                >
                  {displayTitle}
                </Text>

                {record ? (
                  <HStack alignment="bottom" spacing={20}>
                    {!freeOnly ? (
                      <HStack alignment="bottom" spacing={4}>
                        <Text font={30} fontWeight="heavy" monospacedDigit={true} foregroundStyle={palette.fg}>
                          {formatVolume(record.totalVolume)}
                        </Text>
                        <Text font={13} fontWeight="heavy" foregroundStyle={palette.muted} padding={{ bottom: 3 }}>
                          {t(locale, "workoutUnitKg")}
                        </Text>
                      </HStack>
                    ) : null}
                    {!freeOnly ? (
                      <HStack alignment="bottom" spacing={4}>
                        <Text font={30} fontWeight="heavy" monospacedDigit={true} foregroundStyle={palette.fg}>
                          {String(record.setCount)}
                        </Text>
                        <Text font={13} fontWeight="heavy" foregroundStyle={palette.muted} padding={{ bottom: 3 }}>
                          {t(locale, "homeMetricSetsUnit")}
                        </Text>
                      </HStack>
                    ) : null}
                    {record.freeRecordCount > 0 ? (
                      <HStack alignment="bottom" spacing={4}>
                        <Text font={30} fontWeight="heavy" monospacedDigit={true} foregroundStyle={palette.fg}>
                          {String(record.freeRecordCount)}
                        </Text>
                        <Text font={13} fontWeight="heavy" foregroundStyle={palette.muted} padding={{ bottom: 3 }}>
                          {t(locale, "homeMetricItemsUnit")}
                        </Text>
                      </HStack>
                    ) : null}
                    <HStack alignment="bottom" spacing={4}>
                      <Text font={30} fontWeight="heavy" monospacedDigit={true} foregroundStyle={palette.fg}>
                        {String(Math.floor(record.durationSeconds / 60))}
                      </Text>
                      <Text font={13} fontWeight="heavy" foregroundStyle={palette.muted} padding={{ bottom: 3 }}>
                        {t(locale, "homeMetricMinutesUnit")}
                      </Text>
                    </HStack>
                  </HStack>
                ) : null}

                {userNoteText.length > 0 ? (
                  <HStack
                    padding={{ horizontal: 14 }}
                    frame={{ maxWidth: "infinity", height: 40, alignment: "leading" }}
                    background={palette.segmentedTrack}
                    clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
                  >
                    <Text
                      font={13}
                      fontWeight="semibold"
                      lineLimit={1}
                      foregroundStyle={palette.fg}
                    >
                      {userNoteText}
                    </Text>
                  </HStack>
                ) : null}
              </VStack>
            ) : null}
                  </VStack>
                ) : null}

                {showConfig ? (
            <YoursGlassCard glass={Boolean(mood)} palette={palette}>
              <Toggle
                title={t(locale, "homeCalendar")}
                value={showCalendar}
                onChanged={onToggleShowCalendar}
              />
            </YoursGlassCard>
          ) : null}

          {showCalendar ? (
            <YoursGlassCard glass={false} radius={26} padding={16} palette={palette}>
              <HStack spacing={10}>
                <Text font={18} fontWeight="heavy" foregroundStyle={palette.fg}>
                  {t(locale, "homeMonthTitle", { year: calYear, month: calMonth })}
                </Text>
                <Spacer />
                {showTodayChip ? (
                  <Button
                    action={() => {
                      HapticFeedback.selection()
                      const now = new Date()
                      setCalYear(now.getFullYear())
                      setCalMonth(now.getMonth() + 1)
                      onSelectDate(todayKey)
                    }}
                    buttonStyle="plain"
                  >
                    <Text
                      font={12}
                      fontWeight="heavy"
                      foregroundStyle={palette.fg}
                      padding={{ horizontal: 12, vertical: 6 }}
                      background={palette.panel}
                      clipShape={{ type: "capsule", style: "continuous" }}
                      overlay={
                        <RoundedRectangle
                          cornerRadius={999}
                          fill="clear"
                          stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                          allowsHitTesting={false}
                        />
                      }
                    >
                      {t(locale, "homeToday")}
                    </Text>
                  </Button>
                ) : null}
                <HStack spacing={14}>
                  <Button
                    action={() => {
                      HapticFeedback.selection()
                      shiftMonth(-1)
                    }}
                    buttonStyle="plain"
                  >
                    <Image systemName="chevron.left" font={14} foregroundStyle={palette.muted} />
                  </Button>
                  <Button
                    action={() => {
                      HapticFeedback.selection()
                      shiftMonth(1)
                    }}
                    buttonStyle="plain"
                  >
                    <Image systemName="chevron.right" font={14} foregroundStyle={palette.muted} />
                  </Button>
                </HStack>
              </HStack>

              <LazyVGrid
                columns={CALENDAR_COLUMNS}
                spacing={4}
                padding={{ top: 6 }}
                frame={{ maxWidth: "infinity" }}
              >
                {weekdays.map((label) => (
                  <Text
                    key={`wd-${label}`}
                    font={12}
                    fontWeight="bold"
                    foregroundStyle={palette.subtle}
                    frame={{ height: 22 }}
                  >
                    {label.trim()}
                  </Text>
                ))}
                {cells.map((dayNum, idx) => {
                  if (dayNum == null) {
                    return <Text key={`e-${idx}`} frame={{ width: 40, height: 46 }}>{" "}</Text>
                  }
                  const key = `${calYear}-${pad2(calMonth)}-${pad2(dayNum)}`
                  const isSelected = key === selectedDateKey
                  const isToday = key === todayKey
                  const isFuture = key > todayKey
                  const rec = (sameMonth ? dailyRecords : otherMonth).get(key)
                  const hasWorkout = Boolean(
                    rec && (rec.sessionCount > 0 || rec.setCount > 0 || rec.freeRecordCount > 0)
                  )
                  return (
                    <Button
                      key={key}
                      action={() => {
                        if (!isSelected) {
                          HapticFeedback.selection()
                          onSelectDate(key)
                        }
                      }}
                      buttonStyle="plain"
                      frame={{ height: 46 }}
                    >
                      <ZStack
                        frame={{ width: 40, height: 40 }}
                        background={isSelected ? palette.fg : "clear"}
                        clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                        overlay={
                          !isSelected && isToday ? (
                            <RoundedRectangle
                              cornerRadius={12}
                              style="continuous"
                              fill="clear"
                              stroke={{
                                shapeStyle:
                                  palette.brightness === "light"
                                    ? "rgba(31, 26, 23, 0.40)"
                                    : "rgba(242, 240, 237, 0.40)",
                                strokeStyle: { lineWidth: 1.5 },
                              }}
                              allowsHitTesting={false}
                            />
                          ) : undefined
                        }
                      >
                        <Text
                          font={15}
                          fontWeight={isSelected || isToday ? "heavy" : "semibold"}
                          foregroundStyle={
                            isSelected ? palette.bg : isFuture ? palette.subtle : palette.fg
                          }
                          monospacedDigit={true}
                        >
                          {String(dayNum)}
                        </Text>
                        {!isSelected && hasWorkout ? (
                          <VStack frame={{ maxHeight: "infinity" }} padding={{ bottom: 4 }}>
                            <Spacer />
                            <Circle fill={palette.accent} frame={{ width: 5, height: 5 }} />
                          </VStack>
                        ) : null}
                      </ZStack>
                    </Button>
                  )
                })}
              </LazyVGrid>
            </YoursGlassCard>
          ) : null}

          {activeSessionSummary ? (
            <Button action={onOpenActiveWorkout} buttonStyle="plain">
              <YoursGlassCard glass={Boolean(mood)} palette={palette}>
                <HStack>
                  <Image systemName="bolt.fill" foregroundStyle={palette.accent} />
                  <Text font={TYPOGRAPHY.cardTitle} fontWeight="bold" foregroundStyle={palette.fg}>
                    {`${t(locale, "homeInProgress")} · ${activeSessionSummary.dayName}`}
                  </Text>
                  <Spacer />
                  <Text font={TYPOGRAPHY.bodyMuted} fontWeight="semibold" foregroundStyle={palette.accent}>
                    {uiText(locale, "继续 ›", "Resume ›", "続ける ›")}
                  </Text>
                </HStack>
                <Text font={TYPOGRAPHY.bodyMuted} foregroundStyle={palette.muted} monospacedDigit={true}>
                  {uiText(
                    locale,
                    `已完成 ${activeSessionSummary.doneSets} / ${activeSessionSummary.totalSets} 组`,
                    `${activeSessionSummary.doneSets} / ${activeSessionSummary.totalSets} sets done`,
                    `${activeSessionSummary.doneSets} / ${activeSessionSummary.totalSets} セット完了`,
                  )}
                </Text>
              </YoursGlassCard>
            </Button>
          ) : null}
            </VStack>
          </ZStack>
        </ScrollView>
        </ZStack>
        )
      }}
    </GeometryReader>
  )
}

function RecordPage({
  paused,
  dateKey,
  repo,
  exercises,
  locale,
  palette,
  record,
  poster,
  onPoster,
  onClose,
  onChanged,
}: {
  paused: boolean
  dateKey: string
  repo: LocalTrainingRepository
  exercises: CustomExercise[]
  locale: AppLocale
  palette: YoursPalette
  record: DailyTrainingRecord | null
  poster: boolean
  onPoster: (v: boolean) => void
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const [sessions, setSessions] = useState<SessionWithLogs[] | null>(null)
  const [error, setError] = useState("")
  async function load() {
    try {
      const items = await repo.listSessionsForDate(dateKey)
      setSessions(items)
      if (!items.length) onClose()
    } catch (e) {
      setError(String(e))
    }
  }
  useEffect(() => {
    void load()
  }, [dateKey])
  if (!sessions || error)
    return (
      <VStack spacing={12} padding={24} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Button
          title={uiText(locale, "返回", "Back", "戻る")}
          action={() => {
            onPoster(false)
            onClose()
          }}
        />
        <Text foregroundStyle={palette.muted}>
          {error || uiText(locale, "正在读取训练记录…", "Loading workout records…", "トレーニング記録を読み込み中…")}
        </Text>
      </VStack>
    )
  const sessionMood = sessions.find((s) => s.session.mood)?.session.mood ?? null
  const effectiveRecord = record ? { ...record, mood: record.mood ?? sessionMood } : null
  if (poster && effectiveRecord)
    return (
      <SharePosterSheet
        paused={paused}
        record={effectiveRecord}
        sessions={sessions}
        locale={locale}
        palette={palette}
        onClose={() => onPoster(false)}
      />
    )
  return (
    <WorkoutRecordDetailView
      paused={paused}
      dateKey={dateKey}
      sessions={sessions}
      repo={repo}
      exercises={exercises}
      locale={locale}
      palette={palette}
      onClose={onClose}
      onOpenPoster={record ? () => onPoster(true) : undefined}
      onChanged={async () => {
        await Promise.all([load(), onChanged()])
      }}
    />
  )
}

interface SessionEditDraft {
  startH: string
  startM: string
  endH: string
  endM: string
  note: string
  mood: WorkoutMood | null
}

interface LogEditDraft {
  weight: string
  reps: string
  duration: string
  rest: string
  note: string
}

function unixToHM(unix: number): { h: string; m: string } {
  const d = new Date(unix * 1000)
  return { h: pad2(d.getHours()), m: pad2(d.getMinutes()) }
}

function applyHM(baseUnix: number, hStr: string, mStr: string): number {
  const d = new Date(baseUnix * 1000)
  const h = Math.max(0, Math.min(23, parseInt(hStr, 10) || 0))
  const m = Math.max(0, Math.min(59, parseInt(mStr, 10) || 0))
  d.setHours(h, m, 0, 0)
  return Math.floor(d.getTime() / 1000)
}

function WorkoutRecordDetailView({
  paused = false,
  dateKey,
  sessions,
  repo,
  exercises,
  locale,
  palette,
  onClose,
  onOpenPoster,
  onChanged,
}: {
  paused?: boolean
  dateKey: string
  sessions: SessionWithLogs[]
  repo: LocalTrainingRepository
  exercises: CustomExercise[]
  locale: AppLocale
  palette: YoursPalette
  onClose: () => void
  onOpenPoster?: () => void
  onChanged: () => Promise<void>
}) {
  const [backfillSessionId, setBackfillSessionId] = useState<number | null>(null)
  const [pending, setPending] = useState<HistoryChange["logs"]>([])
  const [failure, setFailure] = useState("")
  const [lock] = useState(() => ({ busy: false, next: -1 }))
  const [saving, setSaving] = useState(false)
  const [sessionDrafts, setSessionDrafts] = useState<Record<number, SessionEditDraft>>({})
  const [logDrafts, setLogDrafts] = useState<Record<number, LogEditDraft>>({})
  const burst = useMoodBurstController(paused)

  function getSessionDraft(session: SessionWithLogs["session"]): SessionEditDraft {
    if (sessionDrafts[session.id]) return sessionDrafts[session.id]
    const st = unixToHM(session.startedAt)
    const en = unixToHM(session.endedAt ?? session.startedAt)
    return {
      startH: st.h,
      startM: st.m,
      endH: en.h,
      endM: en.m,
      note: session.note,
      mood: session.mood,
    }
  }

  function patchSessionDraft(
    session: SessionWithLogs["session"],
    patch: Partial<SessionEditDraft>,
  ) {
    const cur = getSessionDraft(session)
    setSessionDrafts((prev) => ({ ...prev, [session.id]: { ...cur, ...patch } }))
  }

  function getLogDraft(log: SessionWithLogs["logs"][number]): LogEditDraft {
    if (logDrafts[log.id]) return logDrafts[log.id]
    return {
      weight: log.hasActualValues && log.actualWeight == null ? "" : String(log.weight),
      reps: log.hasActualValues && log.actualReps == null ? "" : String(log.reps),
      duration: log.hasActualValues && log.actualDurationSeconds == null ? "" : String(log.durationSeconds),
      rest: log.restSeconds != null ? String(log.restSeconds) : "",
      note: log.note,
    }
  }

  function patchLogDraft(log: SessionWithLogs["logs"][number], patch: Partial<LogEditDraft>) {
    const cur = getLogDraft(log)
    setLogDrafts((prev) => ({ ...prev, [log.id]: { ...cur, ...patch } }))
  }

  async function saveAllEdits() {
    if (lock.busy) return
    lock.busy = true
    setSaving(true)
    setFailure("")
    try {
      const changes: HistoryChange[] = []
      for (const { session, logs } of sessions) {
        if (session.endedAt == null) continue
        const change: HistoryChange = { sessionId: session.id, logs: [] }
        const sd = sessionDrafts[session.id]
        if (sd) {
          const nextStart = applyHM(session.startedAt, sd.startH, sd.startM)
          let nextEnd = session.endedAt != null ? applyHM(nextStart, sd.endH, sd.endM) : null
          if (nextEnd != null && nextEnd < nextStart) {
            const nextDay = new Date(nextEnd * 1000)
            nextDay.setDate(nextDay.getDate() + 1)
            nextEnd = Math.floor(nextDay.getTime() / 1000)
          }
          const st = unixToHM(session.startedAt), en = unixToHM(session.endedAt)
          const changed = st.h !== sd.startH || st.m !== sd.startM || en.h !== sd.endH || en.m !== sd.endM
          if (![sd.startH, sd.endH, sd.startM, sd.endM].every((v, i) => /^\d{1,2}$/.test(v) && Number(v) < (i < 2 ? 24 : 60))) {
            throw new Error(uiText(locale, "请检查起止时间", "Check workout times", "時刻を確認してください"))
          }
          change.meta = {
            startedAt: changed ? nextStart : session.startedAt,
            endedAt: changed ? nextEnd : session.endedAt,
            note: sd.note,
            mood: sd.mood,
          }
        }
        for (const log of [...logs, ...pending.filter(l => l.sessionId === session.id)]) {
          if (log.id > 0 && !logDrafts[log.id]) continue
          const ld = getLogDraft(log)
          const number = (text: string, decimal = false) => {
            const v = text.trim()
            if (!v) return null
            if (!(decimal ? /^\d+(\.\d+)?$/ : /^\d+$/).test(v) || Number(v) > Number.MAX_SAFE_INTEGER) {
              throw new Error(`${log.exerciseName}: ${uiText(locale, "请检查数值", "Invalid number", "数値を確認してください")}`)
            }
            return Number(v)
          }
          const weight = number(ld.weight, true), reps = number(ld.reps), duration = number(ld.duration)
          if (log.id < 0 && !reps) throw new Error(`${log.exerciseName}: ${uiText(locale, "请填写次数", "Enter reps", "回数を入力してください")}`)
          change.logs.push({ ...log, weight: weight ?? 0, reps: reps ?? 0, durationSeconds: duration ?? 0,
            actualWeight: weight, actualReps: log.recordMode === "free" ? null : reps,
            actualDurationSeconds: log.recordMode === "free" ? duration : null,
            restSeconds: number(ld.rest), note: ld.note, noteEdited: log.noteEdited || ld.note !== log.note })
        }
        if (change.meta || change.logs.length) changes.push(change)
      }
      await repo.saveHistory(changes)
      setPending([])
      setSessionDrafts({})
      setLogDrafts({})
      HapticFeedback.lightImpact()
      await onChanged()
    } catch (err) {
      setFailure(String(err))
    } finally {
      lock.busy = false
      setSaving(false)
    }
  }

  if (backfillSessionId != null) {
    const target = sessions.find((s) => s.session.id === backfillSessionId)
    return (
      <ExercisePickerView
        title={uiText(locale, "补录动作", "Backfill Exercise", "種目を追加記録")}
        exercises={exercises}
        locale={locale}
        palette={palette}
        onCancel={() => setBackfillSessionId(null)}
        onPick={async (ex) => {
          if (target) {
            const id = lock.next--
            setPending(prev => [...prev, {
              id, syncId: "", remoteId: null, rir: null, hasActualValues: true,
              syncStatus: "pending", createdAt: target.session.startedAt,
              sessionId: target.session.id,
              routineId: target.session.routineId,
              dayId: target.session.dayId,
              exerciseName: ex.chineseName || ex.englishName,
              actionIndex: id,
              setIndex: 1,
              recordMode: "standard",
              weight: 0,
              reps: 0,
              durationSeconds: 0,
              actualWeight: null,
              actualReps: null,
              actualDurationSeconds: null,
              restSeconds: null,
              note: "",
              noteEdited: false,
            }])
          }
          setBackfillSessionId(null)
        }}
      />
    )
  }

  const [, mStr, dStr] = dateKey.split("-")
  const headerTitle = uiText(
    locale,
    `${Number(mStr)}月${Number(dStr)}日训练记录`,
    `${Number(mStr)}/${Number(dStr)} Workout`,
    `${Number(mStr)}月${Number(dStr)}日の記録`,
  )

  return (
    <GeometryReader frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      {(geo) => {
        const viewW = Math.max(320, geo.size.width)
        const moodBarWidth = Math.max(220, viewW - (LAYOUT.pageInset + 18) * 2)
        return (
          <ZStack
            alignment="topLeading"
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            background={palette.bg}
          >
            <VStack
              spacing={0}
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              background={palette.bg}
            >
      {/* Top Navigation Bar matching Flutter WorkoutRecordDetailPage screenshot */}
      <HStack
        spacing={14}
        padding={{ horizontal: LAYOUT.pageInset, vertical: 12 }}
        frame={{ maxWidth: "infinity" }}
        background={palette.bg}
      >
        <Button action={onClose} buttonStyle="plain">
          <Image systemName="chevron.left" font={18} fontWeight="semibold" foregroundStyle={palette.fg} />
        </Button>
        <Spacer />
        <Text font={17} fontWeight="bold" foregroundStyle={palette.fg}>
          {headerTitle}
        </Text>
        <Spacer />
        {onOpenPoster ? (
          <Button action={onOpenPoster} buttonStyle="plain">
            <Image systemName="square.and.arrow.up" font={17} foregroundStyle={palette.fg} />
          </Button>
        ) : null}
        <Button action={saveAllEdits} disabled={saving} buttonStyle="plain">
          <Text
            font={15}
            fontWeight="bold"
            foregroundStyle={saving ? palette.muted : palette.accent}
          >
            {saving ? t(locale, "homeSaving") : uiText(locale, "保存", "Save", "保存")}
          </Text>
        </Button>
      </HStack>

      {failure ? <Text foregroundStyle={palette.danger}>{failure}</Text> : null}
      <PageScroll palette={palette}>
        <VStack
          disabled={saving}
          alignment="leading"
          spacing={LAYOUT.componentGap}
          padding={{
            horizontal: LAYOUT.pageInset,
            top: 4,
            bottom: 36,
          }}
        >
          {sessions.map(({ session, logs: saved }) => {
            if (session.endedAt == null) return <Text key={session.id} foregroundStyle={palette.muted}>{uiText(locale, "进行中的训练请返回训练页修改", "Edit ongoing sessions in Workout", "進行中の記録はトレーニング画面で編集してください")}</Text>
            const logs = [...saved, ...pending.filter(l => l.sessionId === session.id)]
            const sd = getSessionDraft(session)
            const groups: { key: string; name: string; logs: typeof logs }[] = []
            for (const log of logs) {
              const gKey = `${log.actionIndex}:${log.exerciseName}`
              const existing = groups.find((g) => g.key === gKey)
              if (existing) existing.logs.push(log)
              else groups.push({ key: gKey, name: log.exerciseName, logs: [log] })
            }

            return (
              <YoursGlassCard key={session.id} radius={24} padding={18} palette={palette}>
                {/* Row 1: Compact Time Range [19]:[16] - [20]:[09] */}
                <HStack spacing={6}>
                  <TextField
                    title="HH"
                    prompt="00"
                    value={sd.startH}
                    onChanged={(startH) => patchSessionDraft(session, { startH })}
                    keyboardType="numberPad"
                    font={15}
                    fontWeight="heavy"
                    monospacedDigit={true}
                    multilineTextAlignment="center"
                    frame={{ width: 38, height: 34 }}
                    background={palette.elevated}
                    clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
                    overlay={
                      <RoundedRectangle
                        cornerRadius={10}
                        style="continuous"
                        fill="clear"
                        stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.75 } }}
                        allowsHitTesting={false}
                      />
                    }
                  />
                  <Text font={15} fontWeight="bold" foregroundStyle={palette.muted}>
                    :
                  </Text>
                  <TextField
                    title="MM"
                    prompt="00"
                    value={sd.startM}
                    onChanged={(startM) => patchSessionDraft(session, { startM })}
                    keyboardType="numberPad"
                    font={15}
                    fontWeight="heavy"
                    monospacedDigit={true}
                    multilineTextAlignment="center"
                    frame={{ width: 38, height: 34 }}
                    background={palette.elevated}
                    clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
                    overlay={
                      <RoundedRectangle
                        cornerRadius={10}
                        style="continuous"
                        fill="clear"
                        stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.75 } }}
                        allowsHitTesting={false}
                      />
                    }
                  />
                  {session.endedAt != null ? (
                    <HStack spacing={6}>
                      <Text font={15} fontWeight="bold" foregroundStyle={palette.fg} padding={{ horizontal: 2 }}>
                        -
                      </Text>
                      <TextField
                        title="HH"
                        prompt="00"
                        value={sd.endH}
                        onChanged={(endH) => patchSessionDraft(session, { endH })}
                        keyboardType="numberPad"
                        font={15}
                        fontWeight="heavy"
                        monospacedDigit={true}
                        multilineTextAlignment="center"
                        frame={{ width: 38, height: 34 }}
                        background={palette.elevated}
                        clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
                        overlay={
                          <RoundedRectangle
                            cornerRadius={10}
                            style="continuous"
                            fill="clear"
                            stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.75 } }}
                            allowsHitTesting={false}
                          />
                        }
                      />
                      <Text font={15} fontWeight="bold" foregroundStyle={palette.muted}>
                        :
                      </Text>
                      <TextField
                        title="MM"
                        prompt="00"
                        value={sd.endM}
                        onChanged={(endM) => patchSessionDraft(session, { endM })}
                        keyboardType="numberPad"
                        font={15}
                        fontWeight="heavy"
                        monospacedDigit={true}
                        multilineTextAlignment="center"
                        frame={{ width: 38, height: 34 }}
                        background={palette.elevated}
                        clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
                        overlay={
                          <RoundedRectangle
                            cornerRadius={10}
                            style="continuous"
                            fill="clear"
                            stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.75 } }}
                            allowsHitTesting={false}
                          />
                        }
                      />
                    </HStack>
                  ) : null}
                  <Spacer />
                </HStack>

                {/* Row 2: 5-Mood Real Emoji Picker Bar with root-level 60fps burst overlay */}
                <YoursMoodPicker
                  value={sd.mood}
                  onChanged={(nextMood) => patchSessionDraft(session, { mood: nextMood })}
                  onBurst={(m, buttonCenterX) => burst.trigger(m, buttonCenterX, 140)}
                  barWidth={moodBarWidth}
                  horizontalOffset={LAYOUT.pageInset + 18}
                  palette={palette}
                  locale={locale}
                  reduceMotion={paused}
                />

                {/* Row 3: Minimal Session Note Field */}
                <TextField
                  title={uiText(locale, "训练备注", "Workout Note", "トレーニングメモ")}
                  prompt={uiText(locale, "训练备注", "Workout note", "トレーニングメモ")}
                  value={sd.note}
                  onChanged={(note) => patchSessionDraft(session, { note })}
                  font={14}
                  foregroundStyle={palette.fg}
                  padding={{ vertical: 4 }}
                />

                {/* Grouped Exercise Set Cards */}
                {logs.length === 0 ? (
                  <VStack alignment="leading" spacing={8} padding={{ top: 6 }}>
                    <Text font={13} foregroundStyle={palette.muted}>
                      {uiText(
                        locale,
                        "该场次暂无组记录，可选择动作补录。",
                        "No sets logged yet. Pick an exercise to backfill.",
                        "まだセット記録がありません。種目を選んで追加できます。",
                      )}
                    </Text>

                  </VStack>
                ) : (
                  <VStack alignment="leading" spacing={16} padding={{ top: 4 }} frame={{ maxWidth: "infinity" }}>
                    {groups.map((group, groupIdx) => (
                      <VStack
                        key={group.key}
                        alignment="leading"
                        spacing={10}
                        frame={{ maxWidth: "infinity", alignment: "leading" }}
                      >
                        {groupIdx > 0 ? (
                          <RoundedRectangle
                            cornerRadius={0}
                            fill={palette.border}
                            frame={{ maxWidth: "infinity", height: 0.5 }}
                          />
                        ) : null}
                        <HStack frame={{ maxWidth: "infinity" }}>
                          <Text font={18} fontWeight="heavy" foregroundStyle={palette.fg}>
                            {exerciseLabel(group.name, locale)}
                          </Text>
                          <Spacer />
                          <Text font={12} foregroundStyle={palette.muted} monospacedDigit={true}>
                            {uiText(
                              locale,
                              `${group.logs.length} 组记录`,
                              `${group.logs.length} sets`,
                              `${group.logs.length} セット`,
                            )}
                          </Text>
                        </HStack>

                        {group.logs.map((log) => {
                          const ld = getLogDraft(log)
                          return (
                            <VStack
                              key={log.id}
                              alignment="leading"
                              spacing={8}
                              padding={12}
                              frame={{ maxWidth: "infinity", alignment: "leading" }}
                              background={palette.surface}
                              clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
                              overlay={
                                <RoundedRectangle
                                  cornerRadius={14}
                                  style="continuous"
                                  fill="clear"
                                  stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.75 } }}
                                  allowsHitTesting={false}
                                />
                              }
                            >
                              <HStack spacing={8}>
                                <Text
                                  font={13}
                                  fontWeight="heavy"
                                  foregroundStyle={palette.fg}
                                  monospacedDigit={true}
                                  padding={{ horizontal: 10, vertical: 6 }}
                                  background={palette.elevated}
                                  clipShape={{ type: "rect", cornerRadius: 8, style: "continuous" }}
                                  overlay={
                                    <RoundedRectangle
                                      cornerRadius={8}
                                      style="continuous"
                                      fill="clear"
                                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.5 } }}
                                      allowsHitTesting={false}
                                    />
                                  }
                                >
                                  {String(log.setIndex)}
                                </Text>

                                <HStack
                                  spacing={4}
                                  padding={{ horizontal: 10, vertical: 5 }}
                                  background={palette.elevated}
                                  clipShape={{ type: "rect", cornerRadius: 8, style: "continuous" }}
                                  overlay={
                                    <RoundedRectangle
                                      cornerRadius={8}
                                      style="continuous"
                                      fill="clear"
                                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.5 } }}
                                      allowsHitTesting={false}
                                    />
                                  }
                                >
                                  <TextField
                                    title="kg"
                                    prompt="0"
                                    value={ld.weight}
                                    onChanged={(weight) => patchLogDraft(log, { weight })}
                                    keyboardType="decimalPad"
                                    font={14}
                                    fontWeight="heavy"
                                    monospacedDigit={true}
                                    multilineTextAlignment="center"
                                    frame={{ width: 42 }}
                                  />
                                  <Text font={12} foregroundStyle={palette.muted}>
                                    {t(locale, "workoutUnitKg")}
                                  </Text>
                                </HStack>

                                <Text font={13} foregroundStyle={palette.muted}>
                                  ×
                                </Text>

                                <HStack
                                  spacing={4}
                                  padding={{ horizontal: 10, vertical: 5 }}
                                  background={palette.elevated}
                                  clipShape={{ type: "rect", cornerRadius: 8, style: "continuous" }}
                                  overlay={
                                    <RoundedRectangle
                                      cornerRadius={8}
                                      style="continuous"
                                      fill="clear"
                                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.5 } }}
                                      allowsHitTesting={false}
                                    />
                                  }
                                >
                                  <TextField
                                    title={log.recordMode === "free" ? "s" : "reps"}
                                    prompt="0"
                                    value={log.recordMode === "free" ? ld.duration : ld.reps}
                                    onChanged={(v) =>
                                      log.recordMode === "free"
                                        ? patchLogDraft(log, { duration: v })
                                        : patchLogDraft(log, { reps: v })
                                    }
                                    keyboardType="numberPad"
                                    font={14}
                                    fontWeight="heavy"
                                    monospacedDigit={true}
                                    multilineTextAlignment="center"
                                    frame={{ width: 34 }}
                                  />
                                  <Text font={12} foregroundStyle={palette.muted}>
                                    {log.recordMode === "free"
                                      ? t(locale, "workoutUnitSeconds")
                                      : t(locale, "workoutUnitReps")}
                                  </Text>
                                </HStack>

                                <HStack
                                  spacing={4}
                                  padding={{ horizontal: 10, vertical: 5 }}
                                  background={palette.elevated}
                                  clipShape={{ type: "rect", cornerRadius: 8, style: "continuous" }}
                                  overlay={
                                    <RoundedRectangle
                                      cornerRadius={8}
                                      style="continuous"
                                      fill="clear"
                                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 0.5 } }}
                                      allowsHitTesting={false}
                                    />
                                  }
                                >
                                  <TextField
                                    title="rest"
                                    prompt="0"
                                    value={ld.rest}
                                    onChanged={(rest) => patchLogDraft(log, { rest })}
                                    keyboardType="numberPad"
                                    font={14}
                                    fontWeight="heavy"
                                    monospacedDigit={true}
                                    multilineTextAlignment="center"
                                    frame={{ width: 38 }}
                                  />
                                  <Text font={12} foregroundStyle={palette.muted}>
                                    {t(locale, "workoutUnitSeconds")}
                                  </Text>
                                </HStack>

                                <Spacer />
                              </HStack>

                              {log.id < 0 ? <Button title={uiText(locale, "取消补录", "Discard new set", "追加を取り消す")}
                                action={() => setPending(prev => prev.filter(l => l.id !== log.id))} /> : null}
                              <TextField
                                title={uiText(locale, "备注", "Note", "メモ")}
                                prompt={uiText(locale, "备注", "Note", "メモ")}
                                value={ld.note}
                                onChanged={(note) => patchLogDraft(log, { note })}
                                font={13}
                                foregroundStyle={palette.fg}
                              />
                            </VStack>
                          )
                        })}
                      </VStack>
                    ))}
                  </VStack>
                )}

                <Button title={uiText(locale, "选择动作补录", "Pick Exercise to Backfill", "種目を選んで追加")}
                  action={() => setBackfillSessionId(session.id)} buttonStyle="bordered" />
                <VStack padding={{ top: 10 }} frame={{ maxWidth: "infinity" }}>
                  <YoursHoldButton
                    title={uiText(locale, "按住删除此场次", "Hold to Delete Session", "長押しでこの記録を削除")}
                    locale={locale}
                    onConfirm={async () => {
                      if (lock.busy) return
                      lock.busy = true
                      setSaving(true)
                      setFailure("")
                      try {
                        await repo.deleteSession(session.id)
                        setPending(prev => prev.filter(l => l.sessionId !== session.id))
                        await onChanged()
                      } catch (err) {
                        setFailure(String(err))
                      } finally {
                        lock.busy = false
                        setSaving(false)
                      }
                    }}
                    palette={palette}
                  />
                </VStack>
              </YoursGlassCard>
            )
          })}
        </VStack>
      </PageScroll>
      </VStack>
      <MoodBurstOverlay controller={burst} />
    </ZStack>
        )
      }}
    </GeometryReader>
  )
}
