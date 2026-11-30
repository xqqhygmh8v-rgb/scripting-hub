import { VStack, HStack, Text, Image, Spacer, Button, TextField, Toggle, ScrollView, NavigationStack, Navigation, Script, Widget, Dialog, Circle, Rectangle, useState } from 'scripting'
import { Config, Connection, Model, Snapshot, SafeError, safeMessage, validClientId, visibleConnections, service, connectionAge, connectionKey } from './core'
import { client, config, saveConfig, login, logout, cachedAvatar, updateAvatar, callbackURL, DEMO, enrichConnectionAges } from './native'
import { PrismCard } from './views'

const BG = '#0A0B0F', CARD = '#14151C', TEXT = '#F3F1F7', SUB = '#918E9F', FAINT = '#6E6B7A', ACCENT = '#C0B2FF'
type Family = 'systemSmall' | 'systemMedium' | 'systemLarge'
const FAMILIES: [Family,string][] = [['systemSmall','小'],['systemMedium','中'],['systemLarge','大']]

function filtered(snapshot: Snapshot | null, c: Config): Snapshot | null {
  return snapshot ? {...snapshot, connections:visibleConnections(snapshot.connections, c.showPrivate)} : null
}
// Synchronous recovery is intentional: never issue another network request after a partial logout/login.
function localModel(c: Config): Model {
  const api = client(c), session = api.session()
  const signedIn = !!session && session.clientId === c.clientId
  return {signedIn, snapshot:signedIn ? api.cache() : null, notice:''}
}
function persist(c: Config) {
  saveConfig(c)
  const stored = config()
  const sameSelected = JSON.stringify(stored.selected ?? null) === JSON.stringify(c.selected ?? null)
  if (stored.clientId !== c.clientId || stored.showPrivate !== c.showPrivate || !sameSelected) throw new SafeError('storage')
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
function ConnectionListRow({connection}:{connection:Connection}) {
  const [platform,symbol,tint] = service(connection.type)
  const age = connectionAge(connection)
  return <HStack spacing={11} padding={{vertical:11,horizontal:13}}>
    <Image systemName={symbol} font={13} foregroundStyle={tint} frame={{width:18}}/>
    <VStack alignment="leading" spacing={2} frame={{maxWidth:'infinity'}}>
      <HStack spacing={5}>
        <Text font={9.5} foregroundStyle={SUB}>{platform}</Text>
        {connection.visibility !== 1 ? <Image systemName="lock.fill" font={7} foregroundStyle={FAINT}/> : null}
      </HStack>
      <Text font={13.5} foregroundStyle={TEXT} lineLimit={1} minScaleFactor={0.8}>{connection.name}</Text>
    </VStack>
    <VStack alignment="trailing" spacing={2}>
      <Text font={9.5} foregroundStyle={age?ACCENT:FAINT} lineLimit={1}>{age || '未公开'}</Text>
      <Text font={8} foregroundStyle={FAINT}>{connection.verified ? '已验证' : '未验证'}</Text>
    </VStack>
  </HStack>
}

function App({initial}:{initial:Config}) {
  const dismiss = Navigation.useDismiss()
  const [c, setC] = useState(initial)
  const [id, setId] = useState(initial.clientId)
  const [model, setModel] = useState<Model>({signedIn:false, snapshot:null, notice:''})
  const [image, setImage] = useState<UIImage | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [settings, setSettings] = useState(!validClientId(initial.clientId))
  const [family, setFamily] = useState<Family>('systemLarge')
  // A stable synchronous latch prevents rapid taps before the next state render.
  const [gate] = useState({locked:false, started:false, c:initial, hidePrivate:!initial.showPrivate})
  const redirect = callbackURL()

  function publish(m: Model, current: Config) {
    const next = {...m, snapshot:m.signedIn ? filtered(m.snapshot, current) : null}
    setModel(next)
    setImage(cachedAvatar(next.snapshot))
  }
  function recover() {
    const stored = config()
    // A failed privacy-cache purge must not redisplay the data just hidden by the user.
    const current = {...stored, showPrivate:stored.showPrivate && !gate.hidePrivate}
    gate.c = current
    setC(current)
    publish(localModel(current), current)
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
    publish(m, current) // Publish the profile immediately, without waiting for optional ages or image.
    await enrichConnectionAges(m.snapshot)
    publish(m, current)
    await updateAvatar(m.snapshot)
    setImage(cachedAvatar(m.snapshot))
    Widget.reloadAll()
  }
  function start() {
    if (gate.started) return
    gate.started = true
    void run('正在读取资料…', async () => {
      recover()
      if (!gate.c.showPrivate) client(gate.c).trimPrivate()
      await refresh(gate.c, false)
    })
  }
  function togglePrivacy(value: boolean) {
    void run(value ? '正在读取关联应用…' : '正在隐藏隐私账号…', async () => {
      const next = {...gate.c, showPrivate:value}
      if (!value) {
        gate.hidePrivate = true
        setC(next)
        setModel({...model, snapshot:filtered(model.snapshot, next)})
      }
      persist(next)
      gate.c = next; gate.hidePrivate = !value; setC(next)
      if (!value) {
        client(next).trimPrivate()
        publish(localModel(next), next)
        Widget.reloadAll()
        setInfo('隐私账号已隐藏，本地缓存已清理。')
      } else {
        await refresh(next, true)
        setInfo('已允许显示非公开账号，小组件也会显示。')
      }
    })
  }
  function save(authorize: boolean) {
    void run(authorize ? '等待 Discord 授权…' : '正在保存设置…', async () => {
      const next = {...gate.c, clientId:id.trim()}
      if (!validClientId(next.clientId)) throw new SafeError('config')
      const session = client(gate.c).session()
      if (session && next.clientId !== session.clientId) {
        setError('请先退出当前账号，再修改 Application ID。')
        return
      }
      if (authorize) {
        const m = await login(next)
        gate.c = config(); setC(gate.c); setId(gate.c.clientId)
        publish(m, gate.c)
        setInfo(m.snapshot ? '已授权，资料已更新。' : '已授权，资料尚未同步，请刷新重试。')
        setSettings(false)
      } else {
        persist(next)
        gate.c = next; setC(next); setId(next.clientId)
        if (!next.showPrivate) client(next).trimPrivate()
        publish(localModel(next), next)
        Widget.reloadAll()
        setInfo('设置已保存。')
      }
    })
  }
  function signOut() {
    void run('等待退出确认…', async () => {
      const confirmed = await Dialog.confirm({title:'退出 Discord？', message:'将清除本机授权、资料缓存和头像。不会解除 Discord 服务器端授权；可在 Discord「用户设置 → 已授权的应用」撤销。', confirmLabel:'退出并清除', cancelLabel:'取消'})
      if (!confirmed) return
      setBusy('正在退出并清理…')
      await logout()
      publish(localModel(gate.c), gate.c)
      setInfo('已退出并清除本机资料。')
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
    persist(cfg)
    gate.c = cfg; setC(cfg)
    Widget.reloadAll()
  }
  function selectAll(value: boolean) {
    if (gate.locked) return
    const cfg = {...c, selected: value ? null : []}
    persist(cfg)
    gate.c = cfg; setC(cfg)
    Widget.reloadAll()
  }

  const demo = !model.signedIn
  const snapshot = demo ? DEMO : filtered(model.snapshot, c)
  const connections = snapshot?.connections || []
  const selectedCount = c.selected == null ? connections.length : connections.filter(x => c.selected!.includes(connectionKey(x))).length
  const height = family === 'systemLarge' ? 360 : family === 'systemSmall' ? 180 : 190
  const status = demo ? '演示模式 · 不是你的账号' : model.signedIn ? '已连接 Discord' : '未登录'
  return <NavigationStack preferredColorScheme="dark">
    <ScrollView background={BG} scrollDismissesKeyboard="interactively" onAppear={start}>
      <VStack alignment="leading" spacing={0} padding={20} foregroundStyle={TEXT}>
        <HStack alignment="top">
          <VStack alignment="leading" spacing={6}>
            <Text font={9.5} kerning={2.2} foregroundStyle={FAINT}>DISCORD</Text>
            <Text font={30} fontWeight="semibold">数字身份</Text>
            <Text font={12} foregroundStyle={SUB}>资料、关联应用与注册时长，安静地放在主屏幕。</Text>
          </VStack>
          <Spacer/>
          <TextButton title="关闭" muted disabled={!!busy} onPress={() => { if (!gate.locked) dismiss() }}/>
        </HStack>

        <HStack spacing={6} padding={{top:14}}>
          <Circle fill={demo ? '#E4C39B' : '#9BD9E6'} frame={{width:5,height:5}}/>
          <Text font={11} foregroundStyle={SUB}>{status}</Text>
          {model.snapshot && model.signedIn ? <Text font={10} foregroundStyle={FAINT}>· 资料更新 {new Date(model.snapshot.updatedAt).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})}</Text> : null}
        </HStack>
        {busy ? <Text font={11} foregroundStyle={ACCENT} padding={{top:8}}>{busy}</Text> : null}
        {error ? <Text font={11} foregroundStyle="#E7A7A7" padding={{top:8}}>{error}</Text> : null}
        {model.notice && model.signedIn ? <Text font={11} foregroundStyle="#E4C39B" padding={{top:8}}>{model.notice}</Text> : null}
        {info ? <Text font={11} foregroundStyle={SUB} padding={{top:8}}>{info}</Text> : null}

        <HStack spacing={18} padding={{top:20,bottom:8}}>
          {FAMILIES.map(([value,label]) => <Button key={value} buttonStyle="plain" disabled={!!busy} action={() => setFamily(value)}>
            <VStack spacing={5}>
              <Text font={12} fontWeight={family===value?'semibold':'regular'} foregroundStyle={family===value?TEXT:SUB}>{label}</Text>
              <Rectangle fill={family===value?ACCENT:'rgba(0,0,0,0)'} frame={{height:1,width:18}}/>
            </VStack>
          </Button>)}
          <Spacer/>
          <Text font={9.5} foregroundStyle={FAINT}>布局预览</Text>
        </HStack>
        <HStack>
          {family==='systemSmall' ? <Spacer/> : null}
          <VStack frame={{width:family==='systemSmall'?180:undefined,height,maxWidth:family==='systemSmall'?undefined:'infinity'}} clipShape={{type:'rect',cornerRadius:22,style:'continuous'}}>
            <PrismCard snapshot={snapshot} notice={model.notice} image={demo ? null : image} family={family} demo={demo} selected={c.selected}/>
          </VStack>
          {family==='systemSmall' ? <Spacer/> : null}
        </HStack>

        <HStack spacing={8} padding={{top:14}}>
          {model.signedIn
            ? <TextButton title="刷新" primary disabled={!!busy} onPress={() => { void run('正在刷新…', () => refresh(gate.c, true)) }}/>
            : <TextButton title="登录 Discord" primary disabled={!!busy} onPress={() => { if (!gate.locked) { if (validClientId(gate.c.clientId)) save(true); else setSettings(true) } }}/>}
          <TextButton title={settings ? '收起设置' : '连接设置'} disabled={!!busy} onPress={() => { if (!gate.locked) setSettings(!settings) }}/>
          {model.signedIn ? <TextButton title="退出" muted disabled={!!busy} onPress={signOut}/> : null}
          <Spacer/>
        </HStack>

        <SectionTitle title="关联应用" trailing={connections.length ? `${connections.length} 个` : ''}/>
        <Text font={9.5} foregroundStyle={FAINT}>注册时长来自平台公开信息；未提供时显示「未公开」。</Text>
        <VStack alignment="leading" spacing={0} padding={{top:8}}>
          <VStack alignment="leading" spacing={0} background={CARD} clipShape={{type:'rect',cornerRadius:14,style:'continuous'}} frame={{maxWidth:'infinity'}}>
            {connections.map((connection, index) => <VStack key={`${connection.type}:${connection.id}:${index}`} alignment="leading" spacing={0}>
              <ConnectionListRow connection={connection}/>
              {index < connections.length - 1 ? <Rule/> : null}
            </VStack>)}
            {!connections.length ? <Text font={12} foregroundStyle={SUB} padding={16}>{model.snapshot ? (c.showPrivate ? '暂无可显示的关联应用。' : '暂无公开的关联应用；可以在 Discord 中管理 Connections。') : '资料尚未获取成功，请稍后刷新。'}</Text> : null}
          </VStack>
        </VStack>

        {model.signedIn ? <>
          <SectionTitle title="组件展示" trailing={`${selectedCount}/${connections.length}`}/>
          <Text font={9.5} foregroundStyle={FAINT}>中组件显示前 3 个，大组件最多 7 个；按此顺序排列。</Text>
          <HStack spacing={8} padding={{top:8}}>
            <TextButton title="全部" disabled={!!busy} onPress={() => selectAll(true)}/>
            <TextButton title="全不显示" disabled={!!busy} onPress={() => selectAll(false)}/>
            <Spacer/>
          </HStack>
          <VStack alignment="leading" spacing={0} padding={{top:8}}>
            <VStack alignment="leading" spacing={0} background={CARD} clipShape={{type:'rect',cornerRadius:14,style:'continuous'}} frame={{maxWidth:'infinity'}}>
              {connections.map((connection, index) => {
                const [platform, symbol, tint] = service(connection.type)
                const on = c.selected == null || c.selected.includes(connectionKey(connection))
                return <VStack key={`${connection.type}:${connection.id}:${index}`} alignment="leading" spacing={0}>
                  <HStack spacing={10} padding={{vertical:9,horizontal:13}}>
                    <Image systemName={symbol} font={11} foregroundStyle={tint} frame={{width:16}}/>
                    <VStack alignment="leading" spacing={1} frame={{maxWidth:'infinity'}}>
                      <Text font={8.5} foregroundStyle={FAINT}>{platform}</Text>
                      <Text font={12} foregroundStyle={TEXT} lineLimit={1}>{connection.name}</Text>
                    </VStack>
                    <Button buttonStyle="plain" disabled={!!busy} action={() => toggleSelected(connection)}>
                      <Image systemName={on?'checkmark.circle.fill':'circle'} font={17} foregroundStyle={on?ACCENT:FAINT}/>
                    </Button>
                  </HStack>
                  {index < connections.length - 1 ? <Rule/> : null}
                </VStack>
              })}
              {!connections.length ? <Text font={11} foregroundStyle={SUB} padding={14}>暂无应用可选择。</Text> : null}
            </VStack>
          </VStack>
        </> : null}

        {settings ? <VStack alignment="leading" spacing={14} padding={16} background={CARD} clipShape={{type:'rect',cornerRadius:16,style:'continuous'}}>
          <HStack>
            <Text font={17} fontWeight="semibold">连接设置</Text>
            <Spacer/>
            <Text font={9} foregroundStyle={FAINT}>OAuth 测试版</Text>
          </HStack>
          <Text font={11} foregroundStyle={SUB}>只需要 Application ID。不要粘贴用户 Token、Bot Token 或 Client Secret。</Text>
          <Text font={11} foregroundStyle={TEXT}>1 · 创建 Discord 应用</Text>
          <TextButton title="打开开发者门户" disabled={!!busy} onPress={() => { void run('正在打开…', async () => {
            const opened = await Safari.openURL('https://discord.com/developers/applications')
            if (!opened) { setError('无法打开浏览器，请稍后重试。'); return }
            setInfo('复制 General Information 中的 Application ID。')
          }) }}/>
          <TextField title="Application ID" value={id} onChanged={setId} prompt="16–22 位数字" keyboardType="numberPad" disabled={!!busy || model.signedIn}/>
          {model.signedIn ? <Text font={10} foregroundStyle={FAINT}>修改 Application ID 前请先退出。</Text> : null}
          <Text font={11} foregroundStyle={TEXT}>2 · 添加回调地址</Text>
          <HStack spacing={8} padding={10} background={BG} clipShape={{type:'rect',cornerRadius:10,style:'continuous'}}>
            <Text font={10} fontDesign="monospaced" foregroundStyle={SUB} frame={{maxWidth:'infinity'}}>{redirect}</Text>
            <TextButton title="复制" disabled={!!busy} onPress={() => { void run('正在复制…', async () => { await Pasteboard.setString(redirect); setInfo('回调地址已复制。') }) }}/>
          </HStack>
          <Text font={9.5} foregroundStyle={FAINT}>需逐字一致；脚本改名后要重新配置。</Text>
          <Text font={11} foregroundStyle={TEXT}>3 · 保存并授权</Text>
          <HStack spacing={8}>
            <TextButton title="保存" disabled={!!busy} onPress={() => save(false)}/>
            <TextButton title="保存并授权" primary disabled={!!busy} onPress={() => save(true)}/>
            {model.signedIn ? <TextButton title="重新授权" muted disabled={!!busy} onPress={() => save(true)}/> : null}
          </HStack>
          <Toggle title="显示非公开关联账号" value={c.showPrivate} onChanged={togglePrivacy} disabled={!!busy}/>
          <Text font={9.5} foregroundStyle={FAINT}>默认关闭。开启是明确同意把这些账号显示在小部件上；关闭会清理本地隐私缓存，但不会修改 Discord 的隐私设置。</Text>
        </VStack> : null}

        <Text font={9} foregroundStyle={FAINT} padding={{top:20}}>只读授权 · 不读取消息与邮箱 · 凭据保存在本机钥匙串</Text>
      </VStack>
    </ScrollView>
  </NavigationStack>
}

async function main() {
  try {
    await Navigation.present({element:<App initial={config()}/>})
  } catch (e) {
    await Dialog.alert({title:'Discord Prism', message:safeMessage(e)})
  } finally { Script.exit() }
}
void main()
