import { Button, Capsule, ContentUnavailableView, Group, HStack, Image, ProgressView, Rectangle, RoundedRectangle, ScrollView, Text, useEffect, useRef, useState, VStack, ZStack } from "scripting"
import { authorName, installUrl, runLocal } from "../actions"
import { isChinese, localized, t } from "../i18n"
import type { Hub } from "../hub"
import { currentHubName } from "../installed"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import type { Entry, LocalScript, Match, Trust } from "../types"
import { formatBytes, formatCount, formatRelativeDate, formatShortDate, GLASS_SHADOW, heroGlass, ICON_BORDER, springAnimation, versionLabel, WARNING_INK } from "./theme"

const DEFAULT_COLOR = { light: "systemIndigo", dark: "systemIndigo" } as const
const TILE_SHADOW = { color: "rgba(0,0,0,0.18)", radius: 6, x: 0, y: 3 } as const
export const flushInsets = { top: 0, bottom: 0, leading: 0, trailing: 0 }

export const entryName = (entry: Pick<Entry, "name" | "localizedNames">) => localized(entry.localizedNames, entry.name)
export const localName = (local: LocalScript) => localized(local.localizedNames, local.displayName ?? local.name)

type DestinationState<T> = { id: number; target: T; presented: boolean }
const PUSH_GUARD_MS = 600
const RECOVER_DELAY_MS = 50

// Keep the last destination mounted while popping so the slide-out transition stays intact,
// ignore stale close callbacks and rapid double-taps, and recover with a false -> true cycle
// if native dropped a prior close.
export function useDestination<T>() {
  const serial = useRef(0)
  const pushedAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [state, setState] = useState<DestinationState<T>>()
  const currentRef = useRef<DestinationState<T> | undefined>(undefined)

  function clearTimer() {
    if (timer.current !== undefined) {
      clearTimeout(timer.current)
      timer.current = undefined
    }
  }

  function commit(next: DestinationState<T>) {
    currentRef.current = next
    setState(next)
  }

  function show(target: T) {
    pushedAt.current = Date.now()
    commit({ id: ++serial.current, target, presented: true })
  }

  useEffect(() => clearTimer, [])

  function push(target: T) {
    if (timer.current !== undefined) return
    const current = currentRef.current
    if (!current?.presented) return show(target)
    const elapsed = Date.now() - pushedAt.current
    if (elapsed >= 0 && elapsed < PUSH_GUARD_MS) return
    commit({ ...current, presented: false })
    timer.current = setTimeout(() => {
      timer.current = undefined
      show(target)
    }, RECOVER_DELAY_MS)
  }

  function dismiss() {
    clearTimer()
    const current = currentRef.current
    if (!current?.presented) return
    commit({ ...current, presented: false })
  }

  const pageId = state?.id
  function onChanged(visible: boolean) {
    if (visible) return
    const current = currentRef.current
    if (!current?.presented || current.id !== pageId) return
    clearTimer()
    commit({ ...current, presented: false })
  }

  return { page: state, presented: !!state?.presented, push, dismiss, onChanged }
}

export function WarningRow({ text }: { text: string }) {
  return (
    <HStack alignment="top" spacing={8}>
      <Image systemName="exclamationmark.triangle" font="footnote" foregroundStyle={WARNING_INK} accessibilityHidden />
      <Text font="footnote" foregroundStyle={WARNING_INK} fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
    </HStack>
  )
}

function tileFill(color?: string) {
  if (!color) return DEFAULT_COLOR
  if (color === "systemGray") return "#8E8E93"
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color)
  if (hex) {
    const [r, g, b, a] = hex.slice(1).map((channel) => parseInt(channel, 16))
    return "rgba(" + [r, g, b, (a / 255).toFixed(3)].join(", ") + ")"
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(color)
  if (rgb) {
    const channels = rgb.slice(1, 4).map(Number)
    const alpha = Number(rgb[4] ?? 1)
    if (channels.some((channel) => channel > 255) || !(alpha >= 0 && alpha <= 1)) return DEFAULT_COLOR
    return "rgba(" + [...channels, alpha].join(", ") + ")"
  }
  return color
}

export function IconTile({ entry, size = 42, elevated = false }: {
  entry?: { icon?: string; color?: string }; size?: number; elevated?: boolean
}) {
  const radius = size * 0.225
  return (
    <ZStack frame={{ width: size + 1, height: size + 1 }} shadow={elevated ? TILE_SHADOW : undefined} accessibilityHidden>
      <RoundedRectangle cornerRadius={radius + 0.5} style="continuous" fill={ICON_BORDER} frame={{ width: size + 1, height: size + 1 }} />
      <RoundedRectangle
        cornerRadius={radius}
        style="continuous"
        fill={tileFill(entry?.color)}
        frame={{ width: size, height: size }}
        overlay={<Image systemName={entry?.icon ?? "scroll"} foregroundStyle="white" font={Math.round(size * 0.45)} />}
      />
    </ZStack>
  )
}

