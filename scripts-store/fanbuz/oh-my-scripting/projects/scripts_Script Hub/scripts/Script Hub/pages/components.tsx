import { Button, Capsule, ContentUnavailableView, HStack, Image, ProgressView, RoundedRectangle, Spacer, Text, VStack } from "scripting"
import { localized, t } from "../i18n"
import type { Entry, LocalScript, Match, Trust } from "../types"

const DEFAULT_COLOR = "rgba(76, 91, 212, 1)"
const UPDATE_COLOR = { light: "#1B7F37", dark: "systemGreen" } as const

export const entryName = (entry: Entry) => localized(entry.localizedNames, entry.name)
export const localName = (local: LocalScript) => localized(local.localizedNames, local.displayName ?? local.name)

export function IconTile({ entry, size = 42 }: { entry: Entry; size?: number }) {
  return (
    <RoundedRectangle
      cornerRadius={size * 0.225}
      fill={entry.color ?? DEFAULT_COLOR}
      frame={{ width: size, height: size }}
      overlay={<Image systemName={entry.icon ?? "scroll"} foregroundStyle="white" font={Math.round(size * 0.45)} />}
      accessibilityHidden
    />
  )
}

export function TrustBadge({ trust }: { trust: Trust }) {
  return (
    <Text font="caption2" fontWeight="medium" foregroundStyle={trust === "official" ? "accentColor" : "secondaryLabel"}
      padding={{ horizontal: 6, vertical: 2 }} background={<Capsule fill="tertiarySystemFill" />}>
      {t[trust]}
    </Text>
  )
}

export function statusText(match: Match) {
  if (match.confidence === "weak") return t.weak
  if (match.confidence === "none") return t.localOnly
  if (match.local.versionStatus === "icloudNotDownloaded") return t.icloudNotDownloaded
  return t[match.status]
}

export function StatusBadge({ match }: { match: Match }) {
  const update = "status" in match && match.status === "updateAvailable"
  return (
    <Text font="caption2" lineLimit={1} fontWeight="medium" foregroundStyle={update ? UPDATE_COLOR : "secondaryLabel"}>
      {statusText(match)}
    </Text>
  )
}

export function ScriptRow({ entry, match, favorite }: { entry: Entry; match?: Match; favorite?: boolean }) {
  return (
    <HStack spacing={12} accessibilityElement="combine">
      <IconTile entry={entry} />
      <VStack alignment="leading" spacing={3}>
        <Text font="headline" lineLimit={1}>{entryName(entry)}</Text>
        <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1}>
          {localized(entry.summary, entry.author.name ?? entry.author.github)}
        </Text>
        <HStack spacing={5}>
          <TrustBadge trust={entry.trust} />
          {match && match.confidence !== "weak" ? <Text font="caption2" foregroundStyle="secondaryLabel">{t.installed}</Text> : null}
          {favorite ? <Image systemName="star.fill" font="caption2" foregroundStyle="systemOrange" accessibilityLabel={t.favorites} /> : null}
        </HStack>
      </VStack>
      <Spacer />
      <VStack alignment="trailing" spacing={3}>
        {entry.version ? <Text font="footnote" monospacedDigit>{entry.version}</Text> : null}
        {match ? <StatusBadge match={match} /> : null}
      </VStack>
    </HStack>
  )
}

export function matchForEntry(entry: Entry, matches: Match[]): Match | undefined {
  return matches.find((match) => "entry" in match && match.entry.canonicalId === entry.canonicalId)
    ?? matches.find((match) => match.confidence === "weak" && match.candidates.some((candidate) => candidate.canonicalId === entry.canonicalId))
}

export function CloseButton({ action }: { action: () => void }) {
  return <Button title={t.close} systemImage="xmark" action={action} />
}

export function EmptyView({ title, description, icon = "tray" }: { title: string; description?: string; icon?: string }) {
  return <ContentUnavailableView title={title} systemImage={icon} description={description} />
}

export function ErrorView({ message, retry }: { message: string; retry: () => void }) {
  return (
    <ContentUnavailableView
      label={<Text>{message}</Text>}
      actions={[<Button title={t.retry} action={retry} />]}
    />
  )
}

export function LoadingView() {
  return <ProgressView title={t.refreshing} />
}
