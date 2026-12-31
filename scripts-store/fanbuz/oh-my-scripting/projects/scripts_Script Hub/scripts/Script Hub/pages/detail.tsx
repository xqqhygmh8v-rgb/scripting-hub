import { Button, Device, EmptyView, HStack, Image, List, Markdown, Menu, NavigationStack, Rectangle, RoundedRectangle, ScrollView, Section, Spacer, Text, useEffect, useMemo, useState, VStack, ZStack } from "scripting"
import { authorName, installUrl, openExternal, permissionLabel, permissionsText } from "../actions"
import { isChinese, locale, localized, t } from "../i18n"
import { sameEntry, sameMatch, useSelector } from "../hub"
import type { Hub } from "../hub"
import { canUninstall, hasExactOrigin, matchForEntry, matchForEntryIndexed } from "../installed"
import { detailEntry, OFFICIAL_ID, sourceTitle } from "../registry"
import { loadChangelog, loadReadme, sanitizeMarkdown } from "../readme"
import { cleanUrl, githubLocation, sanitizeDisplayText, stripMarkdown } from "../safe"
import type { Entry, InstallRecord, LocalScript, Match } from "../types"
import { ActionPill, buildMetrics, CloseButton, DestinationHost, entryName, ErrorView, FavoriteButton, IconTile, LoadingView, localName, MetricStrip, RowButton, statusText, TrustBadge, uninstallButton, UninstallHud, useDestinationController, useHubToast } from "./components"
import type { ActiveTab } from "./components"
import { capabilityMeta, detailHeroTint, formatBytes, formatCount, formatRelativeDate, pickUpdateSummary, versionLabel, WARNING_FILL, WARNING_INK } from "./theme"

type DetailSheet = { kind: "readme" | "versions"; entry: Entry; session: number }

let displayNamesCache: Intl.DisplayNames | undefined
function getLanguageDisplayNames() {
  if (!displayNamesCache) displayNamesCache = new Intl.DisplayNames([isChinese ? "zh-CN" : "en"], { type: "language" })
  return displayNamesCache
}

// Show a different update location only when we can tell the destinations
// apart. A release URL and a source URL can refer to the same script.
function otherUpdateLocation(entry: Entry, local?: LocalScript) {
  const url = cleanUrl(local?.remoteUrl)
  if (!local || !url || [entry.sourceUrl, entry.packageUrl, entry.downloadUrl].includes(url.href)) return
  const location = githubLocation(url)
  if (!location || !entry.repo) {
    const source = cleanUrl(entry.sourceUrl)
    return source && url.host !== source.host ? url.host : undefined
  }
  if (entry.repo.toLowerCase() !== location.repo.toLowerCase()) return location.repo
  if (location.kind !== "tree" && location.kind !== "raw" && location.kind !== "root") return
  const path = location.path ?? "."
  if (entry.path && path !== entry.path) return sanitizeDisplayText(location.repo + (path === "." ? "" : "/" + path))
  if (hasExactOrigin(local, entry) && location.ref && location.ref !== "HEAD" &&
      entry.ref && entry.ref !== "HEAD" && location.ref !== entry.ref) {
    return sanitizeDisplayText(location.repo + " · " + location.ref)
  }
}

export function recordSummary(record: InstallRecord) {
  const from = versionLabel(record.fromVersion)
  const target = versionLabel(record.targetVersion)
  if (record.action === "uninstall") return [t.uninstall, from].filter(Boolean).join(" ")
  const change = record.action === "update" && from && target ? from + " → " + target : target
  return [t[record.action], change].filter(Boolean).join(" ")
}

type DetailInstalledState = {
  match?: Match
  linked: boolean
  canUninstallLocal: boolean
  hasNameConflict: boolean
  hasLocals: boolean
}

function sameDetailInstalled(a: DetailInstalledState, b: DetailInstalledState) {
  return sameMatch(a.match, b.match) &&
    a.linked === b.linked &&
    a.canUninstallLocal === b.canUninstallLocal &&
    a.hasNameConflict === b.hasNameConflict &&
    a.hasLocals === b.hasLocals
}

