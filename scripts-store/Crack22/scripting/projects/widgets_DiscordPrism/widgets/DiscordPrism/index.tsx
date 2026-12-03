import { VStack, HStack, Text, Image, Spacer, Button, TextField, Toggle, ScrollView, NavigationStack, Navigation, Script, Widget, Dialog, Circle, Rectangle, useState } from 'scripting'
import { Config, Connection, Model, Snapshot, SafeError, safeMessage, validClientId, visibleConnections, service, connectionAge, connectionKey, clock } from './core'
import { LangPref, LANG_OPTIONS, resolveLang, setLang, t } from './i18n'
import { client, config, saveConfig, login, logout, cachedAvatar, updateAvatar, callbackURL, DEMO, enrichConnectionAges, loadIcons } from './native'
import { PrismCard, BrandIcon } from './views'

const BG = '#0A0B0F', CARD = '#14151C', TEXT = '#F3F1F7', SUB = '#918E9F', FAINT = '#7C7988', ACCENT = '#C0B2FF'
type Family = 'systemSmall' | 'systemMedium' | 'systemLarge'
const FAMILIES: Family[] = ['systemSmall','systemMedium','systemLarge']
function familyLabel(value: Family): string {
  return value === 'systemSmall' ? t('sizeSmall') : value === 'systemMedium' ? t('sizeMedium') : t('sizeLarge')
}

function filtered(snapshot: Snapshot | null, c: Config): Snapshot | null {
  return snapshot ? {...snapshot, connections:visibleConnections(snapshot.connections, c.showPrivate)} : null
}
function localModel(c: Config): Model {
  const api = client(c), session = api.session()
  const signedIn = !!session && session.clientId === c.clientId
  return {signedIn, snapshot:signedIn ? api.cache() : null, notice:''}
}
function persistConfig(c: Config) {
  saveConfig(c)
  const stored = config()
  const sameSelected = JSON.stringify(stored.selected ?? null) === JSON.stringify(c.selected ?? null)
  if (stored.clientId !== c.clientId || stored.showPrivate !== c.showPrivate || (stored.lang || 'auto') !== (c.lang || 'auto') || !sameSelected) throw new SafeError('storage')
}
function TextButton({title, onPress, primary=false, muted=false, disabled=false}:{
  title:string; onPress:()=>void; primary?:boolean; muted?:boolean; disabled?:boolean
}) {
  return <Button buttonStyle="plain" disabled={disabled} action={onPress}>
    <Text font={12} fontWeight={primary?'semibold':'medium'} foregroundStyle={disabled?FAINT:primary?ACCENT:muted?SUB:TEXT}
      padding={{vertical:8,horizontal:12}}
      background={primary?'rgba(192,178,255,0.12)':'rgba(255,255,255,0.045)'}
      clipShape={{type:'rect',cornerRadius:9,style:'continuous'}}>{title}</Text>
  </Button>
}
function Rule() { return <Rectangle fill="rgba(255,255,255,0.065)" frame={{height:0.5}}/> }
function SectionTitle({title, trailing}:{title:string; trailing?:string}) {
  return <HStack padding={{top:22,bottom:6}}>
    <Text font={12} fontWeight="semibold" foregroundStyle={TEXT} kerning={0.3}>{title}</Text>
    <Spacer/>
    {trailing ? <Text font={10} foregroundStyle={FAINT}>{trailing}</Text> : null}
  </HStack>
}

