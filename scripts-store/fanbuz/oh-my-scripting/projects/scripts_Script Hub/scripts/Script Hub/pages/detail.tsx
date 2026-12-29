import { Button, EmptyView, HStack, List, Markdown, Menu, NavigationLink, NavigationStack, ScrollView, Section, Text, useEffect, useState, VStack } from "scripting"
import { authorName, installUrl, openExternal, permissionsText, editLocal, runLocal } from "../actions"
import { localized, t } from "../i18n"
import type { Hub } from "../index"
import { HUB_NAME } from "../installed"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import { loadReadme } from "../readme"
import type { Entry, LocalScript } from "../types"
import { CloseButton, entryName, ErrorView, IconTile, LoadingView, localName, matchForEntry, statusText, TrustBadge } from "./components"

export function DetailPage({ app, entry: initial, local: selected }: { app: Hub; entry: Entry; local?: LocalScript }) {
  const [reading, setReading] = useState(false)
  const { settings, snapshots, matches, locals } = app.data.value
  const requested = snapshots[initial.sourceId]?.entries.find((item) => item.canonicalId === initial.canonicalId) ?? initial
  const entry = preferredEntry(requested, snapshots[OFFICIAL_ID]?.entries ?? [])
  const match = matchForEntry(entry, selected ? matches.filter((item) => item.local.name === selected.name) : matches)
  const local = match && "entry" in match ? match.local : undefined
  const weakLocal = match?.confidence === "weak" ? match.local : undefined
  const update = match && "status" in match && match.status === "updateAvailable"
  const favorite = settings.favorites.includes(entry.canonicalId)
  const linked = local && Object.hasOwn(settings.bindings, local.name)
  const pending = settings.pending.some((item) => item.canonicalId === entry.canonicalId)
  const address = installUrl(entry)
  const details = [
    [t.localVersion, local?.version ?? (local ? t.versionUnknown : undefined)],
    [t.remoteVersion, entry.version ?? t.unknown],
    [t.status, match ? statusText(match) : undefined],
    [t.matching, linked ? t.linked : match?.confidence === "strong" || match?.confidence === "exact" ? t[match.confidence] : undefined],
    [t.method, address ? ["release", "package"].includes(entry.installMethod ?? "") || /\.(?:scripting|zip)(?:\?|$)/i.test(address) ? t.releaseMethod : t.sourceMethod : undefined],
  ]
  const changes = [
    [t.permissionsAdded, entry.permissionsAdded],
    [t.permissionsRemoved, entry.permissionsRemoved],
    [t.capabilitiesAdded, entry.capabilitiesAdded],
    [t.capabilitiesRemoved, entry.capabilitiesRemoved],
  ] as const

  return (
    <List
      navigationTitle={entryName(entry)}
      toolbar={{ topBarTrailing: (
        <Menu title={t.details} systemImage="ellipsis.circle">
          <Button title={favorite ? t.unfavorite : t.favorite} systemImage={favorite ? "star.slash" : "star"} action={() => app.favorite(entry)} />
          {address ? <Button title={t.copyLink} systemImage="doc.on.doc" action={() => Pasteboard.setString(address)} /> : null}
        </Menu>
      ) }}
      sheet={{ isPresented: reading, onChanged: setReading, content: reading ? <ReadmeSheet entry={entry} close={() => setReading(false)} /> : <EmptyView /> }}
    >
      <Section>
        <HStack spacing={14}>
          <IconTile entry={entry} size={60} />
          <VStack alignment="leading" spacing={5}>
            <Text font="title2" fontWeight="semibold">{entryName(entry)}</Text>
            <Text foregroundStyle="secondaryLabel">{authorName(entry)}</Text>
            <TrustBadge trust={entry.trust} />
          </VStack>
        </HStack>
        {localized(entry.summary) ? <Text>{localized(entry.summary)}</Text> : null}
        {entry.tags.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{entry.tags.join(" · ")}</Text> : null}
      </Section>

      <Section header={<Text>{t.details}</Text>}>
        {details.map(([label, value]) => value ? (
          <VStack key={label} alignment="leading" spacing={2}>
            <Text font="footnote" foregroundStyle="secondaryLabel">{label}</Text>
            <Text>{value}</Text>
          </VStack>
        ) : null)}
        {entry.repo ? <Button title={entry.repo} systemImage="chevron.left.forwardslash.chevron.right" action={() => openExternal(`https://github.com/${entry.repo}`)} /> : null}
        {entry.author.url ? <Button title={t.author} systemImage="person.crop.circle" action={() => openExternal(entry.author.url!)} /> : null}
        {entry.homepage ? <Button title={t.website} systemImage="globe" action={() => openExternal(entry.homepage!)} /> : null}
        {entry.readmeUrl || (entry.repo && entry.hasReadme !== false)
          ? <Button title={t.readme} systemImage="doc.text" action={() => setReading(true)} /> : null}
      </Section>

      <Section>
        {!local || update ? (
          <Button title={update ? t.update : t.install} systemImage="square.and.arrow.down" disabled={!address} action={() => app.install(requested, match)} />
        ) : null}
        {(!local || update) && !address ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.noInstallAddress}</Text> : null}
        {local && local.name !== HUB_NAME ? (
          <>
            <Button title={t.run} systemImage="play.fill" action={() => runLocal(local)} />
            <Button title={t.edit} systemImage="pencil" action={() => editLocal(local)} />
          </>
        ) : null}
        {pending ? (
          <>
            <Text font="footnote" foregroundStyle="secondaryLabel">{`${t.pending} · ${t.pendingHint}`}</Text>
            <Button title={t.verify} systemImage="arrow.clockwise" action={() => app.verify(entry)} />
          </>
        ) : null}
        {local && linked ? <Button title={t.unlink} role="destructive" systemImage="link.badge.minus" action={() => app.unbind(local)} /> : null}
        {!local && weakLocal ? <Button title={t.link} systemImage="link" action={() => app.bind(entry, weakLocal)} /> : null}
        {!local && !weakLocal && locals.length ? (
          <NavigationLink destination={<ChooseLocal app={app} entry={entry} />}><Text>{t.link}</Text></NavigationLink>
        ) : null}
        {weakLocal ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.weakHint}</Text> : null}
      </Section>

      <Section header={<Text>{t.permissions}</Text>}>
        <Text foregroundStyle="secondaryLabel">{permissionsText(entry)}</Text>
      </Section>
      {entry.previousVersion || changes.some(([, values]) => values.length) ? (
        <Section header={<Text>{t.changes}</Text>}>
          {entry.previousVersion && entry.version ? <Text>{`${entry.previousVersion} → ${entry.version}`}</Text> : null}
          {changes.map(([label, values], index) => values.length
            ? <Text key={label} fontWeight={index === 0 ? "semibold" : "regular"}>{`${label} · ${values.join(", ")}`}</Text> : null)}
        </Section>
      ) : null}
    </List>
  )
}

function ChooseLocal({ app, entry }: { app: Hub; entry: Entry }) {
  return (
    <List navigationTitle={t.selectLocal}>
      {app.data.value.locals.map((local) => <Button key={local.name} title={localName(local)} action={() => app.bind(entry, local)} />)}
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
