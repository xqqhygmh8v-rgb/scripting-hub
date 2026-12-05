import { Widget, ZStack, VStack, HStack, Text, Capsule, Image } from 'scripting'
import {
  AllConfig,
  ProviderData,
  ProviderId,
  PROVIDER_ORDER,
  PROVIDER_NAMES,
  loadConfig,
  saveConfig,
  loadProviderCache,
  saveProviderCache,
  credentialOf,
  bgSmallPath,
  bgMediumPath,
  bgLargePath,
  bgXLargePath,
} from './config'
import { fetchGptData } from './gpt'
import { fetchDeepseekData } from './deepseek'
import { fetchElevenlabsData } from './elevenlabs'
import { fetchAntigravityData } from './antigravity'
import { fmtClock, tokenExp, extractToken } from './util'

/* v1.2 视觉基线（GPT「视觉施工基线 V1.0」+ 用户拍板）：
   半透明白卡浮在紫蓝→白渐变上，主数字深色大字为第一焦点，点缀色只进
   家名点与进度条。卡面 alpha 与四家点缀色都收在下面一组常量里，
   换色/调透只改这一处。
   v1.2.1：底图换更淡的 v3 母版、卡面 alpha 0.62→0.45 更透；
   DeepSeek 按用户拍板也画进度条——余额相对设置里「满格参考」的示意
   长度（见 buildRow 换算），不是剩余率，四家条基线因此对齐。 */
const CARD_BG = 'rgba(255,255,255,0.76)'
const INK = '#29283C' // 主文字/主数字
const SUB = '#7E8195' // 次级文字（指标说明、状态注）
const AUX = '#A2A4B4' // 辅助细节
const TRACK = '#E8E7EF' // 进度条轨道
const DIVIDER = '#DAD9E6' // 中号通卡分割线
const DOT_GREY = '#B9BCC8' // 无数据（未设置/失败）时的家名点
const FALLBACK_BG = '#EEF0FE'

/** 四家点缀色：同明度/饱和度档位重配（低饱和、通透）——薄荷绿/雾蓝/粉紫藤/杏金 */
const ACCENTS = {
  gpt: '#65BDA3',
  deepseek: '#7294CB',
  elevenlabs: '#A984C2',
  antigravity: '#D0A053',
} as const

type Accent = (typeof ACCENTS)[ProviderId]

type Family = 'small' | 'medium' | 'large' | 'xlarge'

// 实机量得（iPhone 17 Pro Max）：small 176×176、medium 376×169（H/W≈0.45）、
// large 378×388（H/W≈1.03）、extraLarge 378×604（H/W≈1.60）——四档分开判定
function familyOf(W: number, H: number): Family {
  if (W < 250) return 'small'
  if (H < W * 0.72) return 'medium'
  if (H < W * 1.32) return 'large'
  return 'xlarge'
}

type RowStatus = '在线' | '缓存' | '未设置' | '已过期' | '异常'

type Row = {
  id: ProviderId
  name: string
  data: ProviderData | null
  status: RowStatus
  updatedAt: number
}

type FetchResult =
  | { ok: true; data: ProviderData }
  | { ok: false; reason: string; error: string }

function fetchProvider(id: ProviderId, config: AllConfig): Promise<FetchResult> {
  switch (id) {
    case 'gpt':
      return fetchGptData(config.gpt.accessToken, config.gpt.accountId)
    case 'deepseek':
      return fetchDeepseekData(config.deepseek.apiKey)
    case 'elevenlabs':
      return fetchElevenlabsData(config.elevenlabs.apiKey)
    case 'antigravity':
      return fetchAntigravityData(config.antigravity.refreshToken)
  }
}

function statusText(row: Row): string {
  return row.status === '缓存' && row.updatedAt
    ? `缓存 ${fmtClock(row.updatedAt)}`
    : row.status
}

/** 非在线状态的小注（在线不显示，保持卡面干净） */
function statusNote(row: Row): string {
  return row.status === '在线' ? '' : statusText(row)
}

