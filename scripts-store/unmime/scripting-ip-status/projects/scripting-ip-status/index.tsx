// 详情页：大字 IP + 类型徽章 + 质量分 + 明细 + 各源明细卡 +
// 小组件预览（小/中/大分段切换）+ API key 设置（可选，本地保存）。
// 打开自动检测（IP 没变复用判定省额度），点「重新检测」强制全源重查。
import {
  Button,
  HStack,
  Navigation,
  ProgressView,
  Script,
  ScrollView,
  Spacer,
  Text,
  TextField,
  VStack,
  Widget,
  useEffect,
  useState,
} from "scripting"
import {
  CATEGORY_LABEL,
  REFRESH_FEEDBACK_MS,
  displayOwner,
  formatTime,
  getApiKeys,
  getRefreshState,
  ispZh,
  loadCachedStatus,
  refreshStatus,
  saveApiKeys,
  tagColor,
  getIpMasked,
} from "./data"
import type { IpStatus, RefreshState } from "./data"
import {
  C,
  CategoryBadge,
  EmptyState,
  Header,
  LargeIp,
  MediumIp,
  QualityRow,
  SmallIp,
  TagChip,
  WIDGET_LAYOUT,
  WidgetShell,
  f,
  locationText,
  takeMapSnapshot,
} from "./ui"
import type { MapImage } from "./ui"

type PreviewSize = "small" | "medium" | "large"

// 预览与桌面共用 ui.tsx 的 WIDGET_LAYOUT + WidgetShell（同尺寸、
// 同 padding/字号/间距），预览什么样桌面什么样（2026-12-23 统一）。

function Card(props: { children?: any }) {
  return (
    <VStack
      alignment="leading"
      spacing={8}
      padding={14}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={{ style: C.card, shape: { type: "rect", cornerRadius: 18 } }}
    >
      {props.children}
    </VStack>
  )
}

function Row(props: { label: string; value: string; key?: string }) {
  return (
    <HStack spacing={8}>
      <Text font={f(13)} foregroundStyle={C.faint} lineLimit={1} frame={{ width: 96, alignment: "leading" }}>
        {props.label}
      </Text>
      <Text font={f(13)} foregroundStyle={C.text} lineLimit={5}>
        {props.value}
      </Text>
    </HStack>
  )
}

function WidgetPreview(props: {
  size: PreviewSize
  data: IpStatus | null
  loading: boolean
  onRefresh: () => void
  refreshState: RefreshState
}) {
  const box = WIDGET_LAYOUT[props.size]
  const contentWidth = box.width - box.padding * 2
  const [mapImage, setMapImage] = useState<MapImage | null>(null)
  const lat = props.data?.latitude
  const lon = props.data?.longitude
  useEffect(() => {
    let alive = true
    if (props.data && lat != null && lon != null) {
      takeMapSnapshot(props.data, props.size).then((img) => {
        if (alive) setMapImage(img)
      })
    } else {
      setMapImage(null)
    }
    return () => {
      alive = false
    }
  }, [lat, lon, props.size])
  const body = !props.data ? (
    props.loading ? (
      <VStack alignment="center" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "center" }}>
        <ProgressView progressViewStyle="circular" />
        <Text font={f(13)} bold foregroundStyle={C.text} lineLimit={1}>
          正在检测出口 IP…
        </Text>
      </VStack>
    ) : (
      <EmptyState onRefresh={props.onRefresh} refreshState={props.refreshState} />
    )
  ) : props.size === "small" ? (
    <SmallIp data={props.data} width={contentWidth} onRefresh={props.onRefresh} refreshState={props.refreshState} masked={getIpMasked()} />
  ) : props.size === "medium" ? (
    <MediumIp data={props.data} width={contentWidth} onRefresh={props.onRefresh} refreshState={props.refreshState} masked={getIpMasked()} />
  ) : (
    <LargeIp data={props.data} width={contentWidth} onRefresh={props.onRefresh} refreshState={props.refreshState} masked={getIpMasked()} />
  )
  return (
    <HStack frame={{ maxWidth: "infinity", alignment: "center" }}>
      <WidgetShell size={props.size} surface="preview" data={props.data} mapImage={mapImage}>
        {body}
      </WidgetShell>
    </HStack>
  )
}

