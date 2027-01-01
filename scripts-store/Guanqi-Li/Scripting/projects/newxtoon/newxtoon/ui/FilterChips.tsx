// ui/FilterChips.tsx — UI 层：详细筛选里的一组胶囊。单行左右滑动，不往下堆；
// 选中=主题色填充白字，未选中=浅灰底，点选即生效。

import { Button, HStack, ScrollView, Text } from "scripting"
import { translateFixed } from "../domain/format"
import type { FilterOption } from "../domain/types"

export function FilterChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: FilterOption[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <HStack spacing={10}>
      <Text
        font="caption"
        fontWeight="semibold"
        foregroundStyle="secondaryLabel"
        frame={{ width: 52, alignment: "leading" }}
      >
        {label}
      </Text>
      <ScrollView
        axes="horizontal"
        scrollIndicator="hidden"
        fixedSize={{ horizontal: false, vertical: true }}
      >
        <HStack spacing={8}>
          {options.map((option) => {
            const selected = option.value === value
            return (
              <Button
                key={`${option.label}-${option.value}`}
                buttonStyle="plain"
                accessibilityAddTraits={selected ? "isSelected" : undefined}
                action={() => { if (!selected) onChange(option.value) }}
              >
                <Text
                  font="subheadline"
                  fontWeight={selected ? "semibold" : "regular"}
                  foregroundStyle={selected ? "white" : "label"}
                  lineLimit={1}
                  fixedSize={{ horizontal: true, vertical: false }}
                  padding={{ horizontal: 14, vertical: 7 }}
                  background={{
                    style: selected ? "systemBlue" : "secondarySystemBackground",
                    shape: { type: "capsule" },
                  }}
                >
                  {translateFixed(option.label)}
                </Text>
              </Button>
            )
          })}
        </HStack>
      </ScrollView>
    </HStack>
  )
}
