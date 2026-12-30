import { Button, DisclosureGroup, HStack, Image, List, Section, Spacer, Text, useState, VStack } from "scripting"
import { authorName, editLocal, runLocal } from "../actions"
import { isChinese, t } from "../i18n"
import type { Hub } from "../hub"
import { currentHubName } from "../installed"
import type { Entry, InstallRecord, LocalScript, Match } from "../types"
import { ActionPill, CloseButton, entryName, IconTile, LoadingView, localName, RowButton, statusText, WarningRow } from "./components"
import { DetailPage, PermissionsWarning, recordSummary } from "./detail"
import { animate, buildCommitNoiseSet, formatRelativeDate, pickUpdateSummary, springAnimation, VERIFIED_COLOR, versionLabel } from "./theme"

type RemoteMatch = Extract<Match, { entry: Entry }>
type Destination = { entry: Entry; local?: LocalScript }
const byName = (a: Match, b: Match) => localName(a.local).localeCompare(localName(b.local))
const defaultHistoryCount = 8

export function InstalledPage({ app }: { app: Hub }) {
  const [opened, setOpened] = useState<Destination>()
  const [presented, setPresented] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const { entries, settings, snapshots, matches, scanning, scanError, verificationError, history } = app.data.value
  const sorted = [...matches].sort(byName)
  const matched = sorted.filter((item): item is RemoteMatch => "entry" in item)
  const updates = matched.filter((item) => item.status === "updateAvailable")
  const current = matched.filter((item) => item.status !== "updateAvailable")
  const weak = sorted.filter((item) => item.confidence === "weak")
  const local = sorted.filter((item) => item.confidence === "none")
  const noise = buildCommitNoiseSet(entries)
  const byId = new Map<string, Entry>()
  for (const entry of [...entries, ...Object.values(snapshots).flatMap((snapshot) => snapshot.entries)]) {
    if (!byId.has(entry.canonicalId)) byId.set(entry.canonicalId, entry)
  }

  async function clear() {
    if (await Dialog.confirm({ title: t.clearHistory, message: t.clearHistoryMessage, cancelLabel: t.cancel, confirmLabel: t.clearHistory })) {
      app.clearHistory()
      setShowAll(false)
    }
  }

  function open(destination: Destination) {
    setOpened(destination)
    setPresented(true)
  }

  async function clearPending() {
    if (await Dialog.confirm({
      title: t.abandonAllPending, message: t.abandonAllPendingMessage, cancelLabel: t.cancel, confirmLabel: t.abandonAllPending,
    })) app.abandonPending()
  }

  return (
    <List listStyle="insetGroup" listSectionSpacing="compact"
      navigationTitle={app.close && updates.length ? t.installedCount(updates.length) : t.installed}
      navigationBarTitleDisplayMode={app.close ? "automatic" : "inline"}
      refreshable={settings.fileAccessEnabled ? app.scan : undefined}
      toolbar={app.close ? { cancellationAction: <CloseButton action={app.close} /> } : undefined}
      navigationDestination={{
        isPresented: presented, onChanged: setPresented,
        content: opened ? <DetailPage app={app} entry={opened.entry} local={opened.local} /> : <VStack />,
      }}>
      {!settings.fileAccessEnabled ? (
        <Section header={<Text>{t.accessTitle}</Text>}>
          <Text>{t.accessHint}</Text>
          {settings.access === "denied" ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.accessDenied}</Text> : null}
          <Button title={t.enable} systemImage="folder.badge.plus" action={app.enable} />
        </Section>
      ) : null}
      {scanError ? <Section><Text>{t.scanFailed}</Text><Button title={t.retry} action={app.scan} /></Section> : null}
      {verificationError && !settings.pending.length ? <Section><WarningRow text={verificationError} /></Section> : null}
      {settings.pending.length ? (
        <Section header={<Text>{t.homePending(settings.pending.length)}</Text>} footer={<Text>{settings.fileAccessEnabled ? t.pendingHint : t.pendingPermission}</Text>}>
          {verificationError ? <WarningRow text={verificationError} /> : null}
          {settings.pending.map((item) => {
            const entry = byId.get(item.canonicalId)
            return <HStack key={item.recordId ?? `${item.canonicalId}:${item.localName}`} spacing={10} padding={{ vertical: 3 }}
              trailingSwipeActions={{ allowsFullSwipe: false, actions: [
                <Button title={t.abandonPending} systemImage="xmark.circle" role="destructive"
                  action={() => app.abandonPending(entry ?? item, [item])} />,
              ] }}>
              <IconTile entry={entry} size={42} />
              <Text font="subheadline" fontWeight="semibold" lineLimit={1}>{entry ? entryName(entry) : item.localName}</Text>
              <Spacer />
              {entry && settings.fileAccessEnabled ? <Button title={t.check} buttonStyle="borderless"
                fixedSize={{ horizontal: true, vertical: false }} action={() => app.verify(entry)} /> : null}
            </HStack>
          })}
          {settings.fileAccessEnabled && settings.pending.length > 1
            ? <Button title={t.verify} systemImage="arrow.clockwise" action={() => app.verify()} /> : null}
          <Button title={t.abandonAllPending} systemImage="xmark.circle" role="destructive" action={clearPending} />
        </Section>
      ) : null}
      {updates.length ? (
        <Section header={<Text>{t.updates}</Text>}>
          {updates.map((item) => (
            <MatchedRow key={item.local.name} app={app} match={item} entry={item.entry} title={localName(item.local)}
              subtitle={versionLabel(item.local.version) + " → " + versionLabel(item.entry.version)}
              summary={pickUpdateSummary(item.entry, noise)} permissions={item.entry.permissionsAdded}
              open={() => open({ entry: item.entry, local: item.local })} />
          ))}
        </Section>
      ) : null}
      {weak.length ? (
        <Section header={<Text>{t.needsLink}</Text>} footer={<Text>{t.weakHint}</Text>}>
          {weak.map((item) => (
            <WeakRow key={item.local.name} app={app} match={item} open={open} />
          ))}
        </Section>
      ) : null}
      {current.length ? (
        <Section header={<Text>{t.current}</Text>}>
          {current.map((item) => (
            <MatchedRow key={item.local.name} app={app} match={item} entry={item.entry} title={localName(item.local)}
              subtitle={[versionLabel(item.local.version), statusText(item)].filter(Boolean).join(" · ")}
              open={() => open({ entry: item.entry, local: item.local })} />
          ))}
        </Section>
      ) : null}
      {local.length ? (
        <Section>
          <DisclosureGroup title={t.localOnly}>
            {local.map((item) => <LocalRow key={item.local.name} local={item.local} />)}
          </DisclosureGroup>
        </Section>
      ) : null}
      {settings.fileAccessEnabled && !matches.length && !scanError && !settings.pending.length ? (
        <Section>{scanning ? <LoadingView /> : <Text font="footnote" foregroundStyle="secondaryLabel">{t.noInstalled}</Text>}</Section>
      ) : null}

      <Section header={<Text>{t.history}</Text>}>
        {!history.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.historyEmpty}</Text> : null}
        {history.slice(0, showAll ? history.length : defaultHistoryCount).map((record) => {
          const target = byId.get(record.canonicalId)
          return <HistoryRow key={record.id} record={record} open={target ? () => open({ entry: target }) : undefined} />
        })}
        {history.length > defaultHistoryCount ? <Button title={showAll ? t.showLess : t.historyMore}
          action={() => { HapticFeedback.selection(); animate(() => setShowAll(!showAll)) }} /> : null}
        {history.length ? <Button title={t.clearHistory} systemImage="trash" role="destructive" action={clear} /> : null}
      </Section>
    </List>
  )
}