function placeholderOf(row: Row, long: boolean): string {
  if (long) {
    return row.status === '未设置'
      ? '还没设置凭证'
      : row.status === '已过期'
        ? '凭证已过期，去设置页更新'
        : '查询失败，稍后自动重试'
  }
  return row.status === '未设置' ? '未设置' : row.status === '已过期' ? '已过期' : '查询失败'
}

/** 家名点：有数据用该家点缀色；未设置/失败无数据时灰点（配灰字，见 NameRow） */
function dotFill(row: Row) {
  return row.data ? ACCENTS[row.id] : DOT_GREY
}

/** 细进度条：轨道 #E8E7EF + 点缀色填充（=剩余比例），全圆头、无发光无描边 */
function AccentBar({
  pct,
  width,
  height,
  color,
}: {
  pct: number
  width: number
  height: number
  color: Accent
}) {
  return (
    <ZStack alignment={'leading'} frame={{ width, height }}>
      <Capsule fill={TRACK} frame={{ width, height }} />
      {pct > 0 ? (
        <Capsule
          fill={color}
          frame={{ width: Math.max((width * pct) / 100, height), height }}
        />
      ) : (
        <ZStack />
      )}
    </ZStack>
  )
}

function BgImage({ family, W, H }: { family: Family; W: number; H: number }) {
  const path =
    family === 'small'
      ? bgSmallPath
      : family === 'medium'
        ? bgMediumPath
        : family === 'xlarge'
          ? bgXLargePath
          : bgLargePath
  const img = UIImage.fromFile(path)
  if (!img) return <ZStack />
  return <Image image={img} resizable frame={{ width: W, height: H }} clipped />
}

/* ---------------- 卡片数据模型：把 ProviderData 拆成卡内四级排版 ----------------
   主数字（第一焦点）/ 指标说明 / 辅助细节（一行）/ 进度条比例：
   ChatGPT 主=5h 剩余、辅助=周剩余；DeepSeek 主=余额、条=相对满格参考的
   示意比例（buildRow 已换算进 percentRemaining）；ElevenLabs 主=字符
   剩余%、辅助=已用/上限；Antigravity 主=最紧桶、辅助=重置时间。 */

type CardModel = {
  hero: string
  metric: string
  aux: string // 大号/轮换版辅助行
  auxWide: string // 特大号辅助行（宽卡，可追加重置时间）
  auxMedium: string // 中号行内辅助（指标+辅助合并一行）
  gridLabel: string // 小号格标签
  pct: number | null // 进度条（null = 不画条）
}

function windowPct(label: string, re: RegExp): number | null {
  const m = label.match(re)
  return m ? Number(m[1]) : null
}

function gptModel(data: ProviderData): CardModel {
  const five = windowPct(data.primaryLabel, /5h 剩 (\d+)%/)
  const week = windowPct(data.primaryLabel, /周 剩 (\d+)%/)
  const heroPct = five ?? week ?? data.percentRemaining
  const metric = five !== null ? '5h 剩余' : '周剩余'
  const aux = five !== null && week !== null ? `周剩余 ${week}%` : ''
  return {
    hero: heroPct !== null ? `${heroPct}%` : data.primaryLabel,
    metric,
    aux,
    auxWide: [aux, data.resetLabel].filter(Boolean).join(' · '),
    auxMedium: five !== null && week !== null ? `5h 剩余 · 周剩 ${week}%` : metric,
    gridLabel: five !== null && week !== null ? `5h余 · 周${week}%` : metric,
    pct: heroPct,
  }
}

function deepseekModel(data: ProviderData): CardModel {
  return {
    hero: data.primaryLabel,
    metric: '可用余额',
    aux: data.detailLabel,
    auxWide: data.detailLabel,
    auxMedium: data.detailLabel,
    gridLabel: '可用余额',
    // v1.2.1 起画条：percentRemaining 已由 buildRow 按满格参考换算（示意比例、非剩余率）
    pct: data.percentRemaining,
  }
}

