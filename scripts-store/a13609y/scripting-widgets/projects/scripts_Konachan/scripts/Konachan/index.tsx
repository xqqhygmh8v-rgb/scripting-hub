/**
 * Konachan 小组件 · 设置页（index.tsx）
 * 打开脚本 → 直接进入设置界面。保存后写入 appGroup/config.json，小组件下次刷新即生效。
 */

// FileManager 是全局，不是 'scripting' 的导出（import 它真机是 undefined）。
import {
  Button,
  HStack,
  Navigation,
  NavigationStack,
  Picker,
  ScrollView,
  Script,
  Spacer,
  Text,
  TextField,
  Toggle,
  VStack,
  Widget,
  useState,
} from 'scripting'

const ROOT = FileManager.appGroupDocumentsDirectory + '/konachan-widget'
const CONFIG_FILE = ROOT + '/config.json'
const IMG_DIR = ROOT + '/images'

const DEFAULT_CONFIG: Record<string, string> = {
  COOLDOWN: '30',
  PIN: 'false',
  SHOW_S: 'true',
  SHOW_Q: 'true',
  SHOW_E: 'false',
  TAGS: '',
  SORT: '随机',
  PERIOD: '三年内',
  RATIO_CUSTOM: 'true',
  RATIO_TOL: '10',
  RATIO_SMALL: '跟随',
  RATIO_MEDIUM: '跟随',
  RATIO_LARGE: '跟随',
  RATIO_XLARGE: '跟随',
  RATIO_MODE: '自动',
  MIN_W: '1024',
  EX_NIPPLE: 'false',
  EX_WHITE: 'true',
  EXCLUDE_EXTRA: '',
  SHOW_INFO: 'false',
  DEBUG: 'false',
}

function readConfigFile(): Record<string, string> {
  try {
    if (!FileManager.existsSync(ROOT)) FileManager.createDirectorySync(ROOT, true)
    if (!FileManager.existsSync(CONFIG_FILE)) return Object.assign({}, DEFAULT_CONFIG)
    const txt = FileManager.readAsStringSync(CONFIG_FILE)
    const o = JSON.parse(txt || '{}')
    return Object.assign({}, DEFAULT_CONFIG, o || {})
  } catch (e) {
    return Object.assign({}, DEFAULT_CONFIG)
  }
}

function writeConfigFile(v: Record<string, string>) {
  try {
    if (!FileManager.existsSync(ROOT)) FileManager.createDirectorySync(ROOT, true)
    FileManager.writeAsStringSync(CONFIG_FILE, JSON.stringify(v))
    return true
  } catch (e) {
    return false
  }
}

const RATIO_OPTIONS = ['跟随', '方图', '横图', '竖图', '不限']
const PERIOD_OPTIONS = ['不限', '一天内', '一周内', '一个月内', '三个月内', '半年内', '一年内', '两年内', '三年内', '六年内']
const MINW_OPTIONS = ['720', '1024', '1280', '1500']

function Section({ title, children }: { title: string; children: any }) {
  return (
    <VStack alignment="leading" spacing={10} padding={14}
      frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      background={{ style: 'secondarySystemGroupedBackground', shape: { type: 'rect', cornerRadius: 14, style: 'continuous' } }}>
      <Text font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel">{title}</Text>
      {children}
    </VStack>
  )
}

function SwitchRow({ title, value, onChanged }: { title: string; value: boolean; onChanged: (v: boolean) => void }) {
  // 真机证实：没 title/children 的 Toggle 什么都不渲染（整个开关消失）。
  // 用官方示例的写法，标题交给 Toggle 自己。
  return <Toggle title={title} value={value} onChanged={onChanged} />
}

function PickerRow({ title, value, options, onChanged }: { title: string; value: string; options: string[]; onChanged: (v: string) => void }) {
  return (
    <HStack spacing={8}>
      <Text font="body">{title}</Text>
      <Spacer />
      <Picker title={title} labelsHidden value={value} onChanged={onChanged} pickerStyle="menu">
        {options.map(o => <Text key={o} tag={o}>{o}</Text>)}
      </Picker>
    </HStack>
  )
}

function NumberRow({ title, value, onChanged, prompt }: { title: string; value: string; onChanged: (v: string) => void; prompt?: string }) {
  return (
    <HStack spacing={8}>
      <Text font="body">{title}</Text>
      <Spacer />
      <TextField title={title} value={value} onChanged={onChanged} prompt={prompt || ''}
        frame={{ width: 90 }} multilineTextAlignment="trailing" labelsHidden textFieldStyle="roundedBorder" />
    </HStack>
  )
}

