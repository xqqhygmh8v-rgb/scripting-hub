// UI layer: detail-page tag chips.

import { Button, HStack, Text } from "scripting"
import { toSimplified } from "../../domain/text"
import { ACCENT } from "../theme"

export function TagChips({ tags, onTag }: { tags: string[]; onTag: (tag: string) => void }) {
  if (!tags.length) return null
  return <HStack spacing={8}>
    {tags.slice(0, 5).map(tag =>
      <Button key={tag} buttonStyle="plain" action={() => onTag(tag)}>
        <Text font="footnote" foregroundStyle={ACCENT}
          padding={{ horizontal: 10, vertical: 5 }}
          background="rgba(225,29,72,0.08)" clipShape="capsule">
          {`#${toSimplified(tag)}`}
        </Text>
      </Button>)}
  </HStack>
}