function elevenlabsModel(data: ProviderData): CardModel {
  const pct = data.percentRemaining
  const auxBase = data.detailLabel.split(' · ')[0] // 「已用 249 / 10,000 字符」（去掉套餐名尾巴）
  return {
    hero: pct !== null ? `${pct}%` : data.primaryLabel,
    metric: '字符剩余',
    aux: auxBase,
    auxWide: [data.detailLabel, data.resetLabel].filter(Boolean).join(' · '),
    auxMedium: `字符剩余 · ${auxBase}`,
    gridLabel: '字符剩余',
    pct,
  }
}

function antigravityModel(data: ProviderData): CardModel {
  const parts: { label: string; pct: number }[] = []
  for (const seg of data.primaryLabel.split(' · ')) {
    const m = seg.match(/^(.+) 剩 (\d+)%$/)
    if (m) parts.push({ label: m[1], pct: Number(m[2]) })
  }
  const heroPct = data.percentRemaining
  const heroPart = parts.find((p) => p.pct === heroPct) ?? parts[0]
  const metricOf = (label: string) =>
    label === '周' ? '周剩余' : label === '5h' ? '5h 剩余' : `${label} 剩余`
  const metric = heroPart ? metricOf(heroPart.label) : ''
  const others = parts
    .filter((p) => p !== heroPart)
    .map((p) => `${p.label} 剩 ${p.pct}%`)
  return {
    hero: heroPct !== null ? `${heroPct}%` : data.primaryLabel,
    metric,
    aux: data.resetLabel,
    // 特大号辅助行宽有限：本组另一桶在时，不再叠加其他组信息（detailLabel），防一行截断
    auxWide: [...others, ...(others.length === 0 ? [data.detailLabel] : []), data.resetLabel]
      .filter(Boolean)
      .join(' · '),
    auxMedium: [metric, ...others, data.resetLabel].filter(Boolean).join(' · '),
    gridLabel: metric,
    pct: heroPct,
  }
}

function modelOf(row: Row): CardModel | null {
  if (!row.data) return null
  switch (row.id) {
    case 'gpt':
      return gptModel(row.data)
    case 'deepseek':
      return deepseekModel(row.data)
    case 'elevenlabs':
      return elevenlabsModel(row.data)
    case 'antigravity':
      return antigravityModel(row.data)
  }
}

/* ---------------- 共用小件 ---------------- */

/** 家名行：点缀色点 + 家名 + 非在线状态小注；无数据时点灰、字灰 */
function NameRow({
  row,
  nameSize,
  dotSize,
  noteSize,
}: {
  row: Row
  nameSize: number
  dotSize: number
  noteSize: number
}) {
  const note = statusNote(row)
  return (
    <HStack spacing={5} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Capsule fill={dotFill(row)} frame={{ width: dotSize, height: dotSize }} />
      <Text
        font={nameSize}
        fontWeight={'semibold'}
        foregroundStyle={row.data ? INK : SUB}
        lineLimit={1}
      >
        {row.name}
      </Text>
      {note ? (
        <Text font={noteSize} foregroundStyle={AUX} lineLimit={1}>
          {note}
        </Text>
      ) : (
        <ZStack />
      )}
    </HStack>
  )
}

/** 大号/特大号标题行：组件名 + 更新时间（直接落在渐变上，不套卡） */
function TitleRow({ latest }: { latest: number }) {
  return (
    <HStack spacing={8} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <Text font={14.5} fontWeight={'semibold'} foregroundStyle={INK} lineLimit={1}>
        AI 用量总管
      </Text>
      <Text font={9.5} foregroundStyle={SUB} lineLimit={1}>
        {latest ? `更新 ${fmtClock(latest)}` : ''}
      </Text>
    </HStack>
  )
}

function EmptyCard({ width, height }: { width: number; height: number }) {
  return (
    <VStack
      alignment={'leading'}
      spacing={0}
      padding={16}
      frame={{ width, height, alignment: 'topLeading' }}
      background={{ style: CARD_BG, shape: { type: 'rect', cornerRadius: 22 } }}
    >
      <Text font={12} foregroundStyle={SUB} lineLimit={3}>
        还没有启用任何供应商，点开脚本在设置页开启并粘贴凭证
      </Text>
    </VStack>
  )
}

