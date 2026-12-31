import { Button, Capsule, ContentUnavailableView, Group, HStack, Image, Label, ProgressView, Rectangle, RoundedRectangle, ScrollView, Text, useEffect, useRef, useState, VStack, ZStack } from "scripting"
import type { Color, DynamicShapeStyle } from "scripting"
import { authorName, installUrl, runLocal } from "../actions"
import { isChinese, localized, t } from "../i18n"
import { prepareHub, sameEntry, sameInstallProgress, sameMatch, useChannel, useSelector } from "../hub"
import type { Hub, InstallProgress, Startup, UninstallProgress } from "../hub"
import { canUninstall, currentHubName, matchForEntry, matchForEntryIndexed } from "../installed"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import type { Entry, LocalScript, Match, Trust } from "../types"
import { FAVORITE_TINT_FILL, formatBytes, formatCount, formatRelativeDate, formatShortDate, heroGlass, HUD_SHADOW, ICON_BORDER, versionLabel, WARNING_INK } from "./theme"

const DEFAULT_COLOR = { light: "systemIndigo", dark: "systemIndigo" } as const
export const flushInsets = { top: 0, bottom: 0, leading: 0, trailing: 0 }

export const entryName = (entry: Pick<Entry, "name" | "localizedNames">) => localized(entry.localizedNames, entry.name)
export const localName = (local: LocalScript) => localized(local.localizedNames, local.displayName ?? local.name)

type DestinationState<T> = { id: number; target: T; presented: boolean }
const PUSH_GUARD_MS = 500
const RECOVER_DELAY_MS = 50

export type ActiveTab = { tab: { value: number }; value: number }

export type DestinationController<T> = {
  push: (target: T) => void
  dismiss: () => void
  isPresented: () => boolean
  onDismissed: (pageId?: number) => void
  getState: () => DestinationState<T> | undefined
  subscribe: (listener: (state: DestinationState<T> | undefined) => void) => () => void
  dispose: () => void
}

// Isolate navigation state from heavy list roots so pushing or popping a page
// never re-renders the underlying list, while keeping the last destination mounted
// across interactive slide-back gestures (including paused/cancelled swipes).
export function useDestinationController<T>(): DestinationController<T> {
  const ref = useRef<DestinationController<T> | undefined>(undefined)
  if (!ref.current) {
    let serial = 0
    let pushedAt = 0
    let state: DestinationState<T> | undefined
    let recoverTimer: ReturnType<typeof setTimeout> | undefined
    const listeners = new Set<(next: DestinationState<T> | undefined) => void>()

    const clearRecover = () => {
      if (recoverTimer !== undefined) {
        clearTimeout(recoverTimer)
        recoverTimer = undefined
      }
    }
    const emit = (next: DestinationState<T> | undefined) => {
      state = next
      listeners.forEach((listener) => listener(next))
    }
    const show = (target: T) => {
      pushedAt = Date.now()
      emit({ id: ++serial, target, presented: true })
    }

    ref.current = {
      push(target) {
        if (recoverTimer !== undefined) return
        if (!state?.presented) return show(target)
        const elapsed = Date.now() - pushedAt
        if (elapsed >= 0 && elapsed < PUSH_GUARD_MS) return
        emit({ ...state, presented: false })
        recoverTimer = setTimeout(() => {
          recoverTimer = undefined
          show(target)
        }, RECOVER_DELAY_MS)
      },
      dismiss() {
        clearRecover()
        if (!state?.presented) return
        emit({ ...state, presented: false })
      },
      isPresented: () => !!state?.presented,
      onDismissed(pageId) {
        if (!state?.presented || (pageId !== undefined && state.id !== pageId)) return
        clearRecover()
        emit({ ...state, presented: false })
      },
      getState: () => state,
      subscribe(listener) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
      dispose() {
        clearRecover()
      },
    }
  }
  const controller = ref.current
  useEffect(() => () => controller.dispose(), [controller])
  return controller
}

export function DestinationHost<T>({ controller, render, children }: {
  controller: DestinationController<T>
  render: (page: { id: number; target: T }, isVisible: () => boolean) => JSX.Element
  children: JSX.Element
}) {
  const [state, setState] = useState(() => controller.getState())
  useEffect(() => {
    setState(controller.getState())
    return controller.subscribe(setState)
  }, [controller])

  const pageId = state?.id
  const isVisible = () => {
    const current = controller.getState()
    return !!current?.presented && current.id === pageId
  }
  return (
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      navigationDestination={{
        isPresented: !!state?.presented,
        onChanged: (visible: boolean) => { if (!visible) controller.onDismissed(pageId) },
        content: state ? render(state, isVisible) : <VStack />,
      }}>
      {children}
    </VStack>
  )
}

