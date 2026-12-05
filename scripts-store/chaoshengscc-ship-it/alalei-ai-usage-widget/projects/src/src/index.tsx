import {
  Navigation,
  NavigationStack,
  Form,
  Section,
  Text,
  SecureField,
  TextField,
  Button,
  Script,
  Widget,
  useState,
} from 'scripting'
import {
  AllConfig,
  ProviderId,
  SmallStyle,
  loadConfig,
  saveConfig,
  saveProviderCache,
} from './config'
import { fetchGptData } from './gpt'
import { fetchDeepseekData } from './deepseek'
import { fetchElevenlabsData } from './elevenlabs'
import { fetchAntigravityData } from './antigravity'
import {
  accountIdFromToken,
  tokenExp,
  extractToken,
  extractRefreshToken,
} from './util'

function gptExpLabel(token: string): string {
  const exp = tokenExp(token)
  if (!exp) return ''
  const d = new Date(exp * 1000)
  return `token 有效期至 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function ToggleText({ enabled }: { enabled: boolean }) {
  return (
    <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
      {enabled ? '✓ 已启用（点此停用）' : '已停用（点此启用）'}
    </Text>
  )
}

function EditorView() {
  const initial = loadConfig()

  const [gptEnabled, setGptEnabled] = useState(initial.gpt.enabled)
  const [gptToken, setGptToken] = useState(initial.gpt.accessToken)
  const [gptAccountId, setGptAccountId] = useState(initial.gpt.accountId)
  const [gptStatus, setGptStatus] = useState(
    initial.gpt.accessToken
      ? gptExpLabel(initial.gpt.accessToken) || '已保存 token'
      : '尚未设置 token',
  )

  const [dsEnabled, setDsEnabled] = useState(initial.deepseek.enabled)
  const [dsKey, setDsKey] = useState(initial.deepseek.apiKey)
  const [dsBarRef, setDsBarRef] = useState(String(initial.deepseek.barRef || 100))
  const [dsStatus, setDsStatus] = useState(
    initial.deepseek.apiKey ? '已保存 API Key' : '尚未设置 API Key',
  )

  const [elEnabled, setElEnabled] = useState(initial.elevenlabs.enabled)
  const [elKey, setElKey] = useState(initial.elevenlabs.apiKey)
  const [elStatus, setElStatus] = useState(
    initial.elevenlabs.apiKey ? '已保存 API Key' : '尚未设置 API Key',
  )

  const [agEnabled, setAgEnabled] = useState(initial.antigravity.enabled)
  const [agToken, setAgToken] = useState(initial.antigravity.refreshToken)
  const [agStatus, setAgStatus] = useState(
    initial.antigravity.refreshToken ? '已保存 refresh token' : '尚未设置 refresh token',
  )

  const [smallStyle, setSmallStyle] = useState<SmallStyle>(initial.ui.smallStyle)

  const [busy, setBusy] = useState('')

  const collect = (): AllConfig => ({
    gpt: { enabled: gptEnabled, accessToken: gptToken, accountId: gptAccountId },
    deepseek: {
      enabled: dsEnabled,
      apiKey: dsKey,
      // 满格参考：输不进正数就回落默认 100
      barRef: (() => {
        const n = Number(dsBarRef)
        return isFinite(n) && n > 0 ? n : 100
      })(),
    },
    elevenlabs: { enabled: elEnabled, apiKey: elKey },
    antigravity: { enabled: agEnabled, refreshToken: agToken },
    // rotateIndex 由组件自己在渲染时推进，这里回读现值原样带回，避免设置页保存把它冲掉
    ui: { smallStyle, rotateIndex: loadConfig().ui.rotateIndex },
  })

  const toggleSmallStyle = () => {
    const next: SmallStyle = smallStyle === 'rotate' ? 'grid' : 'rotate'
    setSmallStyle(next)
    const cfg = collect()
    cfg.ui.smallStyle = next
    saveConfig(cfg)
    Widget.reloadAll()
  }

  const toggle = (id: ProviderId) => {
    const cfg = collect()
    if (id === 'gpt') {
      cfg.gpt.enabled = !gptEnabled
      setGptEnabled(!gptEnabled)
    } else if (id === 'deepseek') {
      cfg.deepseek.enabled = !dsEnabled
      setDsEnabled(!dsEnabled)
    } else if (id === 'elevenlabs') {
      cfg.elevenlabs.enabled = !elEnabled
      setElEnabled(!elEnabled)
    } else {
      cfg.antigravity.enabled = !agEnabled
      setAgEnabled(!agEnabled)
    }
    saveConfig(cfg)
    Widget.reloadAll()
  }

  const testGpt = async () => {
    if (busy) return
    setBusy('gpt')
    setGptStatus('正在查询 Codex 用量…')
    const cfg = collect()
    cfg.gpt.accessToken = extractToken(gptToken)
    setGptToken(cfg.gpt.accessToken)
    cfg.gpt.accountId = gptAccountId.trim()
    saveConfig(cfg)
    const diag = `诊断：token 长度 ${cfg.gpt.accessToken.length} · 解码 ${tokenExp(cfg.gpt.accessToken) ? '成功' : '失败'} · 账号ID ${accountIdFromToken(cfg.gpt.accessToken) ? '已解出' : '未解出'} · ${gptExpLabel(cfg.gpt.accessToken) || '无有效期信息'}`
    const r = await fetchGptData(cfg.gpt.accessToken, cfg.gpt.accountId)
    if (r.ok) {
      saveProviderCache('gpt', r.data)
      setGptStatus(`✓ 已连通：${r.data.primaryLabel}${r.data.resetLabel ? ` · ${r.data.resetLabel}` : ''}。${gptExpLabel(cfg.gpt.accessToken)}`)
      Widget.reloadAll()
    } else {
      setGptStatus(`✗ ${r.error}\n${diag}`)
    }
    setBusy('')
  }

  const testDeepseek = async () => {
    if (busy) return
    setBusy('deepseek')
    setDsStatus('正在查询余额…')
    const cfg = collect()
    cfg.deepseek.apiKey = dsKey.trim()
    saveConfig(cfg)
    const r = await fetchDeepseekData(cfg.deepseek.apiKey)
    if (r.ok) {
      saveProviderCache('deepseek', r.data)
      setDsStatus(`✓ 已连通：余额 ${r.data.primaryLabel}（${r.data.detailLabel}）`)
      Widget.reloadAll()
    } else {
      setDsStatus(`✗ ${r.error}`)
    }
    setBusy('')
  }

  const testElevenlabs = async () => {
    if (busy) return
    setBusy('elevenlabs')
    setElStatus('正在查询字符用量…')
    const cfg = collect()
    cfg.elevenlabs.apiKey = elKey.trim()
    saveConfig(cfg)
    const r = await fetchElevenlabsData(cfg.elevenlabs.apiKey)
    if (r.ok) {
      saveProviderCache('elevenlabs', r.data)
      setElStatus(`✓ 已连通：${r.data.primaryLabel}（${r.data.detailLabel}）`)
      Widget.reloadAll()
    } else {
      setElStatus(`✗ ${r.error}`)
    }
    setBusy('')
  }

  const testAntigravity = async () => {
    if (busy) return
    setBusy('antigravity')
    setAgStatus('正在换 token 并查询额度（共 3 步）…')
    const cfg = collect()
    cfg.antigravity.refreshToken = extractRefreshToken(agToken)
    setAgToken(cfg.antigravity.refreshToken)
    saveConfig(cfg)
    const r = await fetchAntigravityData(cfg.antigravity.refreshToken)
    if (r.ok) {
      saveProviderCache('antigravity', r.data)
      setAgStatus(`✓ 已连通：Gemini ${r.data.primaryLabel}${r.data.resetLabel ? ` · ${r.data.resetLabel}` : ''}`)
      Widget.reloadAll()
    } else {
      setAgStatus(`✗ ${r.error}`)
    }
    setBusy('')
  }

  return (
    <NavigationStack>
      <Form navigationTitle="AI 用量总管设置">
        <Section
          header={<Text>说明</Text>}
          footer={
            <Text>
              一个组件看全四家用量。启用的供应商显示在桌面组件上，停用的不占行。所有凭证只存这台手机本地，只发往各家官方域名，不经过任何第三方服务器。不要把任何凭证发到聊天里——包括发给我。
            </Text>
          }
        >
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            每家单独开关、单独填凭证、单独测试。一家过期或查询失败只影响它自己那一行。
          </Text>
        </Section>

        <Section
          header={<Text>ChatGPT / Codex</Text>}
          footer={
            <Text>
              获取方法（必须在同一个 Safari 里操作）：先在 Safari 登录 chatgpt.com 并能看到聊天界面，再打开 chatgpt.com/api/auth/session。在那页用「查找页面」搜 accessToken——搜得到才说明真登录了；搜不到（或只有一对空括号）就是没登录，别复制。搜得到就全选整页复制，粘到上面（整页粘，脚本自己提取）。账号 ID 可不填（当前自动解出：{accountIdFromToken(gptToken) ?? '无'}）。token 会过期（一般几天到十来天），组件显示「已过期」时重粘一次即可。此接口是 ChatGPT 客户端内部接口，非官方公开 API，OpenAI 改版时可能失效。
            </Text>
          }
        >
          <Button action={() => toggle('gpt')}>
            <ToggleText enabled={gptEnabled} />
          </Button>
          <SecureField title="Access Token" value={gptToken} onChanged={(v: string) => setGptToken(v)} />
          <TextField title="账号 ID（可不填）" value={gptAccountId} onChanged={(v: string) => setGptAccountId(v)} />
          <Button action={testGpt}>
            <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
              {busy === 'gpt' ? '查询中…' : '保存并测试'}
            </Text>
          </Button>
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            {gptStatus}
          </Text>
        </Section>

        <Section
          header={<Text>DeepSeek</Text>}
          footer={
            <Text>
              在 platform.deepseek.com 登录后到「API Keys」创建一个 Key，粘到上面。Key 只存本机、只发往 api.deepseek.com。显示总余额（充值 + 赠送）；官方接口不提供已用数，所以这里不显示已用。「进度条满格参考」只是给余额进度条定一个满格刻度（条长 = 余额 ÷ 参考值），余额本身没有百分比，这条不代表剩余率；改完点任意一家的「保存并测试」或重新保存即可生效。
            </Text>
          }
        >
          <Button action={() => toggle('deepseek')}>
            <ToggleText enabled={dsEnabled} />
          </Button>
          <SecureField title="API Key" value={dsKey} onChanged={(v: string) => setDsKey(v)} />
          <TextField title="进度条满格参考（¥）" value={dsBarRef} onChanged={(v: string) => setDsBarRef(v)} />
          <Button action={testDeepseek}>
            <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
              {busy === 'deepseek' ? '查询中…' : '保存并测试'}
            </Text>
          </Button>
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            {dsStatus}
          </Text>
        </Section>

        <Section
          header={<Text>ElevenLabs</Text>}
          footer={
            <Text>
              在 elevenlabs.io 登录后到头像菜单的「API Key」（或 Profile 设置）里复制 Key，粘到上面。Key 只存本机、只发往 api.elevenlabs.io。显示字符剩余百分比与下次重置时间。
            </Text>
          }
        >
          <Button action={() => toggle('elevenlabs')}>
            <ToggleText enabled={elEnabled} />
          </Button>
          <SecureField title="API Key" value={elKey} onChanged={(v: string) => setElKey(v)} />
          <Button action={testElevenlabs}>
            <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
              {busy === 'elevenlabs' ? '查询中…' : '保存并测试'}
            </Text>
          </Button>
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            {elStatus}
          </Text>
        </Section>

        <Section
          header={<Text>Antigravity / Gemini</Text>}
          footer={
            <Text>
              获取方法（只需一次）：在电脑上安装 Antigravity CLI（agy）并登录一次，然后打开文件 ~/.gemini/antigravity-cli/antigravity-oauth-token（Windows 在 %USERPROFILE%\.gemini\antigravity-cli\ 下面），复制其中 refresh_token 字段的值粘到上面——整段 JSON 粘进来也能自动提取。警告：refresh token 是长效凭证，等同这个 Google 账号的一把钥匙，只粘到这台手机的这里，不要发给任何人、任何网站。组件每次刷新会自己换新的 access token，你不用管。手机需要能直连 Google。额度桶按接口实际返回显示：免费 Starter 档 Gemini 只有每周桶，付费档才有 5 小时桶。
            </Text>
          }
        >
          <Button action={() => toggle('antigravity')}>
            <ToggleText enabled={agEnabled} />
          </Button>
          <SecureField title="Refresh Token" value={agToken} onChanged={(v: string) => setAgToken(v)} />
          <Button action={testAntigravity}>
            <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
              {busy === 'antigravity' ? '查询中…' : '保存并测试'}
            </Text>
          </Button>
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            {agStatus}
          </Text>
        </Section>

        <Section
          header={<Text>小组件外观</Text>}
          footer={
            <Text>
              只影响小号组件（大号、中号版式固定）。「轮换大数字」：一次只显示一家的大数字，底部小圆点标明是第几家——iOS 的小组件不支持点按翻页（所有小组件都一样），所以轮换靠系统每次刷新组件时自动换下一家。「四宫格」：四家同屏，一格一家，只显示主指标和迷你进度条。
            </Text>
          }
        >
          <Button action={toggleSmallStyle}>
            <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
              {smallStyle === 'rotate'
                ? '小号样式：轮换大数字（点此切换四宫格）'
                : '小号样式：四宫格（点此切换轮换大数字）'}
            </Text>
          </Button>
        </Section>
      </Form>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present(<EditorView />)
  Script.exit()
}

run()
