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
import { loadConfig, saveConfig } from './config'
import { fetchUsage } from './api'
import { accountIdFromToken, tokenExp, remainingPercent, extractToken } from './util'

function expLabel(token: string): string {
  const exp = tokenExp(token)
  if (!exp) return ''
  const d = new Date(exp * 1000)
  return `token 有效期至 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function EditorView() {
  const initial = loadConfig()
  const [token, setToken] = useState(initial.accessToken)
  const [accountId, setAccountId] = useState(initial.accountId)
  const [status, setStatus] = useState(
    initial.accessToken ? expLabel(initial.accessToken) || '已保存 token' : '尚未设置 token',
  )
  const [busy, setBusy] = useState(false)

  const test = async () => {
    if (busy) return
    setBusy(true)
    setStatus('正在查询 Codex 用量…')
    const cfg = loadConfig()
    cfg.accessToken = extractToken(token)
    setToken(cfg.accessToken)
    cfg.accountId = accountId.trim()
    saveConfig(cfg)
    const diag = `诊断：token 长度 ${cfg.accessToken.length} · 解码 ${tokenExp(cfg.accessToken) ? '成功' : '失败'} · 账号ID ${accountIdFromToken(cfg.accessToken) ? '已解出' : '未解出'} · ${expLabel(cfg.accessToken) || '无有效期信息'}`
    const r = await fetchUsage(cfg.accessToken, cfg.accountId)
    if (r.ok) {
      const five = remainingPercent(r.cache.windows.fiveHour)
      const week = remainingPercent(r.cache.windows.weekly)
      setStatus(
        `✓ 已连通：5小时剩余 ${five ?? '--'}% · 每周剩余 ${week ?? '--'}% · 完全重置 ×${r.cache.resets.length}。${expLabel(cfg.accessToken)}`,
      )
      Widget.reloadAll()
    } else {
      setStatus(`✗ ${r.error}\n${diag}`)
    }
    setBusy(false)
  }

  return (
    <NavigationStack>
      <Form navigationTitle="GPT 用量设置">
        <Section
          header={<Text>ChatGPT 登录 Token</Text>}
          footer={
            <Text>
              获取方法（必须在同一个 Safari 里操作）：先在 Safari 登录 chatgpt.com 并能看到聊天界面，再打开 chatgpt.com/api/auth/session。在那页用「查找页面」搜 accessToken——搜得到才说明这个 Safari 真登录了；搜不到（或页面只有一对空括号）就是没登录，别复制。搜得到就全选整页复制，粘到上面（整页粘，脚本自己提取）。粘完先看这行：自动解出不是「无」、且 token 有效期能显示，才说明粘对了。不要把 token 发到任何聊天里（包括给我），它只存这台手机本地。账号 ID 可不填（当前自动解出：{accountIdFromToken(token) ?? '无'}）。
            </Text>
          }
        >
          <SecureField title="Access Token" value={token} onChanged={(v: string) => setToken(v)} />
          <TextField title="账号 ID（可不填）" value={accountId} onChanged={(v: string) => setAccountId(v)} />
        </Section>
        <Section
          header={<Text>连通测试</Text>}
          footer={
            <Text>
              token 是登录态凭证，会过期（一般几天到十来天）。小组件显示「token过期」时，重新按上面步骤粘一次新的即可。此接口是 ChatGPT 客户端内部接口，非官方公开 API，OpenAI 改版时可能失效。
            </Text>
          }
        >
          <Button action={test}>
            <Text fontWeight={'semibold'} foregroundStyle={'#2F7CF6'}>
              {busy ? '查询中…' : '保存并测试'}
            </Text>
          </Button>
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            {status}
          </Text>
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
