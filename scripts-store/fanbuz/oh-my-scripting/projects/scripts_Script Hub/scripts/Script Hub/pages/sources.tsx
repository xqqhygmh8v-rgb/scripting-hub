import { Button, EmptyView, HStack, Script, List, Menu, NavigationStack, Section, Spacer, Text, TextField, useRef, useState, VStack } from "scripting"
import { openExternal } from "../actions"
import { locale, t } from "../i18n"
import { useChannel } from "../hub"
import type { Hub } from "../hub"
import { OFFICIAL_ID, parseSource } from "../registry"
import { HttpError } from "../safe"
import type { Snapshot, Source } from "../types"
import { CloseButton, DestinationHost, entryName, RowButton, useDestinationController, useHubToast, WarningRow } from "./components"
import type { ActiveTab } from "./components"
import { CatalogPage } from "./catalog"

const PROJECT = "https://github.com/fanbuz/oh-my-scripting"
const sourceName = (source: Source) => source.kind === "registry" ? source.url : source.ref === "HEAD" ? source.repo : `${source.repo} · ${source.ref}`

export function SourcesPage({ app, activeTab, isVisible }: { app: Hub; activeTab?: ActiveTab; isVisible?: () => boolean }) {
  const [adding, setAdding] = useState(false)
  const [addSession, setAddSession] = useState(0)
  const nav = useDestinationController<Source>()
  const { toast } = useHubToast(app, () => (isVisible ? !isVisible() : false) || nav.isPresented() || (!!activeTab && activeTab.tab.value !== activeTab.value))
  const { sources, snapshots, refreshing, errors, cacheError, scanError, verificationError } = useChannel(app.channels.sources)

  async function clear() {
    if (await Dialog.confirm({ title: t.clearCache, message: t.clearCacheMessage, cancelLabel: t.cancel, confirmLabel: t.clearCache })) app.clear()
  }

  const list = (
    <List listStyle="insetGroup" listSectionSpacing="compact"
      navigationTitle={t.settings}
      navigationBarTitleDisplayMode={app.close ? "automatic" : "inline"}
      toast={toast}
      toolbar={app.close ? { cancellationAction: <CloseButton action={app.close} /> } : undefined}
      sheet={{
        isPresented: adding, onChanged: setAdding,
        content: addSession ? <AddSource key={addSession} app={app} close={() => setAdding(false)} /> : <EmptyView />,
      }}
    >
      <Section header={<Text>{t.officialRegistry}</Text>}>
        {sourceSummary(snapshots[OFFICIAL_ID], errors[OFFICIAL_ID])}
        <Button title={refreshing.includes(OFFICIAL_ID) ? t.refreshing : t.refresh} systemImage="arrow.clockwise"
          disabled={refreshing.includes(OFFICIAL_ID)} action={() => app.refresh(OFFICIAL_ID)} />
      </Section>

      <Section header={<Text>{t.customSources}</Text>}>
        {sources.map((source) => (
          <HStack key={source.id} spacing={8} trailingSwipeActions={{ allowsFullSwipe: false, actions: [
            <Button title={t.remove} role="destructive" action={() => app.removeSource(source)} />,
          ] }}>
            <RowButton onOpen={() => nav.push(source)}>
              {sourceSummary(snapshots[source.id], errors[source.id], sourceName(source))}
            </RowButton>
            <Menu title={t.refresh} systemImage="ellipsis.circle">
              <Button title={t.viewSource} systemImage="list.bullet" action={() => nav.push(source)} />
              <Button title={refreshing.includes(source.id) ? t.refreshing : t.refresh} systemImage="arrow.clockwise"
                disabled={refreshing.includes(source.id)} action={() => app.refresh(source.id)} />
              {source.kind === "github" ? <Button title={t.pullRepository} systemImage="arrow.down.to.line"
                disabled={refreshing.includes(source.id)} action={() => app.refresh(source.id, true)} /> : null}
            </Menu>
          </HStack>
        ))}
        <Button title={t.addSource} systemImage="plus" action={() => {
          setAddSession((session) => session + 1)
          setAdding(true)
        }} />
      </Section>

      <Section header={<Text>{t.dataAbout}</Text>} footer={<Text>{`${t.permissionNote}\n\n${t.importConfirmationNote}`}</Text>}>
        {cacheError ? <WarningRow text={cacheError} /> : null}
        {scanError ? <WarningRow text={t.scanFailed} /> : null}
        {verificationError ? <WarningRow text={verificationError} /> : null}
        <HStack spacing={16}>
          <Text lineLimit={1} fixedSize={{ horizontal: true, vertical: false }} layoutPriority={1}>{t.version}</Text>
          <Spacer />
          <Text foregroundStyle="secondaryLabel" monospacedDigit>{Script.metadata.version}</Text>
        </HStack>
        <Button title={t.clearCache} role="destructive" systemImage="trash" disabled={!!refreshing.length} action={clear} />
        <Button title={t.project} systemImage="arrow.up.right.square" action={() => openExternal(PROJECT)} />
      </Section>
    </List>
  )

  return (
    <DestinationHost controller={nav} render={(page, visible) => <CatalogPage key={page.id} app={app} source={page.target} activeTab={activeTab} isVisible={visible} />}>
      {list}
    </DestinationHost>
  )
}