export function TrustBadge({ trust }: { trust: Trust }) {
  return (
    <Text font="caption2" fontWeight="medium" foregroundStyle={trust === "official" ? "accentColor" : "secondaryLabel"}
      padding={{ horizontal: 8, vertical: 3 }} background={<Capsule fill="tertiarySystemFill" />}>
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

type RowProps = { app: Hub; entry: Entry; onOpen: () => void }
type Variant = "subtle" | "prominent" | "hero"

function entryAction(app: Hub, requested: Entry, match?: Match) {
  const { snapshots, settings } = app.data.value
  const entry = preferredEntry(requested, snapshots[OFFICIAL_ID]?.entries ?? [])
  if (!installUrl(entry)) return
  if (settings.fileAccessEnabled && settings.pending.some((item) => item.canonicalId === entry.canonicalId)) {
    return { title: t.check, action: () => app.verify(entry), neutral: false }
  }
  const confirmed = match?.confidence === "exact" || match?.confidence === "strong" ? match : undefined
  if (confirmed?.status === "updateAvailable") {
    return { title: t.update, action: () => app.install(requested, confirmed), neutral: false }
  }
  if (confirmed?.local.name === currentHubName()) {
    return { title: t.installed, action: undefined, neutral: true }
  }
  if (confirmed) return { title: t.open, action: () => runLocal(confirmed.local), neutral: true }
  return { title: t.get, action: () => app.install(requested, match), neutral: false }
}

export function ActionPill({ app, entry, match, variant = "subtle", caption }: {
  app: Hub; entry: Entry; match?: Match; variant?: Variant; caption?: string
}) {
  const item = entryAction(app, entry, match)
  if (!item) return null
  const foreground = variant === "hero" ? "white"
    : variant === "prominent" ? "white" : item.action ? "systemBlue" : "secondaryLabel"
  const fill = variant === "prominent" ? "systemBlue" : "tertiarySystemFill"
  const captionColor = variant === "hero" ? "rgba(255,255,255,0.82)" : "secondaryLabel"

  return (
    <Button buttonStyle="borderless" disabled={!item.action} layoutPriority={1}
      accessibilityLabel={item.title + " · " + entryName(entry)} action={() => {
        HapticFeedback.selection()
        void item.action?.()
      }}>
      <VStack spacing={3} frame={{ minHeight: 44, minWidth: 72 }} contentShape="rect" opacity={item.action ? 1 : 0.65} {...springAnimation(item.title)}>
        <Text font="subheadline" fontWeight="bold" foregroundStyle={foreground} lineLimit={1} layoutPriority={1}
          contentTransition="opacity"
          fixedSize={{ horizontal: true, vertical: false }} frame={{ minHeight: 30, minWidth: 72 }}
          padding={{ horizontal: 14 }}
          {...(variant === "hero" ? heroGlass("capsule") : { background: <Capsule fill={fill} /> })}
          shadow={variant === "hero" ? GLASS_SHADOW : undefined}>
          {item.title}
        </Text>
        {caption ? (
          <Text font={10} foregroundStyle={captionColor} lineLimit={1} monospacedDigit contentTransition="numericText">
            {caption}
          </Text>
        ) : null}
      </VStack>
    </Button>
  )
}

export function RowButton({ onOpen, children }: { onOpen: () => void; children: JSX.Element }) {
  return (
    <Button buttonStyle="plain" action={onOpen} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <HStack frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
        {children}
      </HStack>
    </Button>
  )
}

export function StatsLine({ entry, onDark = false }: { entry: Entry; onDark?: boolean }) {
  if (entry.stars <= 0 && entry.downloadCount <= 0) return null
  const color = onDark ? "rgba(255,255,255,0.82)" : "secondaryLabel"
  return (
    <HStack spacing={10} accessibilityElement="combine">
      {entry.stars > 0 ? (
        <HStack spacing={3}>
          <Text font="caption2" foregroundStyle={color} lineLimit={1}>GitHub</Text>
          <Image systemName="star.fill" font="caption2" foregroundStyle={color} accessibilityHidden />
          <Text font="caption2" foregroundStyle={color} monospacedDigit lineLimit={1}
            accessibilityLabel={t.repositoryStars + " " + formatCount(entry.stars, isChinese)}>
            {formatCount(entry.stars, isChinese)}
          </Text>
        </HStack>
      ) : null}
      {entry.downloadCount > 0 ? (
        <HStack spacing={3}>
          <Image systemName="arrow.down.circle" font="caption2" foregroundStyle={color} accessibilityHidden />
          <Text font="caption2" foregroundStyle={color} monospacedDigit lineLimit={1}>
            {formatCount(entry.downloadCount, isChinese)}
          </Text>
        </HStack>
      ) : null}
    </HStack>
  )
}

export function CatalogRow({ app, entry, onOpen }: RowProps) {
  const { matches, snapshots, settings } = app.data.value
  const preferred = preferredEntry(entry, snapshots[OFFICIAL_ID]?.entries ?? [])
  const match = matchForEntry(preferred, matches)
  const favorite = settings.favorites.includes(entry.canonicalId) || settings.favorites.includes(preferred.canonicalId)
  const favoriteButton = <Button title={favorite ? t.unfavorite : t.favorite} systemImage={favorite ? "bookmark.slash" : "bookmark"}
    action={() => app.favorite(entry, !favorite)} />
  const action = entryAction(app, entry, match)
  const note = match && "status" in match && match.status === "updateAvailable" ? t.updateAvailable
    : entry.trust === "official" ? t.official : undefined
  const subtitle = [note, localized(entry.summary, authorName(entry))].filter(Boolean).join(" · ")
  return (
    <HStack spacing={10} padding={{ vertical: 5 }}
      trailingSwipeActions={{ allowsFullSwipe: false, actions: [favoriteButton] }}
      contextMenu={{ menuItems: (
        <Group>
          {favoriteButton}
          {action?.action ? <Button title={action.title} action={action.action} /> : null}
        </Group>
      ) }}>
      <RowButton onOpen={onOpen}>
        <HStack spacing={12} accessibilityElement="combine">
          <IconTile entry={entry} size={56} />
          <VStack alignment="leading" spacing={3}>
            <Text font="headline" lineLimit={2}>{entryName(entry)}</Text>
            <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1}>{subtitle}</Text>
            <StatsLine entry={entry} />
          </VStack>
        </HStack>
      </RowButton>
      <ActionPill app={app} entry={entry} match={match} caption={versionLabel(entry.version) || undefined} />
    </HStack>
  )
}

export function ShelfRow({ app, entry, onOpen, subtitle }: RowProps & { subtitle?: string }) {
  const { snapshots, matches } = app.data.value
  const match = matchForEntry(preferredEntry(entry, snapshots[OFFICIAL_ID]?.entries ?? []), matches)
  return (
    <HStack spacing={10} padding={{ vertical: 3 }}>
      <RowButton onOpen={onOpen}>
        <HStack spacing={12} accessibilityElement="combine">
          <IconTile entry={entry} size={58} />
          <VStack alignment="leading" spacing={3}>
            <Text font="headline" lineLimit={1}>{entryName(entry)}</Text>
            <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1}>{subtitle ?? localized(entry.summary, authorName(entry))}</Text>
            <StatsLine entry={entry} />
          </VStack>
        </HStack>
      </RowButton>
      <ActionPill app={app} entry={entry} match={match} caption={versionLabel(entry.version) || undefined} />
    </HStack>
  )
}