/* ---------------- 大号：标题 + 2×2 田字格（用户拍板听 GPT） ----------------
   几何（378×388）：左右边距 12、标题 18、卡 172×160、卡间距 10/7。
   卡高按字标避让由规格 164 收至 160：内容底边 361pt，背景右下 ALALEI
   字形顶 363.4pt，卡不压字标（预算明细见 BUILD-REPORT v1.2 章节）。 */

function LargeCard({ row }: { row: Row }) {
  const model = modelOf(row)
  return (
    <VStack
      alignment={'leading'}
      spacing={0}
      padding={13}
      frame={{ width: 172, height: 160, alignment: 'topLeading' }}
      background={{ style: CARD_BG, shape: { type: 'rect', cornerRadius: 22 } }}
    >
      <NameRow row={row} nameSize={13.5} dotSize={7} noteSize={9} />
      {model ? (
        <VStack alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <HStack spacing={0} padding={{ top: 18 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <Text font={26} fontWeight={'bold'} foregroundStyle={INK} lineLimit={1}>
              {model.hero}
            </Text>
            <Text font={10} foregroundStyle={SUB} padding={{ leading: 6 }} lineLimit={1}>
              {model.metric}
            </Text>
          </HStack>
          {model.pct !== null ? (
            <VStack alignment={'leading'} spacing={0} padding={{ top: 16 }}>
              <AccentBar pct={model.pct} width={146} height={5} color={ACCENTS[row.id]} />
            </VStack>
          ) : (
            <ZStack />
          )}
          {model.aux ? (
            <Text
              font={9}
              foregroundStyle={AUX}
              padding={{ top: model.pct !== null ? 10 : 31 }}
              lineLimit={1}
            >
              {model.aux}
            </Text>
          ) : (
            <ZStack />
          )}
        </VStack>
      ) : (
        <Text font={11} foregroundStyle={SUB} padding={{ top: 14 }} lineLimit={3}>
          {placeholderOf(row, true)}
        </Text>
      )}
    </VStack>
  )
}

function LargeView({ rows, latest }: { rows: Row[]; latest: number }) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const side = Math.max(0, (W - 354) / 2)
  const gridRows: Row[][] = []
  for (let i = 0; i < rows.length; i += 2) gridRows.push(rows.slice(i, i + 2))
  return (
    <ZStack alignment={'topLeading'} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }} background={{ style: FALLBACK_BG, shape: { type: 'rect', cornerRadius: 0 } }}>
      <BgImage family={'large'} W={W} H={H} />
      <VStack
        alignment={'leading'}
        spacing={0}
        padding={{ top: 10, leading: side, trailing: side }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <TitleRow latest={latest} />
        {rows.length === 0 ? (
          <VStack alignment={'leading'} spacing={0} padding={{ top: 6 }}>
            <EmptyCard width={354} height={100} />
          </VStack>
        ) : (
          gridRows.map((pair, gi) => (
            <HStack
              key={pair[0].id}
              spacing={10}
              padding={{ top: gi === 0 ? 6 : 7 }}
              frame={{ maxWidth: 'infinity', alignment: 'leading' }}
            >
              <LargeCard row={pair[0]} />
              {pair[1] ? <LargeCard row={pair[1]} /> : <ZStack frame={{ width: 172, height: 160 }} />}
            </HStack>
          ))
        )}
      </VStack>
    </ZStack>
  )
}

/* ---------------- 特大号：标题 + 四张纵向宽卡 ----------------
   几何（378×604）：边距 12、标题 18、卡 354×128、卡间距 8/6。
   卡高按字标避让由规格 132 收至 128：内容底边 568pt < 字形顶 572.5pt。 */

