// UI layer: horizontally scrolling filter chips.

import { Button, HStack, ScrollView, Text } from "scripting"
import { ACCENT } from "../theme"

export function ChipsRow({ options, value, onPick }: {
  options: { value: string; label: string }[]
  value: string
  onPick: (value: string) => void
}) {
  return <ScrollView axes="horizontal" scrollIndicator="never">
    <HStack spacing={8} padding={{ horizontal: 12, vertical: 2 }}>
      {options.map(option =>
        <Button key={option.value || "all"} buttonStyle="plain"
          action={() => onPick(option.value)}>
          <Text font="footnote"
            foregroundStyle={option.value === value ? "white" : "primary"}
            padding={{ horizontal: 12, vertical: 6 }}
            background={option.value === value ? ACCENT : "rgba(120,120,128,0.14)"}
            clipShape="capsule">{option.label}</Text>
        </Button>)}
    </HStack>
  </ScrollView>
}
