// Strict 1:1 port of Flutter Yours rolling mechanical-drum numeric display:
// lib/redesign/design_system/yours_rolling_number.dart

import {
  HStack,
  Text,
  VStack,
  useEffect,
  useRef,
  useState,
  type Color,
} from "scripting"

/** Formats a whole number with ASCII thousands separators (`1,234`). */
export function formatYoursWholeNumber(value: number): string {
  if (!Number.isFinite(value)) return "0"
  const rounded = Math.round(value)
  const digits = Math.abs(rounded).toString()
  let out = rounded < 0 ? "-" : ""
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) {
      out += ","
    }
    out += digits[i]
  }
  return out
}

function RollingDigitDrum({
  digit,
  place,
  digitWidth,
  lineHeight,
  fontSize,
  letterSpacing,
  color,
  reduceMotion,
}: {
  digit: number
  place: number
  digitWidth: number
  lineHeight: number
  fontSize: number
  letterSpacing: number
  color: Color
  reduceMotion: boolean
}) {
  const [shownDigit, setShownDigit] = useState(() => (reduceMotion ? digit : 0))
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (reduceMotion) {
      setShownDigit(digit)
      return
    }
    const delay = place * 30
    if (delay === 0) {
      setShownDigit(digit)
      return
    }
    timerRef.current = setTimeout(() => {
      setShownDigit(digit)
    }, delay)
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [digit, place, reduceMotion])

  return (
    <VStack
      alignment="center"
      spacing={0}
      frame={{ width: digitWidth, height: lineHeight, alignment: "top" }}
      clipped={true}
    >
      <VStack
        alignment="center"
        spacing={0}
        offset={{ x: 0, y: -shownDigit * lineHeight }}
        animation={
          reduceMotion
            ? undefined
            : {
                animation: Animation.spring({ duration: 0.72, bounce: 0.22 }),
                value: shownDigit,
              }
        }
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
          <Text
            key={d}
            font={fontSize}
            fontWeight="heavy"
            fontWidth="condensed"
            monospacedDigit={true}
            kerning={letterSpacing}
            foregroundStyle={color}
            lineLimit={1}
            frame={{ width: digitWidth, height: lineHeight }}
          >
            {String(d)}
          </Text>
        ))}
      </VStack>
    </VStack>
  )
}

export function YoursRollingNumber({
  value,
  fontSize,
  lineHeight,
  letterSpacing = 0,
  color,
  reduceMotion = false,
}: {
  value: number
  fontSize: number
  lineHeight?: number
  letterSpacing?: number
  color: Color
  reduceMotion?: boolean
}) {
  const formatted = formatYoursWholeNumber(value)
  const chars = Array.from(formatted)
  const resolvedLineHeight = lineHeight ?? Math.ceil(fontSize * 1.05)
  const digitWidth = Math.ceil(fontSize * 0.56)

  return (
    <HStack spacing={0} alignment="center" accessibilityLabel={formatted}>
      {chars.map((ch, idx) => {
        const place = chars.length - 1 - idx
        if (ch >= "0" && ch <= "9") {
          return (
            <RollingDigitDrum
              key={`d${place}`}
              digit={Number(ch)}
              place={place}
              digitWidth={digitWidth}
              lineHeight={resolvedLineHeight}
              fontSize={fontSize}
              letterSpacing={letterSpacing}
              color={color}
              reduceMotion={reduceMotion}
            />
          )
        }
        return (
          <Text
            key={`s${place}`}
            font={fontSize}
            fontWeight="heavy"
            fontWidth="condensed"
            monospacedDigit={true}
            kerning={letterSpacing}
            foregroundStyle={color}
            lineLimit={1}
            frame={{ height: resolvedLineHeight }}
          >
            {ch}
          </Text>
        )
      })}
    </HStack>
  )
}
