import { Button, Circle, ColorPicker, HStack, Image, List, Section, Slider, Spacer, Text, useRef, useState, VStack, ZStack } from "scripting"
import type { Color } from "scripting"
import { hasBackdrop, pickBackdrop } from "../backdrop"
import { ACCENTS, BACKGROUND_NAMES, BACKGROUNDS, Look } from "../settings"
import { WARNING } from "../theme"
import { resolveKind } from "../widgets/registry"
import { AppState, Preview } from "./shared"

const NOTES: Record<Look["background"], string> = {
  obsidian: "平时安静克制，出现异常时才亮起琥珀色或红色。",
  system: "随系统的浅色和深色模式变化。",
  color: "文字颜色会自动选择，保证看得清。",
  photo: "照片保存在这台设备上，显示在普通桌面小组件中。",
}

export function AppearancePage({ app }: { app: AppState }) {
  const { look } = app
  const [problem, setProblem] = useState("")
  const picking = useRef(false)

  function update(patch: Partial<Look>) {
    HapticFeedback.selection()
    app.updateLook(patch)
  }

  async function pickPhoto() {
    if (picking.current) return
    picking.current = true
    setProblem("")
    try {
      const photo = await pickBackdrop(look.photo)
      if (photo) update({ background: "photo", photo })
    } catch {
      setProblem("无法读取这张照片，请换一张试试。")
    } finally {
      picking.current = false
    }
  }

  const choose = (background: Look["background"]) => (background === "photo" && !hasBackdrop(look.photo) ? void pickPhoto() : update({ background }))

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
          {/* The native slider uses whole steps. Store the selected percentage as opacity. */}
          <LabeledSlider title="变暗" value={Math.round(look.dim * 100)} max={70} onChanged={(percent) => app.updateLook({ dim: percent / 100 })} />
        </Section>
      ) : null}
    </List>
  )
}

function LabeledSlider({ title, value, max, onChanged }: { title: string; value: number; max: number; onChanged: (value: number) => void }) {
  return (
    <HStack spacing={16}>
      <Text>{title}</Text>
      <Slider min={0} max={max} step={1} value={value} onChanged={onChanged} accessibilityLabel={title} />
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
