// Strict 1:1 port of Flutter Yours Workout Mode (lib/redesign/pages/plan/local_gym_mode_page/):
// - Full-width Top Bar, Scrubber, & 58pt Bottom Button; centered 440pt card deck stage
// - Layer 1: YoursGlassBackdrop (localized 540x540 radial state glow + 480pt condensed numeral)
// - Layer 2: YoursWorkoutCardSurface (155deg state-tinted glass + chromatic rim) for front card,
//   peeking left previous card (when wide), and 3 rear stacked empty cards
// - Layer 3: Real Gaussian-blurred wavy water-level rest frost (YoursWorkoutRestFrostLayer) +
//   bottom floating YoursWorkoutRestControlBar + diagonal sheen sweep
// - Layer 4: Modal sheets (menu / note / rest / pendingReplacement / earlyFinish) & MoodBurstOverlay

import {
  Button,
  DragGesture,
  GeometryReader,
  HStack,
  Image,
  RoundedRectangle,
  Spacer,
  Text,
  TextField,
  VStack,
  ZStack,
  useEffect,
  useRef,
  useState,
  type Color,
} from "scripting"
import { PageScroll } from "../ui/page-scroll"
import { exerciseLabel } from "../assets/exercise-seed"
import type { CustomExercise, RecordMode, WorkoutMood } from "../data/models"
import { normalizeRecordMode, normalizeTargetSetsForRecordMode } from "../data/models"
import { formatDuration } from "../data/stats"
import { t, uiText, type AppLocale } from "../l10n/index"
import { YoursGlassTabs } from "../ui/glass"
import { sheenStart } from "../workout/rest-timer"
import { MoodBurstOverlay, useMoodBurstController, YoursMoodPicker } from "../ui/mood-picker"
import { LAYOUT, type YoursPalette } from "../ui/theme"
import {
  YoursGlassBackdrop,
  YoursGlassRestPill,
  YoursWorkoutCardSurface,
  YoursWorkoutNoteStrip,
  YoursWorkoutPrimaryButton,
  YoursWorkoutRestControlBar,
  YoursWorkoutRestFrostLayer,
  YoursWorkoutScrubber,
  useClock,
  YoursWorkoutSheenOverlay,
  YoursWorkoutStepperField,
  type ScrubberItem,
} from "../ui/workout-components"
import {
  computeCardPose,
  deckPosition,
  deckLayers,
  DECK_SUCCESS_DWELL_MS,
  resolveDeckDropIndex,
} from "../workout/deck"
import type { GymSetCardViewModel, WorkoutSessionController } from "../workout/session-controller"
import { ExercisePickerView } from "./exercises"

const WORKOUT_CARD_RADIUS = 30
const REST_PRESET_SECONDS = [0, 60, 90, 120, 180]

type ActiveSheet =
  | null
  | { kind: "menu" }
  | { kind: "note" }
  | { kind: "rest" }
  | { kind: "earlyFinish" }

interface PendingReplacement {
  actionIndex: number
  exercise: CustomExercise
  recordMode: RecordMode
  setsText: string
  repsText: string
  weightText: string
  durationText: string
  restText: string
  noteText: string
}

function modalScrimBg(palette: YoursPalette): Color {
  return palette.brightness === "light" ? "rgba(0, 0, 0, 0.28)" : "rgba(0, 0, 0, 0.56)"
}

function SheetShell({
  title,
  palette,
  onClose,
  children,
}: {
  title: string
  palette: YoursPalette
  onClose: () => void
  children: unknown
}) {
  return (
    <ZStack
      alignment="bottom"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={modalScrimBg(palette)}
      onTapGesture={onClose}
    >
      <VStack
        alignment="leading"
        spacing={14}
        padding={{ horizontal: 20, top: 16, bottom: 26 }}
        frame={{ maxWidth: 460, alignment: "leading" }}
        background={palette.elevated}
        clipShape={{ type: "rect", cornerRadius: 28, style: "continuous" }}
        overlay={
          <RoundedRectangle
            cornerRadius={28}
            style="continuous"
            fill="clear"
            stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
            allowsHitTesting={false}
          />
        }
        shadow={{ color: "rgba(0, 0, 0, 0.25)", radius: 24, y: -4 }}
        onTapGesture={() => {}}
      >
        <HStack frame={{ maxWidth: "infinity" }}>
          <Spacer />
          <RoundedRectangle
            cornerRadius={999}
            fill={palette.border}
            frame={{ width: 38, height: 4 }}
          />
          <Spacer />
        </HStack>
        <Text font={18} fontWeight="heavy" foregroundStyle={palette.fg}>
          {title}
        </Text>
        {children as never}
      </VStack>
    </ZStack>
  )
}

function FreeClock({ controller, action, set, locale }: {
  controller: WorkoutSessionController; action: number; set: number; locale: AppLocale
}) {
  const seconds = controller.freeSeconds(action, set)
  useClock(seconds != null)
  return seconds == null ? (
    <Button title={uiText(locale, "开始计时", "Start timer", "計測開始")} buttonStyle="borderless"
      action={() => controller.startFreeClock(action, set)} />
  ) : (
    <Button title={`${formatDuration(seconds)} · ${uiText(locale, "停止并填入", "Stop and fill", "停止して入力")}`}
      buttonStyle="borderless" action={() => { void controller.stopFreeClock(action, set) }} />
  )
}

function ElapsedClock({ controller, palette }: { controller: WorkoutSessionController; palette: YoursPalette }) {
  useClock(!controller.finished)
  return (
    <Text
      font={15}
      fontWeight="semibold"
      foregroundStyle={palette.muted}
      monospacedDigit={true}
      padding={{ leading: 6, trailing: controller.finished ? 8 : 2 }}
    >
      {formatDuration(controller.elapsedSeconds)}
    </Text>
  )
}

