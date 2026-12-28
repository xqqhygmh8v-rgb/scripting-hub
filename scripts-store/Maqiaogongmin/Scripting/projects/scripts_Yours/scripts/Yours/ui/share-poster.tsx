// Strict 1:1 port of Flutter Yours Share Poster (lib/redesign/shareability/):
// - Top bar: bare `<` back chevron on left, empty center, white frosted Liquid Glass `↓ 保存` pill on right
// - Continuous horizontal drag fanned stack using StackSlot.at(k), damp 0.55 / 0.18, live z-order swap,
//   responsive computePosterBaseScale(areaW, areaH), and 1.06x center-tap zoom
// - Brand mark: bare 36x36 (cornerRadius 10) YoursBrandMark at (14, 14)
// - Mood poster: 60fps Lissajous emojis & pre-warmed weather rendered inside YoursWeatherScene
//   (single layer — identical preview & 1080x1728 PNG export, zero double-drawing)
// - Date poster: left-aligned giant 272pt accent day numeral (left: 2, top: 44) + subtle warm glow
// - Glass info card: 2D free drag clamped via clampPosterCardAnchor (locks outer stack while dragging)
// - Bottom _RemovedTray (minHeight 76): minimal dot indicator (16x5 / 5x5) + hidden element chips (label + +)

import {
  Button,
  Canvas,
  DragGesture,
  GeometryReader,
  HStack,
  Image,
  ImageRenderer,
  RoundedRectangle,
  ScrollView,
  Spacer,
  Text,
  VStack,
  ZStack,
  useEffect,
  useRef,
  useState,
} from "scripting"
import type { DailyTrainingRecord, SessionWithLogs } from "../data/models"
import { formatVolume } from "../data/stats"
import { t, uiText, type AppLocale } from "../l10n/index"
import { YoursBrandMark } from "./glass"
import {
  photoPlacement,
  movePosterCard,
  computePosterBaseScale,
  computePosterDragPos,
  POSTER_EXPORT_WIDTH,
  POSTER_HEIGHT,
  POSTER_INSET,
  POSTER_RADIUS,
  POSTER_WIDTH,
  POSTER_ZOOM_SCALE,
  posterStackSlotAt,
  resolvePosterDragTarget,
} from "./poster-stack-math"
import { type YoursPalette } from "./theme"
import { YoursWeatherScene } from "./weather-scene"

export type PosterKind = "mood" | "date" | "photo"

interface PosterElementSpec {
  key: string
  label: string
  value: string
  unit?: string
}

interface CardAnchor {
  x: number
  bottom: number
}

const DEFAULT_CARD_ANCHOR: CardAnchor = { x: POSTER_INSET, bottom: POSTER_INSET }
const CARD_WIDTH = 312

function estimateCardHeight(visible: PosterElementSpec[]): number {
  let h = 28 // vertical padding 14 + 14
  if (visible.some((e) => e.key === "date")) h += 19
  if (visible.some((e) => e.key === "name")) h += 28
  if (visible.some((e) => e.unit)) h += 32
  if (visible.some((e) => e.key === "note")) h += 28
  return Math.max(54, Math.min(260, h))
}