function SettingsView({initial, signedIn, onDone}:{initial:Config; signedIn:boolean; onDone:(c:Config, m?:Model)=>void}) {
  const dismiss = Navigation.useDismiss()
  const [id, setId] = useState(initial.clientId)
  const [showPrivate, setShowPrivate] = useState(initial.showPrivate)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const redirect = callbackURL()

  async function run(label: string, action: () => Promise<void>) {
    if (busy) return
    setBusy(label); setError(''); setInfo('')
    try { await action() }
    catch (e) { setError(safeMessage(e)) }
    finally { setBusy('') }
  }
  function save(authorize: boolean) {
    void run(authorize ? t('waitingAuth') : t('saving'), async () => {
      const next = {...initial, clientId:id.trim(), showPrivate}
      if (!validClientId(next.clientId)) throw new SafeError('config')
      const session = client(initial).session()
      if (session && next.clientId !== session.clientId) {
        setError(t('errorModifyId'))
        return
      }
      if (authorize) {
        try {
          const m = await login(next)
          onDone(config(), m)
          dismiss()
        } catch (e) {
          // login() clears the old session first; keep the parent in sync if authorization is cancelled.
          onDone(config())
          throw e
        }
      } else {
        persistConfig(next)
        if (!next.showPrivate) client(next).trimPrivate()
        onDone(next)
        dismiss()
      }
    })
  }

  return <NavigationStack preferredColorScheme="dark">
    <ScrollView background={BG} scrollDismissesKeyboard="interactively">
      <VStack alignment="leading" spacing={0} padding={20} foregroundStyle={TEXT}>
        <HStack alignment="top">
          <VStack alignment="leading" spacing={5}>
            <Text font={9} kerning={2.2} foregroundStyle={FAINT}>DISCORD</Text>
            <Text font={27} fontWeight="semibold">{t('settingsTitle')}</Text>
          </VStack>
          <Spacer/>
          <TextButton title={t('close')} muted disabled={!!busy} onPress={() => { if (!busy) dismiss() }}/>
        </HStack>
        <Text font={11.5} foregroundStyle={SUB} padding={{top:8}}>{t('settingsIntro')}</Text>

        <SectionTitle title={t('appSection')}/>
        <TextField title={t('applicationId')} value={id} onChanged={setId} prompt={t('applicationIdHint')} keyboardType="numberPad" disabled={!!busy || signedIn}/>
        {signedIn ? <Text font={9.5} foregroundStyle={FAINT} padding={{top:6}}>{t('appIdLocked')}</Text> : null}
        <HStack padding={{top:10}}>
          <TextButton title={t('openPortal')} disabled={!!busy} onPress={() => { void run(t('opening'), async () => {
            const opened = await Safari.openURL('https://discord.com/developers/applications')
            if (!opened) { setError(t('errorOpenBrowser')); return }
            setInfo(t('portalInfo'))
          }) }}/>
        </HStack>

        <SectionTitle title={t('callbackSection')}/>
        <HStack spacing={8} padding={11} background={CARD} clipShape={{type:'rect',cornerRadius:10,style:'continuous'}}>
          <Text font={10} fontDesign="monospaced" foregroundStyle={SUB} frame={{maxWidth:'infinity'}}>{redirect}</Text>
          <TextButton title={t('copy')} disabled={!!busy} onPress={() => { void run(t('copying'), async () => {
            await Pasteboard.setString(redirect); setInfo(t('callbackCopied'))
          }) }}/>
        </HStack>
        <Text font={9} foregroundStyle={FAINT} padding={{top:8}}>{t('callbackHint')}</Text>

        <SectionTitle title={t('privacySection')}/>
        <Toggle title={t('showPrivate')} value={showPrivate} onChanged={setShowPrivate} disabled={!!busy}/>
        <Text font={9} foregroundStyle={FAINT} padding={{top:6}}>{t('privateHint')}</Text>

        <HStack spacing={8} padding={{top:22}}>
          <TextButton title={t('save')} disabled={!!busy} onPress={() => save(false)}/>
          <TextButton title={t('saveAuthorize')} primary disabled={!!busy} onPress={() => save(true)}/>
          {signedIn ? <TextButton title={t('reauthorize')} muted disabled={!!busy} onPress={() => save(true)}/> : null}
        </HStack>
        {busy ? <Text font={10} foregroundStyle={ACCENT} padding={{top:10}}>{busy}</Text> : null}
        {error ? <Text font={10} foregroundStyle="#E7A7A7" padding={{top:10}}>{error}</Text> : null}
        {info ? <Text font={10} foregroundStyle={SUB} padding={{top:10}}>{info}</Text> : null}
        <Text font={9} foregroundStyle={FAINT} padding={{top:24}}>{t('readonlyFooter')}</Text>
      </VStack>
    </ScrollView>
  </NavigationStack>
}