export function useHubToast(app: Hub, isCovered?: () => boolean) {
  const [message, setMessage] = useState("")
  const lastSeenId = useRef(app.channels.toast.value?.id ?? 0)
  const isCoveredRef = useRef(isCovered)
  isCoveredRef.current = isCovered

  useEffect(() => {
    const onNotice = (notice: typeof app.channels.toast.value) => {
      if (!notice || notice.id <= lastSeenId.current) return
      lastSeenId.current = notice.id
      if (isCoveredRef.current?.()) return
      setMessage(notice.message)
    }
    app.channels.toast.listeners.add(onNotice)
    return () => { app.channels.toast.listeners.delete(onNotice) }
  }, [app])

  return {
    show: setMessage,
    toast: {
      isPresented: !!message,
      onChanged: (presented: boolean) => {
        if (!presented) setMessage("")
      },
      message,
    },
  }
}

export function WarningRow({ text }: { text: string }) {
  return (
    <HStack alignment="top" spacing={8}>
      <Image systemName="exclamationmark.triangle" font="footnote" foregroundStyle={WARNING_INK} accessibilityHidden />
      <Text font="footnote" foregroundStyle={WARNING_INK} fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
    </HStack>
  )
}

function tileFill(color?: string): Color | DynamicShapeStyle {
  if (!color) return DEFAULT_COLOR
  if (color === "systemGray") return "#8E8E93"
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(color)
  if (hex) {
    const [r, g, b, a] = hex.slice(1).map((channel) => parseInt(channel, 16))
    return "rgba(" + [r, g, b, (a / 255).toFixed(3)].join(", ") + ")" as Color
  }
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(color)
  if (rgb) {
    const channels = rgb.slice(1, 4).map(Number)
    const alpha = Number(rgb[4] ?? 1)
    if (channels.some((channel) => channel > 255) || !(alpha >= 0 && alpha <= 1)) return DEFAULT_COLOR
    return "rgba(" + [...channels, alpha].join(", ") + ")" as Color
  }
  return color as Color
}