function posterElements(
  record: DailyTrainingRecord,
  sessions: SessionWithLogs[],
  locale: AppLocale,
): PosterElementSpec[] {
  const { year, month, day } = record
  const weekday = t(locale, "homeWeekdays").split(/[,、]/)[
    (new Date(year, month - 1, day).getDay() + 6) % 7
  ]
  const names = new Set(
    sessions.flatMap((s) =>
      s.logs
        .filter((l) => l.recordMode !== "free")
        .map((l) => l.exerciseName.trim())
        .filter(Boolean),
    ),
  )
  const elements: PosterElementSpec[] = [
    { key: "brand", label: "sharePosterBrand", value: t(locale, "sharePosterBrandPill") },
    {
      key: "date",
      label: "sharePosterDate",
      value: t(locale, "sharePosterDateLabel", { year, month, day, weekday }),
    },
    {
      key: "name",
      label: "sharePosterWorkoutName",
      value: record.dayNames.join(" + ") || t(locale, "homeDefaultRecordName"),
    },
    {
      key: "volume",
      label: "sharePosterTotalVolume",
      value: record.setCount ? formatVolume(Math.round(record.totalVolume)) : "",
      unit: t(locale, "workoutUnitKg"),
    },
    {
      key: "sets",
      label: "sharePosterSetCount",
      value: record.setCount ? String(record.setCount) : "",
      unit: t(locale, "homeMetricSetsUnit"),
    },
    {
      key: "exercises",
      label: "sharePosterExerciseCount",
      value: names.size ? String(names.size) : "",
      unit: t(locale, "sharePosterExercisesUnit"),
    },
    {
      key: "free",
      label: "sharePosterFreeRecord",
      value: record.freeRecordCount ? String(record.freeRecordCount) : "",
      unit: t(locale, "homeMetricItemsUnit"),
    },
    {
      key: "duration",
      label: "sharePosterDuration",
      value: String(Math.floor(record.durationSeconds / 60)),
      unit: t(locale, "homeMetricMinutesUnit"),
    },
    { key: "note", label: "sharePosterNote", value: record.userNotes.join(" · ").trim() },
  ]
  return elements.filter((e) => e.value)
}