export function DetailPage({ app, entry: initial, local: selected, activeTab, isVisible }: { app: Hub; entry: Entry; local?: LocalScript; activeTab?: ActiveTab; isVisible?: () => boolean }) {
  const [sheet, setSheet] = useState<DetailSheet>()
  const [sheetPresented, setSheetPresented] = useState(false)
  const nav = useDestinationController<Entry>()
  const { show: showToast, toast } = useHubToast(app, () => (isVisible ? !isVisible() : false) || nav.isPresented() || (!!activeTab && activeTab.tab.value !== activeTab.value))

  const { requested, entry, commitNoise } = useSelector(
    app.channels.catalog,
    (catalog) => {
      const req = catalog.snapshots[initial.sourceId]?.entries.find((item) => item.canonicalId === initial.canonicalId) ?? initial
      const resolved = detailEntry(req, catalog.snapshots[OFFICIAL_ID]?.entries ?? [])
      return { requested: req, entry: resolved, commitNoise: catalog.commitNoise }
    },
    (a, b) => sameEntry(a.requested, b.requested) && sameEntry(a.entry, b.entry) && a.commitNoise === b.commitNoise,
    [initial.sourceId, initial.canonicalId],
  )

  const installedState = useSelector(
    app.channels.installed,
    (slice): DetailInstalledState => {
      const match = selected
        ? matchForEntry(entry, slice.matches.filter((item) => item.local.name === selected.name))
        : matchForEntryIndexed(entry, slice.matchLookup)
      const local = match && "entry" in match ? match.local : undefined
      return {
        match,
        linked: !!(local && Object.hasOwn(slice.bindings, local.name)),
        canUninstallLocal: !!(local && slice.fileAccessEnabled && canUninstall(local)),
        hasNameConflict: slice.locals.some((item) => item.name === entry.name),
        hasLocals: slice.locals.length > 0,
      }
    },
    sameDetailInstalled,
    [entry, selected?.name],
  )

  const { source, hasCustomSources } = useSelector(
    app.channels.sources,
    (slice) => ({
      source: slice.sources.find((item) => item.id === entry.sourceId),
      hasCustomSources: slice.sources.length > 0,
    }),
    (a, b) => a.hasCustomSources === b.hasCustomSources && a.source?.id === b.source?.id &&
      (a.source?.kind === "github" && b.source?.kind === "github" ? a.source.repo === b.source.repo && a.source.ref === b.source.ref
        : a.source?.kind === "registry" && b.source?.kind === "registry" ? a.source.url === b.source.url : a.source === b.source),
    [entry.sourceId],
  )

  const last = useSelector(
    app.channels.history,
    (records) => records.find((record) => record.canonicalId === entry.canonicalId || record.canonicalId === requested.canonicalId),
    (a, b) => a?.id === b?.id && a?.status === b?.status,
    [entry.canonicalId, requested.canonicalId],
  )

  const { match, linked, canUninstallLocal, hasNameConflict, hasLocals } = installedState
  const local = match && "entry" in match ? match.local : undefined
  const weakLocal = match?.confidence === "weak" ? match.local : undefined
  const uninstall = canUninstallLocal ? uninstallButton(app, local) : null
  const address = installUrl(entry)
  const versionSource = source ? sourceTitle(source) : hasCustomSources && entry.sourceId === OFFICIAL_ID ? t.officialRegistry : undefined
  const updateLocation = otherUpdateLocation(entry, local)
  const method = address ? /\.(?:scripting|zip)(?:\?|$)/i.test(address) ? t.releaseMethod : t.sourceMethod : undefined
  const updated = entry.versionUpdatedAt ?? entry.updatedAt ?? entry.releasePublishedAt
  const version = match && "status" in match && match.status === "updateAvailable" && local?.version
    ? versionLabel(local.version) + " → " + versionLabel(entry.version) : versionLabel(entry.version)

  const updateSummary = useMemo(() => pickUpdateSummary(entry, commitNoise), [entry, commitNoise])
  const heroTint = useMemo(() => detailHeroTint(entry.color, entry.canonicalId), [entry.color, entry.canonicalId])
  const description = localized(entry.summary)
  const capabilityLabels = useMemo(() => [...new Map(entry.capabilities.map((key) => {
    const meta = capabilityMeta(key)
    return [meta.en, meta]
  })).values()], [entry.capabilities])
  const hasReadme = !!(entry.readmeUrl || (entry.repo && entry.hasReadme !== false))
  const hasVersions = !!(entry.changelog || entry.changelogUrl || entry.releaseNotes || entry.releaseHistory?.length)
  const sizes = [
    entry.packageSize ? t.packageSize + " " + formatBytes(entry.packageSize) : undefined,
    entry.sourceSize ? t.sourceSize + " " + formatBytes(entry.sourceSize) : undefined,
    entry.fileCount ? t.fileCount(entry.fileCount) : undefined,
  ].filter(Boolean).join(" · ")
  const changes = useMemo(() => [
    [t.permissionsRemoved, entry.permissionsRemoved.map(permissionLabel)],
    [t.capabilitiesAdded, entry.capabilitiesAdded.map((key) => isChinese ? capabilityMeta(key).zh : capabilityMeta(key).en)],
    [t.capabilitiesRemoved, entry.capabilitiesRemoved.map((key) => isChinese ? capabilityMeta(key).zh : capabilityMeta(key).en)],
  ] as const, [entry.permissionsRemoved, entry.capabilitiesAdded, entry.capabilitiesRemoved])
  const metrics = useMemo(() => buildMetrics(entry, match, method), [entry, match, method])
  const homepageHost = useMemo(() => {
    if (!entry.homepage) return ""
    try { return new URL(entry.homepage).hostname } catch { return entry.homepage }
  }, [entry.homepage])
  const formattedLanguages = useMemo(() => entry.languages.length ? languageNames(entry.languages) : "", [entry.languages])

  function openSheet(kind: DetailSheet["kind"]) {
    setSheet((previous) => ({ kind, entry, session: (previous?.session ?? 0) + 1 }))
    setSheetPresented(true)
  }
  const closeSheet = () => setSheetPresented(false)

  const stacked = Device.screen.width < 375
  const actions = (
    <HStack spacing={0}>
      <ActionPill app={app} entry={requested} localFilter={selected?.name} variant="prominent" />
      <Spacer minLength={8} />
      <FavoriteButton app={app} requested={requested} canonicalId={entry.canonicalId} />
    </HStack>
  )

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <DestinationHost controller={nav} render={(chosen) => (
        <ChooseLocal key={chosen.id} app={app} entry={chosen.target} close={() => nav.dismiss()} />
      )}>
        <List listStyle="insetGroup" navigationTitle={entryName(entry)} navigationBarTitleDisplayMode="inline" listSectionSpacing="compact"
          toast={toast}
          toolbar={address || uninstall ? { topBarTrailing: (
            <Menu title={t.details} systemImage="ellipsis.circle">
              {address ? <Button title={t.copyLink} systemImage="doc.on.doc" action={() => {
                void Pasteboard.setString(address)
                HapticFeedback.notificationSuccess()
                showToast(t.copiedLink)
              }} /> : null}
              {uninstall}
            </Menu>
          ) } : undefined}
          sheet={{
            isPresented: sheetPresented, onChanged: setSheetPresented,
            content: sheet?.kind === "readme" ? <ReadmeSheet key={sheet.session} entry={sheet.entry} close={closeSheet} />
              : sheet?.kind === "versions" ? <VersionHistorySheet key={sheet.session} entry={sheet.entry} close={closeSheet} /> : <EmptyView />,
          }}>
          <Section>
            <VStack alignment="leading" spacing={12} listRowInsets={{ top: 16, bottom: 16, leading: 14, trailing: 14 }}
              listRowBackground={<Rectangle fill={heroTint} />}>
              <HStack alignment="top" spacing={12}>
                <IconTile entry={entry} size={stacked ? 76 : 106} elevated />
                <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font="title3" fontWeight="bold" lineLimit={2} fixedSize={{ horizontal: false, vertical: true }}>{entryName(entry)}</Text>
                  <Text font="subheadline" foregroundStyle="secondaryLabel" lineLimit={1}>{authorName(entry)}</Text>
                  <TrustBadge trust={entry.trust} />
                  {stacked ? null : actions}
                </VStack>
              </HStack>
              {stacked ? actions : null}
              {weakLocal ? <Text font="footnote" foregroundStyle="secondaryLabel">{weakLocal.name + " · " + t.weakHint}</Text> : null}
              {entry.permissionsAdded.length ? <PermissionsWarning permissions={entry.permissionsAdded} /> : null}
              {!address ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.noInstallAddress}</Text> : null}
            </VStack>
          </Section>

          {metrics.length ? (
            <Section>
              <VStack listRowInsets={{ top: 10, bottom: 10, leading: 0, trailing: 0 }}>
                <MetricStrip metrics={metrics} />
              </VStack>
            </Section>
          ) : null}

          {version || updated || updateSummary || hasVersions || changes.some(([, values]) => values.length) ? (
            <Section>
              <VStack alignment="leading" spacing={8} padding={{ vertical: 4 }}>
                <HStack spacing={12}>
                  <Text font="title3" fontWeight="bold" lineLimit={1}>{t.whatsNew}</Text>
                  <Spacer />
                  {hasVersions ? <Button title={t.versionHistory} buttonStyle="borderless" action={() => openSheet("versions")} /> : null}
                </HStack>
                {version || updated ? (
                  <HStack spacing={12}>
                    {version ? <Text font="footnote" foregroundStyle="secondaryLabel" monospacedDigit lineLimit={1}>{version}</Text> : null}
                    <Spacer />
                    {updated ? <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1} fixedSize={{ horizontal: true, vertical: false }} layoutPriority={1}>{formatRelativeDate(updated, isChinese)}</Text> : null}
                  </HStack>
                ) : null}
                {updateSummary ? <ExpandableText text={updateSummary} lines={4} /> : null}
                {changes.map(([label, values]) => values.length ? (
                  <Text key={label} font="footnote" foregroundStyle="secondaryLabel">{label + " · " + values.join(", ")}</Text>
                ) : null)}
              </VStack>
            </Section>
          ) : null}

          {description || capabilityLabels.length || entry.tags.length || hasReadme ? (
            <Section>
              <VStack alignment="leading" spacing={9} padding={{ vertical: 4 }}>
                <Text font="title3" fontWeight="bold">{t.description}</Text>
                {description ? <ExpandableText text={description} lines={5} /> : null}
                {capabilityLabels.length ? (
                  <ScrollView axes="horizontal" scrollIndicator="never">
                    <HStack spacing={6}>
                      {capabilityLabels.map((meta) => (
                        <HStack key={meta.en} spacing={5} padding={{ horizontal: 9, vertical: 5 }}
                          background={<RoundedRectangle cornerRadius={9} style="continuous" fill="tertiarySystemFill" />}>
                          <Image systemName={meta.icon} font="caption" foregroundStyle="accentColor" accessibilityHidden />
                          <Text font="caption" lineLimit={1} fixedSize>{isChinese ? meta.zh : meta.en}</Text>
                        </HStack>
                      ))}
                    </HStack>
                  </ScrollView>
                ) : null}
                {entry.tags.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{entry.tags.join(" · ")}</Text> : null}
              </VStack>
              {hasReadme ? <Button title={t.readReadme} systemImage="doc.text" action={() => openSheet("readme")} /> : null}
            </Section>
          ) : null}

          <Section header={<Text>{t.information}</Text>}>
            <InfoRow label={t.developer} value={authorName(entry)} url={entry.author.url} />
            {versionSource ? <InfoRow label={t.versionSource} value={versionSource}
              url={source?.kind === "github" ? entry.sourceUrl : undefined} /> : null}
            {entry.repo && source?.kind !== "github" ? <InfoRow label={t.project} value={entry.repo} url={"https://github.com/" + entry.repo} /> : null}
            {entry.homepage ? <InfoRow label={t.website} value={homepageHost} url={entry.homepage} /> : null}
            {method ? <InfoRow label={t.method} value={method} /> : null}
            {local ? <InfoRow label={t.localVersion} value={versionLabel(local.version) || t.versionUnknown} /> : null}
            {updateLocation ? <InfoRow label={t.updateAddress} value={updateLocation} url={local?.remoteUrl} /> : null}
            {match ? <InfoRow label={t.matching} value={linked ? t.linked : "entry" in match ? t[match.confidence] + " · " + statusText(match) : statusText(match)} /> : null}
            {formattedLanguages ? <InfoRow label={t.languages} value={formattedLanguages} /> : null}
            {sizes ? <InfoRow label={t.size} value={sizes} /> : null}
            {entry.license ? <InfoRow label={t.license} value={entry.license} /> : null}
            <InfoRow label={t.permissions} value={permissionsText(entry)} />
            {last ? <InfoRow label={t.lastOperation} value={[recordSummary(last), formatRelativeDate(last.at, isChinese), t[last.status]].join(" · ")} /> : null}
            {local && linked ? <Button title={t.unlink} role="destructive" systemImage="link.badge.minus" action={() => app.unbind(local)} /> : null}
            {weakLocal && address && !hasNameConflict ?
              <Button title={t.installSeparate} systemImage="arrow.down.circle" action={() => app.install(requested)} /> : null}
            {!local && !weakLocal && hasLocals ? <Button title={t.link} systemImage="link" action={() => nav.push(entry)} /> : null}
          </Section>
        </List>
      </DestinationHost>
      <UninstallHud app={app} />
    </ZStack>
  )
}

