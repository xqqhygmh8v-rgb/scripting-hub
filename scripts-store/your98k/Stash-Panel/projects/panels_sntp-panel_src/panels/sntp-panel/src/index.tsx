import {
  Button,
  Circle,
  HStack,
  List,
  Navigation,
  NavigationStack,
  Picker,
  Script,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  Widget,
  ZStack,
  useEffect,
  useState,
} from 'scripting'
import {
  formatBytes,
  formatClock,
  formatDateTime,
  loadSubscription,
  sampleSntpData,
  statusLabel,
} from './api'
import {
  clearCredentials,
  clearSnapshot,
  DEFAULT_COLOR,
  DEFAULT_ICON,
  DEFAULT_TITLE,
  entryUrlKind,
  getSettings,
  getSnapshot,
  hasEntryUrl,
  saveSettings,
  setEntryUrl,
} from './store'
import type { ProgressMode, SntpSettings, SntpSnapshot, WidgetFamilyName } from './types'
import { SntpWidgetView } from './ui'

const PREVIEW_BOX: Record<WidgetFamilyName, { width: number; height: number }> = {
  systemSmall: { width: 158, height: 158 },
  systemMedium: { width: 326, height: 158 },
  systemLarge: { width: 326, height: 342 },
  accessoryCircular: { width: 76, height: 76 },
  accessoryRectangular: { width: 172, height: 76 },
  accessoryInline: { width: 220, height: 34 },
}

const ACCENT_PRESETS = ['#5b6af0', '#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#FF375F']

function Row({ label, value }: { label: string; value: string }) {
  return (
    <HStack>
      <Text>{label}</Text>
      <Spacer />
      <Text foregroundStyle="secondaryLabel" lineLimit={1} minScaleFactor={0.7}>
        {value || '—'}
      </Text>
    </HStack>
  )
}

