import { Button, HStack, Spacer, Text, VStack } from "scripting"
import type { Episode } from "../../domain/types"
import { ACCENT } from "../theme"

export function EpisodeGrid({ episodes, activeId, onSwitch }: {
  episodes: Episode[]
  activeId: string | undefined
  onSwitch: (episode: Episode) => void
}) {
  return <VStack alignment="leading" spacing={8}>
    <Text font="subheadline">{`选集（共 ${episodes.length} 集）`}</Text>
    {Array.from(
      { length: Math.ceil(episodes.length / 5) },
      (_, row) => episodes.slice(row * 5, row * 5 + 5),
    ).map((rowItems, row) =>
      <HStack key={row} spacing={8}>
        {[...rowItems, ...Array.from({ length: 5 - rowItems.length }, () => null)].map(ep => ep === null
          ? <HStack frame={{ maxWidth: "infinity", height: 38 }}><Spacer /></HStack>
          :
          <Button key={ep.n} buttonStyle="plain"
            frame={{ maxWidth: "infinity" }}
            action={() => onSwitch(ep)}>
            <HStack frame={{ maxWidth: "infinity", height: 38 }}
              background={activeId === ep.id ? ACCENT : "rgba(120,120,128,0.16)"}
              clipShape={{ type: "rect", cornerRadius: 10 }}>
              <Spacer />
              <Text font="footnote"
                foregroundStyle={activeId === ep.id ? "white" : "primary"}>
                {`第${ep.n}集`}
              </Text>
              <Spacer />
            </HStack>
          </Button>)}
      </HStack>)}
  </VStack>
}
