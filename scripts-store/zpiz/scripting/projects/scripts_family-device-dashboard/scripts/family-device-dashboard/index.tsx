// 家庭设备看板 2.3 · 应用内配置中心（自定义设备信息、常规 NAS 探活、渐变主题与实时预览）
import {
  Button,
  Circle,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Picker,
  RoundedRectangle,
  Script,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  Widget,
  ZStack,
  gradient,
  useState,
} from "scripting"
import {
  ACCENT_PRESETS,
  DeviceConfig,
  ICON_PRESETS,
  ProbeMode,
  WIDGET_THEME_LIST,
  WidgetThemeId,
  clearProbeHistory,
  ensureHttpUrl,
  extractHostFromUrl,
  getCachedDashboard,
  getDeviceConfigs,
  getWidgetThemeId,
  getWidgetThemeSpec,
  isAlertNotificationEnabled,
  loadDashboard,
  normalizeDeviceConfig,
  probeSingle,
  resetDeviceConfigs,
  saveDeviceConfigs,
  setAlertNotificationEnabled,
  setWidgetThemeId,
  stateHex,
} from "./shared"

async function reloadWidgetsSilently(): Promise<void> {
  try {
    await Widget.reloadUserWidgets()
  } catch {
    try {
      Widget.reloadAll()
    } catch {
      // 忽略重载异常
    }
  }
}

function probeModeLabel(mode: ProbeMode): string {
  if (mode === "nas-auto") return "常规 NAS 多端口探活"
  if (mode === "health-json") return "健康 JSON 接口"
  return "HTTP 可达探针"
}