function WeakRow({ app, match, open }: { app: Hub; match: Extract<Match, { confidence: "weak" }>; open: (destination: Destination) => void }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <VStack alignment="leading" spacing={6} {...springAnimation(expanded)}>
      <RowButton onOpen={() => { HapticFeedback.selection(); animate(() => setExpanded(!expanded)) }}>
        <HStack spacing={10} frame={{ minHeight: 44 }}>
          <IconTile size={34} />
          <Text font="subheadline" fontWeight="semibold">{localName(match.local)}</Text>
          <Spacer />
          <Image systemName={expanded ? "chevron.up" : "chevron.down"} font="caption" foregroundStyle="secondaryLabel" accessibilityHidden />
        </HStack>
      </RowButton>
      {expanded ? match.candidates.map((entry) => (
        <MatchedRow key={entry.canonicalId} app={app} match={match} entry={entry} title={entryName(entry)}
          subtitle={entry.repo ?? authorName(entry)} open={() => open({ entry, local: match.local })} />
      )) : null}
    </VStack>
  )
}

function MatchedRow({ app, match, entry, title, subtitle, summary, permissions, open }: {
  app: Hub; match: Match; entry: Entry; title: string; subtitle: string; summary?: string; permissions?: string[]; open: () => void
}) {
  return (
    <VStack alignment="leading" spacing={6} padding={{ vertical: 3 }}>
      <HStack spacing={8}>
        <RowButton onOpen={open}>
          <HStack spacing={10} accessibilityElement="combine">
            <IconTile entry={entry} size={44} />
            <VStack alignment="leading" spacing={3}>
              <Text font="headline" lineLimit={2}>{title}</Text>
              <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1} monospacedDigit>{subtitle}</Text>
              {summary ? <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={2}>{summary}</Text> : null}
            </VStack>
          </HStack>
        </RowButton>
        <ActionPill app={app} entry={entry} match={match} />
      </HStack>
      {permissions?.length ? <PermissionsWarning permissions={permissions} /> : null}
    </VStack>
  )
}

