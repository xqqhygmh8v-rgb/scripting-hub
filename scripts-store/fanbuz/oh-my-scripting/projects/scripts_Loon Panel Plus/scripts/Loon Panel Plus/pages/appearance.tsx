import { Button, Circle, ColorPicker, HStack, Image, List, Path, Section, Slider, Spacer, Text, useState, VStack, ZStack } from "scripting"
import type { Color } from "scripting"
import { ACCENTS, BACKGROUND_NAMES, BACKGROUNDS, Look } from "../settings"
import { WARNING } from "../theme"
import { resolveKind } from "../widgets/registry"
import { AppState, Preview } from "./shared"

// Where the widgets can read it too.
const photoFolder = () => Path.join(FileManager.appGroupDocumentsDirectory, "loon-panel-plus")
const photoPath = () => Path.join(photoFolder(), "backdrop.jpg")
const PHOTO_SIZE = 1200

const NOTES: Record<Look["background"], string> = {
  obsidian: "平时安静克制，出现异常时才亮起琥珀色或红色。",
  system: "随系统的浅色和深色模式变化。",
  color: "文字颜色会自动选择，保证看得清。",
  photo: "照片保存在这台设备上。",
}

export function AppearancePage({ app }: { app: AppState }) {
  const { look } = app
  const [problem, setProblem] = useState("")

  function update(patch: Partial<Look>) {
    HapticFeedback.selection()
    app.updateLook(patch)
  }

  async function pickPhoto() {
    setProblem("")
    try {
      const [photo] = await Photos.pickPhotos(1)
      if (!photo) return
      const scale = Math.min(1, PHOTO_SIZE / Math.max(photo.width, photo.height))
      const smaller = photo.preparingThumbnail({ width: Math.round(photo.width * scale), height: Math.round(photo.height * scale) }) ?? photo
      const data = smaller.toJPEGData(0.84)
      if (!data) throw new Error()
      await FileManager.createDirectory(photoFolder(), true)
      await FileManager.writeAsData(photoPath(), data)
      update({ background: "photo", photo: photoPath() })
    } catch {
      setProblem("无法读取这张照片，请换一张试试。")
    }
  }

  const choose = (background: Look["background"]) => (background === "photo" && !look.photo ? void pickPhoto() : update({ background }))

  return (
    <List navigationTitle="外观" navigationBarTitleDisplayMode="inline">
      <Section>
        <VStack frame={{ maxWidth: "infinity" }} listRowBackground={<VStack />} listRowInsets={{ top: 0, bottom: 0, leading: 0, trailing: 0 }}>
          <Preview app={app} kind={resolveKind(undefined, "systemMedium")} family="systemMedium" />
        </VStack>
      </Section>

      <Section footer={<Text foregroundStyle={problem ? WARNING : undefined}>{problem || NOTES[look.background]}</Text>}>
        {(Object.keys(BACKGROUND_NAMES) as Look["background"][]).map((background) => (
          <Button key={background} buttonStyle="plain" accessibilityAddTraits={background === look.background ? "isSelected" : undefined} action={() => choose(background)}>
            <HStack contentShape="rect">
              <Text>{BACKGROUND_NAMES[background]}</Text>
              <Spacer />
              {background === look.background ? <Image systemName="checkmark" fontWeight="semibold" foregroundStyle="accentColor" accessibilityHidden /> : null}
            </HStack>
          </Button>
        ))}
      </Section>

      {look.background === "system" ? (
        <Section header={<Text>强调色</Text>}>
          <Swatches options={ACCENTS} value={look.accent} onPick={(accent) => update({ accent })} />
        </Section>
      ) : look.background === "color" ? (
        <Section header={<Text>颜色</Text>}>
          <Swatches options={BACKGROUNDS} value={look.color} onPick={(color) => update({ color })} />
          <ColorPicker title="自定颜色" value={look.color} supportsOpacity={false} onChanged={(color: Color) => app.updateLook({ color })} />
        </Section>
      ) : look.background === "photo" ? (
        <Section header={<Text>照片</Text>}>
          <Button title="更换照片" action={() => void pickPhoto()} />
          <LabeledSlider title="模糊" value={look.blur} max={24} onChanged={(blur) => app.updateLook({ blur })} />
          <LabeledSlider title="变暗" value={look.dim} max={0.7} onChanged={(dim) => app.updateLook({ dim })} />
        </Section>
      ) : null}
    </List>
  )
}

function LabeledSlider({ title, value, max, onChanged }: { title: string; value: number; max: number; onChanged: (value: number) => void }) {
  return (
    <HStack spacing={16}>
      <Text>{title}</Text>
      <Slider min={0} max={max} value={value} onChanged={onChanged} accessibilityLabel={title} />
    </HStack>
  )
}

function Swatches({ options, value, onPick }: { options: { color: Color; name: string }[]; value: Color; onPick: (color: Color) => void }) {
  return (
    <HStack spacing={0} padding={{ vertical: 4 }}>
      {options.map(({ color, name }) => (
        <Button key={name} buttonStyle="plain" frame={{ maxWidth: "infinity" }} accessibilityLabel={name} accessibilityAddTraits={color === value ? "isSelected" : undefined} action={() => onPick(color)}>
          <ZStack frame={{ width: 40, height: 40 }} contentShape="rect">
            {color === value ? <Circle stroke={{ shapeStyle: "label", strokeStyle: { lineWidth: 2 } }} frame={{ width: 36, height: 36 }} /> : null}
            <Circle fill={color} frame={{ width: 28, height: 28 }} />
          </ZStack>
        </Button>
      ))}
    </HStack>
  )
}
