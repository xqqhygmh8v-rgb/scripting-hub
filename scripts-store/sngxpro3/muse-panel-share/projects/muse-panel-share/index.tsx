// Muse 用量面板（分享版）· 设置页
import { Navigation, NavigationStack, Script, ScrollView, VStack, HStack, Text, TextField, Button, Widget, useState } from 'scripting'
import { fetchUsage, dataUrl, saveDataUrl, clearBinding, maskUrl, hostingPref, saveHostingPref, resetCountdown, VERSION, type Hosting } from './client'
import { promptFor } from './prompt'

async function copyText(text: string): Promise<boolean> {
  const g = globalThis as any
  try {
    if (g.Clipboard?.setString) { await g.Clipboard.setString(text); return true }
    if (g.Pasteboard?.setString) { await g.Pasteboard.setString(text); return true }
    if (g.UIPasteboard?.generalPasteboard) { g.UIPasteboard.generalPasteboard.string = text; return true }
  } catch {}
  return false
}

function Setup() {
  const bound = dataUrl()
  const [hosting, setHosting] = useState<Hosting>(hostingPref())
  const [url, setUrl] = useState('')
  const [editing, setEditing] = useState(!bound)
  const [showUrl, setShowUrl] = useState(false)
  const [msg, setMsg] = useState(bound
    ? '已绑定数据地址，可以直接添加桌面小组件。'
    : '三步搞定：① 选托管方式并复制提示词发给你的 Muse ② 它实装后会回你一个数据地址 ③ 粘贴到这里保存。')
  const [showPrompt, setShowPrompt] = useState(false)
  const dismiss = Navigation.useDismiss()
  const prompt = promptFor(hosting)

  function chooseHosting(h: Hosting) {
    setHosting(h)
    saveHostingPref(h)
    setShowPrompt(false)
    setMsg(h === 'gist'
      ? '已选 GitHub secret Gist：更安全（只有你能改），但需要你的 Muse 有 GitHub Gist 权限。复制提示词发给它即可。'
      : '已选免登录托管：不用任何账号，Muse 自己就能全流程实装。复制提示词发给它即可。')
  }

  async function copyPrompt() {
    if (await copyText(prompt)) {
      setMsg('提示词已复制，去发给你的 Muse 吧。')
    } else {
      setShowPrompt(true)
      setMsg('自动复制不可用，提示词已展开在下方，长按全选复制。')
    }
  }

  async function saveAndTest() {
    const u = url.trim()
    if (!/^https:\/\//.test(u)) { setMsg('地址要以 https:// 开头，把 Muse 给你的完整地址粘进来。'); return }
    try {
      saveDataUrl(u)
      setMsg('已保存，拉取测试中…')
      const d = await fetchUsage()
      const c = d.current
      setEditing(false)
      setShowUrl(false)
      setUrl('')
      setMsg('绑定成功：每周额度剩余 ' + (100 - c.usedPct).toFixed(0) + '%，' + resetCountdown(c.resetText)
        + '。现在长按桌面添加 Scripting 小组件，选 MusePanelShare。')
      Widget.reloadAll()
    } catch (e) {
      setMsg('拉取失败：' + (e instanceof Error ? e.message : '未知错误') + '。确认地址完整、Muse 那边已同步成功。')
    }
  }

  async function copyBoundUrl() {
    const u = dataUrl()
    if (!u) return
    const ok = await copyText(u)
    if (ok) setMsg('数据地址已复制。提醒：链接即钥匙，不要外传。')
    else { setShowUrl(true); setMsg('自动复制不可用，地址已展开，长按复制。') }
  }

  function unbind() {
    clearBinding()
    setEditing(true)
    setShowUrl(false)
    setUrl('')
    setMsg('已清除绑定和本地缓存。重新复制提示词给 Muse 实装，或粘贴新的数据地址。')
    Widget.reloadAll()
  }

  const current = dataUrl()
  return (
    <NavigationStack>
    <ScrollView>
      <VStack alignment="leading" spacing={14} padding={16}>
        <HStack spacing={8}>
          <Text font={22} fontWeight="bold">Muse 用量面板</Text>
          <Text font={12} foregroundStyle="#6D4BD8">v{VERSION}</Text>
        </HStack>
        <Button title="关闭设置" action={() => dismiss()} />
        <Text font={13} foregroundStyle="#5F7086">
          每周额度、追加额度、今日/累计 token、逐时逐日趋势、云存储，桌面和锁屏一眼看完。数据由你自己的 Muse 每小时同步，你不用提供任何账号或 Key。
        </Text>

        <Text font={15} fontWeight="bold">① 选择托管方式</Text>
        <HStack spacing={10}>
          <Button title={(hosting === 'blob' ? '● ' : '○ ') + '免登录托管'} action={() => chooseHosting('blob')} />
          <Button title={(hosting === 'gist' ? '● ' : '○ ') + 'GitHub Gist'} action={() => chooseHosting('gist')} />
        </HStack>
        <Text font={12} foregroundStyle="#5F7086">
          {hosting === 'gist'
            ? '数据放你自己的 secret Gist，只有你能改、别人拿到链接只能读；需要你的 Muse 有 GitHub Gist 权限。'
            : '数据放免登录托管 superjsonblob，不用注册；链接即钥匙，知道地址的人能读能改，只放用量数据、不要外传。'}
        </Text>
        <Button title="② 复制提示词，发给我的 Muse" action={copyPrompt} />

        <Text font={15} fontWeight="bold">③ 数据地址</Text>
        {current && !editing ? (
          <VStack alignment="leading" spacing={10}>
            <Text font={13} foregroundStyle="#5F7086">
              已绑定：{showUrl ? current : maskUrl(current)}
            </Text>
            <HStack spacing={10}>
              <Button title={showUrl ? '隐藏地址' : '显示地址'} action={() => setShowUrl(!showUrl)} />
              <Button title="复制地址" action={copyBoundUrl} />
            </HStack>
            <HStack spacing={10}>
              <Button title="更换地址" action={() => { setEditing(true); setUrl('') }} />
              <Button title="清除绑定" action={unbind} />
            </HStack>
          </VStack>
        ) : (
          <VStack alignment="leading" spacing={10}>
            <TextField title="粘贴 Muse 回给你的数据地址" value={url} onChanged={setUrl} />
            <HStack spacing={10}>
              <Button title="保存并测试" action={saveAndTest} />
              {current ? <Button title="取消更换" action={() => setEditing(false)} /> : null}
            </HStack>
          </VStack>
        )}

        <Text font={13}>{msg}</Text>
        <Button title={showPrompt ? '收起提示词' : '查看提示词全文'} action={() => setShowPrompt(!showPrompt)} />
        {showPrompt ? <Text font={11} foregroundStyle="#5F7086">{prompt}</Text> : null}
        <Text font={12} foregroundStyle="#5F7086">
          小组件尺寸：小号看剩余大字+今日 token，中号加追加额度/累计/云存储，大号和超大号全量趋势图，锁屏三尺寸看剩余百分比。数据地址是链接即钥匙，不要外传。
        </Text>
        <Button title="完成，关闭设置页" action={() => dismiss()} />
      </VStack>
    </ScrollView>
    </NavigationStack>
  )
}
async function main() {
  try { await Navigation.present({ element: <Setup />, modalPresentationStyle: 'fullScreen' }) } catch {}
  Script.exit()
}
main().catch(() => {})