function languageNames(languages: string[]) {
  const names = getLanguageDisplayNames()
  return languages.map((language) => {
    try { return names.of(language) ?? language } catch { return language }
  }).join(isChinese ? "、" : ", ")
}

export function PermissionsWarning({ permissions }: { permissions: string[] }) {
  const labels = permissions.map(permissionLabel).join(isChinese ? "、" : ", ")
  return (
    <HStack alignment="top" spacing={7} padding={9} frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={<RoundedRectangle cornerRadius={10} style="continuous" fill={WARNING_FILL} />} accessibilityElement="combine">
      <Image systemName="exclamationmark.triangle.fill" foregroundStyle={WARNING_INK} font="footnote" accessibilityHidden />
      <Text font="footnote" fontWeight="semibold" foregroundStyle={WARNING_INK}>{t.permissionsAdded + " · " + labels}</Text>
    </HStack>
  )
}

function ExpandableText({ text, lines }: { text: string; lines: number }) {
  const [expanded, setExpanded] = useState(false)
  const canExpand = text.length > lines * (isChinese ? 19 : 34)
  return (
    <VStack alignment="leading" spacing={4}>
      <Text font="subheadline" lineLimit={canExpand && !expanded ? lines : undefined} fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
      {canExpand ? <Button title={expanded ? t.showLess : t.showMore} buttonStyle="borderless"
        action={() => { HapticFeedback.selection(); setExpanded(!expanded) }} /> : null}
    </VStack>
  )
}