// 单个设备的编辑 / 新增页面
function DeviceEditorPage({
  initialDevice,
  isNew,
  canDelete,
  onSave,
  onDelete,
}: {
  initialDevice: DeviceConfig
  isNew: boolean
  canDelete: boolean
  onSave: (device: DeviceConfig) => void
  onDelete?: (id: string) => void
}) {
  const dismiss = Navigation.useDismiss()
  const [name, setName] = useState(initialDevice.name)
  const [shortName, setShortName] = useState(initialDevice.shortName)
  const [subtitle, setSubtitle] = useState(initialDevice.subtitle)
  const [hostLabel, setHostLabel] = useState(initialDevice.hostLabel)
  const [url, setUrl] = useState(initialDevice.url)
  const [mode, setMode] = useState<ProbeMode>(initialDevice.mode)
  const [timeoutText, setTimeoutText] = useState(String(initialDevice.timeout ?? 3))
  const [icon, setIcon] = useState(initialDevice.icon)
  const [accent, setAccent] = useState(initialDevice.accent)
  const [errorMsg, setErrorMsg] = useState("")
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState("")
  const [confirmDelete, setConfirmDelete] = useState(false)

  function buildCandidate(): DeviceConfig {
    const rawTarget = url.trim() || hostLabel.trim()
    return normalizeDeviceConfig({
      id: initialDevice.id,
      name,
      shortName: shortName.trim() || name.trim(),
      subtitle,
      hostLabel: hostLabel.trim() || extractHostFromUrl(rawTarget),
      url: ensureHttpUrl(rawTarget),
      mode,
      timeout: Number(timeoutText) || 3,
      icon,
      accent,
    })
  }

  function handleSave() {
    if (!name.trim()) {
      setErrorMsg("请填写设备名称")
      return
    }
    const rawTarget = url.trim() || (mode === "nas-auto" ? hostLabel.trim() : "")
    if (!rawTarget) {
      setErrorMsg("请填写探测地址或局域网 IP")
      return
    }
    setErrorMsg("")
    onSave(buildCandidate())
    dismiss()
  }

  async function handleTestProbe() {
    const rawTarget = url.trim() || (mode === "nas-auto" ? hostLabel.trim() : "")
    if (!rawTarget) {
      setTestResult("请先输入设备地址或 IP")
      return
    }
    setTesting(true)
    setTestResult("正在探测...")
    try {
      const candidate = buildCandidate()
      const res = await probeSingle(candidate)
      if (res.state === "ok") {
        setTestResult(
          `连接成功 · ${res.latency ?? "--"} ms${res.statusCode !== null ? ` · HTTP ${res.statusCode}` : ""}`,
        )
      } else if (res.state === "degraded") {
        setTestResult(
          `服务异常 · ${res.latency ?? "--"} ms${res.statusCode !== null ? ` · HTTP ${res.statusCode}` : ""}`,
        )
      } else {
        setTestResult("未响应（请确认设备已开机且与手机在同一局域网）")
      }
    } finally {
      setTesting(false)
    }
  }

  return (
    <NavigationStack>
      <List
        navigationTitle={isNew ? "添加设备" : "编辑设备"}
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          cancellationAction: <Button title="取消" action={() => dismiss()} />,
          confirmationAction: <Button title="保存" action={handleSave} />,
        }}
      >
        {errorMsg ? (
          <Section>
            <Text foregroundStyle="#FF453A" font="footnote">
              {errorMsg}
            </Text>
          </Section>
        ) : null}

        <Section header={<Text>基础信息</Text>}>
          <TextField title="设备名称" value={name} onChanged={setName} prompt="例如：绿联 NAS" />
          <TextField
            title="小尺寸简称"
            value={shortName}
            onChanged={setShortName}
            prompt="留空默认与设备名称一致"
          />
          <TextField
            title="副标题"
            value={subtitle}
            onChanged={setSubtitle}
            prompt="例如：NAS 探活 / 局域网探针"
          />
          <TextField
            title="IP / 主机标签"
            value={hostLabel}
            onChanged={setHostLabel}
            prompt="例如：192.168.1.15"
          />
        </Section>

        <Section
          header={<Text>探针设置</Text>}
          footer={
            <Text>
              “常规 NAS 多端口探活”会并发检测该 IP 的常用 NAS 端口（9999 / 80 / 5000 / 8080 / 8000 / 9000），任一响应即判定在线。
            </Text>
          }
        >
          <Picker
            title="探测模式"
            pickerStyle="menu"
            value={mode}
            onChanged={(v: string) => setMode(v as ProbeMode)}
          >
            <Text tag="nas-auto">常规 NAS 多端口探活</Text>
            <Text tag="http-reachable">HTTP 可达探针</Text>
            <Text tag="health-json">健康接口 (JSON)</Text>
          </Picker>
          <TextField
            title="探测地址 / IP"
            value={url}
            onChanged={setUrl}
            prompt="http://192.168.1.15:9999/ 或直接填 IP"
          />
          <TextField
            title="超时时间（秒）"
            value={timeoutText}
            onChanged={setTimeoutText}
            prompt="默认 3 秒"
          />
          <Button
            title={testing ? "正在测试连接..." : "测试当前设备连接"}
            action={() => {
              if (!testing) void handleTestProbe()
            }}
          />
          {testResult ? (
            <Text font="footnote" foregroundStyle="secondaryLabel">
              {testResult}
            </Text>
          ) : null}
        </Section>

        <Section header={<Text>图标与强调色</Text>}>
          <Picker title="预设图标" pickerStyle="menu" value={icon} onChanged={setIcon}>
            {ICON_PRESETS.map((item) => (
              <HStack key={item.symbol} tag={item.symbol} spacing={8}>
                <Image systemName={item.symbol} />
                <Text>{item.label}</Text>
              </HStack>
            ))}
          </Picker>
          <TextField
            title="SF Symbol 图标名"
            value={icon}
            onChanged={setIcon}
            prompt="例如：server.rack"
          />
          <Picker title="角标颜色" pickerStyle="menu" value={accent} onChanged={setAccent}>
            {ACCENT_PRESETS.map((item) => (
              <Text key={item.hex} tag={item.hex}>
                {`${item.label} (${item.hex})`}
              </Text>
            ))}
          </Picker>
          <HStack spacing={10} alignment="center">
            <ZStack frame={{ width: 32, height: 32 }}>
              <RoundedRectangle cornerRadius={10} fill={accent} opacity={0.18} frame={{ width: 32, height: 32 }} />
              <Image systemName={icon || "server.rack"} foregroundStyle={accent} font={15} fontWeight="semibold" />
            </ZStack>
            <VStack alignment="leading" spacing={2}>
              <Text font="subheadline" fontWeight="semibold">
                {name.trim() || "未命名设备"}
              </Text>
              <Text font="caption" foregroundStyle="secondaryLabel">
                {`${hostLabel.trim() || extractHostFromUrl(url) || "192.168.x.x"} · ${
                  subtitle.trim() || probeModeLabel(mode)
                }`}
              </Text>
            </VStack>
          </HStack>
        </Section>

        {!isNew && canDelete && onDelete ? (
          <Section>
            {confirmDelete ? (
              <HStack>
                <Button
                  title="确认删除该设备"
                  role="destructive"
                  action={() => {
                    onDelete(initialDevice.id)
                    dismiss()
                  }}
                />
                <Spacer />
                <Button title="取消" action={() => setConfirmDelete(false)} />
              </HStack>
            ) : (
              <Button
                title="删除此设备"
                role="destructive"
                action={() => setConfirmDelete(true)}
              />
            )}
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}

// 渐变背景色条预览（同时展示浅色与深色渐变效果）
function ThemeSwatch({
  lightColors,
  darkColors,
}: {
  lightColors: string[]
  darkColors: string[]
}) {
  return (
    <RoundedRectangle
      cornerRadius={8}
      fill={{
        light: gradient("linear", {
          colors: lightColors,
          startPoint: "topLeading",
          endPoint: "bottomTrailing",
        }),
        dark: gradient("linear", {
          colors: darkColors,
          startPoint: "topLeading",
          endPoint: "bottomTrailing",
        }),
      }}
      frame={{ width: 44, height: 26 }}
    />
  )
}

// 主配置页面
function DashboardSettingsApp() {
  const dismiss = Navigation.useDismiss()
  const [devices, setDevices] = useState<DeviceConfig[]>(() => getDeviceConfigs())
  const [themeId, setThemeId] = useState<WidgetThemeId>(() => getWidgetThemeId())
  const [notifyEnabled, setNotifyEnabled] = useState<boolean>(() => isAlertNotificationEnabled())
  const [busyMessage, setBusyMessage] = useState<string>("")
  const [statusBanner, setStatusBanner] = useState<string>("")
  const [confirmReset, setConfirmReset] = useState<boolean>(false)
  const [snapshot, setSnapshot] = useState(() => getCachedDashboard())

  async function syncAndReload(message: string) {
    setBusyMessage("正在刷新小组件...")
    try {
      const nextModel = await loadDashboard({ notify: false })
      setSnapshot(nextModel)
      await reloadWidgetsSilently()
      setStatusBanner(message)
    } finally {
      setBusyMessage("")
    }
  }

  async function openEditor(target: DeviceConfig | null) {
    const isNew = target === null
    const draft: DeviceConfig = target ?? {
      id: `dev_${Date.now().toString(36)}`,
      name: "",
      shortName: "",
      subtitle: "NAS 探活",
      hostLabel: "",
      icon: "server.rack",
      accent: "#4285F4",
      url: "http://192.168.1.",
      mode: "nas-auto",
      timeout: 3,
    }

    let updatedList: DeviceConfig[] | null = null

    await Navigation.present({
      element: (
        <DeviceEditorPage
          initialDevice={draft}
          isNew={isNew}
          canDelete={devices.length > 1}
          onSave={(saved) => {
            const next = isNew
              ? [...devices, saved]
              : devices.map((item) => (item.id === saved.id ? saved : item))
            updatedList = saveDeviceConfigs(next)
            setDevices(updatedList)
          }}
          onDelete={(id) => {
            const next = devices.filter((item) => item.id !== id)
            if (next.length > 0) {
              updatedList = saveDeviceConfigs(next)
              setDevices(updatedList)
            }
          }}
        />
      ),
    })

    if (updatedList) {
      await syncAndReload("设备配置已保存并同步到小组件")
    }
  }

  async function moveDevice(index: number, delta: -1 | 1) {
    const targetIndex = index + delta
    if (targetIndex < 0 || targetIndex >= devices.length) return
    const next = [...devices]
    const [moved] = next.splice(index, 1)
    next.splice(targetIndex, 0, moved)
    const saved = saveDeviceConfigs(next)
    setDevices(saved)
    await syncAndReload("设备顺序已更新")
  }

  async function handleSelectTheme(nextTheme: WidgetThemeId) {
    setThemeId(nextTheme)
    setWidgetThemeId(nextTheme)
    const spec = getWidgetThemeSpec(nextTheme)
    await reloadWidgetsSilently()
    setStatusBanner(`已切换为「${spec.name}」并同步到小组件`)
  }

  function handleToggleNotify(nextValue: boolean) {
    setNotifyEnabled(nextValue)
    setAlertNotificationEnabled(nextValue)
    setStatusBanner(nextValue ? "已开启设备离线/恢复通知" : "已关闭状态变更通知")
  }

  async function handlePreview(family: "systemSmall" | "systemMedium" | "systemLarge") {
    setBusyMessage("正在生成预览...")
    try {
      const nextModel = await loadDashboard({ notify: false })
      setSnapshot(nextModel)
      await reloadWidgetsSilently()
    } finally {
      setBusyMessage("")
    }
    await Widget.preview({ family })
  }

  async function handleClearHistory() {
    clearProbeHistory()
    await syncAndReload("已清空延迟趋势历史并重新检测")
  }

  async function handleResetDefaults() {
    const restored = resetDeviceConfigs()
    setDevices(restored)
    setConfirmReset(false)
    await syncAndReload("已恢复默认设备列表")
  }

  return (
    <NavigationStack>
      <List
        navigationTitle="家庭设备看板"
        navigationBarTitleDisplayMode="inline"
        toolbar={{
          topBarLeading: <Button title="完成" action={() => dismiss()} />,
          topBarTrailing: (
            <Button
              title="添加"
              action={() => {
                void openEditor(null)
              }}
            />
          ),
        }}
      >
        {busyMessage || statusBanner ? (
          <Section>
            <Text font="footnote" foregroundStyle={busyMessage ? "#4285F4" : "secondaryLabel"}>
              {busyMessage || statusBanner}
            </Text>
          </Section>
        ) : null}

        <Section
          header={<Text>{`设备列表（共 ${devices.length} 台）`}</Text>}
          footer={
            <Text>
              点击任意设备可自定义名称、IP、探活方式、图标和颜色；Small / Medium 小组件展示前 2 台，Large 展示前 3 台。
            </Text>
          }
        >
          {devices.map((device, index) => {
            const cachedResult = snapshot?.devices.find((d) => d.config.id === device.id)
            const dotColor = cachedResult ? stateHex(cachedResult.state) : "#8E8E93"
            const latencyText = cachedResult
              ? cachedResult.latency !== null
                ? `${cachedResult.latency} ms`
                : "未响应"
              : "未检测"

            return (
              <VStack key={device.id} alignment="leading" spacing={6} padding={{ vertical: 2 }}>
                <Button
                  action={() => {
                    void openEditor(device)
                  }}
                >
                  <HStack spacing={10} alignment="center">
                    <ZStack frame={{ width: 32, height: 32 }}>
                      <RoundedRectangle
                        cornerRadius={10}
                        fill={device.accent}
                        opacity={0.18}
                        frame={{ width: 32, height: 32 }}
                      />
                      <Image
                        systemName={device.icon}
                        foregroundStyle={device.accent}
                        font={14}
                        fontWeight="semibold"
                      />
                    </ZStack>
                    <VStack alignment="leading" spacing={2}>
                      <HStack spacing={6} alignment="center">
                        <Text font="headline" foregroundStyle="label" lineLimit={1}>
                          {device.name}
                        </Text>
                        <Circle fill={dotColor} frame={{ width: 7, height: 7 }} />
                      </HStack>
                      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                        {`${device.hostLabel} · ${device.subtitle} · ${latencyText}`}
                      </Text>
                    </VStack>
                    <Spacer />
                    <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
                  </HStack>
                </Button>

                {devices.length > 1 ? (
                  <HStack spacing={14}>
                    {index > 0 ? (
                      <Button
                        title="上移"
                        action={() => {
                          void moveDevice(index, -1)
                        }}
                      />
                    ) : null}
                    {index < devices.length - 1 ? (
                      <Button
                        title="下移"
                        action={() => {
                          void moveDevice(index, 1)
                        }}
                      />
                    ) : null}
                    <Spacer />
                    <Text font="caption2" foregroundStyle="tertiaryLabel">
                      {probeModeLabel(device.mode)}
                    </Text>
                  </HStack>
                ) : null}
              </VStack>
            )
          })}

          <Button
            title="＋ 添加新设备"
            action={() => {
              void openEditor(null)
            }}
          />
        </Section>

        <Section
          header={<Text>小组件渐变背景</Text>}
          footer={<Text>选择后会自动同步到桌面小组件，也可直接点下方预览查看效果。</Text>}
        >
          <Picker
            title="当前渐变主题"
            pickerStyle="menu"
            value={themeId}
            onChanged={(v: string) => {
              void handleSelectTheme(v as WidgetThemeId)
            }}
          >
            {WIDGET_THEME_LIST.map((item) => (
              <Text key={item.id} tag={item.id}>
                {item.name}
              </Text>
            ))}
          </Picker>

          {WIDGET_THEME_LIST.map((item) => (
            <Button
              key={item.id}
              action={() => {
                void handleSelectTheme(item.id)
              }}
            >
              <HStack spacing={10} alignment="center">
                <ThemeSwatch lightColors={item.lightColors} darkColors={item.darkColors} />
                <VStack alignment="leading" spacing={2}>
                  <Text font="subheadline" fontWeight="semibold" foregroundStyle="label">
                    {item.name}
                  </Text>
                  <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
                    {item.description}
                  </Text>
                </VStack>
                <Spacer />
                {themeId === item.id ? (
                  <Image systemName="checkmark.circle.fill" foregroundStyle="#4285F4" font={16} />
                ) : null}
              </HStack>
            </Button>
          ))}
        </Section>

        <Section header={<Text>小组件预览与操作</Text>}>
          <Toggle title="离线 / 恢复通知提醒" value={notifyEnabled} onChanged={handleToggleNotify} />
          <Button
            title="立即检测并刷新桌面小组件"
            action={() => {
              void syncAndReload("已完成全部设备检测并刷新小组件")
            }}
          />
          <Button
            title="预览 Medium 小组件（推荐）"
            action={() => {
              void handlePreview("systemMedium")
            }}
          />
          <Button
            title="预览 Small 小组件"
            action={() => {
              void handlePreview("systemSmall")
            }}
          />
          <Button
            title="预览 Large 小组件"
            action={() => {
              void handlePreview("systemLarge")
            }}
          />
        </Section>

        <Section header={<Text>数据维护</Text>}>
          <Button
            title="清空延迟趋势历史"
            action={() => {
              void handleClearHistory()
            }}
          />
          {confirmReset ? (
            <HStack>
              <Button
                title="确认恢复默认设备"
                role="destructive"
                action={() => {
                  void handleResetDefaults()
                }}
              />
              <Spacer />
              <Button title="取消" action={() => setConfirmReset(false)} />
            </HStack>
          ) : (
            <Button
              title="恢复默认设备列表"
              role="destructive"
              action={() => setConfirmReset(true)}
            />
          )}
        </Section>
      </List>
    </NavigationStack>
  )
}

async function main() {
  try {
    await Navigation.present({ element: <DashboardSettingsApp /> })
  } finally {
    Script.exit()
  }
}

void main()