export function WorkoutModePage({
  controller,
  exercises,
  locale,
  palette,
  reduceMotion,
  onMinimize,
  onFinished,
}: {
  controller: WorkoutSessionController
  exercises: CustomExercise[]
  locale: AppLocale
  palette: YoursPalette
  reduceMotion: boolean
  onMinimize: () => void
  onFinished: (options?: { openPoster?: boolean }) => Promise<void>
}) {
  const [dragX, setDragX] = useState(0)
  const [scrubPos, setScrubPos] = useState<number | null>(null)
  const [, setTick] = useState(0)
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null)
  const [pendingReplacement, setPendingReplacement] = useState<PendingReplacement | null>(null)
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null)
  const [finishMood, setFinishMood] = useState<WorkoutMood | null>(controller.session?.mood ?? null)
  const [finishNote, setFinishNote] = useState(controller.session?.note ?? "")
  const [finishing, setFinishing] = useState(false)
  const [finishError, setFinishError] = useState<string | null>(null)
  const [successFlash, setSuccessFlash] = useState(false)
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const burst = useMoodBurstController(reduceMotion)

  useEffect(() => {
    return () => {
      if (dwellTimerRef.current) {
        clearTimeout(dwellTimerRef.current)
        dwellTimerRef.current = null
      }
    }
  }, [])

  const deadline = controller.restTimer.active && !controller.finished ? controller.restTimer.deadlineMs : null
  useEffect(() => {
    if (deadline == null) return
    let id: ReturnType<typeof setTimeout>
    function check(end: number) {
      if (!controller.restTimer.active || controller.restTimer.deadlineMs !== end) return
      const delay = end - Date.now()
      if (delay > 0) {
        id = setTimeout(() => check(end), delay)
        return
      }
      controller.tickRest()
      setTick(n => n + 1)
    }
    check(deadline)
    return () => clearTimeout(id)
  }, [controller, deadline])

  if (!controller.session) {
    return (
      <VStack
        spacing={12}
        padding={24}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        background={palette.bg}
      >
        <Text foregroundStyle={palette.muted}>{t(locale, "workoutNoActions")}</Text>
        <Button title={t(locale, "commonCancel")} action={onMinimize} buttonStyle="bordered" />
      </VStack>
    )
  }

  if (replacingIndex != null) {
    const targetAction = controller.actions[replacingIndex]
    return (
      <ExercisePickerView
        title={t(locale, "workoutReplaceExercise")}
        exercises={exercises}
        locale={locale}
        palette={palette}
        onCancel={() => setReplacingIndex(null)}
        onPick={(ex) => {
          const mode = normalizeRecordMode(targetAction?.recordMode)
          setPendingReplacement({
            actionIndex: replacingIndex,
            exercise: ex,
            recordMode: mode,
            setsText: String(normalizeTargetSetsForRecordMode(mode, targetAction?.targetSets)),
            repsText: targetAction?.targetReps != null ? String(targetAction.targetReps) : "10",
            weightText:
              targetAction?.targetWeight != null ? String(targetAction.targetWeight) : "",
            durationText:
              targetAction?.targetDurationSeconds != null
                ? String(targetAction.targetDurationSeconds)
                : "",
            restText: targetAction?.restSeconds != null ? String(targetAction.restSeconds) : "",
            noteText: targetAction?.note ?? "",
          })
          setReplacingIndex(null)
        }}
      />
    )
  }

  const cards = controller.getCardViewModels()
  const currentIdx = controller.flatIndex
  const currentCard = cards[currentIdx] ?? null
  const summary = controller.getSummaryCounts()
  const isRestingActive = deadline != null && deadline > Date.now()
  const restTargetFlat = controller.restTimer.targetFlat

  const setsPerExercise: number[] = controller.actions.map((a) =>
    normalizeTargetSetsForRecordMode(a.recordMode, a.targetSets),
  )
  const exerciseLabels: string[] = controller.actions.map((a) =>
    exerciseLabel(a.exerciseName, locale),
  )
  const scrubberItems: ScrubberItem[] = cards.map((c) => ({
    flatIndex: c.flatIndex,
    exerciseIndex: c.exerciseIndex,
    setIndex: c.setIndex,
    exerciseName: exerciseLabels[c.exerciseIndex],
    status: c.status,
    isRestingHere: Boolean(isRestingActive && restTargetFlat === c.flatIndex),
  }))

  const activeStatus = controller.finished
    ? "done"
    : (currentCard?.status ?? "pending")

  const activeStatusColor =
    activeStatus === "done"
      ? palette.success
      : activeStatus === "expected"
        ? palette.accent
        : palette.subtle

  const backdropSetNumber = controller.finished
    ? Math.max(1, cards.length)
    : (currentCard?.setIndex ?? 1)

  const planTitle = controller.session.dayNameSnapshot || t(locale, "homeInProgress")
  const hasCompletedSets = controller.logs.length > 0

  async function closeNote() {
    if (currentCard && await controller.saveNote(currentCard.exerciseIndex, currentCard.setIndex)) {
      setActiveSheet(null)
    }
    setTick(n => n + 1)
  }

  async function handleSubmit() {
    if (!currentCard || successFlash) return
    const res = await controller.submitSet(currentCard.exerciseIndex, currentCard.setIndex)
    if (!res.ok) {
      setTick((n) => n + 1)
      return
    }
    HapticFeedback.lightImpact()
    if (!res.isUpdate && !res.finishedNow && res.targetFlat != null) {
      if (reduceMotion) {
        controller.advanceToFlat(res.targetFlat)
      } else {
        setSuccessFlash(true)
        if (dwellTimerRef.current) clearTimeout(dwellTimerRef.current)
        const targetFlat = res.targetFlat
        dwellTimerRef.current = setTimeout(() => {
          dwellTimerRef.current = null
          setSuccessFlash(false)
          controller.advanceToFlat(targetFlat)
          setTick((n) => n + 1)
        }, DECK_SUCCESS_DWELL_MS)
      }
    }
    setTick((n) => n + 1)
  }

  async function handleFinish(openPoster = false) {
    if (finishing) return
    setFinishing(true)
    setFinishError(null)
    try {
      const saved = await controller.finishWorkout({ note: finishNote.trim(), mood: finishMood })
      if (saved) await onFinished({ openPoster })
    } catch (err) {
      setFinishError(err instanceof Error ? err.message : String(err))
    } finally {
      setFinishing(false)
    }
  }

  function stepNumber(currentText: string, delta: number, isInt: boolean): string {
    const base = parseFloat(currentText)
    const val = Number.isFinite(base) ? Math.max(0, base + delta) : Math.max(0, delta)
    return isInt ? String(Math.round(val)) : String(Math.round(val * 10) / 10)
  }

  function renderCardInterior(
    card: GymSetCardViewModel,
    cardW: number,
    cardH: number,
    editable: boolean,
  ) {
    return (
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ top: 22, horizontal: 22, bottom: 18 }}
        frame={{ width: cardW, height: cardH, alignment: "topLeading" }}
      >
        {/* Header: tappable 28pt exercise title + bare ellipsis menu */}
        <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
          <Button
            action={() => {
              if (editable) setReplacingIndex(card.exerciseIndex)
            }}
            disabled={!editable}
            buttonStyle="plain"
            frame={{ maxWidth: "infinity", alignment: "leading" }}
          >
            <Text
              font={28}
              fontWeight="heavy"
              foregroundStyle={palette.fg}
              lineLimit={1}
              minScaleFactor={0.7}
            >
              {exerciseLabel(card.action.exerciseName, locale)}
            </Text>
          </Button>

          <Button
            action={() => {
              if (!editable) return
              HapticFeedback.selection()
              setActiveSheet({ kind: "menu" })
            }}
            disabled={!editable}
            buttonStyle="plain"
          >
            <ZStack frame={{ width: 32, height: 32 }}>
              <Image systemName="ellipsis" font={20} foregroundStyle={palette.muted} />
            </ZStack>
          </Button>
        </HStack>

        {/* Giant 62pt condensed set numeral + / N 组 */}
        <HStack alignment="bottom" spacing={8} padding={{ top: 10, bottom: 22 }}>
          <Text
            font={62}
            fontWeight="heavy"
            fontWidth="condensed"
            fixedSize={true}
            lineLimit={1}
            foregroundStyle={palette.fg}
            monospacedDigit={true}
          >
            {String(card.setIndex)}
          </Text>
          <Text
            font={18}
            fontWeight="bold"
            foregroundStyle={palette.muted}
            padding={{ bottom: 8 }}
            monospacedDigit={true}
          >
            {t(locale, "workoutSetOfTotal", { total: card.targetSets })}
          </Text>
        </HStack>

        {/* Two horizontal stepper rows */}
        <VStack spacing={16} frame={{ maxWidth: "infinity" }}>
          <YoursWorkoutStepperField
            label={t(locale, "workoutWeight")}
            unit={t(locale, "workoutUnitKg")}
            value={card.inputs.weightText}
            editable={editable}
            decimal={true}
            palette={palette}
            onChange={(weightText) => {
              void controller.updateDraft(card.exerciseIndex, card.setIndex, { weightText })
              setTick((n) => n + 1)
            }}
            onStep={(dir) => {
              void controller.updateDraft(card.exerciseIndex, card.setIndex, {
                weightText: stepNumber(card.inputs.weightText, dir * 2.5, false),
              })
              setTick((n) => n + 1)
            }}
          />

          {editable && card.isFreeRecord && !card.isDone ? (
            <FreeClock controller={controller} action={card.exerciseIndex} set={card.setIndex} locale={locale} />
          ) : null}
          {card.isFreeRecord ? (
            <YoursWorkoutStepperField
              label={t(locale, "workoutElapsed")}
              unit={t(locale, "workoutUnitSeconds")}
              value={card.inputs.durationText}
              editable={editable}
              decimal={false}
              palette={palette}
              onChange={(durationText) => {
                void controller.updateDraft(card.exerciseIndex, card.setIndex, { durationText })
                setTick((n) => n + 1)
              }}
              onStep={(dir) => {
                void controller.updateDraft(card.exerciseIndex, card.setIndex, {
                  durationText: stepNumber(card.inputs.durationText, dir * 15, true),
                })
                setTick((n) => n + 1)
              }}
            />
          ) : (
            <YoursWorkoutStepperField
              label={t(locale, "homeReps")}
              unit={t(locale, "workoutUnitReps")}
              value={card.inputs.repsText}
              editable={editable}
              decimal={false}
              palette={palette}
              onChange={(repsText) => {
                void controller.updateDraft(card.exerciseIndex, card.setIndex, { repsText })
                setTick((n) => n + 1)
              }}
              onStep={(dir) => {
                void controller.updateDraft(card.exerciseIndex, card.setIndex, {
                  repsText: stepNumber(card.inputs.repsText, dir * 1, true),
                })
                setTick((n) => n + 1)
              }}
            />
          )}
        </VStack>

        <Spacer />

        {/* Pinned bottom note strip */}
        <YoursWorkoutNoteStrip
          noteText={card.inputs.noteText}
          emptyLabel={t(locale, "workoutAddNote")}
          palette={palette}
          onTap={
            editable
              ? () => {
                  HapticFeedback.selection()
                  setActiveSheet({ kind: "note" })
                }
              : undefined
          }
        />

        {editable && controller.lastError ? (
          <Text font={12} foregroundStyle={palette.danger} padding={{ top: 6 }}>
            {controller.lastError}
          </Text>
        ) : null}
      </VStack>
    )
  }

  const primaryTone: "accent" | "edit" = currentCard?.isDone && !successFlash ? "edit" : "accent"
  const primaryLabel = controller.saving
    ? t(locale, "homeSaving")
    : currentCard?.isDone
      ? t(locale, "workoutUpdateSetAction", { set: currentCard.setIndex })
      : currentCard?.isFreeRecord
        ? t(locale, "workoutCompleteFreeRecord")
        : currentCard
          ? t(locale, "workoutCompleteSetAction", { set: currentCard.setIndex })
          : ""

  const showTopRestPill = Boolean(
    isRestingActive && restTargetFlat != null && restTargetFlat !== currentIdx,
  )

  return (
    <GeometryReader frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      {(geo) => {
        const viewW = Math.max(320, geo.size.width)
        const viewH = Math.max(640, geo.size.height)
        const cardStageW = Math.max(260, Math.min(viewW, 440) - 44)
        const cardHeight = Math.max(360, Math.min(420, viewH - 220))
        const scrubberTrackW = Math.max(200, viewW - 36)
        const cardCenterY = 48 + 70 + (viewH - 48 - 70 - 82) / 2
        const summaryMaxW = Math.min(viewW - 40, 460)
        const summaryLeft = (viewW - summaryMaxW) / 2
        const moodBarWidth = Math.max(220, summaryMaxW - 44)

        const effectivePos = scrubPos ?? deckPosition(currentIdx, dragX, cardStageW, cards.length)
        const parallaxDx = (currentIdx - effectivePos) * 70
        const previewIndex = Math.max(0, Math.min(cards.length - 1, Math.round(effectivePos)))
        const settled = dragX === 0 && scrubPos == null
        const interactive = !successFlash && !controller.saving

        return (
          <ZStack
            alignment="topLeading"
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            background={palette.bg}
          >
            {/* Layer 1: Localized ambient radial glow + 480pt condensed set numeral */}
            <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              background={palette.bg} ignoresSafeArea={{ regions: "container", edges: "vertical" }}
              allowsHitTesting={false}>
              <YoursGlassBackdrop
                setNumber={backdropSetNumber}
                status={activeStatus}
                statusColor={activeStatusColor}
                cardCenterY={cardCenterY + geo.safeAreaInsets.top}
                parallaxDx={parallaxDx}
                palette={palette}
              />
            </ZStack>

            {/* Layer 2: Full-width Top Bar, Scrubber & Bottom Button; Centered 440pt Card Deck */}
            <VStack
              alignment="leading"
              spacing={0}
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            >
              {/* Full-width _LocalGymTopBar (height 48) */}
              <HStack
                spacing={6}
                padding={{ horizontal: 14 }}
                frame={{ maxWidth: "infinity", height: 48 }}
              >
                <Button
                  action={() => {
                    HapticFeedback.selection()
                    onMinimize()
                  }}
                  buttonStyle="plain"
                >
                  <ZStack frame={{ width: 38, height: 38 }}>
                    <Image
                      systemName="chevron.left"
                      font={19}
                      fontWeight="semibold"
                      foregroundStyle={palette.fg}
                    />
                  </ZStack>
                </Button>

                <Text
                  font={LAYOUT.workoutTitleFontSize}
                  fontWeight="semibold"
                  foregroundStyle={palette.fg}
                  lineLimit={1}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                >
                  {controller.finished ? t(locale, "workoutSummary") : planTitle}
                </Text>

                {showTopRestPill && restTargetFlat != null ? (
                  <YoursGlassRestPill
                    deadlineMs={controller.restTimer.deadlineMs}
                    palette={palette}
                    onTap={() => {
                      HapticFeedback.selection()
                      controller.jumpToFlat(restTargetFlat)
                      setTick((n) => n + 1)
                    }}
                  />
                ) : null}

                <ElapsedClock controller={controller} palette={palette} />

                {!controller.finished ? (
                  <Button
                    action={() => {
                      HapticFeedback.selection()
                      setActiveSheet({ kind: "earlyFinish" })
                    }}
                    buttonStyle="plain"
                  >
                    <ZStack frame={{ width: 38, height: 38 }}>
                      <Image
                        systemName="xmark"
                        font={19}
                        fontWeight="semibold"
                        foregroundStyle={palette.fg}
                      />
                    </ZStack>
                  </Button>
                ) : null}
              </HStack>

              {/* Active workout or completion summary */}
              {controller.finished ? (
                <PageScroll palette={palette}>
                  <HStack frame={{ maxWidth: "infinity" }} padding={{ top: 20, bottom: 32 }}>
                    <Spacer />
                    <VStack
                      alignment="leading"
                      spacing={0}
                      padding={22}
                      frame={{ width: summaryMaxW, alignment: "leading" }}
                      glassEffect={{
                        glass: UIGlass.regular()
                          .tint(
                            palette.brightness === "light"
                              ? "rgba(255, 255, 255, 0.78)"
                              : "rgba(36, 36, 49, 0.66)",
                          )
                          .interactive(true),
                        shape: {
                          type: "rect",
                          cornerRadius: WORKOUT_CARD_RADIUS,
                          style: "continuous",
                        },
                      }}
                      overlay={
                        <RoundedRectangle
                          cornerRadius={WORKOUT_CARD_RADIUS}
                          style="continuous"
                          fill="clear"
                          stroke={{
                            shapeStyle: palette.success,
                            strokeStyle: { lineWidth: 1.5 },
                          }}
                          allowsHitTesting={false}
                        />
                      }
                      shadow={{
                        color:
                          palette.brightness === "dark"
                            ? "rgba(0,0,0,0.45)"
                            : "rgba(30,30,36,0.16)",
                        radius: 26,
                        y: 14,
                      }}
                    >
                      <Text font={26} fontWeight="heavy" foregroundStyle={palette.fg}>
                        {t(locale, "workoutComplete")}
                      </Text>
                      <Text
                        font={14}
                        foregroundStyle={palette.muted}
                        padding={{ top: 8, bottom: 16 }}
                      >
                        {t(locale, "workoutCompletedMixedSummary", {
                          exercises: controller.actions.length,
                          sets: summary.doneStandardSets,
                          freeRecords: summary.doneFreeRecords,
                        })}
                      </Text>

                      <YoursMoodPicker
                        value={finishMood}
                        onChanged={setFinishMood}
                        onBurst={(m, buttonCenterX) => burst.trigger(m, buttonCenterX, 240)}
                        barWidth={moodBarWidth}
                        horizontalOffset={summaryLeft + 22}
                        palette={palette}
                        locale={locale}
                        reduceMotion={reduceMotion}
                      />

                      <VStack padding={{ top: 12 }} frame={{ maxWidth: "infinity" }}>
                        <TextField
                          title={t(locale, "workoutTrainingNote")}
                          prompt={t(locale, "workoutPostNoteHint")}
                          value={finishNote}
                          onChanged={setFinishNote}
                          font={14}
                          foregroundStyle={palette.fg}
                          padding={{ horizontal: 14, vertical: 12 }}
                          background={palette.panel}
                          clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
                          overlay={
                            <RoundedRectangle
                              cornerRadius={14}
                              style="continuous"
                              fill="clear"
                              stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                              allowsHitTesting={false}
                            />
                          }
                        />
                      </VStack>

                      {finishError || controller.lastError ? (
                        <Text font={13} foregroundStyle={palette.danger} padding={{ top: 8 }}>
                          {finishError || controller.lastError}
                        </Text>
                      ) : null}

                      <VStack spacing={10} padding={{ top: 18 }} frame={{ maxWidth: "infinity" }}>
                        {hasCompletedSets ? (
                          <Button
                            action={async () => {
                              setFinishError(null)
                              await controller.undoLastFromCompletion()
                              setTick((n) => n + 1)
                            }}
                            disabled={controller.saving}
                            buttonStyle="plain"
                            frame={{ maxWidth: "infinity" }}
                          >
                            <HStack
                              frame={{ maxWidth: "infinity", height: 48 }}
                              clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
                              overlay={
                                <RoundedRectangle
                                  cornerRadius={18}
                                  style="continuous"
                                  fill="clear"
                                  stroke={{
                                    shapeStyle: palette.border,
                                    strokeStyle: { lineWidth: 1 },
                                  }}
                                  allowsHitTesting={false}
                                />
                              }
                            >
                              <Spacer />
                              <Text font={15} fontWeight="bold" foregroundStyle={palette.danger}>
                                {t(locale, "workoutUndoLastReturnLog")}
                              </Text>
                              <Spacer />
                            </HStack>
                          </Button>
                        ) : null}

                        <YoursWorkoutPrimaryButton
                          label={
                            finishing ? t(locale, "homeSaving") : t(locale, "workoutFinishSave")
                          }
                          tone="accent"
                          enabled={!finishing}
                          palette={palette}
                          onPressed={() => void handleFinish(false)}
                        />

                        <Button
                          action={() => void handleFinish(true)}
                          disabled={finishing}
                          buttonStyle="plain"
                          frame={{ maxWidth: "infinity" }}
                        >
                          <HStack spacing={6} frame={{ height: 40 }}>
                            <Spacer />
                            <Image
                              systemName="square.and.arrow.up"
                              font={15}
                              foregroundStyle={palette.accent}
                            />
                            <Text font={15} fontWeight="bold" foregroundStyle={palette.accent}>
                              {t(locale, "sharePosterCreate")}
                            </Text>
                            <Spacer />
                          </HStack>
                        </Button>
                      </VStack>
                    </VStack>
                    <Spacer />
                  </HStack>
                </PageScroll>
              ) : (
                <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
                  {/* Full-width Scrubber */}
                  <VStack spacing={0} allowsHitTesting={interactive}>
                  <YoursWorkoutScrubber
                    items={scrubberItems}
                    setsPerExercise={setsPerExercise}
                    exerciseLabels={exerciseLabels}
                    activeExerciseIndex={cards[previewIndex]?.exerciseIndex ?? 0}
                    viewedFlatIndex={effectivePos}
                    restTimer={isRestingActive ? controller.restTimer : null}
                    trackWidth={scrubberTrackW}
                    locale={locale}
                    palette={palette}
                    reduceMotion={reduceMotion}
                    onScrubPreview={(pos) => setScrubPos(pos)}
                    onScrubEnd={(target) => {
                      setScrubPos(null)
                      if (target === currentIdx) return
                      controller.jumpToFlat(target)
                      setTick((n) => n + 1)
                    }}
                  />
                  </VStack>

                  {/* Centered 3D Folded Deck Stage — stationary gesture host */}
                  <Spacer />
                  {currentCard ? (
                    <ZStack
                      alignment="top"
                      padding={{ top: 52 }}
                      frame={{ maxWidth: "infinity", height: cardHeight + 76 }}
                      background="rgba(0, 0, 0, 0.001)"
                      contentShape={{ type: "rect", cornerRadius: 0 }}
                      allowsHitTesting={interactive}
                      simultaneousGesture={DragGesture({ minDistance: 10, coordinateSpace: "global" })
                        .onChanged((val) => {
                          const dx = val.translation.width
                          const dy = val.translation.height
                          if (dragX === 0 && Math.abs(dy) > Math.abs(dx)) return
                          setDragX(dx)
                        })
                        .onEnded((val) => {
                          if (
                            dragX === 0 &&
                            Math.abs(val.translation.height) > Math.abs(val.translation.width)
                          ) {
                            return
                          }
                          const target = resolveDeckDropIndex(
                            currentIdx,
                            val.translation.width,
                            val.velocity?.width ?? 0,
                            cardStageW,
                            cards.length,
                          )
                          setDragX(0)
                          if (target !== currentIdx) {
                            HapticFeedback.selection()
                            controller.jumpToFlat(target)
                            setTick((n) => n + 1)
                          }
                        })}
                    >
                      {deckLayers(effectivePos, cards.length, !settled).map(({ index, d, contentOpacity }) => {
                        const card = cards[index]
                        const pose = computeCardPose(d, cardStageW, cardHeight)
                        const editable = interactive && settled && index === currentIdx
                        const sheen = reduceMotion ? null : sheenStart(controller.restTimer, index, Date.now())
                        const resting = isRestingActive && restTargetFlat === index
                        return (
                          <ZStack
                            key={`set-${card.exerciseIndex}-${card.setIndex}`}
                            offset={{ x: pose.offsetX, y: pose.offsetY }}
                            scaleEffect={pose.scale}
                            rotationEffect={reduceMotion ? 0 : pose.rotateZDeg}
                            opacity={pose.opacity}
                            allowsHitTesting={editable}
                            animation={settled && !reduceMotion ? {
                              animation: Animation.spring({ response: 0.32, dampingFraction: 0.78 }),
                              value: effectivePos,
                            } : undefined}
                          >
                            <YoursWorkoutCardSurface
                              width={cardStageW}
                              height={cardHeight}
                              radius={WORKOUT_CARD_RADIUS}
                              status={card.status}
                              dimAlpha={pose.dim}
                              palette={palette}
                            >
                              {contentOpacity > 0 ? (
                              <ZStack frame={{ width: cardStageW, height: cardHeight }} opacity={contentOpacity}>
                                {/* Sharp editable card content */}
                                {renderCardInterior(card, cardStageW, cardHeight, editable)}

                                {/* Real Gaussian-blurred wavy water-level rest frost */}
                                {resting ? <YoursWorkoutRestFrostLayer
                                  restTimer={controller.restTimer}
                                  cardWidth={cardStageW}
                                  cardHeight={cardHeight}
                                  palette={palette}
                                  reduceMotion={reduceMotion}
                                  blurredCardContent={renderCardInterior(
                                    card,
                                    cardStageW,
                                    cardHeight,
                                    false,
                                  )}
                                /> : null}

                                {/* Bottom floating rest control bar */}
                                {resting ? (
                                  <VStack
                                    padding={{ horizontal: 14, bottom: 14 }}
                                    frame={{ width: cardStageW, height: cardHeight }}
                                  >
                                    <Spacer />
                                    <YoursWorkoutRestControlBar
                                      deadlineMs={controller.restTimer.deadlineMs}
                                      locale={locale}
                                      palette={palette}
                                      onAdjust={(delta) => {
                                        controller.adjustRest(delta)
                                        setTick((n) => n + 1)
                                      }}
                                      onSkip={async () => {
                                        await controller.skipRest()
                                        setTick((n) => n + 1)
                                      }}
                                    />
                                  </VStack>
                                ) : null}

                                {/* Rest-complete diagonal specular sheen */}
                                {sheen != null ? <YoursWorkoutSheenOverlay startMs={sheen} /> : null}
                              </ZStack>
                              ) : undefined}
                            </YoursWorkoutCardSurface>
                          </ZStack>
                        )
                      })}
                    </ZStack>
                  ) : null}
                  <Spacer />

                  {/* Full-width _GymBottomBar: single 58pt primary button with 3D lip */}
                  {currentCard ? (
                    <VStack
                      padding={{ horizontal: 16, top: 8, bottom: 16 }}
                      frame={{ maxWidth: "infinity" }}
                    >
                      <YoursWorkoutPrimaryButton
                        label={primaryLabel}
                        tone={primaryTone}
                        enabled={!controller.saving && !successFlash}
                        palette={palette}
                        onPressed={() => void handleSubmit()}
                      />
                    </VStack>
                  ) : null}
                </VStack>
              )}
            </VStack>

            {/* Layer 4: Modal Sheets */}
            {activeSheet?.kind === "menu" && currentCard ? (
              <SheetShell
                title={exerciseLabel(currentCard.action.exerciseName, locale)}
                palette={palette}
                onClose={() => setActiveSheet(null)}
              >
                <VStack spacing={4} frame={{ maxWidth: "infinity" }}>
                  <HStack
                    spacing={12}
                    padding={{ vertical: 12 }}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                    onTapGesture={() => {
                      setActiveSheet(null)
                      setReplacingIndex(currentCard.exerciseIndex)
                    }}
                  >
                    <Image
                      systemName="arrow.left.arrow.right"
                      font={18}
                      foregroundStyle={palette.fg}
                    />
                    <Text font={16} fontWeight="semibold" foregroundStyle={palette.fg}>
                      {t(locale, "workoutReplaceExercise")}
                    </Text>
                  </HStack>

                  <HStack
                    spacing={12}
                    padding={{ vertical: 12 }}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                    onTapGesture={() => setActiveSheet({ kind: "rest" })}
                  >
                    <Image systemName="timer" font={18} foregroundStyle={palette.fg} />
                    <Text font={16} fontWeight="semibold" foregroundStyle={palette.fg}>
                      {t(locale, "workoutEditRest")}
                    </Text>
                  </HStack>

                  {currentCard.isDone ? (
                    <Button
                      action={async () => {
                        await controller.undoSet(currentCard.exerciseIndex, currentCard.setIndex)
                        setActiveSheet(null)
                        setTick((n) => n + 1)
                      }}
                      buttonStyle="plain"
                      frame={{ maxWidth: "infinity" }}
                      padding={{ top: 8 }}
                    >
                      <HStack
                        frame={{ maxWidth: "infinity", height: 48 }}
                        clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
                        overlay={
                          <RoundedRectangle
                            cornerRadius={18}
                            style="continuous"
                            fill="clear"
                            stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                            allowsHitTesting={false}
                          />
                        }
                      >
                        <Spacer />
                        <Text font={15} fontWeight="bold" foregroundStyle={palette.danger}>
                          {currentCard.isFreeRecord
                            ? t(locale, "workoutUndoFreeRecord")
                            : t(locale, "workoutUndoSet")}
                        </Text>
                        <Spacer />
                      </HStack>
                    </Button>
                  ) : null}
                </VStack>
              </SheetShell>
            ) : null}

            {activeSheet?.kind === "note" && currentCard ? (
              <SheetShell
                title={t(locale, "workoutEditNote")}
                palette={palette}
                onClose={closeNote}
              >
                {controller.lastError ? <Text font={13} foregroundStyle={palette.danger}>{controller.lastError}</Text> : null}
                <TextField
                  title={t(locale, "workoutNote")}
                  prompt={t(locale, "planNoteHint")}
                  value={currentCard.inputs.noteText}
                  onChanged={(noteText) => {
                    void controller.updateDraft(
                      currentCard.exerciseIndex,
                      currentCard.setIndex,
                      { noteText, noteEdited: true },
                    )
                    setTick((n) => n + 1)
                  }}
                  font={15}
                  foregroundStyle={palette.fg}
                  padding={{ horizontal: 14, vertical: 12 }}
                  background={palette.panel}
                  clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
                  overlay={
                    <RoundedRectangle
                      cornerRadius={14}
                      style="continuous"
                      fill="clear"
                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                      allowsHitTesting={false}
                    />
                  }
                />
                <YoursWorkoutPrimaryButton
                  label={t(locale, "commonDone")}
                  tone="accent"
                  enabled={!controller.saving}
                  palette={palette}
                  onPressed={closeNote}
                />
              </SheetShell>
            ) : null}

            {activeSheet?.kind === "rest" && currentCard ? (
              <SheetShell
                title={t(locale, "workoutEditRest")}
                palette={palette}
                onClose={() => setActiveSheet(null)}
              >
                <TextField
                  title={t(locale, "workoutRestSeconds")}
                  prompt="90"
                  value={currentCard.inputs.restText}
                  onChanged={(restText) => {
                    void controller.updateDraft(
                      currentCard.exerciseIndex,
                      currentCard.setIndex,
                      { restText },
                    )
                    setTick((n) => n + 1)
                  }}
                  keyboardType="numberPad"
                  font={16}
                  fontWeight="bold"
                  monospacedDigit={true}
                  padding={{ horizontal: 14, vertical: 12 }}
                  background={palette.panel}
                  clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
                  overlay={
                    <RoundedRectangle
                      cornerRadius={14}
                      style="continuous"
                      fill="clear"
                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                      allowsHitTesting={false}
                    />
                  }
                />
                <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                  {REST_PRESET_SECONDS.map((sec) => {
                    const active = currentCard.inputs.restText.trim() === String(sec)
                    return (
                      <Button
                        key={sec}
                        action={() => {
                          HapticFeedback.selection()
                          void controller.updateDraft(
                            currentCard.exerciseIndex,
                            currentCard.setIndex,
                            { restText: String(sec) },
                          )
                          setTick((n) => n + 1)
                        }}
                        buttonStyle="plain"
                      >
                        <Text
                          font={13}
                          fontWeight="bold"
                          foregroundStyle={active ? palette.accent : palette.fg}
                          padding={{ horizontal: 12, vertical: 7 }}
                          background={
                            active
                              ? palette.brightness === "light"
                                ? "rgba(216, 111, 50, 0.14)"
                                : "rgba(232, 121, 58, 0.18)"
                              : palette.panel
                          }
                          clipShape={{ type: "capsule", style: "continuous" }}
                          overlay={
                            <RoundedRectangle
                              cornerRadius={999}
                              fill="clear"
                              stroke={{
                                shapeStyle: active ? palette.accent : palette.border,
                                strokeStyle: { lineWidth: 1 },
                              }}
                              allowsHitTesting={false}
                            />
                          }
                        >
                          {`${sec}${t(locale, "workoutUnitSeconds")}`}
                        </Text>
                      </Button>
                    )
                  })}
                  <Spacer />
                </HStack>
                <YoursWorkoutPrimaryButton
                  label={t(locale, "commonDone")}
                  tone="accent"
                  enabled={true}
                  palette={palette}
                  onPressed={() => setActiveSheet(null)}
                />
              </SheetShell>
            ) : null}

            {pendingReplacement ? (
              <SheetShell
                title={t(locale, "workoutReplaceExercise")}
                palette={palette}
                onClose={() => { if (!controller.saving) setPendingReplacement(null) }}
              >
                <Text font={17} fontWeight="heavy" foregroundStyle={palette.fg}>
                  {exerciseLabel(
                    pendingReplacement.exercise.chineseName ||
                      pendingReplacement.exercise.englishName,
                    locale,
                  )}
                </Text>

                <YoursGlassTabs
                  options={[
                    { value: "standard" as RecordMode, label: t(locale, "planRecordModeStandard") },
                    { value: "free" as RecordMode, label: t(locale, "planRecordModeFree") },
                  ]}
                  selected={pendingReplacement.recordMode}
                  onSelect={(recordMode) =>
                    setPendingReplacement({
                      ...pendingReplacement,
                      recordMode,
                      setsText: String(normalizeTargetSetsForRecordMode(recordMode, undefined)),
                    })
                  }
                />

                <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
                  <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                    <Text font={12} fontWeight="bold" foregroundStyle={palette.muted}>
                      {t(locale, "homeSets")}
                    </Text>
                    <TextField
                      title={t(locale, "homeSets")}
                      prompt="3"
                      value={pendingReplacement.setsText}
                      onChanged={(setsText) =>
                        setPendingReplacement({ ...pendingReplacement, setsText })
                      }
                      keyboardType="numberPad"
                      padding={10}
                      background={palette.panel}
                      clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                    />
                  </VStack>
                  <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                    <Text font={12} fontWeight="bold" foregroundStyle={palette.muted}>
                      {t(locale, "homeWeightKg")}
                    </Text>
                    <TextField
                      title={t(locale, "homeWeightKg")}
                      prompt="0"
                      value={pendingReplacement.weightText}
                      onChanged={(weightText) =>
                        setPendingReplacement({ ...pendingReplacement, weightText })
                      }
                      keyboardType="decimalPad"
                      padding={10}
                      background={palette.panel}
                      clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                    />
                  </VStack>
                </HStack>

                <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
                  <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                    <Text font={12} fontWeight="bold" foregroundStyle={palette.muted}>
                      {pendingReplacement.recordMode === "free"
                        ? t(locale, "planDuration")
                        : t(locale, "homeReps")}
                    </Text>
                    <TextField
                      title={
                        pendingReplacement.recordMode === "free"
                          ? t(locale, "planDuration")
                          : t(locale, "homeReps")
                      }
                      prompt={pendingReplacement.recordMode === "free" ? "0" : "10"}
                      value={
                        pendingReplacement.recordMode === "free"
                          ? pendingReplacement.durationText
                          : pendingReplacement.repsText
                      }
                      onChanged={(v) =>
                        pendingReplacement.recordMode === "free"
                          ? setPendingReplacement({ ...pendingReplacement, durationText: v })
                          : setPendingReplacement({ ...pendingReplacement, repsText: v })
                      }
                      keyboardType="numberPad"
                      padding={10}
                      background={palette.panel}
                      clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                    />
                  </VStack>
                  <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity" }}>
                    <Text font={12} fontWeight="bold" foregroundStyle={palette.muted}>
                      {t(locale, "workoutRestSeconds")}
                    </Text>
                    <TextField
                      title={t(locale, "workoutRestSeconds")}
                      prompt="90"
                      value={pendingReplacement.restText}
                      onChanged={(restText) =>
                        setPendingReplacement({ ...pendingReplacement, restText })
                      }
                      keyboardType="numberPad"
                      padding={10}
                      background={palette.panel}
                      clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                    />
                  </VStack>
                </HStack>

                <TextField
                  title={t(locale, "workoutNote")}
                  prompt={t(locale, "planNoteHint")}
                  value={pendingReplacement.noteText}
                  onChanged={(noteText) =>
                    setPendingReplacement({ ...pendingReplacement, noteText })
                  }
                  padding={10}
                  background={palette.panel}
                  clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                />

                {controller.lastError ? (
                  <Text font={13} foregroundStyle={palette.danger}>
                    {t(locale, "planLocalSaveFailed", { error: controller.lastError })}
                  </Text>
                ) : null}
                <YoursWorkoutPrimaryButton
                  label={t(locale, "commonDone")}
                  tone="accent"
                  enabled={!controller.saving}
                  palette={palette}
                  onPressed={async () => {
                    const pr = pendingReplacement
                    const sets = Math.max(
                      1,
                      Math.min(
                        20,
                        parseInt(pr.setsText.trim(), 10) ||
                          normalizeTargetSetsForRecordMode(pr.recordMode, undefined),
                      ),
                    )
                    const reps = pr.repsText.trim()
                      ? Math.max(1, Math.min(50, parseInt(pr.repsText.trim(), 10) || 1))
                      : null
                    const weight = pr.weightText.trim()
                      ? Math.max(0, Math.min(9999, parseFloat(pr.weightText.trim()) || 0))
                      : null
                    const dur = pr.durationText.trim()
                      ? Math.max(0, Math.min(86400, parseInt(pr.durationText.trim(), 10) || 0))
                      : null
                    const rest = pr.restText.trim()
                      ? Math.max(0, Math.min(3600, parseInt(pr.restText.trim(), 10) || 0))
                      : null
                    const saved = await controller.replaceAction(pr.actionIndex, {
                      name: pr.exercise.chineseName || pr.exercise.englishName,
                      id: pr.exercise.id,
                      syncId: pr.exercise.syncId,
                      recordMode: pr.recordMode,
                      targetSets: sets,
                      targetReps: pr.recordMode === "free" ? null : reps,
                      targetWeight: weight,
                      targetDurationSeconds: pr.recordMode === "free" ? dur : null,
                      restSeconds: rest,
                      note: pr.noteText,
                    })
                    if (saved) setPendingReplacement(null)
                    setTick((n) => n + 1)
                  }}
                />
              </SheetShell>
            ) : null}

            {activeSheet?.kind === "earlyFinish" ? (
              <ZStack
                frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
                background={modalScrimBg(palette)}
                onTapGesture={() => setActiveSheet(null)}
              >
                <VStack
                  alignment="leading"
                  spacing={14}
                  padding={22}
                  frame={{ maxWidth: 380, alignment: "leading" }}
                  background={palette.elevated}
                  clipShape={{ type: "rect", cornerRadius: 24, style: "continuous" }}
                  overlay={
                    <RoundedRectangle
                      cornerRadius={24}
                      style="continuous"
                      fill="clear"
                      stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                      allowsHitTesting={false}
                    />
                  }
                  shadow={{ color: "rgba(0,0,0,0.24)", radius: 24, y: 12 }}
                  onTapGesture={() => {}}
                >
                  <Text font={19} fontWeight="heavy" foregroundStyle={palette.fg}>
                    {t(locale, "workoutEndTitle")}
                  </Text>
                  <Text font={14} foregroundStyle={palette.muted}>
                    {hasCompletedSets
                      ? t(locale, "workoutEndIncomplete")
                      : t(locale, "workoutEndEmpty")}
                  </Text>

                  {hasCompletedSets ? (
                    <VStack alignment="leading" spacing={12} frame={{ maxWidth: "infinity" }}>
                      <YoursMoodPicker
                        value={finishMood}
                        onChanged={setFinishMood}
                        onBurst={(m, buttonCenterX) => burst.trigger(m, buttonCenterX, viewH * 0.45)}
                        barWidth={Math.min(336, viewW - 84)}
                        horizontalOffset={Math.max(20, (viewW - Math.min(380, viewW - 32)) / 2 + 22)}
                        palette={palette}
                        locale={locale}
                        reduceMotion={reduceMotion}
                      />
                      <TextField
                        title={t(locale, "workoutPostNote")}
                        prompt={t(locale, "workoutPostNoteHint")}
                        value={finishNote}
                        onChanged={setFinishNote}
                        font={14}
                        foregroundStyle={palette.fg}
                        padding={{ horizontal: 12, vertical: 10 }}
                        background={palette.panel}
                        clipShape={{ type: "rect", cornerRadius: 12, style: "continuous" }}
                        overlay={
                          <RoundedRectangle
                            cornerRadius={12}
                            style="continuous"
                            fill="clear"
                            stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
                            allowsHitTesting={false}
                          />
                        }
                      />
                    </VStack>
                  ) : null}

                  <HStack spacing={12} frame={{ maxWidth: "infinity" }} padding={{ top: 4 }}>
                    <Spacer />
                    <Button action={() => setActiveSheet(null)} buttonStyle="plain">
                      <Text
                        font={15}
                        fontWeight="semibold"
                        foregroundStyle={palette.muted}
                        padding={{ horizontal: 12, vertical: 8 }}
                      >
                        {t(locale, "commonCancel")}
                      </Text>
                    </Button>
                    <Button
                      action={() => {
                        setActiveSheet(null)
                        void handleFinish(false)
                      }}
                      buttonStyle="plain"
                    >
                      <Text
                        font={15}
                        fontWeight="heavy"
                        foregroundStyle={palette.danger}
                        padding={{ horizontal: 12, vertical: 8 }}
                      >
                        {t(locale, "workoutEnd")}
                      </Text>
                    </Button>
                  </HStack>
                </VStack>
              </ZStack>
            ) : null}

            {/* Root Mood Burst Overlay */}
            <MoodBurstOverlay controller={burst} />
          </ZStack>
        )
      }}
    </GeometryReader>
  )
}