function InfoRow({ label, value, url }: { label: string; value: string; url?: string }) {
  const content = (
    <HStack alignment="top" spacing={16} frame={{ maxWidth: "infinity", alignment: "leading" }} accessibilityElement="combine">
      <Text font="subheadline" foregroundStyle="secondaryLabel" lineLimit={1}
        fixedSize={{ horizontal: true, vertical: false }} layoutPriority={1}
        frame={{ minWidth: 72, alignment: "leading" }}>
        {label}
      </Text>
      <HStack alignment="top" spacing={4} frame={{ maxWidth: "infinity", alignment: "trailing" }}>
        <Text font="subheadline" multilineTextAlignment="trailing" foregroundStyle={url ? "accentColor" : "label"}
          fixedSize={{ horizontal: false, vertical: true }}>
          {value}
        </Text>
        {url ? <Image systemName="arrow.up.right" font="caption" foregroundStyle="accentColor" padding={{ top: 3 }} accessibilityHidden /> : null}
      </HStack>
    </HStack>
  )
  return url ? <RowButton onOpen={() => openExternal(url)}>{content}</RowButton> : content
}

function ChooseLocal({ app, entry, close }: { app: Hub; entry: Entry; close: () => void }) {
  const locals = useSelector(app.channels.installed, (slice) => slice.locals)
  return (
    <List navigationTitle={t.selectLocal}>
      {locals.map((local) => (
        <Button key={local.name} title={localName(local)} action={async () => {
          await app.bind(entry, local)
          if (app.channels.installed.value.bindings[local.name] === entry.canonicalId) close()
        }} />
      ))}
    </List>
  )
}