function DetailView() {
  const [data, setData] = useState<IpStatus | null>(loadCachedStatus())
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")
  const [previewSize, setPreviewSize] = useState<PreviewSize>("medium")
  const [refreshState, setRefreshState] = useState<RefreshState>({ phase: "idle", at: 0 })
  const [pcKey, setPcKey] = useState(getApiKeys().proxycheck)
  const [keysSaved, setKeysSaved] = useState(false)
  const [mapError, setMapError] = useState("")
  useEffect(() => {
    const t = setTimeout(() => setMapError(Storage.get<string>("ip-status-map-error") ?? ""), 4000)
    return () => clearTimeout(t)
  }, [data, previewSize])

  async function refresh(force: boolean) {
    if (refreshState.phase === "refreshing") return
    setLoading(true)
    setMessage("")
    const next = await refreshStatus(
      () => {
        setRefreshState(getRefreshState())
      },
      { force }
    )
    setRefreshState(getRefreshState())
    Widget.reloadAll()
    setData(next)
    setLoading(false)
    setMessage(
      next
        ? next.source === "cache"
          ? "检测未完成，使用缓存"
          : !next.sources.some(s => s.ok) ? "仅获取出口，质量检测失败"
          : next.sources.some(s => !s.ok) ? "已更新，部分检测源不可用"
          : `已检测 · ${formatTime(next.checkedAt)}`
        : "检测失败，检查网络后重试"
    )
    setTimeout(() => {
      setRefreshState(getRefreshState())
      Widget.reloadAll()
    }, REFRESH_FEEDBACK_MS + 200)
  }

  useEffect(() => {
    refresh(false)
  }, [])

  const width = 320

  return (
    <ScrollView>
      <VStack
        alignment="leading"
        spacing={12}
        padding={16}
        frame={{ maxWidth: "infinity", alignment: "topLeading" }}
        background={C.page}
      >
        <Header data={data} showRefresh={false} showVersion />

        {data ? (
          <Card>
            <HStack spacing={8} alignment="center">
              <Text font={f(13)} foregroundStyle={C.subtext} lineLimit={1}>
                出口 IP
              </Text>
              <Spacer />
              <CategoryBadge data={data} size={13} />
            </HStack>
            <Text font={data.ip.length <= 15 ? 42 : data.ip.length <= 24 ? 28 : 21} fontWidth="compressed" allowsTightening fontWeight="black" foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.5}>
              {data.ip}
            </Text>
            {data.tags.length ? (
              <HStack spacing={6}>
                {data.tags.slice(0, 4).map((t) => (
                  <TagChip key={t} text={t} color={tagColor(t)} />
                ))}
              </HStack>
            ) : null}
            <QualityRow data={data} width={width} />
            <Text font={f(11)} foregroundStyle={C.faint} lineLimit={1}>
              {data.ippure?.fraudScore == null ? "IPPure 无分数" : "IPPure 风险分 · 越低越纯净"}
            </Text>
          </Card>
        ) : (
          <Card>
            <HStack spacing={8}>
              {loading ? <ProgressView progressViewStyle="circular" /> : null}
              <Text font={f(14)} bold foregroundStyle={C.text} lineLimit={2}>
                {loading ? "正在检测出口 IP…" : "未检测到出口 IP"}
              </Text>
            </HStack>
          </Card>
        )}

        <HStack spacing={10}>
          <Button
            title={refreshState.phase === "refreshing" ? "检测中…" : "重新检测"}
            systemImage="arrow.clockwise"
            action={() => refresh(true)}
          />
          <Button title="刷新小组件" systemImage="rectangle.on.rectangle" action={() => Widget.reloadAll()} />
        </HStack>
        {message ? (
          <Text font={f(12)} foregroundStyle={C.subtext} lineLimit={2}>
            {message}
          </Text>
        ) : null}

        {data ? (
          <Card>
            <Text font={f(15)} bold foregroundStyle={C.text} lineLimit={1}>
              详情
            </Text>
            <Row label="类型" value={`${CATEGORY_LABEL[data.category]}${data.tags.length ? ` · ${data.tags.join(" · ")}` : ""}`} />
            <Row label="位置" value={locationText(data)} />
            <Row label="坐标" value={data.latitude != null && data.longitude != null ? `${data.latitude.toFixed(4)}, ${data.longitude.toFixed(4)}` : "—"} />
            <Row label="归属" value={displayOwner(data) || "—"} />
            <Row label="运营商" value={data.isp ? ispZh(data.isp) : "—"} />
            <Row label="ASN" value={data.asn || "—"} />
            <Row label="IPv4" value={data.ipv4 || "—"} />
            <Row label="IPv6" value={data.ipv6 || "—"} />
            <Row label="机房节点" value={data.colo || "—"} />
            <Row label="IPPure" value={data.ippure?.fraudScore == null ? "—" : `${data.ippure.fraudScore} / 100`} />
            <Row label="综合分" value={data.quality === null ? "—" : `${data.quality} / 100`} />
            <Row label="ProxyCheck" value={data.risk === null ? "—" : `risk ${data.risk} / 100`} />
            <Row label="检测时间" value={formatTime(data.checkedAt)} />
          </Card>
        ) : null}

        {data ? (
          <Card>
            <Text font={f(15)} bold foregroundStyle={C.text} lineLimit={1}>
              数据源
            </Text>
            {data.sources.map((s) => (
              <VStack key={s.name} alignment="leading" spacing={2}>
                <Text font={f(13)} bold foregroundStyle={s.ok ? "#10B981" : "#F59E0B"} lineLimit={1}>
                  {s.ok ? "✓" : "!"} {s.name}
                  {s.ok ? "" : ` · ${s.error || "失败"}`}
                </Text>
                {s.signals.length ? (
                  <Text font={f(12)} foregroundStyle={C.subtext} lineLimit={6}>
                    {s.signals.join(" · ")}
                  </Text>
                ) : null}
              </VStack>
            ))}
          </Card>
        ) : null}


        <VStack alignment="leading" spacing={8}>
          <Text font={f(15)} bold foregroundStyle={C.text} lineLimit={1}>
            小组件预览
          </Text>
          <HStack spacing={8}>
            {(
              [
                ["small", "小号"],
                ["medium", "中号"],
                ["large", "大号"],
              ] as Array<[PreviewSize, string]>
            ).map(([size, label]) => (
              <Button
                key={size}
                title={label}
                action={() => setPreviewSize(size)}
                buttonStyle={previewSize === size ? "borderedProminent" : "bordered"}
                frame={{ maxWidth: "infinity" }}
              />
            ))}
          </HStack>
          <WidgetPreview
            size={previewSize}
            data={data}
            loading={loading}
            onRefresh={() => refresh(true)}
            refreshState={refreshState}
          />
          {mapError ? (
            <Text font={f(12)} foregroundStyle="#DC2626" lineLimit={3}>
              {mapError}
            </Text>
          ) : null}
        </VStack>

        <Card>
          <Text font={f(15)} bold foregroundStyle={C.text} lineLimit={1}>
            免费 API Key（可选）
          </Text>
          <Text font={f(12)} foregroundStyle={C.subtext} lineLimit={2}>
            可选。填了额度更高、标记更全，只存本机。
          </Text>
          <TextField
            title="ProxyCheck Key"
            value={pcKey}
            onChanged={setPcKey}
            prompt="proxycheck.io 免费注册"
            textFieldStyle="roundedBorder"
          />
          <HStack spacing={10}>
            <Button
              title={keysSaved ? "已保存" : "保存 Key"}
              systemImage={keysSaved ? "checkmark.circle.fill" : "key.fill"}
              action={() => {
                saveApiKeys({ proxycheck: pcKey })
                setKeysSaved(true)
                setMessage("已保存，重新检测生效")
              }}
            />
          </HStack>
        </Card>

      </VStack>
    </ScrollView>
  )
}

async function run() {
  await Navigation.present({ element: <DetailView /> })
  Script.exit()
}

run()