function SntpHomePage() {
  const [settings, setSettings] = useState<SntpSettings>(getSettings())
  const [snapshot, setSnapshot] = useState<SntpSnapshot | null>(getSnapshot())
  const [configured, setConfigured] = useState<boolean>(hasEntryUrl())
  const [family, setFamily] = useState<WidgetFamilyName>('systemMedium')
  const [useSample, setUseSample] = useState<boolean>(!hasEntryUrl())
  const [loading, setLoading] = useState<boolean>(false)
  const [message, setMessage] = useState<string>('')
  const [titleInput, setTitleInput] = useState<string>(settings.title)
  const [iconInput, setIconInput] = useState<string>(settings.icon)
  const [colorInput, setColorInput] = useState<string>(settings.color)

  useEffect(() => {
    if (hasEntryUrl()) {
      void refresh(false)
    }
  }, [])

  async function refresh(force: boolean) {
    if (loading) return
    setLoading(true)
    setMessage(force ? '正在刷新订阅信息…' : '正在检查订阅状态…')
    try {
      const next = await loadSubscription(force)
      setSnapshot(next)
      if (next.data) {
        setUseSample(false)
        setMessage(next.stale ? next.error || '当前显示缓存数据' : '订阅信息已更新')
      } else {
        setMessage(next.error || '暂未获取到订阅信息')
      }
      Widget.reloadAll()
    } catch {
      setMessage('刷新失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  async function saveUrlAndFetch(rawUrl: string) {
    try {
      setEntryUrl(rawUrl)
      setConfigured(true)
      setUseSample(false)
      await refresh(true)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '链接保存失败')
    }
  }

  async function promptForUrl() {
    const value = await Dialog.prompt({
      title: '输入订阅或面板链接',
      message: '支持 SNTP 面板链接（surge_panel / surge:///install-module）及带流量信息的通用订阅链接。链接仅保存在本机钥匙串，界面不会回显。',
      obscureText: true,
      keyboardType: 'URL',
    })
    if (value === null) return
    await saveUrlAndFetch(value)
  }

  async function importFromClipboard() {
    try {
      const text = await Pasteboard.getString()
      if (!text || !text.trim()) {
        setMessage('剪贴板为空，请先复制面板链接')
        return
      }
      await saveUrlAndFetch(text)
    } catch {
      setMessage('无法读取剪贴板，请改用手动输入')
    }
  }

  async function confirmClearCredentials() {
    const confirmed = await Dialog.confirm({
      title: '清除已保存链接？',
      message: '将同时移除钥匙串中的面板链接、签名接口缓存和本地订阅快照。',
      confirmLabel: '清除',
      cancelLabel: '取消',
    })
    if (!confirmed) return
    clearCredentials()
    setConfigured(false)
    setSnapshot(null)
    setUseSample(true)
    setMessage('已清除钥匙串链接与本地缓存')
    Widget.reloadAll()
  }

  function updateSetting(patch: Partial<SntpSettings>) {
    const next = saveSettings(patch)
    setSettings(next)
    Widget.reloadAll()
  }

  const box = PREVIEW_BOX[family]
  const previewScale = family === 'systemLarge' ? 0.88 : 1
  const previewData = useSample ? sampleSntpData() : undefined
  const data = snapshot?.data

  return (
    <NavigationStack>
      <List navigationTitle="SNTP 订阅面板">
        <Section
          header={<Text>小组件预览</Text>}
          footer={<Text>{useSample ? '当前展示为内置示例数据，仅用于排版预览。' : '长按桌面 →「＋」→ Scripting → 选择「SNTP 订阅面板」。'}</Text>}
        >
          <Picker
            title="预览尺寸"
            value={family}
            pickerStyle="menu"
            onChanged={(v: any) => setFamily(v as WidgetFamilyName)}
          >
            <Text tag="systemSmall">桌面小号</Text>
            <Text tag="systemMedium">桌面中号</Text>
            <Text tag="systemLarge">桌面大号</Text>
            <Text tag="accessoryCircular">锁屏圆形</Text>
            <Text tag="accessoryRectangular">锁屏长条</Text>
            <Text tag="accessoryInline">锁屏单行</Text>
          </Picker>
          <Toggle title="示例预览（非真实账号）" value={useSample} onChanged={setUseSample} />
          <HStack frame={{ maxWidth: 'infinity' }}>
            <Spacer minLength={0} />
            <ZStack frame={{ width: box.width * previewScale, height: box.height * previewScale }}>
              <VStack frame={{ width: box.width, height: box.height }} scaleEffect={previewScale}>
                <SntpWidgetView
                  snapshot={snapshot}
                  settings={settings}
                  family={family}
                  inApp
                  previewData={previewData}
                />
              </VStack>
            </ZStack>
            <Spacer minLength={0} />
          </HStack>
        </Section>

        <Section
          header={<Text>面板链接（仅存本机钥匙串）</Text>}
          footer={<Text>{message || '链接及解析得到的签名接口仅保存于 iOS Keychain，不会写入普通存储或导出包。'}</Text>}
        >
          <Row label="链接状态" value={configured ? `已保存 · ${entryUrlKind()}` : '未配置'} />
          <Button
            title={configured ? '更换面板链接' : '输入面板链接'}
            action={promptForUrl}
            disabled={loading}
          />
          <Button
            title="从剪贴板导入链接"
            action={importFromClipboard}
            disabled={loading}
          />
          {configured ? (
            <Button
              title="清除已保存链接"
              role="destructive"
              action={confirmClearCredentials}
              disabled={loading}
            />
          ) : null}
        </Section>

        <Section
          header={<Text>当前订阅信息</Text>}
          footer={
            <Text>
              {snapshot?.fetchedAt
                ? `${snapshot.stale ? '缓存 · ' : ''}最近同步 ${formatClock(snapshot.fetchedAt)}`
                : '配置面板链接后自动读取套餐与流量信息。'}
            </Text>
          }
        >
          <Row label="套餐名称" value={data ? data.plan_name : '—'} />
          <Row label="套餐状态" value={data ? statusLabel(data.status) : '—'} />
          <Row label="剩余流量" value={data ? formatBytes(data.remaining) : '—'} />
          <Row
            label="已用 / 总量"
            value={data ? `${formatBytes(data.used)} / ${formatBytes(data.total)}` : '—'}
          />
          <Row
            label="上传 / 下载"
            value={data ? `${formatBytes(data.upload)} / ${formatBytes(data.download)}` : '—'}
          />
          <Row
            label="到期时间"
            value={data ? (data.expired_at === null ? '长期有效' : formatDateTime(data.expired_at)) : '—'}
          />
          <Row
            label="剩余天数"
            value={
              data
                ? data.remaining_days === null
                  ? '长期有效'
                  : `${data.remaining_days} 天`
                : '—'
            }
          />
          <Row
            label="后台更新"
            value={data ? formatDateTime(data.updated_at) : '—'}
          />
        </Section>

        <Section header={<Text>快捷操作</Text>}>
          <Button
            title={loading ? '刷新中…' : '立即刷新数据'}
            action={() => refresh(true)}
            disabled={loading || !configured}
          />
          <Button
            title="刷新桌面小组件"
            action={() => {
              Widget.reloadAll()
              setMessage('已请求刷新所有小组件')
            }}
          />
          <Button
            title={`预览当前尺寸（${family === 'systemSmall' ? '小号' : family === 'systemLarge' ? '大号' : '中号'}）`}
            action={() => {
              const target = family.startsWith('system') ? family : 'systemMedium'
              Widget.preview({ family: target as 'systemSmall' | 'systemMedium' | 'systemLarge' })
            }}
          />
          <Button
            title="清空数据缓存"
            role="destructive"
            action={() => {
              clearSnapshot()
              setSnapshot(null)
              setMessage('已清空本地订阅缓存')
              Widget.reloadAll()
            }}
          />
        </Section>

        <Section
          header={<Text>外观与刷新设置</Text>}
          footer={<Text>{`留空标题、图标或颜色时默认使用后台下发配置（默认：${DEFAULT_TITLE} / ${DEFAULT_ICON} / ${DEFAULT_COLOR}）。`}</Text>}
        >
          <TextField
            title="面板标题（留空默认）"
            value={titleInput}
            onChanged={(v) => {
              setTitleInput(v)
              updateSetting({ title: v })
            }}
          />
          <TextField
            title="SF Symbol 图标（留空默认）"
            value={iconInput}
            onChanged={(v) => {
              setIconInput(v)
              updateSetting({ icon: v })
            }}
          />
          <TextField
            title="主题色 #RRGGBB（留空默认）"
            value={colorInput}
            onChanged={(v) => {
              setColorInput(v)
              updateSetting({ color: v })
            }}
          />
          <HStack spacing={10}>
            <Text>预设色</Text>
            <Spacer />
            {ACCENT_PRESETS.map((hex) => (
              <Button
                key={hex}
                buttonStyle="plain"
                action={() => {
                  setColorInput(hex)
                  updateSetting({ color: hex })
                }}
              >
                <Circle
                  fill={hex}
                  frame={{ width: 20, height: 20 }}
                  overlay={
                    <Circle
                      stroke={{
                        shapeStyle: settings.color.toLowerCase() === hex.toLowerCase() ? 'label' : 'separator',
                        strokeStyle: { lineWidth: settings.color.toLowerCase() === hex.toLowerCase() ? 2 : 0.5 },
                      }}
                    />
                  }
                />
              </Button>
            ))}
            <Button
              title="默认"
              buttonStyle="bordered"
              controlSize="small"
              action={() => {
                setColorInput('')
                updateSetting({ color: '' })
              }}
            />
          </HStack>

          <Picker
            title="刷新间隔"
            value={settings.refreshMinutes}
            pickerStyle="menu"
            onChanged={(v: any) => updateSetting({ refreshMinutes: Number(v) || 30 })}
          >
            <Text tag={15}>15 分钟</Text>
            <Text tag={30}>30 分钟</Text>
            <Text tag={60}>1 小时</Text>
            <Text tag={120}>2 小时</Text>
            <Text tag={240}>4 小时</Text>
          </Picker>

          <Picker
            title="进度显示"
            value={settings.progressMode}
            pickerStyle="menu"
            onChanged={(v: any) => updateSetting({ progressMode: v as ProgressMode })}
          >
            <Text tag="remaining">剩余比例</Text>
            <Text tag="used">已用比例</Text>
          </Picker>

          <Toggle
            title="大号面板跟随后台展示字段"
            value={settings.followRemoteFields}
            onChanged={(v) => updateSetting({ followRemoteFields: v })}
          />
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  await Navigation.present(<SntpHomePage />)
  Script.exit()
}

run()
