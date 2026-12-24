import { Capsule, HStack, Image, RoundedRectangle, Text, VStack } from "scripting"
import { AppSummary } from "../api"
import { t } from "../i18n"
import { Region } from "../regions"

// The system green is too light for small text on white.
export const SAVING_COLOR = { light: "#1B7F37", dark: "systemGreen" } as const
const HOME_FILL = { light: "rgba(0, 122, 255, 0.12)", dark: "rgba(10, 132, 255, 0.24)" } as const

export function AppIcon({ url, size }: { url: string; size: number }) {
  // Matches the corner ratio of Home Screen icons.
  const cornerRadius = size * 0.225
  const placeholder = <RoundedRectangle cornerRadius={cornerRadius} fill="tertiarySystemFill" frame={{ width: size, height: size }} />
  if (!url) return placeholder
  return (
    <Image
      imageUrl={url}
      resizable
      scaleToFit
      frame={{ width: size, height: size }}
      clipShape={{ type: "rect", cornerRadius }}
      placeholder={placeholder}
      accessibilityHidden
    />
  )
}

export function AppRow({ app }: { app: AppSummary }) {
  return (
    <HStack spacing={12} accessibilityElement="combine">
      <AppIcon url={app.icon} size={44} />
      <VStack alignment="leading" spacing={2}>
        <Text font="headline" lineLimit={2}>
          {app.name}
        </Text>
        <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1}>
          {app.developer}
        </Text>
      </VStack>
    </HStack>
  )
}

// Region codes instead of flags: neutral, and never missing on a device.
export function RegionBadge({ region, isHome = false }: { region: Region; isHome?: boolean }) {
  // List separators start at the first text in a row, so the code sits in an overlay to let the region name come first.
  return (
    <RoundedRectangle
      cornerRadius={6}
      fill={isHome ? HOME_FILL : "tertiarySystemFill"}
      frame={{ width: 34, height: 22 }}
      overlay={
        <Text font="caption" fontWeight="semibold" fontDesign="monospaced" dynamicTypeSize={{ to: "xLarge" }} foregroundStyle={isHome ? "accentColor" : "secondaryLabel"}>
          {region.code.toUpperCase()}
        </Text>
      }
      accessibilityHidden
    />
  )
}

export function ReferenceTag() {
  return (
    <Text font="caption" fontWeight="semibold" foregroundStyle="accentColor" padding={{ horizontal: 7, vertical: 2 }} background={<Capsule fill={HOME_FILL} />}>
      {t.reference}
    </Text>
  )
}