function ConnectionListRow({connection, icons, selected, onToggle}:{
  connection:Connection; icons:Record<string,UIImage>; selected:boolean; onToggle:()=>void
}) {
  const [platform,symbol,tint] = service(connection.type)
  const age = connectionAge(connection)
  return <HStack spacing={11} padding={{vertical:11,horizontal:13}}>
    <BrandIcon type={connection.type} icons={icons} size={18} symbol={symbol} tint={tint}/>
    <VStack alignment="leading" spacing={3}>
      <HStack spacing={5}>
        <Text font={9.5} foregroundStyle={SUB}>{platform}</Text>
        {connection.visibility !== 1 ? <Image systemName="lock.fill" font={7} foregroundStyle={FAINT}/> : null}
      </HStack>
      <Text font={14.5} foregroundStyle={TEXT} lineLimit={1} minScaleFactor={0.8} multilineTextAlignment="leading">{connection.name}</Text>
    </VStack>
    <Spacer minLength={6}/>
    <VStack alignment="trailing" spacing={2}>
      <Text font={10} foregroundStyle={age?ACCENT:FAINT} lineLimit={1}>{age || t('notPublic')}</Text>
      <Text font={8} foregroundStyle={FAINT}>{connection.verified ? t('verified') : t('unverified')}</Text>
    </VStack>
    <Button buttonStyle="plain" action={onToggle}>
      <Image systemName={selected?'checkmark.circle.fill':'circle'} font={19} foregroundStyle={selected?ACCENT:FAINT}/>
    </Button>
  </HStack>
}