export function buildMetrics(entry: Entry, match?: Match, method?: string) {
  const updated = entry.versionUpdatedAt ?? entry.updatedAt ?? entry.releasePublishedAt
  const size = formatBytes(entry.packageSize ?? entry.sourceSize)
  return [
    entry.downloadCount > 0 && { title: t.downloadsLabel, value: formatCount(entry.downloadCount, isChinese),
      subtitle: entry.downloadScope === "peak" ? t.peakDownloads : t.releaseDownloads },
    entry.stars > 0 && { title: t.repositoryStars, value: formatCount(entry.stars, isChinese), subtitle: "GitHub" },
    entry.version && { title: t.version, value: versionLabel(entry.version), subtitle: match ? statusText(match) : method },
    updated && { title: t.updated, value: formatRelativeDate(updated, isChinese), subtitle: formatShortDate(updated, isChinese) },
    size && { title: t.size, value: size, subtitle: entry.packageSize ? t.packageSize : entry.fileCount ? t.fileCount(entry.fileCount) : t.sourceSize },
    entry.license && { title: t.license, value: entry.license, subtitle: "SPDX" },
  ].flatMap((metric) => metric && metric.value ? [metric] : []).slice(0, 5)
}

export function MetricStrip({ entry, match, method }: { entry: Entry; match?: Match; method?: string }) {
  const metrics = buildMetrics(entry, match, method)
  if (!metrics.length) return null
  return (
    <ScrollView axes="horizontal" scrollIndicator="never">
      <HStack spacing={0} padding={{ horizontal: 8 }}>
        {metrics.map(({ title, value, subtitle }, index) => (
          <HStack key={title} spacing={0}>
            {index > 0 ? <Rectangle fill="separator" frame={{ width: 1, height: 37 }} accessibilityHidden /> : null}
            <VStack spacing={3} frame={{ minWidth: 90 }} padding={{ horizontal: 10 }} accessibilityElement="combine">
              <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>{title}</Text>
              <Text font="headline" foregroundStyle="label" lineLimit={1} monospacedDigit contentTransition="numericText">{value}</Text>
              <Text font="caption2" foregroundStyle="secondaryLabel" lineLimit={1}>{subtitle || " "}</Text>
            </VStack>
          </HStack>
        ))}
      </HStack>
    </ScrollView>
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
