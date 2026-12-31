import { HStack, VStack, useEffect, useObservable } from "scripting"
import { ACCENT } from "../theme"

export function EqualizerBars() {
  const heights = useObservable([10, 16, 7])
  useEffect(() => {
    const timer = setInterval(() => {
      heights.setValue([
        5 + Math.random() * 13,
        5 + Math.random() * 13,
        5 + Math.random() * 13,
      ])
    }, 280)
    return () => clearInterval(timer)
  }, [])
  return <HStack spacing={2.5} alignment="bottom"
    frame={{ width: 26, height: 20, alignment: "bottom" }}>
    {heights.value.map((h, i) =>
      <VStack key={i} frame={{ width: 3.5, height: h }}
        background={ACCENT}
        clipShape={{ type: "rect", cornerRadius: 2, style: "continuous" }} />)}
  </HStack>
}