function App({initial}:{initial:Config}) {
  const dismiss = Navigation.useDismiss()
  const [c, setC] = useState(initial)
  const [model, setModel] = useState<Model>({signedIn:false, snapshot:null, notice:''})
  const [image, setImage] = useState<UIImage | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [family, setFamily] = useState<Family>('systemLarge')
  const [gate] = useState({locked:false, started:false, c:initial, settingsOpen:false})
  const icons = loadIcons()

  function publish(m: Model, current: Config) {
    const next = {...m, snapshot:m.signedIn ? filtered(m.snapshot, current) : null}
    setModel(next)
    setImage(cachedAvatar(next.snapshot))
  }
  function recover() {
    const stored = config()
    gate.c = stored
    setC(stored)
    publish(localModel(stored), stored)
  }
  async function run(label: string, action: () => Promise<void>) {
    if (gate.locked) return
    gate.locked = true
    setBusy(label); setError(''); setInfo('')
    try { await action() }
    catch (e) {
      try { recover() } catch { setModel({signedIn:false, snapshot:null, notice:''}); setImage(null) }
      setError(safeMessage(e))
    } finally { gate.locked = false; setBusy('') }
  }
  async function refresh(current: Config, force: boolean) {
    const m = await client(current).load(true, force)
    publish(m, current)
    await enrichConnectionAges(m.snapshot)
    publish(m, current)
    await updateAvatar(m.snapshot)
    setImage(cachedAvatar(m.snapshot))
    Widget.reloadAll()
  }
  function start() {
    if (gate.started) return
    gate.started = true
    void run(t('loadingProfile'), async () => {
      recover()
      if (!gate.c.showPrivate) client(gate.c).trimPrivate()
      await refresh(gate.c, false)
    })
  }
  function openSettings() {
    if (gate.locked || gate.settingsOpen) return
    gate.settingsOpen = true
    void Navigation.present({element:<SettingsView initial={c} signedIn={model.signedIn} onDone={(cfg, m) => {
      gate.c = cfg; setC(cfg)
      if (m) publish(m, cfg)
      else publish(localModel(cfg), cfg)
      Widget.reloadAll()
    }}/>}).catch(() => {}).finally(() => { gate.settingsOpen = false })
  }
  function quickLogin() {
    if (!validClientId(c.clientId)) { openSettings(); return }
    void run(t('waitingAuth'), async () => {
      const m = await login(gate.c)
      gate.c = config(); setC(gate.c)
      publish(m, gate.c)
      Widget.reloadAll()
    })
  }
  function signOut() {
    void run(t('waitingExitConfirm'), async () => {
      const confirmed = await Dialog.confirm({title:t('signOutConfirmTitle'), message:t('signOutConfirmMessage'), confirmLabel:t('signOutConfirm'), cancelLabel:t('cancel')})
      if (!confirmed) return
      setBusy(t('signingOut'))
      await logout()
      publish(localModel(gate.c), gate.c)
      setInfo(t('signedOut'))
    })
  }
  function toggleSelected(connection: Connection) {
    if (gate.locked) return
    const all = filtered(model.snapshot, c)?.connections || []
    const keys = all.map(connectionKey)
    const current = c.selected == null ? keys : c.selected.filter(k => keys.includes(k))
    const k = connectionKey(connection)
    const next = current.includes(k) ? current.filter(x => x !== k) : [...current, k]
    const cfg = {...c, selected: next.length === keys.length ? null : next}
    persistConfig(cfg)
    gate.c = cfg; setC(cfg)
    Widget.reloadAll()
  }
  function changeLanguage(value: LangPref) {
    if (gate.locked) return
    const cfg = {...c, lang:value}
    try { persistConfig(cfg) } catch (e) { setError(safeMessage(e)); return }
    gate.c = cfg; setC(cfg)
    setLang(resolveLang(value))
    Widget.reloadAll()
  }
  function selectAll(value: boolean) {
    if (gate.locked) return
    const cfg = {...c, selected: value ? null : []}
    persistConfig(cfg)
    gate.c = cfg; setC(cfg)
    Widget.reloadAll()
  }

  const demo = !model.signedIn
  const snapshot = demo ? DEMO : filtered(model.snapshot, c)
  const connections = snapshot?.connections || []
  const selectedCount = c.selected == null ? connections.length : connections.filter(x => c.selected!.includes(connectionKey(x))).length
  const height = family === 'systemLarge' ? 360 : family === 'systemSmall' ? 180 : 190
  const status = demo ? t('statusDemo') : model.signedIn ? t('statusConnected') : t('statusSignedOut')
  return <NavigationStack preferredColorScheme="dark">
    <ScrollView background={BG} scrollDismissesKeyboard="interactively" onAppear={start}>
      <VStack alignment="leading" spacing={0} padding={20} foregroundStyle={TEXT}>
        <HStack alignment="top">
          <VStack alignment="leading" spacing={5}>
            <Text font={9} kerning={2.2} foregroundStyle={FAINT}>DISCORD</Text>
            <Text font={28} fontWeight="semibold">{t('appTitle')}</Text>
            <Text font={11.5} foregroundStyle={SUB}>{t('appSubtitle')}</Text>
          </VStack>
          <Spacer/>
          <TextButton title={t('close')} muted disabled={!!busy} onPress={() => { if (!gate.locked) dismiss() }}/>
        </HStack>

        <HStack spacing={5} padding={{top:10}}>
          <Image systemName="globe" font={10} foregroundStyle={FAINT}/>
          <Text font={9} foregroundStyle={FAINT}>{t('language')}</Text>
          {LANG_OPTIONS.map(({value, labelKey}) => {
            const active = (c.lang || 'auto') === value
            return <Button key={value} buttonStyle="plain" disabled={!!busy} action={() => changeLanguage(value)}>
              <Text font={9.5} fontWeight={active?'semibold':'regular'} foregroundStyle={active?ACCENT:SUB}
                padding={{vertical:3,horizontal:7}} background={active?'rgba(192,178,255,0.12)':'rgba(0,0,0,0)'}
                clipShape={{type:'rect',cornerRadius:7,style:'continuous'}}>{t(labelKey)}</Text>
            </Button>
          })}
        </HStack>

        <HStack spacing={6} padding={{top:14}}>
          <Circle fill={demo ? '#E4C39B' : '#9BD9E6'} frame={{width:5,height:5}}/>
          <Text font={11} foregroundStyle={SUB}>{status}</Text>
          {model.snapshot && model.signedIn ? <Text font={10} foregroundStyle={FAINT}>· {t('updatedAt')} {clock(model.snapshot.updatedAt)}</Text> : null}
        </HStack>
        {busy ? <Text font={10} foregroundStyle={ACCENT} padding={{top:8}}>{busy}</Text> : null}
        {error ? <Text font={10} foregroundStyle="#E7A7A7" padding={{top:8}}>{error}</Text> : null}
        {info ? <Text font={10} foregroundStyle={SUB} padding={{top:8}}>{info}</Text> : null}

        <HStack spacing={8} padding={{top:18,bottom:8}}>
          {FAMILIES.map((value) => <Button key={value} buttonStyle="plain" disabled={!!busy} action={() => setFamily(value)}>
            <Text font={11.5} fontWeight={family===value?'semibold':'regular'} foregroundStyle={family===value?TEXT:SUB}
              padding={{vertical:7,horizontal:12}} background={family===value?'rgba(192,178,255,0.12)':'rgba(0,0,0,0)'}
              clipShape={{type:'rect',cornerRadius:8,style:'continuous'}}>{familyLabel(value)}</Text>
          </Button>)}
          <Spacer/>
          <Text font={9.5} foregroundStyle={FAINT}>{t('layoutPreview')}</Text>
        </HStack>
        <HStack>
          {family==='systemSmall' ? <Spacer/> : null}
          <VStack frame={{width:family==='systemSmall'?180:undefined,height,maxWidth:family==='systemSmall'?undefined:'infinity'}} clipShape={{type:'rect',cornerRadius:22,style:'continuous'}}>
            <PrismCard snapshot={snapshot} notice={model.notice} image={demo ? null : image} family={family} demo={demo} selected={c.selected} icons={icons}/>
          </VStack>
          {family==='systemSmall' ? <Spacer/> : null}
        </HStack>

        <HStack spacing={8} padding={{top:14}}>
          {model.signedIn
            ? <TextButton title={t('refresh')} primary disabled={!!busy} onPress={() => { void run(t('refreshing'), () => refresh(gate.c, true)) }}/>
            : <TextButton title={t('loginDiscord')} primary disabled={!!busy} onPress={quickLogin}/>}
          <TextButton title={t('connectionSettings')} disabled={!!busy} onPress={openSettings}/>
          {model.signedIn ? <TextButton title={t('signOut')} muted disabled={!!busy} onPress={signOut}/> : null}
          <Spacer/>
        </HStack>

        <SectionTitle title={t('connections')} trailing={`${t('widgetDisplay')} ${selectedCount}/${connections.length}`}/>
        <HStack alignment="top" spacing={8}>
          <Text font={9.5} foregroundStyle={FAINT} frame={{maxWidth:'infinity'}}>{t('connectionsHint')}</Text>
          <TextButton title={t('all')} disabled={!!busy} onPress={() => selectAll(true)}/>
          <TextButton title={t('clear')} disabled={!!busy} onPress={() => selectAll(false)}/>
        </HStack>
        <VStack alignment="leading" spacing={0} padding={{top:8}}>
          <VStack alignment="leading" spacing={0} background={CARD} clipShape={{type:'rect',cornerRadius:14,style:'continuous'}} frame={{maxWidth:'infinity'}}>
            {connections.map((connection, index) => {
              const selected = c.selected == null || c.selected.includes(connectionKey(connection))
              return <VStack key={`${connection.type}:${connection.id}:${index}`} alignment="leading" spacing={0}>
                <ConnectionListRow connection={connection} icons={icons} selected={selected} onToggle={() => toggleSelected(connection)}/>
                {index < connections.length - 1 ? <Rule/> : null}
              </VStack>
            })}
            {!connections.length ? <Text font={11} foregroundStyle={SUB} padding={16}>{model.snapshot ? (c.showPrivate ? t('noPublicHint') : t('noPublicConnections')) : t('profileNotLoaded')}</Text> : null}
          </VStack>
        </VStack>

        <Text font={9} foregroundStyle={FAINT} padding={{top:20}}>{t('readonlyFooter')}</Text>
      </VStack>
    </ScrollView>
  </NavigationStack>
}

async function main() {
  try {
    const initial = config()
    setLang(resolveLang(initial.lang))
    await Navigation.present({element:<App initial={initial}/>})
  } catch (e) {
    await Dialog.alert({title:'Discord Prism', message:safeMessage(e)})
  } finally { Script.exit() }
}
void main()
