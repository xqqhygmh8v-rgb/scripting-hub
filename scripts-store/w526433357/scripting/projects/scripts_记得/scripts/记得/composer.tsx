import {
  AppEvents, Button, Capsule, HStack, Image, Menu, ProgressView, RoundedRectangle, Spacer,
  Text, TextField, VStack, useEffect, useRef, useState, type CommonViewProps,
} from "scripting"
import { userMessage } from "./lib/ui-message"

export interface ComposerBarProps {
  draft: string
  onDraftChanged: (s: string) => void
  busy: boolean
  attachmentLabel?: string
  onRemoveAttachment: () => void
  onPickPhoto: () => void
  onPickFile: () => void
  onImage: (image: UIImage) => void
  onSend: () => void
  /** Caller supplies display copy, not a raw exception. */
  error?: string
}

export function floatingSurface(cornerRadius?: number): Pick<CommonViewProps, "glassEffect" | "background"> {
  if (Number.parseInt(Device.systemVersion, 10) >= 26) {
    return { glassEffect: cornerRadius === undefined ? "capsule" : { type: "rect", cornerRadius } }
  }
  const outline = {
    fill: { color: "#F8FBFF", opacity: 0.54 },
    stroke: { shapeStyle: { color: "#8996AD", opacity: 0.32 }, strokeStyle: { lineWidth: 0.7 } },
    allowsHitTesting: false,
  } as const
  return { background: cornerRadius === undefined
    ? <Capsule {...outline} />
    : <RoundedRectangle cornerRadius={cornerRadius} {...outline} /> }
}

/** 作为 List 的底部安全区内容，不作为列表行，避免整行按钮误触。 */
export function ComposerBar({
  draft, onDraftChanged, busy, attachmentLabel, onRemoveAttachment,
  onPickPhoto, onPickFile, onImage, onSend, error,
}: ComposerBarProps) {
  const [hasPasteImage, setHasPasteImage] = useState(false)
  const [readingImage, setReadingImage] = useState(false)
  const [imageError, setImageError] = useState<string>()
  const imageInFlight = useRef(false)
  const mounted = useRef(false)
  const hasAttachment = !!attachmentLabel
  const locked = busy || readingImage
  const canSend = !locked && (!!draft.trim() || hasAttachment)
  const displayedError = imageError ?? error

  useEffect(() => {
    mounted.current = true
    let active = true
    let revision = 0
    async function refreshPasteAvailability() {
      const check = ++revision
      // 这里只检查类型，不读取剪贴板内容。
      const available = await Pasteboard.hasImages.catch(() => false)
      if (active && check === revision) setHasPasteImage(available)
    }
    const pasteboardChanged = () => { void refreshPasteAvailability() }
    const sceneChanged = (phase: "active" | "inactive" | "background") => {
      if (phase === "active") pasteboardChanged()
    }
    Pasteboard.onChanged = pasteboardChanged
    Pasteboard.onRemoved = pasteboardChanged
    AppEvents.scenePhase.addListener(sceneChanged)
    pasteboardChanged()
    return () => {
      active = false
      mounted.current = false
      Pasteboard.onChanged = null
      Pasteboard.onRemoved = null
      AppEvents.scenePhase.removeListener(sceneChanged)
    }
  }, [])

  useEffect(() => { setImageError(undefined) }, [attachmentLabel])

  function editAttachment(action: () => void) {
    setImageError(undefined)
    action()
  }

  async function takeOrPasteImage(source: "camera" | "paste") {
    if (locked || imageInFlight.current) return
    imageInFlight.current = true
    setReadingImage(true)
    setImageError(undefined)
    try {
      let image: UIImage | null
      if (source === "camera") {
        const result = await Photos.capture({ mode: "photo", mediaTypes: ["public.image"] })
        if (!result || !mounted.current) return
        image = result.originalImage ?? (result.imagePath ? UIImage.fromFile(result.imagePath) : null)
      } else {
        // 唯一读取剪贴板图片的入口，由用户点「粘贴图片」触发。
        image = await Pasteboard.getImage()
      }
      if (!mounted.current) return
      if (image) onImage(image)
      else setImageError(source === "camera" ? "没能读取照片，请重试" : "没能粘贴图片，请重新复制")
    } catch (e) {
      if (mounted.current) {
        setImageError(userMessage(e, source === "camera" ? "没能添加照片，请重试" : "没能粘贴图片，请重试"))
      }
    } finally {
      imageInFlight.current = false
      if (mounted.current) setReadingImage(false)
    }
  }

  return <VStack alignment="leading" spacing={4}
    padding={{ horizontal: 16, top: 8, bottom: 8 }} frame={{ maxWidth: Infinity }}>
    {hasAttachment ? <HStack spacing={8} padding={{ leading: 12, trailing: 4 }} {...floatingSurface()}>
      <Image systemName="paperclip" foregroundStyle="#4A5A70" />
      <Text font="subheadline" foregroundStyle="#141D2B" lineLimit={2}>{attachmentLabel}</Text>
      <Spacer />
      <Button action={() => editAttachment(onRemoveAttachment)} disabled={locked} buttonStyle="plain" accessibilityLabel="移除附件">
        <Image systemName="xmark.circle.fill" foregroundStyle="#4A5A70" frame={{ width: 44, height: 44 }} />
      </Button>
    </HStack> : null}

    {displayedError ? <Text font="footnote" foregroundStyle="#A22D27"
      padding={{ horizontal: 12, vertical: 6 }} {...floatingSurface(16)}>{displayedError}</Text> : null}

    <HStack alignment="bottom" spacing={0} padding={4} {...floatingSurface(26)}>
      <Menu label={<Image systemName="plus" font={20} foregroundStyle="#141D2B"
        frame={{ width: 44, height: 44 }} accessibilityLabel="添加附件" />} disabled={locked}>
        <Button title="相册" systemImage="photo" action={() => editAttachment(onPickPhoto)} />
        <Button title="拍照" systemImage="camera" action={() => { void takeOrPasteImage("camera") }} />
        <Button title="文件" systemImage="doc" action={() => editAttachment(onPickFile)} />
      </Menu>

      <TextField title="输入内容" prompt="记下一件事…" value={draft} onChanged={onDraftChanged}
        axis="vertical" lineLimit={{ min: 1, max: 5 }} frame={{ minHeight: 44, maxWidth: Infinity }}
        foregroundStyle="#141D2B" disabled={locked} />

      {hasPasteImage ? <Button action={() => { void takeOrPasteImage("paste") }}
        disabled={locked} buttonStyle="plain" accessibilityLabel="粘贴图片">
        <Image systemName="clipboard" font={17} foregroundStyle="#4A5A70" frame={{ width: 44, height: 44 }} />
      </Button> : null}

      <Button action={() => { if (canSend) { setImageError(undefined); onSend() } }} disabled={!canSend}
        buttonStyle="plain" accessibilityLabel={locked ? "正在处理" : "发送"}>
        <VStack frame={{ width: 44, height: 44 }}>
          {locked ? <ProgressView /> : <Image systemName="arrow.up.circle.fill" font={30}
            foregroundStyle={canSend ? "#141D2B" : "#68778B"} />}
        </VStack>
      </Button>
    </HStack>
  </VStack>
}
