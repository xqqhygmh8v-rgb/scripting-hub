import { Button, DisclosureGroup, HStack, Image, List, Section, Spacer, Text, useMemo, useState, VStack, ZStack } from "scripting"
import { authorName, runLocal } from "../actions"
import { isChinese, t } from "../i18n"
import { useChannel, useSelector } from "../hub"
import type { Hub } from "../hub"
import { currentHubName } from "../installed"
import { dismissNotice, unfinishedNotices } from "../installer"
import type { Entry, InstallRecord, LocalScript, Match } from "../types"
import { ActionPill, CloseButton, DestinationHost, entryName, IconTile, LoadingView, localName, RowButton, statusText, uninstallButton, UninstallHud, useDestinationController, useHubToast, WarningRow } from "./components"
import type { ActiveTab } from "./components"
import { DetailPage, PermissionsWarning, recordSummary } from "./detail"
import { formatRelativeDate, pickUpdateSummary, VERIFIED_COLOR, versionLabel } from "./theme"

type RemoteMatch = Extract<Match, { entry: Entry }>
type Destination = { entry: Entry; local?: LocalScript }
const byName = (a: Match, b: Match) => localName(a.local).localeCompare(localName(b.local))
const defaultHistoryCount = 8

export function InstalledPage({ app, activeTab, isVisible }: { app: Hub; activeTab?: ActiveTab; isVisible?: () => boolean }) {
  const nav = useDestinationController<Destination>()
  const { toast } = useHubToast(app, () => (isVisible ? !isVisible() : false) || nav.isPresented() || (!!activeTab && activeTab.tab.value !== activeTab.value))
  const [showAll, setShowAll] = useState(false)
  const [dismissed, setDismissed] = useState("")

  const { matches, fileAccessEnabled } = useChannel(app.channels.installed)
  const history = useChannel(app.channels.history)
  const { byId, commitNoise } = useSelector(
    app.channels.catalog,
    (catalog) => ({ byId: catalog.byId, commitNoise: catalog.commitNoise }),
    (a, b) => a.byId === b.byId && a.commitNoise === b.commitNoise,
  )
  const { access, scanning, scanError, verificationError } = useSelector(
    app.channels.sources,
    (slice) => ({
      access: slice.access,
      scanning: slice.scanning,
      scanError: slice.scanError,
      verificationError: slice.verificationError,
    }),
    (a, b) => a.access === b.access && a.scanning === b.scanning && a.scanError === b.scanError && a.verificationError === b.verificationError,
  )
  // Only re-render during installs if there are actually unfinished update notices to hide.
  const isInstalling = useSelector(
    app.channels.installing,
    (progress) => !!progress && unfinishedNotices().length > 0,
  )

  const notices = useMemo(() => fileAccessEnabled && !isInstalling ? unfinishedNotices() : [],
    [fileAccessEnabled, isInstalling, history, scanning, dismissed])

  const { updates, current, weak, local } = useMemo(() => {
    const sorted = [...matches].sort(byName)
    const matched = sorted.filter((item): item is RemoteMatch => "entry" in item)
    return {
      updates: matched.filter((item) => item.status === "updateAvailable"),
      current: matched.filter((item) => item.status !== "updateAvailable"),
      weak: sorted.filter((item) => item.confidence === "weak"),
      local: sorted.filter((item) => item.confidence === "none"),
    }
  }, [matches])

  const open = (destination: Destination) => nav.push(destination)

  async function clear() {
    if (await Dialog.confirm({ title: t.clearHistory, message: t.clearHistoryMessage, cancelLabel: t.cancel, confirmLabel: t.clearHistory })) {
      app.clearHistory()
      setShowAll(false)
    }
  }

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <DestinationHost controller={nav} render={(page, visible) => (
        <DetailPage key={page.id} app={app} entry={page.target.entry} local={page.target.local} activeTab={activeTab} isVisible={visible} />
      )}>
        <List listStyle="insetGroup" listSectionSpacing="compact"
          navigationTitle={app.close && updates.length ? t.installedCount(updates.length) : t.installed}
          navigationBarTitleDisplayMode={app.close ? "automatic" : "inline"}
          refreshable={fileAccessEnabled ? app.scan : undefined}
          toast={toast}
          toolbar={app.close ? { cancellationAction: <CloseButton action={app.close} /> } : undefined}>
          {!fileAccessEnabled ? (
            <Section header={<Text>{t.accessTitle}</Text>}>
              <Text>{t.accessHint}</Text>
              {access === "denied" ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.accessDenied}</Text> : null}
              <Button title={access === "denied" ? t.recheckAccess : t.enable} systemImage="folder.badge.plus" action={() => app.enable()} />
            </Section>
          ) : null}
          {scanError ? <Section><Text>{t.scanFailed}</Text><Button title={t.retry} action={app.scan} /></Section> : null}
          {verificationError ? <Section><WarningRow text={verificationError} /></Section> : null}
          {notices.map(({ backup, message }) => (
            <Section key={backup}>
              <WarningRow text={message} />
              <Button title={t.dismissNotice} action={() => {
                if (dismissNotice(backup)) setDismissed(backup)
                else void Dialog.alert({ message: t.settingsError, buttonLabel: t.ok })
              }} />
            </Section>
          ))}
          {updates.length ? (
            <Section header={<Text>{t.updates}</Text>}>
              {updates.map((item) => (
                <MatchedRow key={item.local.name} app={app} match={item} entry={item.entry} title={localName(item.local)}
                  subtitle={versionLabel(item.local.version) + " → " + versionLabel(item.entry.version)}
                  summary={pickUpdateSummary(item.entry, commitNoise)} permissions={item.entry.permissionsAdded}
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
                {local.map((item) => <LocalRow key={item.local.name} app={app} local={item.local} />)}
              </DisclosureGroup>
            </Section>
          ) : null}
          {fileAccessEnabled && !matches.length && !scanError ? (
            <Section>{scanning ? <LoadingView message={t.checkingLocal} /> : <Text font="footnote" foregroundStyle="secondaryLabel">{t.noInstalled}</Text>}</Section>
          ) : null}

          <Section header={<Text>{t.history}</Text>}>
            {!history.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.historyEmpty}</Text> : null}
            {history.slice(0, showAll ? history.length : defaultHistoryCount).map((record) => {
              const target = byId.get(record.canonicalId)
              return <HistoryRow key={record.id} record={record} open={target ? () => open({ entry: target }) : undefined} />
            })}
            {history.length > defaultHistoryCount ? <Button title={showAll ? t.showLess : t.historyMore}
              action={() => { HapticFeedback.selection(); setShowAll(!showAll) }} /> : null}
            {history.length ? <Button title={t.clearHistory} systemImage="trash" role="destructive" action={clear} /> : null}
          </Section>
        </List>
      </DestinationHost>
      <UninstallHud app={app} />
    </ZStack>
  )
}

function WeakRow({ app, match, open }: { app: Hub; match: Extract<Match, { confidence: "weak" }>; open: (destination: Destination) => void }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <VStack alignment="leading" spacing={6} contextMenu={localMenu(app, match.local)}>
      <RowButton onOpen={() => { HapticFeedback.selection(); setExpanded(!expanded) }}>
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
  const uninstall = "entry" in match ? uninstallButton(app, match.local) : null
  return (
    <VStack alignment="leading" spacing={6} padding={{ vertical: 3 }}
      contextMenu={uninstall ? { menuItems: uninstall } : undefined}>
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

function localMenu(app: Hub, local: LocalScript) {
  if (local.name === currentHubName()) return
  return { menuItems: (
    <>
      <Button title={t.run} systemImage="play.fill" action={() => runLocal(local)} />
      {uninstallButton(app, local)}
    </>
  ) }
}

function LocalRow({ app, local }: { app: Hub; local: LocalScript }) {
  return (
    <HStack spacing={10} padding={{ vertical: 3 }}
      contextMenu={localMenu(app, local)}>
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