function XLargeCard({ row }: { row: Row }) {
  const model = modelOf(row)
  return (
    <VStack
      alignment={'leading'}
      spacing={0}
      padding={14}
      frame={{ width: 354, height: 128, alignment: 'topLeading' }}
      background={{ style: CARD_BG, shape: { type: 'rect', cornerRadius: 22 } }}
    >
      <NameRow row={row} nameSize={13.5} dotSize={7} noteSize={9} />
      {model ? (
        <VStack alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <HStack spacing={0} padding={{ top: 12 }} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <Text font={28} fontWeight={'bold'} foregroundStyle={INK} lineLimit={1}>
              {model.hero}
            </Text>
            <VStack alignment={'leading'} spacing={2} padding={{ leading: 10 }}>
              <Text font={10} foregroundStyle={SUB} lineLimit={1}>
                {model.metric}
              </Text>
              {model.auxWide ? (
                <Text font={9} foregroundStyle={AUX} lineLimit={1}>
                  {model.auxWide}
                </Text>
              ) : (
                <ZStack />
              )}
            </VStack>
          </HStack>
          {model.pct !== null ? (
            <VStack alignment={'leading'} spacing={0} padding={{ top: 14 }}>
              <AccentBar pct={model.pct} width={326} height={5} color={ACCENTS[row.id]} />
            </VStack>
          ) : (
            <ZStack />
          )}
        </VStack>
      ) : (
        <Text font={11} foregroundStyle={SUB} padding={{ top: 14 }} lineLimit={3}>
          {placeholderOf(row, true)}
        </Text>
      )}
    </VStack>
  )
}

function XLargeView({ rows, latest }: { rows: Row[]; latest: number }) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const side = Math.max(0, (W - 354) / 2)
  return (
    <ZStack alignment={'topLeading'} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }} background={{ style: FALLBACK_BG, shape: { type: 'rect', cornerRadius: 0 } }}>
      <BgImage family={'xlarge'} W={W} H={H} />
      <VStack
        alignment={'leading'}
        spacing={0}
        padding={{ top: 12, leading: side, trailing: side }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <TitleRow latest={latest} />
        {rows.length === 0 ? (
          <VStack alignment={'leading'} spacing={0} padding={{ top: 8 }}>
            <EmptyCard width={354} height={100} />
          </VStack>
        ) : (
          rows.map((row, i) => (
            <VStack
              key={row.id}
              alignment={'leading'}
              spacing={0}
              padding={{ top: i === 0 ? 8 : 6 }}
              frame={{ maxWidth: 'infinity', alignment: 'leading' }}
            >
              <XLargeCard row={row} />
            </VStack>
          ))
        )}
      </VStack>
    </ZStack>
  )
}

/* ---------------- 中号：一张通卡包四行 ----------------
   几何（376×169）：通卡 360×140（规格 153 按字标避让收高：卡底边 149pt
   < 字形顶 151.1pt），上边距 9、左右边距 8；行高约 28、0.5 分割线。 */

function MediumRow({ row }: { row: Row }) {
  const model = modelOf(row)
  return (
    <HStack spacing={8} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <HStack spacing={5} frame={{ width: 102, alignment: 'leading' }}>
        <Capsule fill={dotFill(row)} frame={{ width: 6, height: 6 }} />
        <Text
          font={11.5}
          fontWeight={'semibold'}
          foregroundStyle={row.data ? INK : SUB}
          lineLimit={1}
        >
          {row.name}
        </Text>
      </HStack>
      {model ? (
        <VStack alignment={'leading'} spacing={0}>
          <HStack spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
            <Text font={15.5} fontWeight={'bold'} foregroundStyle={INK} lineLimit={1}>
              {model.hero}
            </Text>
            <Text font={8.2} foregroundStyle={AUX} padding={{ leading: 6 }} lineLimit={1}>
              {model.auxMedium}
            </Text>
          </HStack>
          {model.pct !== null ? (
            <VStack alignment={'leading'} spacing={0} padding={{ top: 3 }}>
              <AccentBar pct={model.pct} width={226} height={3} color={ACCENTS[row.id]} />
            </VStack>
          ) : (
            <ZStack />
          )}
        </VStack>
      ) : (
        <Text font={11} foregroundStyle={SUB} lineLimit={1}>
          {placeholderOf(row, false)}
        </Text>
      )}
    </HStack>
  )
}