function HistoryRow({ record, open }: { record: InstallRecord; open?: () => void }) {
  const content = (
    <HStack spacing={10} padding={{ vertical: 3 }} accessibilityElement="combine">
      <IconTile entry={record} size={42} />
      <VStack alignment="leading" spacing={3}>
        <Text font="subheadline" fontWeight="semibold" lineLimit={2}>{entryName(record)}</Text>
        <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{recordSummary(record)}</Text>
        <HStack spacing={4}>
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{formatRelativeDate(record.at, isChinese) + " ·"}</Text>
          <Text font="caption" fontWeight={record.status === "verified" ? "medium" : "regular"}
            foregroundStyle={record.status === "verified" ? VERIFIED_COLOR : "secondaryLabel"} lineLimit={1}>
            {t[record.status]}
          </Text>
        </HStack>
      </VStack>
    </HStack>
  )
  return open ? <RowButton onOpen={open}>{content}</RowButton> : content
}

function LocalRow({ local }: { local: LocalScript }) {
  return (
    <HStack spacing={10} padding={{ vertical: 3 }}
      contextMenu={local.name !== currentHubName() ? { menuItems: (
        <>
          <Button title={t.run} systemImage="play.fill" action={() => runLocal(local)} />
          <Button title={t.edit} systemImage="pencil" action={() => editLocal(local)} />
        </>
      ) } : undefined}>
      <IconTile size={42} />
      <VStack alignment="leading" spacing={3}>
        <Text font="subheadline" fontWeight="semibold" lineLimit={2}>{localName(local)}</Text>
        <Text font="caption" foregroundStyle="secondaryLabel" monospacedDigit>
          {versionLabel(local.version) || (local.versionStatus === "icloudNotDownloaded" ? t.icloudNotDownloaded : t.versionUnknown)}
        </Text>
      </VStack>
    </HStack>
  )
}