function PosterCanvasContent({
  kind,
  record,
  visible,
  photoImage,
  anchor,
  onAnchorChange,
  onCardDraggingChange,
  palette,
  paused,
  exporting = false,
  onRemove,
  onPickPhoto,
}: {
  kind: PosterKind
  record: DailyTrainingRecord
  visible: PosterElementSpec[]
  photoImage: UIImage | null
  anchor: CardAnchor
  onAnchorChange?: (next: CardAnchor) => void
  onCardDraggingChange?: (dragging: boolean) => void
  palette: YoursPalette
  paused: boolean
  exporting?: boolean
  onRemove?: (key: string) => void
  onPickPhoto?: () => void
}) {
  const [liveDrag, setLiveDrag] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const frame = { width: POSTER_WIDTH, height: POSTER_HEIGHT }
  const placement = photoImage && kind === "photo" ? photoPlacement(photoImage) : null
  const brand = visible.find((el) => el.key === "brand")
  const metrics = visible.filter((el) => el.unit)
  const cardVisible = visible.some((e) => e.key !== "brand")
  const light = palette.brightness === "light"
  const shape = { type: "rect" as const, cornerRadius: POSTER_RADIUS, style: "continuous" as const }
  const remove = (key: string) => (onRemove ? () => onRemove(key) : undefined)

  const estCardH = estimateCardHeight(visible)
  const clamped = movePosterCard(anchor, liveDrag.x, liveDrag.y, CARD_WIDTH, estCardH)
  const cardTop = POSTER_HEIGHT - clamped.bottom - estCardH
  const posterLedgeTop = cardVisible ? Math.max(96, cardTop) : POSTER_HEIGHT + 40

  return (
    <ZStack
      alignment="topLeading"
      frame={{ width: POSTER_WIDTH, height: POSTER_HEIGHT, alignment: "topLeading" }}
      background={palette.bg}
      clipShape={shape}
      overlay={
        exporting ? undefined : (
          <RoundedRectangle
            cornerRadius={POSTER_RADIUS}
            style="continuous"
            fill="clear"
            stroke={{
              shapeStyle: light ? "rgba(31, 26, 23, 0.08)" : "rgba(242, 240, 237, 0.14)",
              strokeStyle: { lineWidth: 0.75 },
            }}
            allowsHitTesting={false}
          />
        )
      }
    >
      {/* Background Layer */}
      {kind === "photo" ? (
        photoImage && placement ? (
          <ZStack frame={frame} clipped={true}>
            <Image image={photoImage} resizable={true}
              frame={placement} />
          </ZStack>
        ) : (
          <ZStack frame={frame} background={palette.bg} onTapGesture={onPickPhoto}>
            <Image
              systemName="photo"
              font={44}
              foregroundStyle={palette.fg}
              opacity={0.22}
              offset={{ x: 0, y: -64 }}
            />
          </ZStack>
        )
      ) : kind === "mood" && record.mood ? (
        <YoursWeatherScene
          mood={record.mood}
          light={light}
          poster={true}
          showMoodEmojis={true}
          paused={paused || exporting}
          ledgeTop={posterLedgeTop}
          ledgeInset={clamped.x}
          ledgeRadius={POSTER_RADIUS}
        />
      ) : (
        /* Date poster: exact Flutter _PosterBackground (radial warm glow + condensed 272pt numeral) */
        <ZStack
          alignment="topLeading"
          frame={{ width: POSTER_WIDTH, height: POSTER_HEIGHT, alignment: "topLeading" }}
          clipped={true}
        >
          <Canvas
            frame={{ width: POSTER_WIDTH, height: POSTER_HEIGHT }}
            allowsHitTesting={false}
            draw={(ctx, size) => {
              ctx.fillStyle = palette.bg
              ctx.fillRect(0, 0, size.width, size.height)
              const cx = size.width * 0.34
              const cy = size.height * 0.4
              const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 220)
              grad.addColorStop(
                0,
                light ? "rgba(216, 111, 50, 0.26)" : "rgba(232, 121, 58, 0.26)",
              )
              grad.addColorStop(1, "rgba(216, 111, 50, 0)")
              ctx.fillStyle = grad
              ctx.fillRect(0, 0, size.width, size.height)
            }}
          />
          <Text
            font={272}
            fontWeight="heavy"
            fontWidth="condensed"
            kerning={-16}
            fixedSize={true}
            lineLimit={1}
            foregroundStyle={palette.accent}
            opacity={light ? 0.42 : 0.4}
            offset={{ x: 2, y: 44 }}
          >
            {String(record.day)}
          </Text>
        </ZStack>
      )}

      {/* Bare 36x36 (radius 10) Brand Icon at (14, 14) */}
      {brand ? (
        <ZStack
          frame={{ width: 36, height: 36 }}
          clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={10}
              style="continuous"
              fill="clear"
              stroke={{
                shapeStyle: "rgba(255, 255, 255, 0.24)",
                strokeStyle: { lineWidth: 0.75 },
              }}
              allowsHitTesting={false}
            />
          }
          shadow={{ color: "rgba(0,0,0,0.18)", radius: 6, y: 2 }}
          offset={{ x: POSTER_INSET, y: POSTER_INSET }}
          onTapGesture={remove("brand")}
        >
          <YoursBrandMark size={36} palette={palette} />
        </ZStack>
      ) : null}

      {/* Photo repick button at top-right (excluded on export) */}
      {kind === "photo" && photoImage && !exporting && onPickPhoto ? (
        <HStack frame={{ width: POSTER_WIDTH }} padding={{ top: POSTER_INSET, trailing: POSTER_INSET }}>
          <Spacer />
          <Button action={onPickPhoto} buttonStyle="plain">
            <ZStack
              frame={{ width: 32, height: 32 }}
              glassEffect={{
                glass: UIGlass.regular().interactive(true),
                shape: "circle",
              }}
              overlay={
                <RoundedRectangle
                  cornerRadius={999}
                  fill="clear"
                  stroke={{
                    shapeStyle: light ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.16)",
                    strokeStyle: { lineWidth: 1 },
                  }}
                  allowsHitTesting={false}
                />
              }
            >
              <Image systemName="arrow.clockwise" font={15} fontWeight="semibold" foregroundStyle={palette.fg} />
            </ZStack>
          </Button>
        </HStack>
      ) : null}

      {/* 2D Free-Draggable Liquid Glass Info Card */}
      {cardVisible ? (
        <VStack
          alignment="leading"
          spacing={6}
          padding={{ horizontal: 16, vertical: 14 }}
          frame={{ width: CARD_WIDTH, alignment: "leading" }}
          background={
            exporting
              ? light
                ? "rgba(255, 255, 255, 0.88)"
                : "rgba(29, 29, 40, 0.88)"
              : undefined
          }
          glassEffect={
            exporting
              ? undefined
              : {
                  glass: UIGlass.regular()
                    .tint(light ? "rgba(255, 255, 255, 0.64)" : "rgba(29, 29, 40, 0.56)")
                    .interactive(true),
                  shape: { type: "rect", cornerRadius: POSTER_RADIUS, style: "continuous" },
                }
          }
          clipShape={shape}
          overlay={
            <RoundedRectangle
              cornerRadius={POSTER_RADIUS}
              style="continuous"
              fill="clear"
              stroke={{
                shapeStyle: light ? "rgba(31, 26, 23, 0.07)" : "rgba(255, 255, 255, 0.18)",
                strokeStyle: { lineWidth: 1 },
              }}
              allowsHitTesting={false}
            />
          }
          shadow={{
            color: light ? "rgba(0, 0, 0, 0.10)" : "rgba(0, 0, 0, 0.38)",
            radius: 18,
            y: 10,
          }}
          offset={{ x: clamped.x, y: cardTop }}
          highPriorityGesture={
            onAnchorChange
              ? DragGesture({ minDistance: 6 })
                  .onChanged((v) => {
                    onCardDraggingChange?.(true)
                    setLiveDrag({ x: v.translation.width, y: v.translation.height })
                  })
                  .onEnded((v) => {
                    const next = movePosterCard(
                      anchor, v.translation.width, v.translation.height,
                      CARD_WIDTH,
                      estCardH,
                    )
                    onAnchorChange(next)
                    setLiveDrag({ x: 0, y: 0 })
                    onCardDraggingChange?.(false)
                  })
              : undefined
          }
        >
          {visible
            .filter((e) => e.key === "date" || e.key === "name")
            .map((e) => (
              <Text
                key={e.key}
                font={e.key === "date" ? 12 : 20}
                lineLimit={2}
                foregroundStyle={e.key === "date" ? palette.muted : palette.fg}
                fontWeight="heavy"
                onTapGesture={remove(e.key)}
              >
                {e.value}
              </Text>
            ))}
          {metrics.length ? (
            <HStack alignment="bottom" spacing={10}>
              {metrics.map((e) => (
                <HStack key={e.key} alignment="bottom" spacing={2} onTapGesture={remove(e.key)}>
                  <Text
                    font={metrics.length > 4 ? 17 : 21}
                    lineLimit={1}
                    fontWeight="heavy"
                    monospacedDigit={true}
                    foregroundStyle={palette.fg}
                  >
                    {e.value}
                  </Text>
                  <Text
                    font={10.5}
                    fontWeight="bold"
                    lineLimit={1}
                    foregroundStyle={palette.muted}
                    padding={{ bottom: 2 }}
                  >
                    {e.unit ?? ""}
                  </Text>
                </HStack>
              ))}
            </HStack>
          ) : null}
          {visible
            .filter((e) => e.key === "note")
            .map((e) => (
              <Text
                key={e.key}
                font={13}
                lineLimit={3}
                foregroundStyle={palette.fg}
                onTapGesture={remove(e.key)}
              >
                {e.value}
              </Text>
            ))}
        </VStack>
      ) : null}
    </ZStack>
  )
}