function MediumView({ rows, latest }: { rows: Row[]; latest: number }) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const side = Math.max(0, (W - 360) / 2)
  const visible = rows.slice(0, 4)
  return (
    <ZStack alignment={'topLeading'} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }} background={{ style: FALLBACK_BG, shape: { type: 'rect', cornerRadius: 0 } }}>
      <BgImage family={'medium'} W={W} H={H} />
      <VStack
        alignment={'leading'}
        spacing={0}
        padding={{ top: 9, leading: side, trailing: side }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        <VStack
          alignment={'leading'}
          spacing={0}
          padding={{ top: 10, bottom: 9, leading: 10, trailing: 10 }}
          frame={{ width: 360, height: 140, alignment: 'topLeading' }}
          background={{ style: CARD_BG, shape: { type: 'rect', cornerRadius: 20 } }}
        >
          {visible.length === 0 ? (
            <Text font={11} foregroundStyle={SUB} lineLimit={3}>
              还没有启用任何供应商，点开脚本在设置页开启并粘贴凭证
            </Text>
          ) : (
            visible.map((row, i) => (
              <VStack key={row.id} alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
                {i > 0 ? (
                  <VStack alignment={'leading'} spacing={0} padding={{ top: 5, bottom: 5 }}>
                    <Capsule fill={DIVIDER} frame={{ width: 340, height: 0.5 }} />
                  </VStack>
                ) : (
                  <ZStack />
                )}
                <MediumRow row={row} />
              </VStack>
            ))
          )}
        </VStack>
      </VStack>
    </ZStack>
  )
}

/* ---------------- 小号（默认）：2×2 四宫格 ----------------
   几何（176×176）：外边距 10（顶 9 按字标避让微调）、间距 7/6、
   单卡 74.5×74.5、圆角 16、内边距 6.5；内容底边 164pt < 字形顶 164.7pt。
   家名 8.5pt 完整显示、不截断（格内宽 61.5pt，Antigravity 约 52pt 可入）。 */

function GridCell({ row }: { row: Row }) {
  const model = modelOf(row)
  return (
    <VStack
      alignment={'leading'}
      spacing={0}
      padding={6.5}
      frame={{ width: 74.5, height: 74.5, alignment: 'topLeading' }}
      background={{ style: CARD_BG, shape: { type: 'rect', cornerRadius: 16 } }}
    >
      <HStack spacing={3} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
        <Capsule fill={dotFill(row)} frame={{ width: 5, height: 5 }} />
        <Text
          font={8.5}
          fontWeight={'medium'}
          foregroundStyle={row.data ? INK : SUB}
          lineLimit={1}
        >
          {row.name}
        </Text>
      </HStack>
      {model ? (
        <VStack alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
          <Text font={17} fontWeight={'bold'} foregroundStyle={INK} padding={{ top: 3 }} lineLimit={1}>
            {model.hero}
          </Text>
          <Text font={7.5} foregroundStyle={SUB} padding={{ top: 2 }} lineLimit={1}>
            {model.gridLabel}
          </Text>
          {model.pct !== null ? (
            <VStack alignment={'leading'} spacing={0} padding={{ top: 4 }}>
              <AccentBar pct={model.pct} width={61.5} height={3} color={ACCENTS[row.id]} />
            </VStack>
          ) : (
            <ZStack />
          )}
        </VStack>
      ) : (
        <Text font={8} foregroundStyle={SUB} padding={{ top: 4 }} lineLimit={2}>
          {placeholderOf(row, false)}
        </Text>
      )}
    </VStack>
  )
}