function SettingsPage() {
  const saved = readConfigFile()
  const [cooldown, setCooldown] = useState(saved.COOLDOWN)
  const [pin, setPin] = useState(saved.PIN === 'true')
  const [s, setS] = useState(saved.SHOW_S !== 'false')
  const [q, setQ] = useState(saved.SHOW_Q !== 'false')
  const [e, setE] = useState(saved.SHOW_E === 'true')
  const [tags, setTags] = useState(saved.TAGS)
  const [sort, setSort] = useState(saved.SORT)
  const [period, setPeriod] = useState(saved.PERIOD)
  const [ratioCustom, setRatioCustom] = useState(saved.RATIO_CUSTOM !== 'false')
  const [ratioTol, setRatioTol] = useState(saved.RATIO_TOL)
  const [ratioMode, setRatioMode] = useState(saved.RATIO_MODE)
  const [ratioSmall, setRatioSmall] = useState(saved.RATIO_SMALL)
  const [ratioMedium, setRatioMedium] = useState(saved.RATIO_MEDIUM)
  const [ratioLarge, setRatioLarge] = useState(saved.RATIO_LARGE)
  const [ratioXLarge, setRatioXLarge] = useState(saved.RATIO_XLARGE)
  const [minW, setMinW] = useState(saved.MIN_W)
  const [exNipple, setExNipple] = useState(saved.EX_NIPPLE === 'true')
  const [exWhite, setExWhite] = useState(saved.EX_WHITE !== 'false')
  const [excludeExtra, setExcludeExtra] = useState(saved.EXCLUDE_EXTRA)
  const [showInfo, setShowInfo] = useState(saved.SHOW_INFO === 'true')
  const [debug, setDebug] = useState(saved.DEBUG === 'true')
  const [tip, setTip] = useState('')

  const collect = (): Record<string, string> => ({
    COOLDOWN: cooldown.trim() || '30',
    PIN: pin ? 'true' : 'false',
    SHOW_S: s ? 'true' : 'false',
    SHOW_Q: q ? 'true' : 'false',
    SHOW_E: e ? 'true' : 'false',
    TAGS: tags.trim(),
    SORT: sort,
    PERIOD: period,
    RATIO_CUSTOM: ratioCustom ? 'true' : 'false',
    RATIO_TOL: ratioTol.trim() || '10',
    RATIO_SMALL: ratioSmall,
    RATIO_MEDIUM: ratioMedium,
    RATIO_LARGE: ratioLarge,
    RATIO_XLARGE: ratioXLarge,
    RATIO_MODE: ratioMode,
    MIN_W: minW,
    EX_NIPPLE: exNipple ? 'true' : 'false',
    EX_WHITE: exWhite ? 'true' : 'false',
    EXCLUDE_EXTRA: excludeExtra.trim(),
    SHOW_INFO: showInfo ? 'true' : 'false',
    DEBUG: debug ? 'true' : 'false',
  })

  async function save(reload: boolean) {
    const ok = writeConfigFile(collect())
    setTip(ok ? (reload ? '已保存，正在刷新小组件…' : '已保存') : '保存失败：无写入权限')
    if (ok && reload) {
      try { Widget.reloadAll() } catch (err) {}
    }
  }

  async function clearHistory() {
    try {
      // 状态已按「尺寸 + 组件参数」分槽：删掉旧 state.json 和所有 state-<槽>.json，
      // 再删整个图片目录里的文件（旧 q/e 图也不会残留）。单个文件删失败不挡住其余的。
      let n = 0
      for (const name of FileManager.existsSync(ROOT) ? FileManager.readDirectorySync(ROOT) : []) {
        const base = name.split('/').pop() || ''
        if (!/^state(-.*)?\.json$/.test(base)) continue
        try { FileManager.removeSync(name.startsWith('/') ? name : ROOT + '/' + name); n++ } catch (e) {}
      }
      if (FileManager.existsSync(IMG_DIR)) {
        for (const name of FileManager.readDirectorySync(IMG_DIR)) {
          try { FileManager.removeSync(name.startsWith('/') ? name : IMG_DIR + '/' + name) } catch (e) {}
        }
      }
      Widget.reloadAll()
      setTip('已清空浏览历史与图片缓存（' + n + ' 个组件状态），下次刷新会重新取图')
    } catch (e) {
      setTip('清空失败：' + String(e))
    }
  }

  return (
    <NavigationStack>
    <ScrollView navigationTitle="Konachan 设置">
      <VStack alignment="leading" spacing={14} padding={16}>

        <Section title="换图">
          <NumberRow title="换图间隔（分钟，0 = 每次刷新都换）" value={cooldown} onChanged={setCooldown} prompt="30" />
          <SwitchRow title="锁定当前图（不换图、不联网）" value={pin} onChanged={setPin} />
        </Section>

        <Section title="分级（至少留一个）">
          <SwitchRow title="全年龄（s）" value={s} onChanged={setS} />
          <SwitchRow title="擦边（q，会走 konachan.com）" value={q} onChanged={setQ} />
          <SwitchRow title="工口（e，素材较少）" value={e} onChanged={setE} />
        </Section>

        <Section title="内容">
          <VStack alignment="leading" spacing={6}>
            <Text font="body">标签</Text>
            <TextField title="标签" value={tags} onChanged={setTags}
              prompt="空格 = 全部满足，逗号 = 任意一个，留空 = 随机" labelsHidden textFieldStyle="roundedBorder" />
            <Text font="caption" foregroundStyle="secondaryLabel">
              中文会自动转标签：初音 → hatsune_miku。常用：landscape、sky、clouds、hatsune_miku
            </Text>
          </VStack>
          <PickerRow title="排序" value={sort} options={['随机', '热度', '权重']} onChanged={setSort} />
          <PickerRow title="时段" value={period} options={PERIOD_OPTIONS} onChanged={setPeriod} />
        </Section>

        <Section title="画幅">
          <SwitchRow title="按理想比例 ±容忍（关 = 粗分档）" value={ratioCustom} onChanged={setRatioCustom} />
          <NumberRow title="容忍百分比（5–50）" value={ratioTol} onChanged={setRatioTol} prompt="10" />
          <PickerRow title="尺寸适配（默认值）" value={ratioMode} options={['自动', '方图', '横图', '竖图', '不限']} onChanged={setRatioMode} />
          <PickerRow title="小号覆盖" value={ratioSmall} options={RATIO_OPTIONS} onChanged={setRatioSmall} />
          <PickerRow title="中号覆盖" value={ratioMedium} options={RATIO_OPTIONS} onChanged={setRatioMedium} />
          <PickerRow title="大号覆盖" value={ratioLarge} options={RATIO_OPTIONS} onChanged={setRatioLarge} />
          <PickerRow title="超大号覆盖" value={ratioXLarge} options={RATIO_OPTIONS} onChanged={setRatioXLarge} />
        </Section>

        <Section title="过滤">
          <PickerRow title="最小短边（按原图）" value={minW} options={MINW_OPTIONS} onChanged={setMinW} />
          <SwitchRow title="排除露点（nipples）" value={exNipple} onChanged={setExNipple} />
          <SwitchRow title="排除白底 / 透明底" value={exWhite} onChanged={setExWhite} />
          <VStack alignment="leading" spacing={6}>
            <Text font="body">自定义排除标签</Text>
            <TextField title="自定义排除标签" value={excludeExtra} onChanged={setExcludeExtra} prompt="逗号分隔，例如 guro, vore" labelsHidden textFieldStyle="roundedBorder" />
          </VStack>
        </Section>

        <Section title="显示">
          <SwitchRow title="左下角显示分辨率 / 评分" value={showInfo} onChanged={setShowInfo} />
          <SwitchRow title="调试角标" value={debug} onChanged={setDebug} />
        </Section>

        <VStack spacing={10}>
          <Button title="保存" systemImage="checkmark" action={() => save(false)} buttonStyle="borderedProminent" />
          <Button title="保存并刷新小组件" systemImage="arrow.clockwise" action={() => save(true)} buttonStyle="borderedProminent" />
          <Button title="预览中号小组件" systemImage="rectangle.on.rectangle" action={() => {
            void (async () => {
              try {
                await save(false)
                await Widget.preview({ family: 'systemMedium' })
              } catch (err) { setTip('预览失败：' + String(err)) }
            })()
          }} />
          <Button title="清空历史与黑名单" systemImage="trash" role="destructive" action={clearHistory} />
        </VStack>

        {tip ? <Text font="caption" foregroundStyle="secondaryLabel">{tip}</Text> : null}

        <Text font="caption2" foregroundStyle="tertiaryLabel" padding={{ bottom: 20 }}>
          设置保存在 Scripting 的 App Group 里，小组件每次刷新时读取。
          换图间隔填 0 会每次刷新都联网取新图；iOS 的小组件刷新频率由系统决定，通常最短 15 分钟左右。
        </Text>
      </VStack>
    </ScrollView>
    </NavigationStack>
  )
}

// index.tsx 无条件 present（真实脚本惯例；camera_control 也跑 index.tsx，别用 env 守卫挡掉）。
// 关闭或出错后都要 Script.exit()，否则脚本不退出。
Navigation.present({ element: <SettingsPage /> })
  .catch((e: any) => console.error(e))
  .finally(() => Script.exit())
