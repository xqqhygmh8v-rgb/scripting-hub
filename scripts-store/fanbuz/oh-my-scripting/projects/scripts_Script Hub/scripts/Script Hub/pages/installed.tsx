import { Button, DisclosureGroup, HStack, List, NavigationLink, Section, Spacer, Text, VStack } from "scripting"
import { editLocal, runLocal } from "../actions"
import { t } from "../i18n"
import type { Hub } from "../index"
import { HUB_NAME } from "../installed"
import type { LocalScript, Match } from "../types"
import { CloseButton, EmptyView, entryName, LoadingView, localName, StatusBadge } from "./components"
import { DetailPage } from "./detail"

type RemoteMatch = Extract<Match, { entry: unknown }>
const byName = (a: Match, b: Match) => localName(a.local).localeCompare(localName(b.local))

export function InstalledPage({ app }: { app: Hub }) {
  const { settings, matches, scanning, scanError } = app.data.value
  const sorted = [...matches].sort(byName)
  const matched = sorted.filter((item): item is RemoteMatch => "entry" in item)
  const updates = matched.filter((item) => item.status === "updateAvailable")
  const current = matched.filter((item) => item.status !== "updateAvailable")
  const weak = sorted.filter((item) => item.confidence === "weak")
  const local = sorted.filter((item) => item.confidence === "none")

  return (
    <List
      navigationTitle={updates.length ? t.installedCount(updates.length) : t.installed}
      refreshable={settings.fileAccessEnabled ? app.scan : undefined}
      toolbar={{ cancellationAction: <CloseButton action={app.close} /> }}
      overlay={settings.fileAccessEnabled && !matches.length && !scanError && !settings.pending.length
        ? scanning ? <LoadingView /> : <EmptyView title={t.noInstalled} /> : undefined}
    >
      {!settings.fileAccessEnabled ? (
        <Section header={<Text>{t.accessTitle}</Text>}>
          <Text>{t.accessHint}</Text>
          {settings.access === "denied" ? <Text font="footnote" foregroundStyle="secondaryLabel">{t.accessDenied}</Text> : null}
          <Button title={t.enable} systemImage="folder.badge.plus" action={app.enable} />
        </Section>
      ) : null}
      {scanError ? <Section><Text>{t.scanFailed}</Text><Button title={t.retry} action={app.scan} /></Section> : null}
      {settings.fileAccessEnabled && settings.pending.length ? (
        <Section footer={<Text>{t.pendingHint}</Text>}>
          <Button title={t.verify} systemImage="arrow.clockwise" action={() => app.verify()} />
        </Section>
      ) : null}
      {updates.length ? (
        <Section header={<Text>{t.updates}</Text>}>
          {updates.map((item) => (
            <HStack key={item.local.name} spacing={9}>
              <NavigationLink destination={<DetailPage app={app} entry={item.entry} local={item.local} />}>
                <Text lineLimit={1}>{localName(item.local)}</Text>
              </NavigationLink>
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel" monospacedDigit lineLimit={1}>
                {`${item.local.version} → ${item.entry.version}`}
              </Text>
              <Button title={t.update} buttonStyle="borderless" action={() => app.install(item.entry, item)} />
            </HStack>
          ))}
        </Section>
      ) : null}
      {weak.length ? (
        <Section header={<Text>{t.needsLink}</Text>} footer={<Text>{t.weakHint}</Text>}>
          {weak.map((item) => (
            <DisclosureGroup key={item.local.name} title={localName(item.local)}>
              {item.candidates.map((candidate) => (
                <NavigationLink key={candidate.canonicalId} destination={<DetailPage app={app} entry={candidate} local={item.local} />}>
                  <VStack alignment="leading" spacing={3}>
                    <Text>{entryName(candidate)}</Text>
                    <Text font="footnote" foregroundStyle="secondaryLabel">{candidate.repo ?? candidate.author.name ?? candidate.author.github ?? t.unknownAuthor}</Text>
                  </VStack>
                </NavigationLink>
              ))}
            </DisclosureGroup>
          ))}
        </Section>
      ) : null}
      {current.length ? (
        <Section header={<Text>{t.current}</Text>}>
          {current.map((item) => (
            <NavigationLink key={item.local.name} destination={<DetailPage app={app} entry={item.entry} local={item.local} />}>
              <HStack>
                <Text lineLimit={1}>{localName(item.local)}</Text>
                <Spacer />
                <StatusBadge match={item} />
              </HStack>
            </NavigationLink>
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
    </List>
  )
}

function LocalRow({ local }: { local: LocalScript }) {
  return (
    <HStack
      contextMenu={local.name !== HUB_NAME ? { menuItems: (
        <>
          <Button title={t.run} systemImage="play.fill" action={() => runLocal(local)} />
          <Button title={t.edit} systemImage="pencil" action={() => editLocal(local)} />
        </>
      ) } : undefined}
    >
      <Text>{localName(local)}</Text>
      <Spacer />
      <Text font="caption" foregroundStyle="secondaryLabel" monospacedDigit>
        {local.version ?? (local.versionStatus === "icloudNotDownloaded" ? t.icloudNotDownloaded : t.versionUnknown)}
      </Text>
    </HStack>
  )
}