function SmallGridView({ rows }: { rows: Row[] }) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const side = Math.max(0, (W - 156) / 2)
  const gridRows: Row[][] = []
  for (let i = 0; i < rows.length; i += 2) gridRows.push(rows.slice(i, i + 2))
  return (
    <ZStack alignment={'topLeading'} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }} background={{ style: FALLBACK_BG, shape: { type: 'rect', cornerRadius: 0 } }}>
      <BgImage family={'small'} W={W} H={H} />
      <VStack
        alignment={'leading'}
        spacing={0}
        padding={{ top: 9, leading: side, trailing: side }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        {rows.length === 0 ? (
          <EmptyCard width={156} height={90} />
        ) : (
          gridRows.map((pair, gi) => (
            <HStack
              key={pair[0].id}
              spacing={7}
              padding={{ top: gi === 0 ? 0 : 6 }}
              frame={{ maxWidth: 'infinity', alignment: 'leading' }}
            >
              <GridCell row={pair[0]} />
              {pair[1] ? <GridCell row={pair[1]} /> : <ZStack frame={{ width: 74.5, height: 74.5 }} />}
            </HStack>
          ))
        )}
      </VStack>
    </ZStack>
  )
}

/* ---------------- 小号（备选）：轮换单卡（设置页可切换） ----------------
   近满幅单卡 160×154、圆角 16，气质对齐 gpt-mock-small.png：
   家名 + 超大主数字 + 指标 + 点缀条 + 辅助一行。卡底边 163pt < 字形顶。 */

function SmallRotateView({ rows, index }: { rows: Row[]; index: number }) {
  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const row = rows.length > 0 ? rows[index % rows.length] : null
  const model = row ? modelOf(row) : null
  return (
    <ZStack alignment={'topLeading'} frame={{ maxWidth: 'infinity', maxHeight: 'infinity' }} background={{ style: FALLBACK_BG, shape: { type: 'rect', cornerRadius: 0 } }}>
      <BgImage family={'small'} W={W} H={H} />
      <VStack
        alignment={'leading'}
        spacing={0}
        padding={{ top: 9, leading: Math.max(0, (W - 160) / 2), trailing: Math.max(0, (W - 160) / 2) }}
        frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'topLeading' }}
      >
        {row ? (
          <VStack
            alignment={'leading'}
            spacing={0}
            padding={14}
            frame={{ width: 160, height: 154, alignment: 'topLeading' }}
            background={{ style: CARD_BG, shape: { type: 'rect', cornerRadius: 16 } }}
          >
            <NameRow row={row} nameSize={15} dotSize={7} noteSize={9} />
            {model ? (
              <VStack alignment={'leading'} spacing={0} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
                <Text font={36} fontWeight={'bold'} foregroundStyle={INK} padding={{ top: 10 }} lineLimit={1}>
                  {model.hero}
                </Text>
                <Text font={12} foregroundStyle={SUB} padding={{ top: 3 }} lineLimit={1}>
                  {model.metric}
                </Text>
                {model.pct !== null ? (
                  <VStack alignment={'leading'} spacing={0} padding={{ top: 10 }}>
                    <AccentBar pct={model.pct} width={132} height={6} color={ACCENTS[row.id]} />
                  </VStack>
                ) : (
                  <ZStack />
                )}
                {model.aux ? (
                  <Text font={10.5} foregroundStyle={SUB} padding={{ top: model.pct !== null ? 7 : 23 }} lineLimit={1}>
                    {model.aux}
                  </Text>
                ) : (
                  <ZStack />
                )}
              </VStack>
            ) : (
              <Text font={12} foregroundStyle={SUB} padding={{ top: 12 }} lineLimit={3}>
                {placeholderOf(row, true)}
              </Text>
            )}
          </VStack>
        ) : (
          <EmptyCard width={160} height={110} />
        )}
      </VStack>
      {/* 底部页指示点：当前第几家（只指示，不可点——iOS 小组件不支持翻页交互） */}
      {rows.length > 1 ? (
        <ZStack
          padding={{ bottom: 3 }}
          frame={{ maxWidth: 'infinity', maxHeight: 'infinity', alignment: 'bottom' }}
        >
          <HStack spacing={5}>
            {rows.map((r, i) => (
              <Capsule
                key={r.id}
                fill={i === index % rows.length ? INK : 'rgba(41,40,60,0.25)'}
                frame={{ width: 5, height: 5 }}
              />
            ))}
          </HStack>
        </ZStack>
      ) : (
        <ZStack />
      )}
    </ZStack>
  )
}

/* ---------------- 数据与呈现 ---------------- */