function sourceSummary(data?: Snapshot, error?: string, title?: string) {
  const date = data ? new Date(data.refreshedAt).toLocaleString(locale) : t.never
  return (
    <VStack alignment="leading" spacing={4}>
      {title ? <Text lineLimit={2}>{title}</Text> : null}
      <Text font="footnote" foregroundStyle="secondaryLabel">{`${t.sourceScripts(data?.entries.length ?? 0)} · ${t.lastRefreshed} ${date}`}</Text>
      {error ? <Text font="caption" foregroundStyle="secondaryLabel">{data ? `${error} ${t.cached}` : error}</Text> : null}
      {data?.notice ? <Text font="caption" foregroundStyle="secondaryLabel">{t[data.notice]}</Text> : null}
      {data?.fromOfficial ? <Text font="caption" foregroundStyle="secondaryLabel">{t.indexedSourceHint}</Text> : null}
    </VStack>
  )
}

function AddSource({ app, close }: { app: Hub; close: () => void }) {
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [sample, setSample] = useState<Snapshot>()
  const request = useRef(0)
  const source = parseSource(input)
  const added = source && app.channels.sources.value.sources.some((item) => item.id === source.id)

  function change(value: string) {
    request.current++
    setInput(value)
    setBusy(false)
    setError("")
    setSample(undefined)
  }

  async function preview() {
    if (!source || added || busy) return
    const attempt = ++request.current
    setBusy(true)
    setSample(undefined)
    setError("")
    try {
      const tested = await app.preview(source)
      if (request.current === attempt) setSample(tested)
    } catch (err) {
      if (request.current === attempt) setError(err instanceof HttpError ? `${t.previewFailed} · ${err.message}` : t.previewFailed)
    } finally {
      if (request.current === attempt) setBusy(false)
    }
  }

  return (
    <NavigationStack>
      <List navigationTitle={t.addSource} toolbar={{
        cancellationAction: <CloseButton action={close} />,
        confirmationAction: <Button title={t.saveSource} disabled={!source || added || !sample}
          action={() => { if (source && sample && app.addSource(source, sample)) close() }} />,
      }}>
        <Section footer={<Text>{added ? t.sourceExists : input.trim() && !source ? t.invalidSource : t.previewHint}</Text>}>
          <TextField title={t.sourceInput} prompt="owner/repo" value={input} onChanged={change} textInputAutocapitalization="never" />
          <Button title={busy ? t.refreshing : t.preview} systemImage="magnifyingglass" disabled={!source || added || busy} action={preview} />
        </Section>
        {error ? <Section><Text>{error}</Text></Section> : null}
        {sample ? (
          <Section header={<Text>{t.sourceScripts(sample.entries.length)}</Text>} footer={sample.notice ? <Text>{t[sample.notice]}</Text> : undefined}>
            {sample.entries.slice(0, 12).map((entry) => <Text key={entry.canonicalId}>{entryName(entry)}</Text>)}
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}
