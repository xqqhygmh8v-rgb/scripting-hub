// ============================================================
// ReaderView — 阅读器
// - 按章节 effect 加载（render 零请求 / 零 Storage 读取）
// - 页面图片走 imageLoader LRU + 请求去重
// - 分页预取相邻页；条漫用 LazyVStack
// - 底部液态玻璃控制栏 + 章节目录 Sheet
// ============================================================

import {
  Button,
  HStack,
  Image,
  LazyVStack,
  List,
  MagnifyGesture,
  Menu,
  Navigation,
  NavigationLink,
  Rectangle,
  ScrollView,
  ScrollViewReader,
  Section,
  Slider,
  Spacer,
  TapGesture,
  Text,
  VStack,
  ZStack,
  useColorScheme,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "scripting"
import type { Color, ScrollViewProxy } from "scripting"
import {
  Chapter,
  DownloadStatus,
  Manga,
  Page,
  ReadingMode,
  UpscaleModelChoice,
  Viewer,
} from "../../types/index"
import { SourceManager } from "../../sources/SourceManager"
import { ensureWasmSource, writeSourceErrorDiagnostics } from "../../sources/wasmSource"
import { StorageManager } from "../../storage/StorageManager"
import { TrackerManager } from "../../tracking/tracker"
import {
  deleteDownloadById,
  downloadChapter,
  downloadIdFor,
  getDownloadedPages,
} from "../../utils/downloadManager"
import {
  getCachedImage,
  getCachedImageSize,
  imageCacheKey,
  loadImage,
  prefetchOriginalImage,
  setPageCacheMaxCount,
} from "../../utils/imageLoader"
import { ACCENT, HAS_LIQUID_GLASS, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../../utils/theme"
import { ErrorState, LoadingState } from "../../components/UI"
import { paginateText } from "../../utils/textPaginator"

// 对应官方 ReaderWebtoonPageNode.defaultRatio（高/宽）
const DEFAULT_PAGE_HEIGHT_RATIO = 1.435
const DEFAULT_PAGE_ASPECT_RATIO = 1 / DEFAULT_PAGE_HEIGHT_RATIO

function pageAspectRatio(url: string, image?: UIImage | null): number {
  if (image && image.width > 0 && image.height > 0) return image.width / image.height
  const size = getCachedImageSize(url)
  if (size && size.width > 0 && size.height > 0) return size.width / size.height
  return DEFAULT_PAGE_ASPECT_RATIO
}

function PageImage({
  url,
  headers,
  fitWidth,
  requestMethod,
  requestBodyBase64,
  processBytes,
  cropBorders,
  downSampleImages,
  upscaleModel,
  upscaleQuality,
  cropHalf,
  onImageReady,
}: {
  url: string
  headers?: Record<string, string>
  fitWidth: boolean
  requestMethod?: string
  requestBodyBase64?: string
  processBytes?: (bytes: Uint8Array) => Promise<Uint8Array | null>
  cropBorders?: boolean
  downSampleImages?: boolean
  upscaleModel?: UpscaleModelChoice
  upscaleQuality?: "fast" | "best"
  cropHalf?: "left" | "right" | null
  onImageReady?: (image: UIImage | null) => void
}) {
  const cacheKey = imageCacheKey(url, { cropBorders, downSampleImages, upscaleModel, upscaleQuality })
  const gifAnimated = /^https?:\/\//i.test(url) && /\.gif(?:[?#]|$)/i.test(url)
  const [image, setImage] = useState<UIImage | null>(
    () => getCachedImage("page", cacheKey) || getCachedImage("page", url),
  )
  const displayImage = useMemo(() => {
    if (!image) return null
    if (!cropHalf) return image
    try {
      const w = image.width
      const h = image.height
      if (!w || !h) return image
      const halfW = w / 2
      return image.croppedTo({ x: cropHalf === "left" ? 0 : halfW, y: 0, width: halfW, height: h }) || image
    } catch {
      return image
    }
  }, [image, cropHalf])
  const onImageReadyRef = useRef(onImageReady)
  onImageReadyRef.current = onImageReady
  useEffect(() => {
    try {
      onImageReadyRef.current?.(image)
    } catch {
      // ignore callback failure
    }
  }, [image])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [upscaling, setUpscaling] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const aliveRef = useRef(true)
  const headersRef = useRef(headers)
  headersRef.current = headers
  const processRef = useRef(processBytes)
  processRef.current = processBytes

  useEffect(() => {
    aliveRef.current = true
    setUpscaling(false)
    const upCached = getCachedImage("page", cacheKey)
    if (upCached) {
      setImage(upCached)
      setError("")
      setLoading(false)
      return () => {
        aliveRef.current = false
      }
    }
    const origCached = getCachedImage("page", url)
    if (origCached) {
      setImage(origCached)
      setLoading(false)
    } else {
      setLoading(true)
    }
    setError("")
    ;(async () => {
      let original: UIImage | null = origCached || null
      if (!original) {
        try {
          original = await loadImage(url, headersRef.current, "page", {
            method: requestMethod,
            bodyBase64: requestBodyBase64,
            processBytes: processRef.current,
            upscaleQuality,
          })
        } catch (e: any) {
          if (!aliveRef.current) return
          setLoading(false)
          setError(String(e?.message || e || "加载失败"))
          return
        }
        if (!aliveRef.current) return
        setLoading(false)
        if (!original) {
          setError("加载失败")
          return
        }
        setImage(original)
      }
      if (!original) return
      const hasPostProcess = !!(cropBorders || downSampleImages || upscaleModel)
      if (!hasPostProcess) return
      if (aliveRef.current && upscaleModel) setUpscaling(true)
      try {
        const upscaled = await loadImage(url, headersRef.current, "page", {
          method: requestMethod,
          bodyBase64: requestBodyBase64,
          processBytes: processRef.current,
          cropBorders,
          downSampleImages,
          upscaleModel,
          upscaleQuality,
          isCancelled: () => !aliveRef.current,
        })
        if (!aliveRef.current) return
        if (upscaled) setImage(upscaled)
      } catch {
        // 后处理失败或已取消时保留原图
      } finally {
        if (aliveRef.current) setUpscaling(false)
      }
    })()
    return () => {
      aliveRef.current = false
    }
  }, [url, cacheKey, attempt, requestMethod, requestBodyBase64, cropBorders, downSampleImages, upscaleModel, upscaleQuality])

  const loadingText = loading ? "页面加载中…" : ""

  if (!image) {
    if (gifAnimated && !requestMethod && !requestBodyBase64) {
      return fitWidth ? (
        <Image
          imageUrl={url}
          resizable
          scaleToFit
          frame={{ maxWidth: "infinity" }}
          aspectRatio={{ value: pageAspectRatio(url), contentMode: "fit" }}
        />
      ) : (
        <Image
          imageUrl={url}
          resizable
          scaleToFit
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        />
      )
    }
    if (fitWidth) {
      const fullRatio = pageAspectRatio(url)
      const ratio = cropHalf ? fullRatio / 2 : fullRatio
      if (error) {
        return (
          <Rectangle
            fill="clear"
            frame={{ maxWidth: "infinity" }}
            aspectRatio={{ value: ratio, contentMode: "fit" }}
            onTapGesture={() => setAttempt((a) => a + 1)}
            overlay={
              <VStack
                alignment="center"
                spacing={8}
                padding={20}
                frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              >
                <Image systemName="arrow.clockwise" font={22} foregroundStyle="secondaryLabel" />
                <Text font="caption" foregroundStyle="secondaryLabel">{error} · 点击重试</Text>
              </VStack>
            }
          />
        )
      }
      return (
        <Rectangle
          fill="clear"
          frame={{ maxWidth: "infinity" }}
          aspectRatio={{ value: ratio, contentMode: "fit" }}
          overlay={
            <VStack
              alignment="center"
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            >
              <Spacer />
              <LoadingState text={loadingText} />
              <Spacer />
            </VStack>
          }
        />
      )
    }
    if (error) {
      return (
        <VStack
          alignment="center"
          spacing={8}
          padding={20}
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          onTapGesture={() => setAttempt((a) => a + 1)}
        >
          <Image systemName="arrow.clockwise" font={22} foregroundStyle="secondaryLabel" />
          <Text font="caption" foregroundStyle="secondaryLabel">{error} · 点击重试</Text>
        </VStack>
      )
    }
    return (
      <VStack
        alignment="center"
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      >
        <Spacer />
        <LoadingState text={loadingText} />
        <Spacer />
      </VStack>
    )
  }

  const upscaleOverlay = upscaling
    ? {
        alignment: "topTrailing" as const,
        content: (
          <Text
            font="caption2"
            foregroundStyle="white"
            padding={{ horizontal: 8, vertical: 4 }}
            background="rgba(0,0,0,0.5)"
            clipShape={{ type: "capsule", style: "continuous" }}
          >
            超分辨率处理中…
          </Text>
        ),
      }
    : undefined

  if (fitWidth) {
    const showRatio =
      displayImage && displayImage.width > 0 && displayImage.height > 0
        ? displayImage.width / displayImage.height
        : cropHalf
          ? pageAspectRatio(url, displayImage) / 2
          : pageAspectRatio(url, displayImage)
    return (
      <Image
        image={displayImage || image}
        resizable
        scaleToFit
        frame={{ maxWidth: "infinity" }}
        aspectRatio={{ value: showRatio, contentMode: "fit" }}
        overlay={upscaleOverlay}
      />
    )
  }

  return (
    <Image
      image={displayImage || image}
      resizable
      scaleToFit
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      overlay={upscaleOverlay}
    />
  )
}

interface SplitNavController {
  nextStep: () => boolean
  prevStep: () => boolean
}

function SplitWidePage({
  navRef,
  rightFirst,
  url,
  headers,
  requestMethod,
  requestBodyBase64,
  processBytes,
  cropBorders,
  downSampleImages,
  upscaleModel,
  upscaleQuality,
}: {
  navRef: { current: SplitNavController | null }
  rightFirst: boolean
  url: string
  headers?: Record<string, string>
  requestMethod?: string
  requestBodyBase64?: string
  processBytes?: (bytes: Uint8Array) => Promise<Uint8Array | null>
  cropBorders?: boolean
  downSampleImages?: boolean
  upscaleModel?: UpscaleModelChoice
  upscaleQuality?: "fast" | "best"
}) {
  const [half, setHalf] = useState<0 | 1>(0)
  const [wide, setWide] = useState(false)
  const order: ("left" | "right")[] = rightFirst ? ["right", "left"] : ["left", "right"]
  const controller = useMemo<SplitNavController>(
    () => ({
      nextStep: () => {
        if (!wide) return false
        if (half === 0) {
          setHalf(1)
          return true
        }
        return false
      },
      prevStep: () => {
        if (!wide) return false
        if (half === 1) {
          setHalf(0)
          return true
        }
        return false
      },
    }),
    [wide, half],
  )
  useEffect(() => {
    navRef.current = controller
    return () => {
      if (navRef.current === controller) navRef.current = null
    }
  }, [controller, navRef])
  const handleReady = (img: UIImage | null) => {
    try {
      if (!img || img.width <= 0 || img.height <= 0) return
      setWide(img.width / img.height > 1.15)
    } catch {
      // ignore
    }
  }
  return (
    <PageImage
      url={url}
      headers={headers}
      fitWidth={false}
      requestMethod={requestMethod}
      requestBodyBase64={requestBodyBase64}
      processBytes={processBytes}
      cropBorders={cropBorders}
      downSampleImages={downSampleImages}
      upscaleModel={upscaleModel}
      upscaleQuality={upscaleQuality}
      cropHalf={wide ? order[half] : null}
      onImageReady={handleReady}
    />
  )
}

function GlassIcon({ systemName }: { systemName: string }) {
  return (
    <HStack
      alignment="center"
      frame={{ width: 40, height: 40 }}
      glassEffect={
        HAS_LIQUID_GLASS
          ? { glass: UIGlass.clear().interactive(true), shape: { type: "capsule", style: "continuous" } }
          : undefined
      }
      background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.18)"}
      clipShape={HAS_LIQUID_GLASS ? undefined : { type: "capsule", style: "continuous" }}
      contentShape="rect"
    >
      <Image systemName={systemName} font={17} fontWeight="semibold" foregroundStyle="label" />
    </HStack>
  )
}

function TopIconButton({
  systemName,
  label,
  action,
}: {
  systemName: string
  label: string
  action: () => void
}) {
  return (
    <Button buttonStyle="plain" action={action} accessibilityLabel={label}>
      <GlassIcon systemName={systemName} />
    </Button>
  )
}

type ReaderTapAction = "prev" | "next" | "toggle" | "none"

function resolveTapZoneAction(
  fx: number,
  fy: number,
  tapZones: string,
  invert: boolean,
  allowVertical: boolean,
  customZones?: string[],
): ReaderTapAction {
  let action: ReaderTapAction
  if (tapZones === "custom") {
    const col = Math.max(0, Math.min(2, Math.floor(fx * 3)))
    const row = Math.max(0, Math.min(2, Math.floor(fy * 3)))
    const val = customZones && customZones.length === 9 ? customZones[row * 3 + col] : "toggle"
    action = val === "prev" || val === "next" || val === "toggle" ? val : "none"
  } else if (tapZones === "kindle") {
    action = fx < 0.25 ? "prev" : fx > 0.75 ? "next" : "toggle"
  } else if (tapZones === "edge") {
    action = fx < 0.2 ? "prev" : fx > 0.8 ? "next" : "toggle"
  } else if (tapZones === "l-shaped" && allowVertical) {
    action = fx < 1 / 3 ? "prev" : fy > 1 / 3 ? "next" : "toggle"
  } else {
    action = fx < 1 / 3 ? "prev" : fx > 2 / 3 ? "next" : "toggle"
  }
  if (invert) {
    action = action === "prev" ? "next" : action === "next" ? "prev" : action
  }
  return action
}

function modeLabelOf(mode: ReadingMode): string {
  switch (mode) {
    case ReadingMode.Rtl:
      return "从右到左"
    case ReadingMode.Ltr:
      return "从左到右"
    case ReadingMode.Vertical:
      return "纵向"
    case ReadingMode.Webtoon:
      return "条漫"
    case ReadingMode.Continuous:
      return "连续"
    default:
      return "默认"
  }
}

const READING_MODE_SEQUENCE: ReadingMode[] = [
  ReadingMode.Default,
  ReadingMode.Rtl,
  ReadingMode.Ltr,
  ReadingMode.Vertical,
  ReadingMode.Webtoon,
  ReadingMode.Continuous,
]

function ChapterListPage({
  chapters,
  currentKey,
  onSelect,
}: {
  chapters: Chapter[]
  currentKey: string
  onSelect: (chapter: Chapter) => void
}) {
  const dismiss = Navigation.useDismiss()
  return (
    <List
      navigationTitle="章节目录"
      navigationBarTitleDisplayMode="inline"
      navigationBarVisibility="visible"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section title={`共 ${chapters.length} 话`}>
        {chapters.map((ch) => {
          const titleText = ch.title
          const label = ch.chapterNumber != null
            ? `第 ${ch.chapterNumber} 话`
            : titleText || `章节 ${ch.key}`
          const active = ch.key === currentKey
          return (
            <Button
              key={ch.key}
              buttonStyle="plain"
              action={() => {
                onSelect(ch)
                dismiss()
              }}
            >
              <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
                <VStack alignment="leading" spacing={2}>
                  <Text font="body" foregroundStyle={active ? ACCENT : "label"} fontWeight={active ? "semibold" : "regular"}>
                    {label}
                  </Text>
                  {titleText && ch.chapterNumber != null ? (
                    <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{titleText}</Text>
                  ) : undefined}
                </VStack>
                <Spacer />
                {active ? (
                  <Image systemName="checkmark.circle.fill" font={18} foregroundStyle={ACCENT} />
                ) : undefined}
              </HStack>
            </Button>
          )
        })}
      </Section>
    </List>
  )
}

type MdBlock = { kind: "h1" | "h2" | "h3" | "p" | "li" | "quote" | "hr" | "code"; text: string }

function parseMarkdownBlocks(text: string): MdBlock[] {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n")
  const blocks: MdBlock[] = []
  let para: string[] = []
  let inCode = false
  let code: string[] = []
  const flushPara = () => {
    if (para.length > 0) {
      blocks.push({ kind: "p", text: para.join(" ") })
      para = []
    }
  }
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "")
    if (/^```/.test(line.trim())) {
      if (inCode) {
        blocks.push({ kind: "code", text: code.join("\n") })
        code = []
        inCode = false
      } else {
        flushPara()
        inCode = true
      }
      continue
    }
    if (inCode) {
      code.push(raw)
      continue
    }
    const trimmed = line.trim()
    if (!trimmed) {
      flushPara()
      continue
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushPara()
      blocks.push({ kind: "hr", text: "" })
      continue
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed)
    if (heading) {
      flushPara()
      const level = heading[1].length
      blocks.push({ kind: level <= 1 ? "h1" : level === 2 ? "h2" : "h3", text: heading[2] })
      continue
    }
    const quote = /^>\s?(.*)$/.exec(trimmed)
    if (quote) {
      flushPara()
      blocks.push({ kind: "quote", text: quote[1] })
      continue
    }
    const li = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(trimmed)
    if (li) {
      flushPara()
      blocks.push({ kind: "li", text: li[1] })
      continue
    }
    para.push(trimmed)
  }
  if (inCode && code.length > 0) blocks.push({ kind: "code", text: code.join("\n") })
  flushPara()
  return blocks
}

function inlineMarkdownText(s: string): string {
  return String(s || "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/~~(.*?)~~/g, "$1")
}

interface MarkdownTextStyle {
  fontSize: number
  fontFamily?: string
  lineSpacing: number
  horizontalPadding: number
  textColor: Color
  secondaryColor: Color
  background?: Color
}

function mdFont(size: number, family?: string): any {
  return family ? { name: family, size } : size
}

function MarkdownTextPage({ text, style }: { text: string; style?: MarkdownTextStyle }) {
  const blocks = useMemo(() => parseMarkdownBlocks(text), [text])
  const fontSize = style?.fontSize || 18
  const family = style?.fontFamily || undefined
  const lineSpacing = style?.lineSpacing ?? 6
  const pad = style?.horizontalPadding ?? 20
  const textColor: Color = style?.textColor || "label"
  const secondaryColor: Color = style?.secondaryColor || "secondaryLabel"
  const background = style?.background
  const bodyFont = mdFont(fontSize, family)
  const h1Font = mdFont(fontSize + 8, family)
  const h2Font = mdFont(fontSize + 4, family)
  const h3Font = mdFont(fontSize + 2, family)
  const codeFont = mdFont(Math.max(11, fontSize - 3), family)
  return (
    <VStack
      alignment="leading"
      spacing={Math.max(6, Math.round(lineSpacing * 0.9))}
      padding={{ horizontal: pad, vertical: 16 }}
      frame={{ maxWidth: "infinity" }}
      background={background}
    >
      {blocks.map((b, i) => {
        if (b.kind === "hr") {
          return <Rectangle key={`md-${i}`} fill="rgba(118,118,128,0.35)" frame={{ maxWidth: "infinity", height: 1 }} />
        }
        if (b.kind === "code") {
          return (
            <Text
              key={`md-${i}`}
              font={codeFont}
              foregroundStyle={textColor}
              lineSpacing={Math.max(2, lineSpacing - 2)}
              padding={8}
              frame={{ maxWidth: "infinity" }}
              background="rgba(118,118,128,0.14)"
              clipShape={{ type: "rect", cornerRadius: 8, style: "continuous" }}
            >
              {b.text}
            </Text>
          )
        }
        if (b.kind === "h1") {
          return <Text key={`md-${i}`} font={h1Font} fontWeight="bold" foregroundStyle={textColor}>{inlineMarkdownText(b.text)}</Text>
        }
        if (b.kind === "h2") {
          return <Text key={`md-${i}`} font={h2Font} fontWeight="semibold" foregroundStyle={textColor}>{inlineMarkdownText(b.text)}</Text>
        }
        if (b.kind === "h3") {
          return <Text key={`md-${i}`} font={h3Font} fontWeight="semibold" foregroundStyle={textColor}>{inlineMarkdownText(b.text)}</Text>
        }
        if (b.kind === "quote") {
          return (
            <Text key={`md-${i}`} font={bodyFont} foregroundStyle={secondaryColor} lineSpacing={lineSpacing} padding={{ horizontal: 10, vertical: 2 }} frame={{ maxWidth: "infinity" }}>
              {inlineMarkdownText(b.text)}
            </Text>
          )
        }
        if (b.kind === "li") {
          return (
            <HStack key={`md-${i}`} spacing={8} alignment="top" frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font={bodyFont} foregroundStyle={ACCENT}>•</Text>
              <Text font={bodyFont} foregroundStyle={textColor} lineSpacing={lineSpacing}>{inlineMarkdownText(b.text)}</Text>
            </HStack>
          )
        }
        return (
          <Text key={`md-${i}`} font={bodyFont} foregroundStyle={textColor} lineSpacing={lineSpacing} frame={{ maxWidth: "infinity" }}>
            {inlineMarkdownText(b.text)}
          </Text>
        )
      })}
    </VStack>
  )
}

function textThemeColors(
  theme: string,
  appearance: string,
  system: "light" | "dark",
): { background: Color; text: Color; secondary: Color } {
  const scheme = appearance === "light" ? "light" : appearance === "dark" ? "dark" : system
  const dark = scheme === "dark"
  switch (theme) {
    case "sepia":
      return {
        background: dark ? "#3B3226" : "#FAF1E3",
        text: dark ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.9)",
        secondary: dark ? "rgba(255,255,255,0.62)" : "rgba(0,0,0,0.6)",
      }
    case "paper":
      return {
        background: dark ? "#2E2E2B" : "#F2F1EC",
        text: dark ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.9)",
        secondary: dark ? "rgba(255,255,255,0.62)" : "rgba(0,0,0,0.6)",
      }
    case "gray":
      return {
        background: dark ? "#414141" : "#D1D1D6",
        text: dark ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.9)",
        secondary: dark ? "rgba(255,255,255,0.62)" : "rgba(0,0,0,0.6)",
      }
    default:
      return { background: "systemBackground", text: "label", secondary: "secondaryLabel" }
  }
}

export function ReaderView({
  manga,
  chapter,
  allChapters = [],
  onProgressChange,
}: {
  manga: Manga
  chapter: Chapter
  allChapters?: Chapter[]
  onProgressChange?: () => void
}) {
  const chapters = useMemo(
    () => (allChapters && allChapters.length > 0 ? allChapters : [chapter]),
    [allChapters, chapter],
  )

  const [chapterIndex, setChapterIndex] = useState(() =>
    Math.max(0, chapters.findIndex((c) => c.key === chapter.key)),
  )
  const [currentChapter, setCurrentChapter] = useState<Chapter>(chapter)
  const [pages, setPages] = useState<Page[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [loadTick, setLoadTick] = useState(0)
  const [currentPage, setCurrentPage] = useState(0)
  const [pageDesc, setPageDesc] = useState<string | null>(null)
  const [zoomScale, setZoomScale] = useState(1)
  const [pinchScale, setPinchScale] = useState(1)
  const [ocrText, setOcrText] = useState<string | null>(null)
  const [ocrLoading, setOcrLoading] = useState(false)
  const [downloadBusy, setDownloadBusy] = useState(false)
  const [readerDownloadMessage, setReaderDownloadMessage] = useState("")
  const dismiss = Navigation.useDismiss()
  const [controlsVisible, setControlsVisible] = useState(false)
  const [readerSettings, setReaderSettings] = useState(() => StorageManager.getReaderSettings())
  const [generalSettings, setGeneralSettings] = useState(() => StorageManager.getGeneralSettings())
  const [sourceReadyTick, setSourceReadyTick] = useState(0)
  const activeSourceRef = useRef<any>(null)
  const [autoScrollPlaying, setAutoScrollPlaying] = useState(false)
  const colorScheme = useColorScheme()

  useEffect(() => {
    // 设置页任何阅读设置变化后立即生效
    const update = () => {
      const next = StorageManager.getReaderSettings()
      setReaderSettings((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
      const nextGeneral = StorageManager.getGeneralSettings()
      setGeneralSettings((prev) =>
        JSON.stringify(prev) === JSON.stringify(nextGeneral) ? prev : nextGeneral,
      )
    }
    return StorageManager.subscribe(update)
  }, [])

  const progressRef = useRef({
    chapterKey: chapter.key,
    page: 0,
    total: 0,
    completed: false,
    scroll: 0,
  })
  const chapterTokenRef = useRef<object | null>(null)
  const currentChapterRef = useRef(currentChapter)
  currentChapterRef.current = currentChapter
  const chaptersRef = useRef(chapters)
  chaptersRef.current = chapters
  const scrollProxyRef = useRef<ScrollViewProxy | null>(null)
  const pendingRestorePageRef = useRef<number | null>(null)
  const restoringRef = useRef(false)
  const autoNextLockRef = useRef(false)
  const lastPersistRef = useRef(0)
  const sessionRef = useRef<{ chapterKey: string; startDate: number; pages: Set<number> } | null>(null)
  const splitNavRef = useRef<SplitNavController | null>(null)
  const lastScrollYRef = useRef(0)
  const advanceAutoScrollRef = useRef<() => void>(() => {})
  const onProgressChangeRef = useRef(onProgressChange)
  onProgressChangeRef.current = onProgressChange

  const readingMode = useMemo<ReadingMode>(() => {
    if (readerSettings.readingMode !== ReadingMode.Default) return readerSettings.readingMode
    switch (manga.viewer) {
      case Viewer.Rtl:
        return ReadingMode.Rtl
      case Viewer.Ltr:
        return ReadingMode.Ltr
      case Viewer.Vertical:
        return ReadingMode.Vertical
      case Viewer.Webtoon:
        return ReadingMode.Webtoon
      default:
        return ReadingMode.Ltr
    }
  }, [readerSettings.readingMode, manga.viewer])

  const chapterTextOnly = pages.length > 0 && pages.every((p) => !p.imageURL)
  const isScrollMode =
    readingMode === ReadingMode.Webtoon ||
    readingMode === ReadingMode.Vertical ||
    readingMode === ReadingMode.Continuous ||
    (chapterTextOnly && readerSettings.textReaderStyle === "scroll")

  const screenW = Device.sceneBounds?.width || Device.screen?.width || 390
  const screenH = Device.sceneBounds?.height || Device.screen?.height || 844
  const pageLayout = readerSettings.pageLayout || (readerSettings.dualPage ? "double" : "single")
  const dualPageActive =
    !isScrollMode &&
    (pageLayout === "double" || (pageLayout === "auto" && (screenW > screenH || screenW >= 744)))

  const isPortrait = screenH >= screenW
  const pillarboxOrientation = readerSettings.pillarboxOrientation || "both"
  const pillarboxActive =
    !!readerSettings.pillarbox &&
    (pillarboxOrientation === "both" ||
      (pillarboxOrientation === "portrait" && isPortrait) ||
      (pillarboxOrientation === "landscape" && !isPortrait))
  const pillarboxPad = pillarboxActive
    ? Math.max(0, Math.round((screenW * Math.min(95, Math.max(0, readerSettings.pillarboxAmount ?? 20))) / 200))
    : 0

  const textColors = textThemeColors(
    readerSettings.textTheme || "default",
    readerSettings.textAppearance || "system",
    colorScheme,
  )
  const textStyle = {
    fontSize: readerSettings.textFontSize || 18,
    fontFamily: readerSettings.textFontFamily || generalSettings.scriptFontFamily || undefined,
    lineSpacing: readerSettings.textLineSpacing ?? 6,
    horizontalPadding: readerSettings.textHorizontalPadding ?? 20,
    textColor: textColors.text,
    secondaryColor: textColors.secondary,
    background: textColors.background,
  }

  const headers = useMemo(() => {
    const source = activeSourceRef.current || SourceManager.shared.getSource(manga.sourceKey)
    return source ? source.getImageHeaders() : {}
  }, [manga.sourceKey, sourceReadyTick])

  const headersFor = (page?: Page) =>
    page && page.headers ? { ...headers, ...page.headers } : headers

  const processBytesFor = (page: Page) => {
    const source = activeSourceRef.current || SourceManager.shared.getSource(manga.sourceKey)
    if (!source) return undefined
    const hdrs = headersFor(page)
    return (bytes: Uint8Array) => source.processPageImage(page, bytes, hdrs)
  }

  const upscaleModel: UpscaleModelChoice | undefined =
    readerSettings.upscaleModel && readerSettings.upscaleModel !== "off"
      ? readerSettings.upscaleModel
      : undefined

  const preloadPageImage = (page: Page) => {
    const url = page.imageURL
    if (!url) return Promise.resolve()
    const req = page.imageRequest
    // 预加载只把原图写入磁盘缓存；源侧图片处理与超分只在页面实际显示时进行
    return prefetchOriginalImage(url, headersFor(page), {
      method: req?.method,
      bodyBase64: req?.bodyBase64 || undefined,
    })
  }

  const pageBg: Color =
    readerSettings.backgroundColor === "black"
      ? "#000000"
      : readerSettings.backgroundColor === "white"
        ? "#FFFFFF"
        : readerSettings.backgroundColor === "auto"
          ? colorScheme === "dark"
            ? "#000000"
            : "#FFFFFF"
          : "systemBackground"

  useEffect(() => {
    const mode = readerSettings.orientation || "device"
    try {
      const restore = (Device as any).userConfiguredInterfaceOrientations
      if (mode === "portrait") {
        ;(Device as any).supportedInterfaceOrientations = ["portrait"]
      } else if (mode === "landscape") {
        ;(Device as any).supportedInterfaceOrientations = ["landscape"]
      } else {
        ;(Device as any).supportedInterfaceOrientations =
          restore && restore.length ? restore : ["allButUpsideDown"]
      }
    } catch {
      // 方向锁定不可用时忽略
    }
    return () => {
      try {
        const restore = (Device as any).userConfiguredInterfaceOrientations
        ;(Device as any).supportedInterfaceOrientations =
          restore && restore.length ? restore : ["allButUpsideDown"]
      } catch {
        // ignore
      }
    }
  }, [readerSettings.orientation])

  useEffect(() => {
    if (!readerSettings.autoScroll || !isScrollMode || !autoScrollPlaying || loading) return
    if (pages.length === 0) return
    const speed = Math.max(1, Math.min(10, Number(readerSettings.autoScrollSpeed) || 5))
    const delay = Math.max(900, 6500 - speed * 550)
    let cancelled = false
    const timer = setTimeout(() => {
      if (cancelled) return
      try {
        advanceAutoScrollRef.current()
      } catch {
        // ignore
      }
    }, delay)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [
    readerSettings.autoScroll,
    readerSettings.autoScrollSpeed,
    isScrollMode,
    autoScrollPlaying,
    loading,
    currentPage,
    pages.length,
    chapterIndex,
    readerSettings.verticalInfiniteScroll,
  ])

  useEffect(() => {
    let alive = true
    const chapterToken = {}
    chapterTokenRef.current = chapterToken
    autoNextLockRef.current = false
    setLoading(true)
    setError("")
    setPages([])
    setCurrentPage(0)
    ;(async () => {
      try {
        const localPages = getDownloadedPages(manga.sourceKey, manga.key, currentChapter.key)
        let fetched: Page[]
        if (localPages && localPages.length > 0) {
          fetched = localPages
        } else {
          const source = await ensureWasmSource(manga.sourceKey)
          if (!alive) return
          activeSourceRef.current = source
          setSourceReadyTick((t) => t + 1)
          fetched = await source.getPageList(currentChapter, manga, readerSettings.downSampleImages)
        }
        if (!alive) return
        if (
          readerSettings.textReaderStyle === "paged" &&
          fetched.length > 0 &&
          fetched.every((p) => !p.imageURL) &&
          fetched.some((p) => (p.text || "").length > 900)
        ) {
          const full = fetched.map((p) => p.text || "").join("\n\n")
          const chunks = paginateText(full, {
            width: screenW,
            height: screenH,
            fontSize: readerSettings.textFontSize || 18,
            lineSpacing: readerSettings.textLineSpacing ?? 6,
            horizontalPadding: readerSettings.textHorizontalPadding ?? 20,
          })
          fetched = chunks.map((chunk, i) => ({
            key: `text-${currentChapter.key}-${i}`,
            index: i,
            text: chunk,
            isTextPage: true,
          }))
        }
        setPages(fetched)
        const id = {
          sourceKey: manga.sourceKey,
          mangaKey: manga.key,
          chapterKey: currentChapter.key,
        }
        const prog = StorageManager.getProgress(id)
        const maxIndex = Math.max(0, fetched.length - 1)
        const start = prog && !prog.completed ? Math.max(0, Math.min(prog.progress, maxIndex)) : 0
        setCurrentPage(start)
        progressRef.current = {
          chapterKey: currentChapter.key,
          page: start,
          total: fetched.length,
          completed: false,
          scroll: prog?.scrollPosition || 0,
        }
        if (isScrollMode && start > 0) {
          pendingRestorePageRef.current = start
          restoringRef.current = true
        } else {
          pendingRestorePageRef.current = null
          restoringRef.current = false
        }
        setLoading(false)
      } catch (e: any) {
        if (!alive) return
        const message = String(e?.message || e || "页面加载失败")
        setError(message)
        setLoading(false)
        try {
          const settings = StorageManager.getReaderSettings()
          void writeSourceErrorDiagnostics(manga.sourceKey, "getPageList", message, {
            chapterKey: currentChapter.key,
            mangaKey: manga.key,
            upscaleModel: settings.upscaleModel,
            preloadImageCount: settings.preloadImageCount,
            readingMode: settings.readingMode,
            downSampleImages: settings.downSampleImages,
            upscaleQuality: settings.upscaleQuality,
            dualPage: settings.dualPage,
          })
        } catch {
          // ignore diagnostics failure
        }
      }
    })()
    return () => {
      alive = false
      if (chapterTokenRef.current === chapterToken) chapterTokenRef.current = null
    }
  }, [currentChapter.key, loadTick, readerSettings.downSampleImages])

  useEffect(() => {
    progressRef.current.chapterKey = currentChapter.key
    progressRef.current.page = currentPage
    progressRef.current.total = pages.length
    progressRef.current.completed = pages.length > 0 && currentPage >= pages.length - 1
  }, [currentChapter.key, currentPage, pages.length])

  // 阅读会话：按章节记录起始时间与翻过的页数（对应官方 ReadingSession）
  useEffect(() => {
    const chapterKey = currentChapter.key
    const session = { chapterKey, startDate: Date.now(), pages: new Set<number>() }
    sessionRef.current = session
    return () => {
      if (sessionRef.current === session) sessionRef.current = null
      const endDate = Date.now()
      if (endDate - session.startDate < 1000 || session.pages.size === 0) return
      try {
        if (StorageManager.getGeneralSettings().incognitoMode) return
        StorageManager.addSession({
          chapterIdentifier: { sourceKey: manga.sourceKey, mangaKey: manga.key, chapterKey },
          startDate: session.startDate,
          endDate,
          pagesRead: session.pages.size,
        })
      } catch {
        // 会话写入失败不影响阅读
      }
    }
  }, [currentChapter.key])

  useEffect(() => {
    if (pages.length === 0) return
    const s = sessionRef.current
    if (!s || s.chapterKey !== currentChapter.key) return
    s.pages.add(Math.max(0, Math.min(currentPage, pages.length - 1)))
  }, [currentPage, pages.length, currentChapter.key])

  useEffect(() => {
    if (!isScrollMode || loading || pages.length === 0) return
    const target = pendingRestorePageRef.current
    if (target == null) return
    const page = pages[target]
    if (!page) {
      pendingRestorePageRef.current = null
      restoringRef.current = false
      return
    }
    let cancelled = false
    let attempts = 0
    const run = () => {
      if (cancelled) return
      try {
        scrollProxyRef.current?.scrollTo(page.key, "top")
      } catch {
        // 滚动恢复失败时退化为当前页
      }
      attempts += 1
      if (attempts < 3) {
        try {
          setTimeout(run, 80)
        } catch {
          restoringRef.current = false
        }
      } else {
        pendingRestorePageRef.current = null
        try {
          setTimeout(() => {
            restoringRef.current = false
          }, 150)
        } catch {
          restoringRef.current = false
        }
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [isScrollMode, loading, pages])

  useEffect(() => {
    // 离开阅读器时确保最后一次进度与历史落盘
    return () => {
      const p = progressRef.current
      if (p.total > 0) {
        StorageManager.setProgress(
          { sourceKey: manga.sourceKey, mangaKey: manga.key, chapterKey: p.chapterKey },
          p.page,
          p.total,
          p.completed,
          p.scroll,
        )
        recordHistory(p.chapterKey, p.page, p.total, p.completed, p.scroll)
      }
      touchLastRead()
      try {
        onProgressChangeRef.current?.()
      } catch {
        // ignore
      }
    }
  }, [])

  useEffect(() => {
    if (pages.length === 0) return
    const preloadCount = Math.max(0, Math.min(30, readerSettings.preloadImageCount ?? 2))
    setPageCacheMaxCount(preloadCount > 0 ? preloadCount + 3 : 5)
    if (preloadCount <= 0) return
    let cancelled = false
    const queue: number[] = []
    const aheadEnd = Math.min(pages.length - 1, currentPage + preloadCount)
    for (let i = currentPage + 1; i <= aheadEnd; i++) queue.push(i)
    for (let i = Math.max(0, currentPage - 2); i < currentPage; i++) queue.push(i)
    let timer: any
    timer = setTimeout(() => {
      if (cancelled) return
      ;(async () => {
        // 预取按顺序逐个下载原图，降低对源站与图片 CDN 的请求频率
        while (!cancelled) {
          const i = queue.shift()
          if (i === undefined) break
          const page = pages[i]
          if (!page?.imageURL) continue
          try {
            await preloadPageImage(page)
          } catch {
            // 预取失败忽略
          }
        }
      })()
    }, 120)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [currentPage, pages, isScrollMode, headers, readerSettings.preloadImageCount])

  const postProcessActive = !!(upscaleModel || readerSettings.cropBorders || readerSettings.downSampleImages)

  useEffect(() => {
    if (!postProcessActive || pages.length === 0) return
    if ((readerSettings.preloadImageCount ?? 2) <= 0) return
    const nextPage = pages[currentPage + 1]
    if (!nextPage?.imageURL) return
    const token = chapterTokenRef.current
    let cancelled = false
    let timer: any
    // 预留短暂延迟：快速翻页时不堆积预处理任务，稳定停留后再提前处理下一页
    timer = setTimeout(() => {
      if (cancelled) return
      const req = nextPage.imageRequest
      ;(async () => {
        try {
          await loadImage(nextPage.imageURL as string, headersFor(nextPage), "page", {
            method: req?.method,
            bodyBase64: req?.bodyBase64 || undefined,
            processBytes: processBytesFor(nextPage),
            cropBorders: readerSettings.cropBorders,
            downSampleImages: readerSettings.downSampleImages,
            upscaleModel,
            upscaleQuality: readerSettings.upscaleQuality,
            // 只在切章/离开阅读器时取消；同一章内翻页时复用的任务继续执行
            isCancelled: () => token !== null && chapterTokenRef.current !== token,
          })
        } catch {
          // 预处理失败或已取消时忽略
        }
      })()
    }, 500)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [
    currentPage,
    pages,
    postProcessActive,
    upscaleModel,
    readerSettings.cropBorders,
    readerSettings.downSampleImages,
    readerSettings.preloadImageCount,
    headers,
  ])

  function recordHistory(
    chapterKey: string,
    page: number,
    total: number,
    completed: boolean,
    scroll?: number,
  ) {
    if (total <= 0) return
    try {
      if (StorageManager.getGeneralSettings().incognitoMode) return
      const ch =
        chaptersRef.current.find((c) => c.key === chapterKey) ||
        (currentChapterRef.current.key === chapterKey ? currentChapterRef.current : undefined)
      StorageManager.addHistory({
        sourceId: manga.sourceKey,
        mangaId: manga.key,
        chapterId: chapterKey,
        progress: page,
        totalPages: total,
        scrollPosition: scroll,
        completed,
        dateRead: Date.now(),
        mangaTitle: manga.title,
        chapterTitle: ch?.title,
        coverUrl: manga.cover,
      })
    } catch {
      // 历史写入失败不影响阅读
    }
  }

  function touchLastRead() {
    try {
      const lib = StorageManager.getLibraryManga(manga.sourceKey, manga.key)
      if (!lib) return
      const now = Date.now()
      if (now - (lib.lastRead || 0) < 60000) return
      StorageManager.updateLibraryManga(manga.sourceKey, manga.key, { lastRead: now })
    } catch {
      // ignore
    }
  }

  function persistFor(
    chapterKey: string,
    page: number,
    total: number,
    completed: boolean,
    scroll?: number,
  ) {
    if (total <= 0) return
    StorageManager.setProgress(
      { sourceKey: manga.sourceKey, mangaKey: manga.key, chapterKey },
      page,
      total,
      completed,
      scroll,
    )
    if (completed) {
      touchLastRead()
      recordHistory(chapterKey, page, total, true, scroll)
      try {
        const ch =
          chaptersRef.current.find((c) => c.key === chapterKey) ||
          (currentChapterRef.current.key === chapterKey ? currentChapterRef.current : null)
        if (ch?.chapterNumber != null) {
          void TrackerManager.updateAfterReading(
            { sourceKey: manga.sourceKey, key: manga.key, title: manga.title },
            ch.chapterNumber,
            chaptersRef.current.length,
            ch.volumeNumber ?? null,
          ).catch(() => {})
        }
      } catch {
        // 追踪同步失败不影响阅读
      }
      try {
        if (StorageManager.getGeneralSettings().deleteDownloadAfterReading) {
          const id = downloadIdFor(manga.sourceKey, manga.key, chapterKey)
          if (StorageManager.getDownloads().some((d) => d.id === id)) deleteDownloadById(id)
        }
      } catch {
        // 阅读后删除下载失败不影响阅读
      }
    }
    lastPersistRef.current = Date.now()
  }

  function goToPage(target: number) {
    if (pages.length === 0) return
    const clamped = Math.max(0, Math.min(target, pages.length - 1))
    setCurrentPage(clamped)
    progressRef.current.page = clamped
    progressRef.current.completed = clamped >= pages.length - 1
    persistFor(currentChapter.key, clamped, pages.length, clamped >= pages.length - 1)
  }

  function jumpToPage(target: number) {
    if (pages.length === 0) return
    const clamped = Math.max(0, Math.min(Math.round(target), pages.length - 1))
    if (isScrollMode) {
      const page = pages[clamped]
      if (page) scrollProxyRef.current?.scrollTo(page.key, "top")
    }
    goToPage(clamped)
  }

  function toggleControls() {
    setControlsVisible((v) => !v)
  }

  async function showPageDescription() {
    const page = pages[currentPage]
    if (!page) return
    if (page.description) {
      setPageDesc(page.description)
      return
    }
    try {
      const source: any = SourceManager.shared.getSource(manga.sourceKey)
      const text = source?.getPageDescription ? await source.getPageDescription(page) : null
      setPageDesc(text || "本页没有说明")
    } catch {
      setPageDesc("获取页面说明失败")
    }
  }

  function chooseReadingMode(mode: ReadingMode) {
    if (mode === readerSettings.readingMode) return
    StorageManager.setReaderSettings({ readingMode: mode })
    setReaderSettings(StorageManager.getReaderSettings())
  }

  function choosePageLayout(layout: "single" | "double" | "auto") {
    StorageManager.setReaderSettings({ pageLayout: layout })
    setReaderSettings(StorageManager.getReaderSettings())
  }

  function chooseZoom(scale: number) {
    setZoomScale(scale)
  }

  async function handleDownloadChapter() {
    if (downloadBusy) return
    setDownloadBusy(true)
    setReaderDownloadMessage("准备下载本章…")
    try {
      const src = await ensureWasmSource(manga.sourceKey)
      const entry = await downloadChapter(src, manga, currentChapter, (info) => {
        if (info.status === DownloadStatus.Finished) {
          setReaderDownloadMessage("本章下载完成，可离线阅读")
        } else if (info.status === DownloadStatus.Failed) {
          setReaderDownloadMessage(`下载失败${info.error ? "：" + info.error : ""}`)
        } else {
          setReaderDownloadMessage(`下载中 ${info.downloadedPages}/${info.totalPages || "?"}`)
        }
      })
      if (entry.status === DownloadStatus.Finished) {
        setReaderDownloadMessage("本章下载完成，可离线阅读")
      }
    } catch (e: any) {
      setReaderDownloadMessage(`下载失败：${String(e?.message || e || "未知错误")}`)
    } finally {
      setDownloadBusy(false)
    }
  }

  function changeChapter(newIndex: number) {
    if (newIndex < 0 || newIndex >= chapters.length) return
    if (newIndex === chapterIndex) return
    const p = progressRef.current
    persistFor(p.chapterKey, p.page, p.total, p.completed, p.scroll)
    recordHistory(p.chapterKey, p.page, p.total, p.completed, p.scroll)
    try {
      onProgressChangeRef.current?.()
    } catch {
      // ignore
    }
    const next = chapters[newIndex]
    setChapterIndex(newIndex)
    setCurrentChapter(next)
  }

  function autoContinueChapter() {
    if (!readerSettings.verticalInfiniteScroll) return
    if (autoNextLockRef.current) return
    if (loading || pages.length === 0) return
    if (chapterIndex >= chapters.length - 1) return
    autoNextLockRef.current = true
    const last = pages.length - 1
    progressRef.current.page = last
    progressRef.current.completed = true
    persistFor(currentChapter.key, last, pages.length, true, 0)
    try {
      onProgressChangeRef.current?.()
    } catch {
      // ignore
    }
    changeChapter(chapterIndex + 1)
  }

  function handleNextPage() {
    if (splitNavRef.current?.nextStep()) return
    const step = dualPageActive
      ? readerSettings.pagedPageOffset && currentPage === 0
        ? 1
        : 2
      : 1
    if (currentPage + step >= pages.length) {
      if (chapterIndex < chapters.length - 1) changeChapter(chapterIndex + 1)
      else persistFor(currentChapter.key, currentPage, pages.length, true)
    } else {
      goToPage(currentPage + step)
    }
  }

  function handlePrevPage() {
    if (splitNavRef.current?.prevStep()) return
    if (currentPage <= 0) {
      if (chapterIndex > 0) changeChapter(chapterIndex - 1)
      return
    }
    const back = dualPageActive
      ? readerSettings.pagedPageOffset && currentPage <= 1
        ? currentPage
        : 2
      : 1
    goToPage(Math.max(0, currentPage - back))
  }

  function handleReaderTap(location: any, allowVertical: boolean) {
    try {
      if (pages.length === 0) return
      const width = Device.sceneBounds?.width || Device.screen?.width || 390
      const height = Device.sceneBounds?.height || Device.screen?.height || 844
      const x = Number(location?.x ?? width / 2)
      const y = Number(location?.y ?? height / 2)
      const fx = Math.max(0, Math.min(1, x / Math.max(1, width)))
      const fy = Math.max(0, Math.min(1, y / Math.max(1, height)))
      let action = resolveTapZoneAction(
        fx,
        fy,
        readerSettings.tapZones,
        readerSettings.invertTapZones,
        allowVertical,
        readerSettings.customTapZones,
      )
      if (action === "none") return
      if (isRtl) {
        action = action === "prev" ? "next" : action === "next" ? "prev" : action
      }
      if (action === "toggle") {
        toggleControls()
        return
      }
      if (isScrollMode) {
        const delta = action === "next" ? 1 : -1
        const target = currentPage + delta
        if (target < 0) {
          handlePrevPage()
          return
        }
        if (target >= pages.length) {
          handleNextPage()
          return
        }
        const page = pages[target]
        if (page) {
          try {
            scrollProxyRef.current?.scrollTo(page.key, "top")
          } catch {
            // ignore scroll failure
          }
        }
        goToPage(target)
        return
      }
      if (action === "next") handleNextPage()
      else handlePrevPage()
    } catch {
      toggleControls()
    }
  }

  async function handleOCR() {
    if (ocrLoading) return
    const cur = pages[currentPage]
    if (!cur?.imageURL) {
      setOcrText("当前页没有可识别的图片")
      return
    }
    setOcrLoading(true)
    setOcrText(null)
    try {
      const img = await loadImage(cur.imageURL, headersFor(cur), "page", {
        method: cur.imageRequest?.method,
        bodyBase64: cur.imageRequest?.bodyBase64 || undefined,
        processBytes: processBytesFor(cur),
        cropBorders: readerSettings.cropBorders,
        downSampleImages: readerSettings.downSampleImages,
      })
      if (!img) throw new Error("图片加载失败")
      const result = await Vision.recognizeText(img, {
        recognitionLevel: "accurate",
        recognitionLanguages: ["zh-Hans", "ja-JP", "en-US"],
        usesLanguageCorrection: true,
      })
      setOcrText((result?.text || "").trim() || "未识别到文字")
    } catch (e: any) {
      setOcrText(`识别失败：${String(e?.message || e)}`)
    } finally {
      setOcrLoading(false)
    }
  }

  function onScrollPageVisible(index: number) {
    if (restoringRef.current) return
    if (index === currentPage) return
    setCurrentPage(index)
    progressRef.current.page = index
    progressRef.current.completed = index >= pages.length - 1
    const now = Date.now()
    if (now - lastPersistRef.current > 500 || index >= pages.length - 1) {
      persistFor(currentChapter.key, index, pages.length, index >= pages.length - 1)
    }
  }

  advanceAutoScrollRef.current = () => {
    if (pages.length === 0) return
    if (currentPage >= pages.length - 1) {
      if (readerSettings.verticalInfiniteScroll && chapterIndex < chapters.length - 1) {
        autoContinueChapter()
      } else {
        setAutoScrollPlaying(false)
      }
      return
    }
    const next = Math.min(pages.length - 1, currentPage + 1)
    const page = pages[next]
    if (page) {
      try {
        scrollProxyRef.current?.scrollTo(page.key, "top")
      } catch {
        // ignore
      }
    }
    goToPage(next)
  }

  const isRtl = readingMode === ReadingMode.Rtl
  const chapterLabel = currentChapter.chapterNumber != null
    ? `第 ${currentChapter.chapterNumber} 话`
    : currentChapter.title || "章节"

  const bottomBar = (
    <VStack
      spacing={6}
      padding={{ horizontal: 14, vertical: 10 }}
      frame={{ maxWidth: "infinity" }}
      glassEffect={
        HAS_LIQUID_GLASS
          ? { glass: UIGlass.clear().interactive(true), shape: { type: "capsule", style: "continuous" } }
          : undefined
      }
    >
      <Slider
        min={0}
        max={Math.max(1, pages.length - 1)}
        step={1}
        value={Math.min(currentPage, Math.max(1, pages.length - 1))}
        onChanged={(v) => jumpToPage(v)}
        label={<Text>阅读进度</Text>}
        tint={ACCENT}
      />
      <HStack spacing={10} alignment="center">
        <Button
          buttonStyle="plain"
          action={() => changeChapter(chapterIndex - 1)}
          disabled={chapterIndex <= 0}
          accessibilityLabel="上一话"
        >
          <Image systemName="backward.end.fill" font={16} foregroundStyle={chapterIndex > 0 ? "label" : "tertiaryLabel"} padding={6} />
        </Button>
        <Spacer />
        <Text font="caption" fontWeight="semibold" monospacedDigit>
          {pages.length > 0 ? `${currentPage + 1} / ${pages.length}` : chapterLabel}
        </Text>
        <Spacer />
        <Text font="caption2" foregroundStyle="secondaryLabel" fixedSize={{ horizontal: true, vertical: false }}>
          {pages.length > 0 && currentPage < pages.length - 1
            ? `剩余 ${pages.length - currentPage - 1} 页`
            : ""}
        </Text>
        <Button
          buttonStyle="plain"
          action={() => changeChapter(chapterIndex + 1)}
          disabled={chapterIndex >= chapters.length - 1}
          accessibilityLabel="下一话"
        >
          <Image
            systemName="forward.end.fill"
            font={16}
            foregroundStyle={chapterIndex < chapters.length - 1 ? "label" : "tertiaryLabel"}
            padding={6}
          />
        </Button>
      </HStack>
    </VStack>
  )

  return (
    <ZStack
      tabBarVisibility="hidden"
      navigationBarVisibility="hidden"
      statusBarHidden={!controlsVisible}
      persistentSystemOverlays={controlsVisible ? "automatic" : "hidden"}
    >
      <Rectangle fill={pageBg} ignoresSafeArea={true} allowsHitTesting={false} />
      <ZStack
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        ignoresSafeArea={true}
      >
        {loading ? (
          <VStack
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            onTapGesture={toggleControls}
          >
            <LoadingState text="正在加载章节…" />
          </VStack>
        ) : error ? (
          <VStack
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            padding={{ horizontal: 24 }}
            onTapGesture={toggleControls}
          >
            <VStack
              padding={8}
              frame={{ maxWidth: "infinity" }}
              background="systemBackground"
              clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
            >
              <ErrorState message={error} onRetry={() => setLoadTick((t) => t + 1)} />
            </VStack>
          </VStack>
        ) : pages.length === 0 ? (
          <VStack
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            padding={{ horizontal: 24 }}
            onTapGesture={toggleControls}
          >
            <VStack
              padding={8}
              frame={{ maxWidth: "infinity" }}
              background="systemBackground"
              clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
            >
              <ErrorState message="本章暂无页面" onRetry={() => setLoadTick((t) => t + 1)} />
            </VStack>
          </VStack>
        ) : isScrollMode ? (
          <ScrollViewReader>
            {(proxy) => {
              scrollProxyRef.current = proxy
              return (
                <ScrollView
                  axes="vertical"
                  onTapGesture={{
                    coordinateSpace: "local",
                    perform: (location: any) => handleReaderTap(location, false),
                  }}
                  onScrollGeometryChange={{
                    of: "geometry",
                    onChanged: (_oldGeo, geo) => {
                      const viewH = geo.containerSize?.height ?? 0
                      const contentH = geo.contentSize?.height ?? 0
                      const offsetY = geo.contentOffset?.y ?? 0
                      const dy = offsetY - lastScrollYRef.current
                      lastScrollYRef.current = offsetY
                      if (readerSettings.hideBarsOnSwipe && dy > 12 && controlsVisible) {
                        setControlsVisible(false)
                      }
                      if (!readerSettings.verticalInfiniteScroll) return
                      if (autoNextLockRef.current || restoringRef.current) return
                      if (chapterIndex >= chapters.length - 1) return
                      if (viewH <= 0 || contentH <= viewH + 24) return
                      if (offsetY + viewH >= contentH - 48) {
                        autoContinueChapter()
                      }
                    },
                  }}
                >
                  <LazyVStack spacing={0}>
                    {pages.map((page, index) => (
                      <VStack
                        key={page.key}
                        spacing={0}
                        frame={{ maxWidth: "infinity" }}
                        padding={{ horizontal: page.imageURL ? pillarboxPad : 0 }}
                        onAppear={() => onScrollPageVisible(index)}
                      >
                        {page.imageURL ? (
                          <PageImage
                            url={page.imageURL}
                            headers={headersFor(page)}
                            fitWidth
                            requestMethod={page.imageRequest?.method}
                            requestBodyBase64={page.imageRequest?.bodyBase64 || undefined}
                            processBytes={processBytesFor(page)}
                            cropBorders={readerSettings.cropBorders}
                            downSampleImages={readerSettings.downSampleImages}
                            upscaleModel={upscaleModel}
                            upscaleQuality={readerSettings.upscaleQuality || "fast"}
                          />
                        ) : page.text ? (
                          <MarkdownTextPage text={page.text} style={textStyle} />
                        ) : undefined}
                      </VStack>
                    ))}
                    {chapterIndex < chapters.length - 1 && readerSettings.verticalInfiniteScroll ? (
                      <VStack
                        spacing={6}
                        padding={{ vertical: 28 }}
                        frame={{ maxWidth: "infinity" }}
                      >
                        <Text font="caption" foregroundStyle="secondaryLabel">
                          继续滑动将自动进入下一话
                        </Text>
                      </VStack>
                    ) : (
                      <VStack
                        padding={{ vertical: 28 }}
                        frame={{ maxWidth: "infinity" }}
                      >
                        <Text font="caption" foregroundStyle="secondaryLabel">
                          {chapterIndex >= chapters.length - 1 ? "已读完最后一话" : "本章已读完"}
                        </Text>
                      </VStack>
                    )}
                  </LazyVStack>
                </ScrollView>
              )
            }}
          </ScrollViewReader>
        ) : (
          <ZStack
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            animation={
              readerSettings.animatePageTransitions
                ? { animation: Animation.snappy({ duration: 0.22 }), value: `${currentPage}-${isRtl}` }
                : undefined
            }
          >
            <ZStack
              key={`page-content-${currentPage}-${isRtl}`}
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              padding={{ horizontal: pillarboxPad }}
              scaleEffect={zoomScale * pinchScale}
              transition={readerSettings.animatePageTransitions ? Transition.opacity() : undefined}
            >
              {(() => {
                const cur = pages[currentPage]
                if (!cur) return <Text foregroundStyle="secondaryLabel">无内容</Text>
                if (!cur.imageURL) {
                  return (
                    <ScrollView axes="vertical" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
                      <MarkdownTextPage text={cur.text || ""} style={textStyle} />
                    </ScrollView>
                  )
                }
                const nextPage = pages[currentPage + 1]
                const showSecond =
                  dualPageActive &&
                  !!nextPage &&
                  !!nextPage.imageURL &&
                  !(readerSettings.pagedPageOffset && currentPage === 0)
                if (showSecond && nextPage) {
                  const ordered = isRtl ? [nextPage, cur] : [cur, nextPage]
                  return (
                    <HStack
                      spacing={0}
                      alignment="center"
                      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
                    >
                      {ordered.map((pg) => (
                        <VStack
                          key={pg.key}
                          spacing={0}
                          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
                        >
                          <PageImage
                            url={pg.imageURL as string}
                            headers={headersFor(pg)}
                            fitWidth
                            requestMethod={pg.imageRequest?.method}
                            requestBodyBase64={pg.imageRequest?.bodyBase64 || undefined}
                            processBytes={processBytesFor(pg)}
                            cropBorders={readerSettings.cropBorders}
                            downSampleImages={readerSettings.downSampleImages}
                            upscaleModel={upscaleModel}
                            upscaleQuality={readerSettings.upscaleQuality || "fast"}
                          />
                        </VStack>
                      ))}
                    </HStack>
                  )
                }
                if (readerSettings.splitWideImages && !dualPageActive && !chapterTextOnly) {
                  return (
                    <SplitWidePage
                      key={`split-${cur.key}`}
                      navRef={splitNavRef}
                      rightFirst={readerSettings.reverseSplitOrder ? !isRtl : isRtl}
                      url={cur.imageURL}
                      headers={headersFor(cur)}
                      requestMethod={cur.imageRequest?.method}
                      requestBodyBase64={cur.imageRequest?.bodyBase64 || undefined}
                      processBytes={processBytesFor(cur)}
                      cropBorders={readerSettings.cropBorders}
                      downSampleImages={readerSettings.downSampleImages}
                      upscaleModel={upscaleModel}
                      upscaleQuality={readerSettings.upscaleQuality || "fast"}
                    />
                  )
                }
                return (
                  <PageImage
                    key={cur.key}
                    url={cur.imageURL as string}
                    headers={headersFor(cur)}
                    fitWidth={false}
                    requestMethod={cur.imageRequest?.method}
                    requestBodyBase64={cur.imageRequest?.bodyBase64 || undefined}
                    processBytes={processBytesFor(cur)}
                    cropBorders={readerSettings.cropBorders}
                    downSampleImages={readerSettings.downSampleImages}
                    upscaleModel={upscaleModel}
                    upscaleQuality={readerSettings.upscaleQuality || "fast"}
                  />
                )
              })()}
            </ZStack>
            <Rectangle
              fill="#000000"
              opacity={0.001}
              frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
              onTapGesture={{
                coordinateSpace: "local",
                perform: (location: any) => handleReaderTap(location, true),
              }}
              gesture={MagnifyGesture()
                .onChanged((v: any) => {
                  const m = Number(v?.magnification) || 1
                  setPinchScale(Math.max(0.5, Math.min(4, m)))
                })
                .onEnded((v: any) => {
                  const m = Number(v?.magnification) || 1
                  setZoomScale((z) => Math.max(1, Math.min(4, z * m)))
                  setPinchScale(1)
                })}
              simultaneousGesture={TapGesture(2).onEnded(() => {
                if (readerSettings.disableDoubleTap || readerSettings.disableQuickActions) return
                setZoomScale((z) => (z > 1 ? 1 : 2))
              })}
            />
          </ZStack>
        )}
      </ZStack>

      {readerSettings.autoScroll && isScrollMode && !loading && pages.length > 0 ? (
        <ZStack
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          alignment={readerSettings.autoScrollPosition === "left" ? "bottomLeading" : "bottomTrailing"}
        >
          <VStack
            spacing={0}
            padding={{
              leading: readerSettings.autoScrollPosition === "left" ? 16 : 0,
              trailing: readerSettings.autoScrollPosition === "left" ? 0 : 16,
              bottom: 24,
            }}
          >
            <Button
              buttonStyle="plain"
              action={() => setAutoScrollPlaying((v) => !v)}
              accessibilityLabel={autoScrollPlaying ? "暂停自动滚动" : "开始自动滚动"}
            >
              <HStack
                alignment="center"
                frame={{ width: 44, height: 44 }}
                glassEffect={
                  HAS_LIQUID_GLASS
                    ? { glass: UIGlass.regular().interactive(true), shape: { type: "capsule", style: "continuous" } }
                    : undefined
                }
                background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.35)"}
                clipShape={{ type: "capsule", style: "continuous" }}
                contentShape="rect"
              >
                <Image
                  systemName={autoScrollPlaying ? "pause.fill" : "play.fill"}
                  font={18}
                  foregroundStyle="label"
                />
              </HStack>
            </Button>
          </VStack>
        </ZStack>
      ) : undefined}

      {controlsVisible ? (
        <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HStack
            spacing={12}
            alignment="center"
            frame={{ maxWidth: "infinity" }}
            padding={{ horizontal: 16, top: 6, bottom: 8 }}
          >
            <TopIconButton systemName="chevron.left" label="返回" action={dismiss} />
            <Spacer />
            <Text font="headline" fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
              {chapterLabel}
            </Text>
            <Spacer />
            <NavigationLink
              destination={
                <ChapterListPage
                  chapters={chapters}
                  currentKey={currentChapter.key}
                  onSelect={(ch) => {
                    const idx = chapters.findIndex((c) => c.key === ch.key)
                    if (idx >= 0) changeChapter(idx)
                  }}
                />
              }
              accessibilityLabel="章节目录"
            >
              <GlassIcon systemName="list.bullet" />
            </NavigationLink>
            <Menu
              label={<GlassIcon systemName="ellipsis" />}
              accessibilityLabel="功能菜单"
            >
              <Button
                title="重新加载本章"
                systemImage="arrow.clockwise"
                action={() => setLoadTick((t) => t + 1)}
              />
              <Button
                title="页面说明"
                systemImage="text.alignleft"
                action={showPageDescription}
              />
              <Button
                title={downloadBusy ? "下载中…" : "下载本章"}
                systemImage="arrow.down.circle"
                action={handleDownloadChapter}
                disabled={downloadBusy}
              />
              <Menu title="页面布局" systemImage="rectangle.split.2x1">
                {(["single", "double", "auto"] as const).map((layout) => (
                  <Button
                    key={layout}
                    title={
                      (layout === "single" ? "单页" : layout === "double" ? "双页" : "自动") +
                      (pageLayout === layout ? " ✓" : "")
                    }
                    action={() => choosePageLayout(layout)}
                  />
                ))}
              </Menu>
              <Menu title="缩放" systemImage="magnifyingglass">
                {[1, 1.5, 2, 2.5].map((z) => (
                  <Button
                    key={String(z)}
                    title={`${Math.round(z * 100)}%${zoomScale === z ? " ✓" : ""}`}
                    action={() => chooseZoom(z)}
                  />
                ))}
              </Menu>
              <Menu title="阅读模式" systemImage="book">
                {READING_MODE_SEQUENCE.map((mode) => (
                  <Button
                    key={mode}
                    title={modeLabelOf(mode) + (readerSettings.readingMode === mode ? " ✓" : "")}
                    action={() => chooseReadingMode(mode)}
                  />
                ))}
              </Menu>
              <Button
                title={ocrLoading ? "文字识别中…" : "识别文字"}
                systemImage="text.viewfinder"
                action={() => void handleOCR()}
                disabled={ocrLoading}
              />
              <Button
                title="上一话"
                systemImage="backward.end.fill"
                action={() => changeChapter(chapterIndex - 1)}
                disabled={chapterIndex <= 0}
              />
              <Button
                title="下一话"
                systemImage="forward.end.fill"
                action={() => changeChapter(chapterIndex + 1)}
                disabled={chapterIndex >= chapters.length - 1}
              />
            </Menu>
          </HStack>
          {readerDownloadMessage ? (
            <Text
              font="caption"
              foregroundStyle="white"
              padding={{ horizontal: 12, vertical: 5 }}
              background="rgba(0,0,0,0.55)"
              clipShape={{ type: "capsule", style: "continuous" }}
            >
              {readerDownloadMessage}
            </Text>
          ) : undefined}
          <Spacer />
        </VStack>
      ) : undefined}

      {controlsVisible && pages.length > 0 ? (
        <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <Spacer />
          <VStack spacing={0} padding={{ horizontal: 12, bottom: 8 }}>
            {bottomBar}
          </VStack>
        </VStack>
      ) : undefined}

      {pageDesc != null ? (
        <ZStack
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background="rgba(0,0,0,0.45)"
          onTapGesture={() => setPageDesc(null)}
        >
          <VStack
            spacing={12}
            padding={18}
            frame={{ maxWidth: "infinity" }}
            background="systemBackground"
            clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
            onTapGesture={() => {}}
          >
            <Text font="headline" fontWeight="semibold">页面说明</Text>
            <Text font="body" lineLimit={24}>{pageDesc}</Text>
            <Button title="关闭" action={() => setPageDesc(null)} />
          </VStack>
        </ZStack>
      ) : undefined}

      {ocrText != null ? (
        <ZStack
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background="rgba(0,0,0,0.45)"
          onTapGesture={() => setOcrText(null)}
        >
          <VStack
            spacing={12}
            padding={18}
            frame={{ maxWidth: "infinity" }}
            background="systemBackground"
            clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
            onTapGesture={() => {}}
          >
            <Text font="headline" fontWeight="semibold">识别文字</Text>
            <ScrollView axes="vertical" frame={{ maxWidth: "infinity", maxHeight: 360 }}>
              <Text font="body" lineSpacing={4}>{ocrText}</Text>
            </ScrollView>
            <Button title="关闭" action={() => setOcrText(null)} />
          </VStack>
        </ZStack>
      ) : undefined}

    </ZStack>
  )
}