export function SharePosterSheet({
  record,
  sessions,
  locale,
  palette,
  onClose,
  paused,
}: {
  record: DailyTrainingRecord
  sessions: SessionWithLogs[]
  locale: AppLocale
  palette: YoursPalette
  onClose: () => void
  paused: boolean
}) {
  // Exact Flutter order: date left, mood centered (default front), photo right
  const kinds: PosterKind[] = record.mood ? ["date", "mood", "photo"] : ["date", "photo"]
  const [frontIndex, setFrontIndex] = useState(record.mood ? 1 : 0)
  const [dragDx, setDragDx] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [hiddenByKind, setHiddenByKind] = useState<Record<PosterKind, string[]>>({
    mood: [],
    date: [],
    photo: [],
  })
  const [anchorByKind, setAnchorByKind] = useState<Record<PosterKind, CardAnchor>>({
    mood: DEFAULT_CARD_ANCHOR,
    date: DEFAULT_CARD_ANCHOR,
    photo: DEFAULT_CARD_ANCHOR,
  })
  const [photo, setPhoto] = useState<UIImage | null>(null)
  const [statusText, setStatusText] = useState("")
  const [savedOk, setSavedOk] = useState(false)
  const [saving, setSaving] = useState(false)

  const cardDraggingRef = useRef(false)

  useEffect(() => {
    cardDraggingRef.current = false
  }, [frontIndex])

  const kind = kinds[frontIndex] ?? kinds[0]
  const elements = posterElements(record, sessions, locale)
  const hidden = hiddenByKind[kind] ?? []
  const visible = elements.filter((e) => !hidden.includes(e.key))
  const light = palette.brightness === "light"

  function selectIndex(nextIdx: number) {
    const safe = Math.max(0, Math.min(kinds.length - 1, nextIdx))
    if (safe === frontIndex) return
    HapticFeedback.selection()
    setFrontIndex(safe)
    setZoomed(false)
    setSavedOk(false)
    setStatusText("")
  }

  function toggleElement(key: string) {
    HapticFeedback.selection()
    setSavedOk(false)
    setStatusText("")
    setHiddenByKind((prev) => {
      const list = prev[kind] ?? []
      const next = list.includes(key) ? list.filter((k) => k !== key) : [...list, key]
      return { ...prev, [kind]: next }
    })
  }

  async function pickPhoto() {
    try {
      const picked = await Photos.pick({ limit: 1 })
      if (picked && picked.length > 0) {
        const pickedImage = await picked[0].uiImage()
        if (pickedImage && pickedImage.width > 0 && pickedImage.height > 0) {
          setPhoto(pickedImage)
          setSavedOk(false)
          setStatusText("")
        }
      }
    } catch {
      setStatusText(uiText(locale, "未选择照片", "No photo selected", "写真が選択されていません"))
    }
  }

  async function savePoster() {
    if (saving || (kind === "photo" && !photo)) return
    setSaving(true)
    setSavedOk(false)
    setStatusText("")
    let writingToPhotos = false
    try {
      const image = await ImageRenderer.toUIImage(
        <PosterCanvasContent
          kind={kind}
          record={record}
          visible={visible}
          photoImage={photo}
          anchor={anchorByKind[kind] ?? DEFAULT_CARD_ANCHOR}
          palette={palette}
          paused={true}
          exporting={true}
        />,
        { scale: POSTER_EXPORT_WIDTH / POSTER_WIDTH },
      )
      const png = Data.fromPNG(image)
      if (!png) {
        setStatusText(uiText(locale, "无法生成海报图片", "Couldn't create the poster image", "ポスター画像を生成できませんでした"))
        return
      }

      writingToPhotos = true
      if (!await Photos.savePhoto(png)) {
        throw new Error(uiText(locale, "相册未能保存这张图片", "Photos couldn't save this image", "写真に画像を保存できませんでした"))
      }

      setSavedOk(true)
    } catch (err) {
      const permission = writingToPhotos ? Photos.authorizationStatus("addOnly") : null
      if (permission === "denied" || permission === "restricted") {
        setStatusText(uiText(
          locale,
          "请在系统设置中允许 Scripting 添加照片",
          "Allow Scripting to add photos in system settings",
          "システム設定でScriptingによる写真の追加を許可してください",
        ))
      } else {
        const detail = err instanceof Error ? err.message : String(err)
        const message = writingToPhotos
          ? uiText(locale, "保存到相册失败", "Couldn't save to Photos", "写真への保存に失敗しました")
          : uiText(locale, "生成海报失败", "Couldn't render the poster", "ポスターの生成に失敗しました")
        setStatusText(`${message}：${detail}`)
      }
      return
    } finally {
      setSaving(false)
    }
    HapticFeedback.lightImpact()
  }

  // Continuous fanned stack position during drag
  const pos =
    dragDx !== 0 ? computePosterDragPos(frontIndex, dragDx, frontIndex, kinds.length) : frontIndex
  const stackOrder = kinds
    .map((k, idx) => ({ k, idx, absDist: Math.abs(idx - pos) }))
    .sort((a, b) => b.absDist - a.absDist)

  const saveDisabled = saving || (kind === "photo" && !photo)

  return (
    <VStack
      spacing={0}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={palette.bg}
    >
      {/* Top Bar matching Flutter _YoursWorkoutSharePosterPage: bare `<` left, white glass `↓ 保存` right */}
      <HStack
        padding={{ horizontal: 20, top: 14, bottom: 8 }}
        frame={{ maxWidth: "infinity" }}
      >
        <Button action={onClose} buttonStyle="plain">
          <Image
            systemName="chevron.left"
            font={18}
            fontWeight="semibold"
            foregroundStyle={palette.fg}
          />
        </Button>

        <Spacer />

        <Button action={savePoster} disabled={saveDisabled} buttonStyle="plain">
          <HStack
            spacing={6}
            padding={{ leading: 13, trailing: 17 }}
            frame={{ height: 40 }}
            glassEffect={{
              glass: UIGlass.regular()
                .tint(light ? "rgba(255, 255, 255, 0.72)" : "rgba(36, 36, 49, 0.65)")
                .interactive(true),
              shape: { type: "capsule", style: "continuous" },
            }}
            overlay={
              <RoundedRectangle
                cornerRadius={999}
                fill="clear"
                stroke={{
                  shapeStyle: light ? "rgba(0, 0, 0, 0.08)" : "rgba(255, 255, 255, 0.14)",
                  strokeStyle: { lineWidth: 1 },
                }}
                allowsHitTesting={false}
              />
            }
            shadow={{ color: "rgba(0,0,0,0.12)", radius: 14, y: 4 }}
            opacity={saveDisabled ? 0.42 : 1}
          >
            <Image
              systemName={savedOk ? "checkmark" : "arrow.down.to.line"}
              font={15}
              fontWeight="bold"
              foregroundStyle={savedOk ? palette.success : palette.fg}
            />
            <Text font={15} fontWeight="heavy" foregroundStyle={palette.fg}>
              {saving ? t(locale, "sharePosterSaving") : savedOk ? t(locale, "sharePosterSavedSemantics") : t(locale, "sharePosterSaveShort")}
            </Text>
          </HStack>
        </Button>
      </HStack>

      {/* Responsive Continuous Drag Fanned Stack */}
      <GeometryReader frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {(geo) => {
          const baseScale = computePosterBaseScale(geo.size.width, geo.size.height)
          return (
            <ZStack
              frame={{ width: geo.size.width, height: geo.size.height }}
              background="rgba(0,0,0,0.001)"
              gesture={DragGesture({ minDistance: 8 })
                .onChanged((val) => {
                  if (cardDraggingRef.current) return
                  if (zoomed) setZoomed(false)
                  setDragDx(val.translation.width)
                })
                .onEnded((val) => {
                  if (cardDraggingRef.current) return
                  const target = resolvePosterDragTarget(
                    frontIndex,
                    val.translation.width,
                    val.velocity?.width ?? 0,
                    kinds.length,
                  )
                  setDragDx(0)
                  selectIndex(target)
                })}
            >
              {stackOrder.map(({ k, idx }) => {
                const isFront = idx === frontIndex
                const slot = posterStackSlotAt(idx - pos)
                const dx = zoomed && !isFront ? slot.dx * 0.3 : slot.dx
                const dy = zoomed && !isFront ? slot.dy * 0.5 : slot.dy
                const rot = zoomed && !isFront ? slot.rotDeg * 0.4 : slot.rotDeg
                const scale = isFront && zoomed ? baseScale * POSTER_ZOOM_SCALE : baseScale
                const posterHidden = hiddenByKind[k] ?? []
                const posterVisible = elements.filter((e) => !posterHidden.includes(e.key))
                return (
                  <ZStack
                    key={k}
                    offset={{ x: dx * baseScale, y: dy * baseScale }}
                    opacity={slot.opacity}
                    animation={
                      dragDx === 0 && !paused
                        ? {
                            animation: Animation.spring({ response: 0.34, dampingFraction: 0.72 }),
                            value: `${frontIndex}-${zoomed}`,
                          }
                        : undefined
                    }
                    onTapGesture={
                      isFront
                        ? () => {
                            if (k === "photo" && !photo) void pickPhoto()
                            else setZoomed(!zoomed)
                          }
                        : zoomed
                          ? () => setZoomed(false)
                          : () => selectIndex(idx)
                    }
                  >
                    <ZStack
                      rotationEffect={rot}
                      shadow={{
                        color: light ? "rgba(0,0,0,0.16)" : "rgba(0,0,0,0.52)",
                        radius: isFront ? 28 : 16,
                        y: isFront ? 14 : 8,
                      }}
                    >
                      <ZStack scaleEffect={scale}>
                        <PosterCanvasContent
                          kind={k}
                          record={record}
                          visible={posterVisible}
                          photoImage={photo}
                          anchor={anchorByKind[k] ?? DEFAULT_CARD_ANCHOR}
                          onAnchorChange={
                            isFront
                              ? (nextAnchor) => {
                                  setSavedOk(false)
                                  setStatusText("")
                                  setAnchorByKind((prev) => ({ ...prev, [k]: nextAnchor }))
                                }
                              : undefined
                          }
                          onCardDraggingChange={
                            isFront
                              ? (active) => {
                                  cardDraggingRef.current = active
                                }
                              : undefined
                          }
                          palette={palette}
                          paused={paused || !isFront}
                          onRemove={isFront ? toggleElement : undefined}
                          onPickPhoto={isFront && k === "photo" ? pickPhoto : undefined}
                        />
                      </ZStack>
                    </ZStack>
                  </ZStack>
                )
              })}
            </ZStack>
          )
        }}
      </GeometryReader>

      {/* Bottom _RemovedTray (minHeight 76): minimal dot indicator + hidden element chips */}
      <VStack
        spacing={10}
        padding={{ horizontal: 20, top: 6, bottom: 22 }}
        frame={{ maxWidth: "infinity", minHeight: 76 }}
      >
        {kinds.length > 1 ? (
          <HStack spacing={6}>
            {kinds.map((k, idx) => {
              const active = idx === frontIndex
              return (
                <Button key={k} action={() => selectIndex(idx)} buttonStyle="plain">
                  <RoundedRectangle
                    cornerRadius={999}
                    fill={palette.fg}
                    opacity={active ? 0.65 : 0.22}
                    frame={{ width: active ? 16 : 5, height: 5 }}
                  />
                </Button>
              )
            })}
          </HStack>
        ) : null}

        {statusText ? (
          <Text font={12} foregroundStyle={palette.danger}>
            {statusText}
          </Text>
        ) : null}

        {hidden.length > 0 ? (
          <ScrollView axes="horizontal" frame={{ height: 36 }}>
          <HStack spacing={6}>
            {elements
              .filter((e) => hidden.includes(e.key))
              .map((e) => (
                <Button key={e.key} buttonStyle="plain" action={() => toggleElement(e.key)}>
                  <HStack
                    spacing={3}
                    padding={{ leading: 12, trailing: 10 }}
                    frame={{ height: 30 }}
                    clipShape={{ type: "capsule", style: "continuous" }}
                    overlay={
                      <RoundedRectangle
                        cornerRadius={999}
                        fill="clear"
                        stroke={{
                          shapeStyle: light ? "rgba(31,26,23,0.14)" : "rgba(242,240,237,0.14)",
                          strokeStyle: { lineWidth: 1 },
                        }}
                        allowsHitTesting={false}
                      />
                    }
                  >
                    <Text font={13} fontWeight="bold" foregroundStyle={palette.muted}>
                      {t(locale, e.label)}
                    </Text>
                    <Image systemName="plus" font={11} fontWeight="bold" foregroundStyle={palette.muted} />
                  </HStack>
                </Button>
              ))}
          </HStack>
          </ScrollView>
        ) : null}
      </VStack>
    </VStack>
  )
}
