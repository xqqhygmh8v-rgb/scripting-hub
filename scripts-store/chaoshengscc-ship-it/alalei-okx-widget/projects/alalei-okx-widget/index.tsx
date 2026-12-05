import {
  Navigation,
  NavigationStack,
  Form,
  Section,
  Text,
  Button,
  Script,
  Widget,
  useState,
} from 'scripting'
import { loadConfig, saveConfig, formatPrice, formatPct, symbolOf } from './config'
import { fetchTicker } from './api'

function EditorView() {
  const [primary, setPrimary] = useState(loadConfig().primary)
  const [status, setStatus] = useState('尚未刷新')
  const [busy, setBusy] = useState(false)

  const refresh = async () => {
    if (busy) return
    setBusy(true)
    setStatus('正在查询 OKX 行情…')
    const cfg = loadConfig()
    const other = cfg.primary === 'BTC-USDT' ? 'ETH-USDT' : 'BTC-USDT'
    const [a, b] = await Promise.all([fetchTicker(cfg.primary), fetchTicker(other)])
    if (a && b) {
      setStatus(
        `✓ ${symbolOf(a.instId)} $${formatPrice(a.last)} (${formatPct(a.changePct)}) · ${symbolOf(b.instId)} $${formatPrice(b.last)} (${formatPct(b.changePct)})`,
      )
      Widget.reloadAll()
    } else {
      setStatus('✗ 行情查询失败，检查网络后重试')
    }
    setBusy(false)
  }

  const switchPrimary = (instId: string) => {
    const cfg = loadConfig()
    cfg.primary = instId
    saveConfig(cfg)
    setPrimary(instId)
    setStatus(`主币已切换为 ${symbolOf(instId)}，点「立即刷新」更新小组件`)
    Widget.reloadAll()
  }

  return (
    <NavigationStack>
      <Form navigationTitle="OKX 行情设置">
        <Section
          header={<Text>行情来源</Text>}
          footer={
            <Text>
              OKX 公开现货接口（api/v5/market），无需 API Key、不连账户、不涉及交易。小组件约每 15 分钟刷新一次（iOS 系统调度，实际间隔可能浮动）。
            </Text>
          }
        >
          <Button action={refresh}>
            <Text fontWeight={'semibold'} foregroundStyle={'#0A7A55'}>
              {busy ? '查询中…' : '立即刷新'}
            </Text>
          </Button>
          <Text font={13} foregroundStyle={'#5E6B7A'}>
            {status}
          </Text>
        </Section>
        <Section
          header={<Text>主币（大字显示）</Text>}
          footer={<Text>另一个币会作为副币显示在下方一行。</Text>}
        >
          <Button action={() => switchPrimary('BTC-USDT')}>
            <Text fontWeight={primary === 'BTC-USDT' ? 'bold' : 'regular'} foregroundStyle={'#111111'}>
              {primary === 'BTC-USDT' ? '✓ BTC' : 'BTC'}
            </Text>
          </Button>
          <Button action={() => switchPrimary('ETH-USDT')}>
            <Text fontWeight={primary === 'ETH-USDT' ? 'bold' : 'regular'} foregroundStyle={'#111111'}>
              {primary === 'ETH-USDT' ? '✓ ETH' : 'ETH'}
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
