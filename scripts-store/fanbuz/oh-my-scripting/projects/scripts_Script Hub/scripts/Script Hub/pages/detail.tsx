import { Button, EmptyView, HStack, Image, List, Markdown, Menu, NavigationStack, Rectangle, RoundedRectangle, ScrollView, Section, Spacer, Text, useEffect, useState, VStack } from "scripting"
import { authorName, editLocal, installUrl, openExternal, permissionLabel, permissionsText } from "../actions"
import { isChinese, locale, localized, t } from "../i18n"
import type { Hub } from "../hub"
import { currentHubName } from "../installed"
import { detailEntry, OFFICIAL_ID } from "../registry"
import { loadChangelog, loadReadme, sanitizeMarkdown } from "../readme"
import { stripMarkdown } from "../safe"
import type { Entry, InstallRecord, LocalScript } from "../types"
import { ActionPill, buildMetrics, CloseButton, entryName, ErrorView, IconTile, LoadingView, localName, matchForEntry, MetricStrip, RowButton, statusText, TrustBadge, useDestination } from "./components"
import { animate, buildCommitNoiseSet, capabilityMeta, detailHeroTint, formatBytes, formatCount, formatRelativeDate, GLASS_SHADOW, glassOrMaterial, pickUpdateSummary, springAnimation, versionLabel, WARNING_FILL, WARNING_INK } from "./theme"

type DetailSheet = { kind: "readme" | "versions"; entry: Entry; session: number }

export function recordSummary(record: InstallRecord) {
  const from = versionLabel(record.fromVersion)
  const target = versionLabel(record.targetVersion)
  const change = record.action === "update" && from && target ? from + " → " + target : target
  return [t[record.action], change].filter(Boolean).join(" ")
}