export function IconTile({ entry, size = 42, elevated = false }: {
  entry?: { icon?: string; color?: string }; size?: number; elevated?: boolean
}) {
  const radius = size * 0.225
  const tile = <RoundedRectangle cornerRadius={radius} style="continuous" fill={tileFill(entry?.color)}
    frame={{ width: size, height: size }}
    overlay={<Image systemName={entry?.icon ?? "scroll"} foregroundStyle="white" font={Math.round(size * 0.45)} />} />
  if (!elevated) return tile
  return (
    <ZStack frame={{ width: size + 1, height: size + 1 }} accessibilityHidden>
      <RoundedRectangle cornerRadius={radius + 0.5} style="continuous" fill={ICON_BORDER} frame={{ width: size + 1, height: size + 1 }} />
      {tile}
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

function progressLabel(progress: InstallProgress) {
  switch (progress.stage) {
    case "preparing": return t.preparing
    case "downloading": return t.downloading
    case "confirming": return t.confirming
    case "opening": return t.openingImport
    default: return progress.update ? t.updating : t.installing
  }
}

function resolveAction(app: Hub, requested: Entry, entry: Entry, match?: Match, progress?: InstallProgress) {
  if (progress) return { title: progressLabel(progress), busy: true, action: undefined }
  if (match?.confidence === "weak") {
    return { title: t.linkShort, busy: false, action: () => app.bind(entry, match.local) }
  }
  if (!installUrl(entry)) return
  const confirmed = match?.confidence === "exact" || match?.confidence === "strong" ? match : undefined
  if (confirmed?.status === "updateAvailable") {
    return { title: t.update, busy: false, action: () => app.install(requested, confirmed) }
  }
  if (confirmed?.local.name === currentHubName()) {
    return { title: t.installed, busy: false, action: undefined }
  }
  if (confirmed) return { title: t.open, busy: false, action: () => runLocal(confirmed.local) }
  return { title: t.get, busy: false, action: () => app.install(requested, match) }
}

export function usePreferredEntry(app: Hub, entry: Entry): Entry {
  return useSelector(
    app.channels.catalog,
    (catalog) => entry.sourceId === OFFICIAL_ID ? entry : preferredEntry(entry, catalog.snapshots[OFFICIAL_ID]?.entries ?? []),
    sameEntry,
    [entry],
  )
}

export function ActionPill({ app, entry, match: explicitMatch, localFilter, variant = "subtle", caption }: {
  app: Hub; entry: Entry; match?: Match; localFilter?: string; variant?: Variant; caption?: string
}) {
  const preferred = usePreferredEntry(app, entry)
  const subscribedMatch = useSelector(
    app.channels.installed,
    (slice) => {
      if (explicitMatch !== undefined) return explicitMatch
      if (localFilter) return matchForEntry(preferred, slice.matches.filter((item) => item.local.name === localFilter))
      return matchForEntryIndexed(preferred, slice.matchLookup)
    },
    sameMatch,
    [explicitMatch, localFilter, preferred],
  )
  const progress = useSelector(
    app.channels.installing,
    (current) => current && current.id === preferred.canonicalId ? current : undefined,
    sameInstallProgress,
    [preferred.canonicalId],
  )
  const match = explicitMatch !== undefined ? explicitMatch : subscribedMatch
  const item = resolveAction(app, entry, preferred, match, progress)
  if (!item) return null

  const foreground = variant === "hero" ? "white"
    : variant === "prominent" ? "white" : item.action || item.busy ? "systemBlue" : "secondaryLabel"
  const fill = variant === "prominent" ? "systemBlue" : "tertiarySystemFill"
  const captionColor = variant === "hero" ? "rgba(255,255,255,0.82)" : "secondaryLabel"
  const pillStyle = variant === "hero" ? heroGlass("capsule") : { background: fill, clipShape: "capsule" as const }
  const showSpinner = item.busy && progress?.stage !== "confirming"
  const prominentWidth = 118

  return (
    <Button buttonStyle="borderless" disabled={!item.action} layoutPriority={1}
      accessibilityLabel={item.title + " · " + entryName(entry)} action={() => {
        HapticFeedback.selection()
        void item.action?.()
      }}>
      <VStack spacing={3} frame={variant === "prominent" ? { width: prominentWidth, minHeight: 44 } : { minHeight: 44, minWidth: 72 }} contentShape="rect" opacity={item.action ? 1 : item.busy ? 0.85 : 0.6}>
        {item.busy ? (
          variant === "prominent" ? (
            <VStack frame={{ width: prominentWidth, height: 34 }} {...pillStyle}>
              <HStack spacing={4} padding={{ horizontal: 8 }}>
                {showSpinner ? <ProgressView tint={foreground} frame={{ width: 14, height: 14 }} /> : null}
                <Text font="subheadline" fontWeight="semibold" foregroundStyle={foreground} lineLimit={1} minScaleFactor={0.65}>
                  {item.title}
                </Text>
              </HStack>
            </VStack>
          ) : (
            <HStack spacing={4} frame={{ minHeight: 30, minWidth: 72 }} padding={{ horizontal: 14 }} {...pillStyle}>
              {showSpinner
                ? <ProgressView tint={foreground} frame={{ width: 14, height: 14 }} />
                : <Text font="caption" fontWeight="semibold" foregroundStyle={foreground} lineLimit={1}>{item.title}</Text>}
            </HStack>
          )
        ) : (
          <Text font="subheadline" fontWeight="bold" foregroundStyle={foreground} lineLimit={1} layoutPriority={1}
            fixedSize={variant === "prominent" ? undefined : { horizontal: true, vertical: false }}
            frame={variant === "prominent" ? { width: prominentWidth, height: 34 } : { minHeight: 30, minWidth: 72 }}
            padding={variant === "prominent" ? undefined : { horizontal: 14 }}
            {...pillStyle}>
            {item.title}
          </Text>
        )}
        {caption ? (
          <Text font={10} foregroundStyle={captionColor} lineLimit={1} monospacedDigit>
            {caption}
          </Text>
        ) : null}
      </VStack>
    </Button>
  )
}

export function FavoriteButton({ app, requested, canonicalId }: { app: Hub; requested: Entry; canonicalId: string }) {
  const favorite = useSelector(
    app.channels.favorites,
    (set) => set.has(canonicalId) || set.has(requested.canonicalId),
    Object.is,
    [canonicalId, requested.canonicalId],
  )
  return (
    <Button buttonStyle="borderless" accessibilityLabel={favorite ? t.unfavorite : t.favorite}
      action={() => {
        HapticFeedback.selection()
        app.favorite(requested, !favorite)
      }}>
      <VStack frame={{ minWidth: 44, minHeight: 44 }} contentShape="rect">
        <Image systemName={favorite ? "bookmark.fill" : "bookmark"} foregroundStyle={favorite ? "systemOrange" : "accentColor"}
          font="body" frame={{ width: 34, height: 34 }}
          background={favorite ? FAVORITE_TINT_FILL : "tertiarySystemFill"} clipShape="capsule" />
      </VStack>
    </Button>
  )
}

export function RowButton({ onOpen, children }: { onOpen: () => void; children: JSX.Element }) {
  return (
    <Button buttonStyle="plain" action={onOpen} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
      {children}
    </Button>
  )
}

export function StatsLine({ entry, onDark = false }: { entry: Entry; onDark?: boolean }) {
  if (entry.stars <= 0 && entry.downloadCount <= 0) return null
  const stars = entry.stars > 0 && formatCount(entry.stars, isChinese)
  const downloads = entry.downloadCount > 0 && formatCount(entry.downloadCount, isChinese)
  const color = onDark ? "rgba(255,255,255,0.82)" : "secondaryLabel"
  return (
    <Text font="caption2" foregroundStyle={color} monospacedDigit lineLimit={1}
      accessibilityLabel={[stars && t.repositoryStars + " " + stars, downloads && t.downloadsLabel + " " + downloads].filter(Boolean).join(", ")}>
      {[stars && "GitHub ★ " + stars, downloads && "↓ " + downloads].filter(Boolean).join("    ")}
    </Text>
  )
}

export function CatalogRow({ app, entry, onOpen, onAppear, showSubscription = true }: RowProps & { onAppear?: () => void; showSubscription?: boolean }) {
  const preferred = usePreferredEntry(app, entry)
  const match = useSelector(
    app.channels.installed,
    (slice) => matchForEntryIndexed(preferred, slice.matchLookup),
    sameMatch,
    [preferred],
  )
  const favorite = useSelector(
    app.channels.favorites,
    (set) => set.has(entry.canonicalId) || set.has(preferred.canonicalId),
    Object.is,
    [entry.canonicalId, preferred.canonicalId],
  )
  const favoriteButton = <Button title={favorite ? t.unfavorite : t.favorite} systemImage={favorite ? "bookmark.slash" : "bookmark"}
    action={() => {
      HapticFeedback.selection()
      app.favorite(entry, !favorite)
    }} />
  const menuAction = resolveAction(app, entry, preferred, match)
  const note = preferred.trust === "official" ? t.official
    : showSubscription && preferred.trust === "custom" ? t.subscribed : undefined
  const subtitle = [note, localized(entry.summary, authorName(entry))].filter(Boolean).join(" · ")
  return (
    <HStack spacing={10} padding={{ vertical: 5 }} onAppear={onAppear}
      trailingSwipeActions={{ allowsFullSwipe: false, actions: [favoriteButton] }}
      contextMenu={{ menuItems: (
        <Group>
          {favoriteButton}
          {menuAction?.action ? <Button title={menuAction.title} action={menuAction.action} /> : null}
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
      <ActionPill app={app} entry={entry} match={match} caption={versionLabel(preferred.version) || undefined} />
    </HStack>
  )
}

export function ShelfRow({ app, entry, onOpen, subtitle }: RowProps & { subtitle?: string }) {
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
      <ActionPill app={app} entry={entry} caption={versionLabel(entry.version) || undefined} />
    </HStack>
  )
}

export type MetricItem = { title: string; value: string; subtitle?: string }

export function buildMetrics(entry: Entry, match?: Match, method?: string): MetricItem[] {
  const updated = entry.versionUpdatedAt ?? entry.updatedAt ?? entry.releasePublishedAt
  const size = formatBytes(entry.packageSize ?? entry.sourceSize)
  const versionSubtitle = match && "status" in match && match.status === "updateAvailable" && match.local.version
    ? t.localShort + " " + versionLabel(match.local.version) : match ? statusText(match) : method
  return [
    entry.downloadCount > 0 && { title: t.downloadsLabel, value: formatCount(entry.downloadCount, isChinese),
      subtitle: entry.downloadScope === "peak" ? t.peakDownloads : t.releaseDownloads },
    entry.stars > 0 && { title: t.repositoryStars, value: formatCount(entry.stars, isChinese), subtitle: "GitHub" },
    entry.version && { title: t.version, value: versionLabel(entry.version), subtitle: versionSubtitle },
    updated && { title: t.updated, value: formatRelativeDate(updated, isChinese), subtitle: formatShortDate(updated, isChinese) },
    size && { title: t.size, value: size, subtitle: entry.packageSize ? t.packageSize : entry.fileCount ? t.fileCount(entry.fileCount) : t.sourceSize },
    entry.license && { title: t.license, value: entry.license, subtitle: "SPDX" },
  ].flatMap((metric) => metric && metric.value ? [metric] : []).slice(0, 5)
}

export function MetricStrip({ metrics }: { metrics: MetricItem[] }) {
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

export function uninstallButton(app: Hub, local?: LocalScript, disabled = false) {
  if (!local || !app.channels.installed.value.fileAccessEnabled || !canUninstall(local)) return null
  return <Button title={t.uninstall} disabled={disabled} role="destructive" systemImage="trash" action={() => app.uninstall(local)} />
}

export function CloseButton({ action }: { action: () => void }) {
  return <Button title={t.close} systemImage="xmark" action={action} />
}

export function EmptyView({ title, description, icon = "tray", refresh }: { title: string; description?: string; icon?: string; refresh?: () => void }) {
  if (refresh) return <ContentUnavailableView label={<Label title={title} systemImage="tray" />} description={description ? <Text>{description}</Text> : null}
    actions={[<Button title={t.refresh} action={refresh} />]} />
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

// Present a lightweight first frame before decoding the index and matching local scripts.
export function HubLaunch({ content, close }: { content: (startup: Startup) => JSX.Element; close?: () => void }) {
  const [result, setResult] = useState<Startup | "failed">()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      void prepareHub().then((startup) => {
        if (active) setResult(startup)
      }, () => {
        if (active) setResult("failed")
      })
    }, 0)
    return () => { active = false; clearTimeout(timer) }
  }, [attempt])
  if (result && result !== "failed") return content(result)
  return (
    <VStack spacing={16} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      {result === "failed" ? <ErrorView message={t.cacheReadError} retry={() => {
        setResult(undefined)
        setAttempt(attempt + 1)
      }} /> : <LoadingView message={t.loadingScripts} />}
      {close ? <Button title={t.close} action={close} /> : null}
    </VStack>
  )
}

export function LoadingView({ message = t.refreshing }: { message?: string }) {
  return (
    <VStack spacing={10}>
      <ProgressView />
      <Text font="subheadline" foregroundStyle="secondaryLabel">{message}</Text>
    </VStack>
  )
}

// Render uninstall progress in a separate, structurally stable ZStack layer so the
// underlying List never jumps, never flashes on fast local deletes, and never stacks
// a custom dimmer behind the native confirmation action sheet.
export function UninstallHud({ app }: { app: Hub }) {
  const progress = useChannel(app.channels.uninstalling)
  const [shown, setShown] = useState<UninstallProgress>(undefined)

  useEffect(() => {
    if (!progress || progress.stage === "confirming") {
      setShown(undefined)
      return
    }
    const delay = progress.stage === "checking" ? 280 : 180
    const timer = setTimeout(() => setShown(progress), delay)
    return () => clearTimeout(timer)
  }, [progress?.stage, progress?.local.name])

  if (!progress || progress.stage === "confirming" || !shown) return null
  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Rectangle fill="rgba(0,0,0,0.14)" ignoresSafeArea />
      <VStack spacing={8} padding={{ horizontal: 24, vertical: 20 }} frame={{ maxWidth: 250 }}
        background={{ style: "ultraThinMaterial", shape: { type: "rect", cornerRadius: 18, style: "continuous" } }}
        shadow={HUD_SHADOW}>
        <ProgressView />
        <Text font="subheadline" fontWeight="semibold" lineLimit={1}>{localName(shown.local)}</Text>
        <Text font="footnote" foregroundStyle="secondaryLabel">{shown.stage === "checking" ? t.checkingScript : t.uninstalling}</Text>
      </VStack>
    </ZStack>
  )
}