function ReadmeSheet({ entry, close }: { entry: Entry; close: () => void }) {
  const [result, setResult] = useState<{ content: string } | "failed">()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setResult(undefined)
    loadReadme(entry).then((content) => { if (active) setResult({ content }) }).catch(() => { if (active) setResult("failed") })
    return () => { active = false }
  }, [entry.canonicalId, entry.readmeUrl, entry.ref, attempt])
  return (
    <NavigationStack>
      <ScrollView navigationTitle={t.readme} toolbar={{ cancellationAction: <CloseButton action={close} /> }}>
        {result === "failed" ? <ErrorView message={t.readmeFailed} retry={() => setAttempt(attempt + 1)} />
          : result ? <Markdown content={result.content} theme="basic" useDefaultHighlighterTheme scrollable={false} padding />
          : <LoadingView />}
      </ScrollView>
    </NavigationStack>
  )
}

function VersionHistorySheet({ entry, close }: { entry: Entry; close: () => void }) {
  const inline = entry.changelog || entry.releaseNotes
  const fetchFull = !!entry.changelogUrl && (!entry.changelog || entry.changelog.length >= 595)
  const [result, setResult] = useState<{ content: string } | "failed">()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!fetchFull) return
    let active = true
    setResult(undefined)
    loadChangelog(entry).then((content) => {
      if (active) setResult(content.trim() ? { content } : "failed")
    }).catch(() => { if (active) setResult("failed") })
    return () => { active = false }
  }, [entry.canonicalId, entry.changelogUrl, entry.ref, fetchFull, attempt])
  const markdown = fetchFull && result && result !== "failed" ? result.content : inline ? sanitizeMarkdown(inline, entry) : ""
  const shown = new Set<string>()
  const releases = entry.releaseHistory?.filter((release) => {
    if (shown.has(release.tag)) return false
    shown.add(release.tag)
    return true
  }) ?? []
  return (
    <NavigationStack>
      <ScrollView navigationTitle={t.versionHistory} navigationBarTitleDisplayMode="inline"
        toolbar={{ cancellationAction: <CloseButton action={close} /> }}>
        <VStack alignment="leading" spacing={14} padding={16} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          {releases.map((release) => {
            const notes = release.notes ? stripMarkdown(release.notes, 160) : ""
            const date = release.publishedAt
              ? new Date(release.publishedAt).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" }) : ""
            const facts = [date, release.downloads > 0 ? "↓" + formatCount(release.downloads, isChinese) : "", formatBytes(release.size)]
              .filter(Boolean).join(" · ")
            return (
              <VStack key={release.tag} alignment="leading" spacing={4} padding={12} frame={{ maxWidth: "infinity", alignment: "leading" }}
                background={<RoundedRectangle cornerRadius={14} style="continuous" fill="secondarySystemGroupedBackground" />}>
                <Text font="headline">{release.tag}</Text>
                {facts ? <Text font="footnote" foregroundStyle="secondaryLabel" monospacedDigit>{facts}</Text> : null}
                {notes ? <Text font="footnote" lineLimit={3}>{notes}</Text> : null}
              </VStack>
            )
          })}
          {markdown || fetchFull ? <Text font="title3" fontWeight="bold">{t.changelog}</Text> : null}
          {fetchFull && !result ? <LoadingView /> : null}
          {fetchFull && result === "failed" ? (
            <HStack>
              <Text font="footnote" foregroundStyle="secondaryLabel">{t.changelogFailed}</Text>
              <Button title={t.retry} buttonStyle="borderless" action={() => setAttempt(attempt + 1)} />
            </HStack>
          ) : null}
          {markdown ? <Markdown content={markdown} theme="basic" useDefaultHighlighterTheme scrollable={false} /> : null}
        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}
