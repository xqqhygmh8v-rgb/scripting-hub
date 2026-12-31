// UI layer: category pill button with optional count.

import { Button, HStack, Text } from "scripting"

export function CatPill({ label, count, onPick }: {
  label: string; count?: number; onPick: () => void
}) {
  return <Button buttonStyle="plain" action={onPick}>
    <HStack spacing={5} padding={{ horizontal: 12, vertical: 7 }}
      background="rgba(120,120,128,0.10)"
      clipShape={{ type: "rect", cornerRadius: 8 }}>
      <Text font="footnote">{label}</Text>
      {count != null
        ? <Text font="footnote" foregroundStyle="secondaryLabel">
            {count.toLocaleString()}
          </Text>
        : null}
    </HStack>
  </Button>
}
