import { Button, HStack, Image, List, Picker, Section, Spacer, Text, useState, VStack, Widget } from "scripting"
import { Family, setWidgetDefault } from "../settings"
import { kindsFor, resolveKind, WidgetKind } from "../widgets/registry"
import { AppState, Preview } from "./shared"

const SIZES: { title: string; families: Family[] }[] = [
  { title: "小", families: ["systemSmall"] },
  { title: "中", families: ["systemMedium"] },
  { title: "大", families: ["systemLarge"] },
  { title: "锁定屏幕", families: ["accessoryRectangular", "accessoryCircular", "accessoryInline"] },
]

export function WidgetsPage({ app }: { app: AppState }) {
  const [size, setSize] = useState(1)
  const [, setChanges] = useState(0)
  const { families } = SIZES[size]
  const chosen = resolveKind(undefined, families[0]).id

  function choose(kind: WidgetKind) {
    HapticFeedback.selection()
    for (const family of families) setWidgetDefault(family, kind.id)
    Widget.reloadAll()
    setChanges((count) => count + 1)
  }

  return (
    <List navigationTitle="样式" navigationBarTitleDisplayMode="inline">
      <Section footer={<Text>{app.loon && app.plans.length ? "轻点以选择这个尺寸默认显示的内容。" : "轻点以选择这个尺寸默认显示的内容。预览中有示例数据。"}</Text>}>
        <Picker title="尺寸" labelsHidden pickerStyle="segmented" value={size} onChanged={(value: number) => setSize(Number(value))} listRowBackground={<VStack />} listRowInsets={{ top: 0, bottom: 0, leading: 0, trailing: 0 }}>
          {SIZES.map(({ title }, index) => (
            <Text key={title} tag={index}>
              {title}
            </Text>
          ))}
        </Picker>
      </Section>
      {kindsFor(families[0]).map((kind) => (
        <Section key={`${size}-${kind.id}`}>
          <Button
            buttonStyle="plain"
            listRowBackground={<VStack />}
            listRowInsets={{ top: 0, bottom: 0, leading: 0, trailing: 0 }}
            accessibilityAddTraits={kind.id === chosen ? "isSelected" : undefined}
            action={() => choose(kind)}
          >
            <VStack spacing={12} frame={{ maxWidth: "infinity" }} contentShape="rect">
              {families.length > 1 ? (
                <VStack spacing={12}>
                  <HStack spacing={16}>
                    <Preview app={app} kind={kind} family="accessoryRectangular" />
                    <Preview app={app} kind={kind} family="accessoryCircular" />
                  </HStack>
                  <Preview app={app} kind={kind} family="accessoryInline" />
                </VStack>
              ) : (
                <Preview app={app} kind={kind} family={families[0]} />
              )}
              <HStack spacing={12} padding={{ horizontal: 4 }}>
                <VStack alignment="leading" spacing={2}>
                  <Text font="headline">{kind.name}</Text>
                  <Text font="subheadline" foregroundStyle="secondaryLabel">
                    {kind.about}
                  </Text>
                </VStack>
                <Spacer />
                <Image systemName={kind.id === chosen ? "checkmark.circle.fill" : "circle"} font="title2" foregroundStyle={kind.id === chosen ? "accentColor" : "tertiaryLabel"} accessibilityHidden />
              </HStack>
            </VStack>
          </Button>
        </Section>
      ))}
      <Section header={<Text>放多个不同的小组件</Text>}>
        <Text foregroundStyle="secondaryLabel">
          在主屏幕上按住小组件，选择「编辑小组件」，在参数中填入上面的名称，例如「余量」。没有填写时显示这里选择的内容。
        </Text>
      </Section>
    </List>
  )
}