export function DetailPage({ app, entry: initial, local: selected }: { app: Hub; entry: Entry; local?: LocalScript }) {
  const [sheet, setSheet] = useState<DetailSheet>()
  const [sheetPresented, setSheetPresented] = useState(false)
  const { page: chosen, presented: choosing, push: pushChoose, dismiss: closeChoose, onChanged: onChoosingChanged } = useDestination<Entry>()
  const [toast, setToast] = useState("")
  const { entries, settings, snapshots, matches, locals, history } = app.data.value
  const requested = snapshots[initial.sourceId]?.entries.find((item) => item.canonicalId === initial.canonicalId) ?? initial
  const entry = detailEntry(requested, snapshots[OFFICIAL_ID]?.entries ?? [])
  const match = matchForEntry(entry, selected ? matches.filter((item) => item.local.name === selected.name) : matches)
  const local = match && "entry" in match ? match.local : undefined
  const weakLocal = match?.confidence === "weak" ? match.local : undefined
  const favorite = settings.favorites.includes(entry.canonicalId) || settings.favorites.includes(requested.canonicalId)
  const linked = local && Object.hasOwn(settings.bindings, local.name)
  const pending = settings.pending.some((item) => item.canonicalId === entry.canonicalId)
  const address = installUrl(entry)
  const method = address ? /\.(?:scripting|zip)(?:\?|$)/i.test(address) ? t.releaseMethod : t.sourceMethod : undefined
  const updated = entry.versionUpdatedAt ?? entry.updatedAt ?? entry.releasePublishedAt
  const version = entry.previousVersion && entry.version
    ? versionLabel(entry.previousVersion) + " → " + versionLabel(entry.version) : versionLabel(entry.version)
  const updateSummary = pickUpdateSummary(entry, buildCommitNoiseSet(entries))
  const description = localized(entry.summary)
  const capabilityLabels = [...new Map(entry.capabilities.map((key) => {
    const meta = capabilityMeta(key)
    return [meta.en, meta]
  })).values()]
  const hasReadme = !!(entry.readmeUrl || (entry.repo && entry.hasReadme !== false))
  const hasVersions = !!(entry.changelog || entry.changelogUrl || entry.releaseNotes || entry.releaseHistory?.length)
  const last = history.find((record) => record.canonicalId === entry.canonicalId || record.canonicalId === requested.canonicalId)
  const sizes = [
    entry.packageSize ? t.packageSize + " " + formatBytes(entry.packageSize) : undefined,
    entry.sourceSize ? t.sourceSize + " " + formatBytes(entry.sourceSize) : undefined,
    entry.fileCount ? t.fileCount(entry.fileCount) : undefined,
  ].filter(Boolean).join(" · ")
  const changes = [
    [t.permissionsRemoved, entry.permissionsRemoved.map(permissionLabel)],
    [t.capabilitiesAdded, entry.capabilitiesAdded.map((key) => isChinese ? capabilityMeta(key).zh : capabilityMeta(key).en)],
    [t.capabilitiesRemoved, entry.capabilitiesRemoved.map((key) => isChinese ? capabilityMeta(key).zh : capabilityMeta(key).en)],
  ] as const
  function openSheet(kind: DetailSheet["kind"]) {
    setSheet((previous) => ({ kind, entry, session: (previous?.session ?? 0) + 1 }))
    setSheetPresented(true)
  }
  const closeSheet = () => setSheetPresented(false)
  const metrics = buildMetrics(entry, match, method)
  const homepageHost = (() => {
    if (!entry.homepage) return ""
    try { return new URL(entry.homepage).hostname } catch { return entry.homepage }
  })()

  return (
    <List listStyle="insetGroup" navigationTitle={entryName(entry)} navigationBarTitleDisplayMode="inline" listSectionSpacing="compact"
      toast={{ isPresented: !!toast, onChanged: (presented: boolean) => { if (!presented) setToast("") }, message: toast }}
      toolbar={address ? { topBarTrailing: (
        <Menu title={t.details} systemImage="ellipsis.circle">
          <Button title={t.copyLink} systemImage="doc.on.doc" action={() => {
            void Pasteboard.setString(address)
            HapticFeedback.notificationSuccess()
            setToast(t.copiedLink)
          }} />
        </Menu>
      ) } : undefined}
      navigationDestination={{
        isPresented: choosing, onChanged: onChoosingChanged,
        content: chosen ? <ChooseLocal key={chosen.id} app={app} entry={chosen.target} close={closeChoose} /> : <VStack />,
      }}
      sheet={{
        isPresented: sheetPresented, onChanged: setSheetPresented,
        content: sheet?.kind === "readme" ? <ReadmeSheet key={sheet.session} entry={sheet.entry} close={closeSheet} />
          : sheet?.kind === "versions" ? <VersionHistorySheet key={sheet.session} entry={sheet.entry} close={closeSheet} /> : <EmptyView />,
      }}>
      <Section>
        <VStack alignment="leading" spacing={12} padding={{ vertical: 8 }}
          listRowBackground={<Rectangle fill={detailHeroTint(entry.color, entry.canonicalId)} />}>
          <HStack spacing={14}>
            <IconTile entry={entry} size={76} elevated />
            <VStack alignment="leading" spacing={4}>
              <Text font="title2" fontWeight="bold" lineLimit={2}>{entryName(entry)}</Text>
              <Text font="subheadline" foregroundStyle="secondaryLabel" lineLimit={2}>{authorName(entry)}</Text>
              <TrustBadge trust={entry.trust} />
            </VStack>
          </HStack>
          <HStack spacing={10}>
            <ActionPill app={app} entry={requested} match={match} variant="prominent" />
            <Button buttonStyle="borderless" accessibilityLabel={favorite ? t.unfavorite : t.favorite}
              action={() => { HapticFeedback.selection(); animate(() => app.favorite(requested, !favorite)) }}>
              <VStack frame={{ minWidth: 44, minHeight: 44 }} contentShape="rect" {...springAnimation(favorite)}>
                <Image systemName={favorite ? "bookmark.fill" : "bookmark"} foregroundStyle={favorite ? "systemOrange" : "accentColor"}
                  font="body" frame={{ width: 36, height: 36 }} {...glassOrMaterial("capsule")} shadow={GLASS_SHADOW} />
              </VStack>
            </Button>
            {local && local.name !== currentHubName() ? (
              <Button buttonStyle="borderless" accessibilityLabel={t.edit} action={() => { HapticFeedback.selection(); void editLocal(local) }}>
                <VStack frame={{ minWidth: 44, minHeight: 44 }} contentShape="rect">
                  <Image systemName="pencil" foregroundStyle="accentColor"
                    font="body" frame={{ width: 36, height: 36 }} {...glassOrMaterial("capsule")} shadow={GLASS_SHADOW} />
                </VStack>
              </Button>
            ) : null}
          </HStack>
          {entry.permissionsAdded.length ? <PermissionsWarning permissions={entry.permissionsAdded} /> : null}
          {pending ? <Text font="footnote" foregroundStyle="secondaryLabel">{settings.fileAccessEnabled ? t.pendingHint : t.pendingPermission}</Text> : null}
          {pending && settings.fileAccessEnabled && !address
            ? <Button title={t.verify} buttonStyle="borderless" action={() => app.verify(entry)} /> : null}
          {!address ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.noInstallAddress}</Text> : null}
        </VStack>
      </Section>

      {metrics.length ? (
        <Section>
          <VStack listRowInsets={{ top: 10, bottom: 10, leading: 0, trailing: 0 }}>
            <MetricStrip entry={entry} match={match} method={method} />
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
        {entry.repo ? <InfoRow label={t.project} value={entry.repo} url={"https://github.com/" + entry.repo} /> : null}
        {entry.homepage ? <InfoRow label={t.website} value={homepageHost} url={entry.homepage} /> : null}
        {method ? <InfoRow label={t.method} value={method} /> : null}
        {local ? <InfoRow label={t.localVersion} value={versionLabel(local.version) || t.versionUnknown} /> : null}
        {match ? <InfoRow label={t.matching} value={linked ? t.linked : "entry" in match ? t[match.confidence] + " · " + statusText(match) : statusText(match)} /> : null}
        {entry.languages.length ? <InfoRow label={t.languages} value={languageNames(entry.languages)} /> : null}
        {sizes ? <InfoRow label={t.size} value={sizes} /> : null}
        {entry.license ? <InfoRow label={t.license} value={entry.license} /> : null}
        <InfoRow label={t.permissions} value={permissionsText(entry)} />
        {last ? <InfoRow label={t.lastOperation} value={[recordSummary(last), formatRelativeDate(last.at, isChinese), t[last.status]].join(" · ")} /> : null}
        {local && linked ? <Button title={t.unlink} role="destructive" systemImage="link.badge.minus" action={() => app.unbind(local)} /> : null}
        {!local && weakLocal ? <Button title={t.link} systemImage="link" action={() => app.bind(entry, weakLocal)} /> : null}
        {!local && !weakLocal && locals.length ? <Button title={t.link} systemImage="link" action={() => pushChoose(entry)} /> : null}
        {weakLocal ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.weakHint}</Text> : null}
      </Section>
    </List>
  )
}

function languageNames(languages: string[]) {
  const names = new Intl.DisplayNames([isChinese ? "zh-CN" : "en"], { type: "language" })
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
    <VStack alignment="leading" spacing={4} {...springAnimation(expanded)}>
      <Text font="subheadline" lineLimit={canExpand && !expanded ? lines : undefined} fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
      {canExpand ? <Button title={expanded ? t.showLess : t.showMore} buttonStyle="borderless"
        action={() => { HapticFeedback.selection(); animate(() => setExpanded(!expanded)) }} /> : null}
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
  return (
    <List navigationTitle={t.selectLocal}>
      {app.data.value.locals.map((local) => (
        <Button key={local.name} title={localName(local)} action={async () => {
          await app.bind(entry, local)
          if (app.data.value.settings.bindings[local.name] === entry.canonicalId) close()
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