const REFRESH_MINUTES = 30

async function buildRowRaw(id: ProviderId, config: AllConfig): Promise<Row> {
  const cache = loadProviderCache(id)
  const base: Row = {
    id,
    name: PROVIDER_NAMES[id],
    data: cache?.data ?? null,
    status: cache ? '缓存' : '未设置',
    updatedAt: cache?.updatedAt ?? 0,
  }
  if (!credentialOf(config, id)) return base

  // GPT：token 已过期就不发请求，直接标过期（沿用单件版行为）
  if (id === 'gpt') {
    const exp = tokenExp(extractToken(config.gpt.accessToken))
    if (exp && exp * 1000 < Date.now()) return { ...base, status: '已过期' }
  }

  const r = await fetchProvider(id, config)
  if (r.ok) {
    saveProviderCache(id, r.data)
    return { ...base, data: r.data, status: '在线', updatedAt: Date.now() }
  }
  if (r.reason === 'expired') return { ...base, status: '已过期' }
  return { ...base, status: cache ? '缓存' : '异常' }
}

/** 从主指标文案（"¥9.98" / "$1,234.50"）里取金额数值，取不到返回 null */
function parseBalance(label: string): number | null {
  const m = label.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/)
  return m ? Number(m[1]) : null
}

/**
 * DeepSeek 进度条（v1.2.1，用户拍板四家都要有条、基线对齐）：余额没有
 * 百分比语义，这里按设置里的满格参考 barRef 换算一个纯显示比例填进
 * percentRemaining——只改呈现层的行数据副本，不回写缓存（缓存里保持
 * provider 产出的 null，改参考值下次渲染即生效）。条不代表剩余率，
 * 组件上也不加说明文字（设置页有注）。
 */
async function buildRow(id: ProviderId, config: AllConfig): Promise<Row> {
  const row = await buildRowRaw(id, config)
  if (id !== 'deepseek' || !row.data) return row
  const bal = parseBalance(row.data.primaryLabel)
  if (bal === null) return row
  const ref =
    typeof config.deepseek.barRef === 'number' &&
    isFinite(config.deepseek.barRef) &&
    config.deepseek.barRef > 0
      ? config.deepseek.barRef
      : 100
  const pct = Math.max(0, Math.min(100, (bal / ref) * 100))
  return { ...row, data: { ...row.data, percentRemaining: pct } }
}

async function present() {
  const config = loadConfig()
  const rows: Row[] = []
  for (const id of PROVIDER_ORDER) {
    const enabled =
      id === 'gpt'
        ? config.gpt.enabled
        : id === 'deepseek'
          ? config.deepseek.enabled
          : id === 'elevenlabs'
            ? config.elevenlabs.enabled
            : config.antigravity.enabled
    if (!enabled) continue
    rows.push(await buildRow(id, config))
  }

  const W = Widget.displaySize.width
  const H = Widget.displaySize.height
  const family = familyOf(W, H)
  const latest = rows.reduce((m, r) => Math.max(m, r.updatedAt), 0)

  let view
  if (family === 'xlarge') {
    view = <XLargeView rows={rows} latest={latest} />
  } else if (family === 'large') {
    view = <LargeView rows={rows} latest={latest} />
  } else if (family === 'medium') {
    view = <MediumView rows={rows} latest={latest} />
  } else if (config.ui.smallStyle === 'rotate') {
    // 轮换：本次渲染显示当前序号一家，序号推进一位存回 config，下次渲染（系统刷新时）换下一家
    const idx = rows.length > 0 ? config.ui.rotateIndex % rows.length : 0
    if (rows.length > 1) {
      config.ui.rotateIndex = (idx + 1) % rows.length
      saveConfig(config)
    }
    view = <SmallRotateView rows={rows} index={idx} />
  } else {
    // 默认四宫格（GPT 基线定版）
    view = <SmallGridView rows={rows} />
  }

  Widget.present(view, {
    reloadPolicy: {
      policy: 'after',
      date: new Date(Date.now() + REFRESH_MINUTES * 60 * 1000),
    },
  })
}

present()
