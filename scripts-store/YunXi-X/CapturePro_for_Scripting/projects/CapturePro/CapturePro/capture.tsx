import {
  Button, HStack, Image, Navigation, NavigationStack,
  Script, ScrollView, Slider, Spacer, Stepper, Text, Toggle, VStack, useEffect, useMemo, useRef, useState,
} from "scripting"
import { bridgeGap, detectViewport, edgeShift, fingerprint, gapMarker, matchPair, matchSequence, planSlices, previewJoin, type Fingerprint, type Join, type Viewport } from "./matching"
import { protectEdges, stripBars } from "./edges"
import { bridgeOcclusion } from "./occlusion"
import { inferDock } from "./glass"
import { createPNGStream, encodePNG } from "./png"
import { addToPhotos, writeOutput, outputFolder, type OutputFile } from "./output"
import { registerOverlap } from "./registration"
import { registerStretch } from "./stretch"
import { fitWarps, repairSteps, repairRegistration } from "./repair"
import { tryDewarp } from "./dewarp"
import { createBandModel, softMargin } from "./model"
import { repairWeights } from "./weights"
import { dockWeights } from "./dockWeights"
import { createCNN, createConvolution } from "./cnn"
import { cnnWeights } from "./cnnWeights"

const limit = 8
const registerRepair = repairRegistration(registerOverlap, registerStretch)
const bandModel = createBandModel(repairWeights)
const cnnModel = createCNN(cnnWeights, softMargin)
const dockModel = { convolve: createConvolution(dockWeights), deblur: cnnModel }
type Mode = "off" | "MLP" | "CNN"
type Shot = { image: UIImage, key: Fingerprint, original: number }
type Part = { image: UIImage, height: number, index: number, gap?: ReturnType<typeof gapMarker>, narrowRows?: number,
  bridge?: boolean, estimate?: { regular: UIImage, base: UIImage, changed: number, specialized?: boolean } }

function readShot(image: UIImage | null, index: number, count: number): Shot {
  if (!image) throw new Error(`读不到第 ${index + 1} 张图片，请先在相册中下载原图。`)
  if (typeof image.getPixelData !== "function" || typeof image.croppedTo !== "function") {
    throw new Error("请更新 Scripting 至 3.2.1 或更高版本。")
  }
  const maxPixels = 40_000_000 / count
  if (image.width * image.height * image.scale ** 2 > maxPixels) {
    throw new Error("这组原图占用内存较大，请减少一次选择的张数。")
  }
  const pixels = image.getPixelData()
  if (pixels && pixels.width * pixels.height > maxPixels) {
    throw new Error("这组原图占用内存较大，请减少一次选择的张数。")
  }
  const bytes = pixels?.data.toUint8Array()
  if (!pixels || !bytes) throw new Error(`无法读取第 ${index + 1} 张图片的像素。`)
  const key = fingerprint(pixels.width, pixels.height, bytes)
  return { image, key, original: index + 1 }
}

// The Files picker can return a different order from the one tapped. Only
// reorder one consecutively numbered set. Keep share/shortcut inputs intact.
function orderFiles(paths: string[]) {
  const items = paths.map(path => ({ path, match: /^(.*?)(\d+)(\.[^./]+)$/.exec(path.split("/").pop()!) }))
  const first = items[0]?.match
  if (!first || items.some(({ match }) => !match || match[1] !== first[1] || match[3] !== first[3])) return paths
  items.sort((a, b) => Number(a.match![2]) - Number(b.match![2]))
  const start = Number(items[0].match![2])
  if (!Number.isSafeInteger(start) || items.some(({ match }, i) => Number(match![2]) !== start + i)) return paths
  return items.map(({ path }) => path)
}

async function pickImages() {
  const files = await DocumentPicker.pickFiles({ types: ["public.image"], allowsMultipleSelection: true })
  return files?.length ? orderFiles(files) : []
}

async function load(paths?: string[], filesOnly = false) {
  let picked: Awaited<ReturnType<typeof Photos.pick>> = []
  if (!paths?.length && filesOnly) paths = await pickImages()
  else if (!paths?.length) {
    try {
      picked = await Photos.pick({ filter: PHPickerFilter.images(), limit })
    } catch (error) {
      if (!await Dialog.confirm({
        title: "无法从照片选取",
        message: String(error) + "\n可在「文件」中选择这组截图，或从「照片」分享给 CapturePro。",
        confirmLabel: "从文件选取", cancelLabel: "取消",
      })) return []
      paths = await pickImages()
    }
  }
  const count = paths?.length || picked.length
  if (!count) return []
  if (count < 2 || count > limit) throw new Error(`请按页面从上到下的顺序选取 2～${limit} 张截图。`)
  const shots: Shot[] = []
  for (let i = 0; i < count; i++) {
    const image = paths?.length ? UIImage.fromFile(paths[i]) : await picked[i].uiImage()
    const shot = readShot(image, i, count)
    const { width, height } = shot.key
    if (i && (width !== shots[0].key.width || height !== shots[0].key.height)) {
      throw new Error(`第 ${i + 1} 张尺寸不同。请选择同一设备、方向一致、未经裁剪的截图。`)
    }
    shots.push(shot)
  }
  return shots
}

// Matching and output sizes use pixels. UIImage.croppedTo uses points.
function crop(shot: Shot, start: number, end: number): UIImage {
  const { image, key } = shot
  const unit = image.height / key.height
  const result = image.croppedTo({ x: 0, y: start * unit, width: image.width, height: (end - start) * unit })
  if (!result) throw new Error(`无法裁剪原图 ${shot.original}。`)
  return result
}

async function prepare(shots: Shot[], base: (Join | null)[], bounds: Viewport, keepOuter: boolean, trimGaps: boolean,
    repair: boolean, mode: Mode, cancelled: () => boolean) {
  const experiment = mode !== "off"
  const { width, height } = shots[0].key
  const keys = shots.map(s => s.key)
  function read(i: number, start: number, end: number) {
    const px = crop(shots[i], start, end).getPixelData()
    const bytes = px?.data.toUint8Array()
    if (!px || !bytes || px.width !== width || px.height !== end - start) {
      throw new Error("读取修复区域失败，请关闭局部修复后重试。")
    }
    return bytes
  }
  try {
    const alignedJoins = experiment ? fitWarps(keys, bounds, base, read, tryDewarp) : base
    const verified = protectEdges(keys, alignedJoins, read, edgeShift)
    if (!verified.every(j => j !== null)) {
      const missing = verified.indexOf(null)
      return { message: `第 ${missing + 1}、${missing + 2} 张未能自动对齐，请检查顺序或点下方接缝手动调整。` }
    }
    const bars = stripBars(keys, verified, bounds, { trimOuter: !keepOuter, trimGaps })
    const { joins } = bars
    const slices = planSlices(height, joins, bars)
    if (!joins.some(j => j.shift > 0)) return { message: "画面重复，没有发现新的内容。请检查截图或手动调整接缝。" }
    const limitMessage = "长图超过 2400 万像素，请分批拼接，以免内存不足。"
    if (width * slices.reduce((sum, s) => sum + s.end - s.start, 0) > 24_000_000) return { message: limitMessage }
    let modelMs = 0
    const jobs = repair || joins.some(j => j.seam)
      ? repairSteps(keys, bounds, slices, joins, read, experiment, !repair) : null
    let region = jobs?.next()
    while (jobs && region && !region.done) {
      let start = Date.now()
      let changed: boolean
      if (mode === "CNN") {
        const job = cnnModel.tiles(...region.value)
        let step = job.next()
        while (!step.done) {
          const now = Date.now()
          if (now - start >= 35) {
            modelMs += now - start
            await new Promise<void>(resolve => setTimeout(resolve, 1))
            if (cancelled()) return {}
            start = Date.now()
          }
          step = job.next()
        }
        changed = step.value
      } else {
        changed = bandModel(...region.value)
      }
      modelMs += Date.now() - start
      region = jobs.next(changed)
    }
    const fixes = region?.done ? region.value : null
    const parts: Part[] = []
    const notes: string[] = []
    function decoded(bytes: Uint8Array) {
      const data = Data.fromUint8Array(encodePNG(width, bytes.length / (4 * width), bytes))
      const image = data && UIImage.fromData(data)
      if (!image) throw new Error("无法生成修复片段，请关闭局部修复后重试。")
      return image
    }
    for (const [i, { index, start, end }] of slices.entries()) {
      let y = start
      function original(to: number) {
        if (to > y) parts.push({ index, image: crop(shots[index], y, to), height: to - y })
      }
      for (const band of fixes?.bands[index] ?? []) {
        if (band.start < y || band.end > end) throw new Error("相邻接缝的修复区域重叠，请调整接缝。")
        original(band.start)
        const rows = band.bytes.length / (4 * width)
        parts.push({ image: decoded(band.bytes), index, height: rows })
        y = band.end
      }
      original(end)
      const j = joins[index]
      parts[parts.length - 1].narrowRows = j?.narrowRows
      if (!j?.review) continue
      const bridge = slices[i+1]?.index === index+1 && bridgeOcclusion(keys, joins, index, read, repair)
      if (bridge) {
        const regular = decoded(bridge.bytes)
        const part: Part = { image: regular, index, height: bridge.rows, bridge: true }
        const label = `${index+1}–${index+2} 位移 ${j.gapShift} px`
        if (mode === "CNN" && repair) {
          const job = inferDock(bridge, keys, joins, index, read, dockModel)
          let start = Date.now(), step = job.next()
          while (!step.done) {
            if (Date.now()-start >= 35) {
              await new Promise<void>(resolve => setTimeout(resolve, 1))
              if (cancelled()) return {}
              start = Date.now()
            }
            step = job.next()
          }
          const estimate = step.value
          if (estimate) {
            part.image = decoded(estimate.bytes)
            part.estimate = { regular, base: decoded(estimate.base), changed: estimate.changed, specialized: estimate.specialized }
            const info = estimate.transmitted
              ? `透光估计 ${estimate.transmitted} 像素，CNN 调整 ${estimate.changed} 像素，推理 ${estimate.ms || "<1"} ms`
              : "仅背景插值，CNN 未运行"
            const limit = estimate.limited ? `，抑制偏色 ${estimate.limited} 像素` : ""
            notes.push(`${label}，${bridge.rows} 行，${estimate.specialized ? "浮栏 CNN，" : estimate.transmitted ? "去模糊 CNN，" : ""}${info}${limit}`)
          } else notes.push(`${label}，透光信息不足，保留省略号`)
        } else {
          notes.push(`${label}，栏下重叠 ${j.sharedRows} 行，间隔 ${bridge.rows} 行，保留 ${bridge.kept} 个原图像素`)
        }
        parts.push(part)
      } else {
        parts[parts.length - 1].gap = gapMarker(keys[index], end)
      }
    }
    const total = parts.reduce((sum, p) => sum + p.height + (p.gap?.height ?? 0), 0)
    if (width * total > 24_000_000) return { message: limitMessage }
    const columns = joins.filter(j => j.seam).length
    const kept = joins.filter(j => j.raw).length
    const trimmed = joins.filter(j => j.barTrim).length
    if (columns) notes.push(`分列拼接原图 ${columns} 处`)
    if (kept) notes.push(`保留两张原图边缘 ${kept} 处`)
    if (!keepOuter) notes.push(`首尾分别裁去 ${bars.top}、${height - bars.end} 行`)
    if (trimmed) notes.push(`接缝去栏 ${trimmed} 处`)
    const clear = joins.filter(j => j.clear).length
    if (clear) notes.push(`直接拼接原图 ${clear} 处`)
    for (const [i, j] of joins.entries()) {
      if (j.narrowRows) notes.push(`${i + 1}–${i + 2} 重叠 ${j.narrowRows} 行，位移 ${j.shift} px`)
    }
    const aligned = joins.filter(j => j.method).length
    if (aligned) notes.push(`局部对齐 ${aligned} 处`)
    if (fixes?.fused) notes.push(`合并清晰区域 ${fixes.fused} 处`)
    if (fixes?.corrected) notes.push(`校正拉伸 ${fixes.corrected} 处`)
    if (fixes && fixes.enhanced > fixes.inferred) notes.push(`增强可见细节 ${fixes.enhanced - fixes.inferred} 处`)
    if (fixes?.inferred) notes.push(`${mode} 去模糊 ${fixes.inferred} 处 · 推理 ${modelMs || "<1"} ms`)
    if (fixes?.warped) notes.push(`校正波形扭曲 ${fixes.warped} 处`)
    if (experiment && !fixes?.inferred && !fixes?.warped && !parts.some(p => p.estimate)) {
      if (joins.every(j => j.clear || j.seam || !j.shift)) notes.push("接缝有清晰重叠，无需去模糊")
      else notes.push(`${mode} 未修改像素`)
    }
    // The patch data can be released once its PNG has been decoded.
    const active = joins.map(({ warp, ...join }) => join)
    return { parts, total, note: notes.join(" · "), active }
  } catch (e) {
    return { message: String(e) }
  }
}

function Order({ shots }: { shots: Shot[] }) {
  const dismiss = Navigation.useDismiss()
  const [order, setOrder] = useState(shots.map((_, i) => i))
  function swap(i: number, j: number) {
    if (j < 0 || j >= order.length) return
    const next = order.slice()
    next[i] = order[j]
    next[j] = order[i]
    setOrder(next)
  }
  return <NavigationStack>
    <ScrollView navigationTitle="从上到下排列" navigationBarTitleDisplayMode="inline"
      toolbar={{
        cancellationAction: <Button title="取消" action={() => dismiss()} />,
        confirmationAction: <Button title="应用" action={() => dismiss(order)} />,
      }}>
      <VStack spacing={12} padding>
        <Button title="倒转全部顺序" systemImage="arrow.up.arrow.down" action={() => setOrder(order.slice().reverse())} />
        {order.map((n, i) => <HStack key={n}>
          <Image image={shots[n].image} resizable scaleToFit frame={{ width: 72, height: 128 }} />
          <Text>原图 {shots[n].original}</Text>
          <Spacer />
          <Button title="上移" buttonStyle="bordered" disabled={i === 0} action={() => swap(i, i - 1)} />
          <Button title="下移" buttonStyle="bordered" disabled={i + 1 === order.length} action={() => swap(i, i + 1)} />
        </HStack>)}
      </VStack>
    </ScrollView>
  </NavigationStack>
}

function PixelControl({ title, max, value, change }: {
  title: string, max: number, value: number, change: (v: number) => void
}) {
  return <VStack spacing={4}>
    <Stepper title={`${title} ${value} px`}
      onIncrement={() => change(Math.min(max, value + 1))}
      onDecrement={() => change(Math.max(0, value - 1))} />
    <Slider min={0} max={max} step={1} value={value} onChanged={v => change(Math.round(v))} />
  </VStack>
}

function EditJoin({ a, b, join }: { a: Shot, b: Shot, join: Join | null }) {
  const dismiss = Navigation.useDismiss()
  const h = a.key.height
  const initialBottom = join?.shift ? h - join.cut : 0
  const initialTop = join?.shift ? join.cut - join.shift : 0
  const [trimBottom, setBottom] = useState(initialBottom)
  const [trimTop, setTop] = useState(initialTop)
  const [showRemoved, setShowRemoved] = useState(false)
  const canLock = !!join?.shift && join.shift < h && !join.review && !join.seam && !join.method
  const [locked, setLocked] = useState(canLock)
  const limit = locked ? initialBottom + initialTop : h - 1
  const same = trimBottom === initialBottom && trimTop === initialTop
  const cut = h - trimBottom
  const n = Math.min(Math.round(a.key.width * 0.4), Math.floor(h / 2))
  const above = useMemo(() => crop(a, Math.max(0, cut - n), cut), [cut])
  const below = useMemo(() => crop(b, trimTop, Math.min(h, trimTop + n)), [trimTop])
  const removed = useMemo(() => !showRemoved ? [] : [
    trimBottom && crop(a, cut, h), trimTop && crop(b, 0, trimTop),
  ], [showRemoved, cut, trimTop])
  return <NavigationStack>
    <ScrollView navigationTitle="调整接缝" navigationBarTitleDisplayMode="inline"
      toolbar={{
        cancellationAction: <Button title="取消" action={() => dismiss()} />,
        confirmationAction: <Button title="应用" disabled={cut <= trimTop || (same && !!join)}
          action={() => dismiss({ cut, shift: cut - trimTop, manual: true })} />,
      }}>
      <VStack padding spacing={18}>
        {join?.review === true && <Text foregroundStyle="systemOrange">{join.gapShift && join.barTrim
          ? `原图位移 ${join.gapShift} px。这里显示两侧切口，手动应用会取消这处自动处理。`
          : join.raw
          ? "未能验证完整重叠，已保留双方边缘，可能有重复。可补图或手动调整。"
          : "当前按固定栏裁剪，可能漏掉边缘正文。可保留原图或补图。"}</Text>}
        {!!join?.seam && <Text foregroundStyle="systemOrange">预览已按列选取原图。这里显示水平切口，手动应用会替换分列结果。</Text>}
        {join?.method === "wave" && <Text foregroundStyle="systemOrange">此处显示原图。应用手动裁剪会取消这条接缝的扭曲校正，点「取消」保留校正效果。</Text>}
        {(!join || join.review === true) && <Button title="选择一张中间截图" action={() => dismiss("insert")} />}
        <Text font="footnote" foregroundStyle="secondaryLabel">拖动滑块裁掉重复内容，用加减号逐像素微调。上下两段应连成完整的画面。</Text>
        <VStack spacing={0}>
          <Image image={above} resizable scaleToFit />
          <Image image={below} resizable scaleToFit />
        </VStack>
        {canLock && <Toggle title="锁定滚动距离" value={locked} onChanged={v => {
          if (v) { setBottom(initialBottom); setTop(initialTop) }
          setLocked(v)
        }} />}
        {!locked && canLock && !same && <Text foregroundStyle="systemOrange">{cut - trimTop < join!.shift
          ? `比原对齐少 ${join!.shift - cut + trimTop} 行` : `比原对齐多 ${cut - trimTop - join!.shift} 行`}</Text>}
        <PixelControl title="上图底部裁掉" max={limit} value={trimBottom} change={v => {
          setBottom(v)
          if (locked) setTop(limit - v)
        }} />
        <PixelControl title="下图顶部裁掉" max={limit} value={trimTop} change={v => {
          setTop(v)
          if (locked) setBottom(limit - v)
        }} />
        {(trimBottom > 0 || trimTop > 0) && <Toggle title="查看将裁掉的原图区域" value={showRemoved} onChanged={setShowRemoved} />}
        {removed.map((part, index) => part ? <VStack key={index} spacing={4}>
          <Text font="caption">{index ? "下图顶部" : "上图底部"}</Text>
          <Image image={part} resizable scaleToFit />
        </VStack> : null)}
        <Button title="保留两张原图边缘" action={() => dismiss({ cut: h, shift: h, manual: true, review: true, raw: true })} />
        {join?.manual && <Button title="恢复自动接缝" action={() => dismiss("auto")} />}
        {cut <= trimTop && <Text foregroundStyle="systemOrange">裁剪过多，请减少裁剪量。</Text>}
        <Button title="这两张是重复截图" action={() => dismiss({ cut: h, shift: 0, manual: true })} />
      </VStack>
    </ScrollView>
  </NavigationStack>
}

function CheckEdges({ parts, width }: { parts: Part[], width: number }) {
  const dismiss = Navigation.useDismiss()
  const strips = useMemo(() => {
    const result: { title: string, image: UIImage }[] = []
    for (const [i, part] of parts.entries()) {
      const { image, height } = part
      function add(title: string, bottom: boolean, outer: boolean) {
        const n = Math.min(height, Math.round(width * (outer ? 0.36 : 0.16)))
        const size = image.height * n / height
        const y = bottom ? image.height - size : 0
        const strip = image.croppedTo({ x: 0, y, width: image.width, height: size })
        if (strip) result.push({ title, image: strip })
      }
      if (part.bridge) {
        result.push({ title: "", image: part.image })
        continue
      }
      if (!i || parts[i - 1].gap || parts[i - 1].narrowRows || parts[i - 1].bridge) add(i ? "" : "长图开头", false, !i)
      const bridge = parts[i+1]
      if (bridge?.bridge) {
        const title = `第 ${part.index+1}、${part.index+2} 张 · ${bridge.height} 行`
        if (bridge.estimate) {
          const next = parts[i+2]
          function compare(label: string, band: UIImage) {
            add(title + label, true, false)
            result.push({ title: "", image: band })
            if (!next) return
            const size = next.image.height * Math.min(next.height, Math.round(width*.16)) / next.height
            const strip = next.image.croppedTo({ x:0, y:0, width:next.image.width, height:size })
            if (strip) result.push({ title: "", image: strip })
          }
          compare(" · 常规", bridge.estimate.regular)
          if (bridge.estimate.changed) compare(" · 去色与插值", bridge.estimate.base)
          add(title + (bridge.estimate.changed ? (bridge.estimate.specialized ? " · 浮栏 CNN" : " · 去模糊 CNN") : " · 仅去色与插值"), true, false)
        } else add(title + " · 已对齐，检查遮挡", true, false)
      }
      if (part.gap || part.narrowRows || i === parts.length - 1) {
        const label = part.gap ? "待检查" : `自动对齐，重叠 ${part.narrowRows} 行`
        const last = i === parts.length - 1
        add(last ? "长图结尾" : `第 ${part.index + 1}、${part.index + 2} 张 · ${label}`, true, last)
      }
    }
    return result
  }, [parts])
  return <NavigationStack>
    <ScrollView navigationTitle="去栏检查" navigationBarTitleDisplayMode="inline"
      toolbar={{ confirmationAction: <Button title="完成" action={() => dismiss()} /> }}>
      <VStack spacing={0} padding>
        <Text font="footnote">{parts.some(p=>p.estimate)
          ? "对照同一位置的修复效果。各组最后一张用于导出，遮挡处为估计，可能失真。"
          : "显示长图首尾、自动对齐的窄接缝和待检查处。省略号表示仍有遮挡。"}</Text>
        {strips.map((s, i) => <VStack key={i} spacing={2}>
          {!!s.title && <Text padding={6} font="caption">{s.title}</Text>}
          <Image image={s.image} resizable scaleToFit />
        </VStack>)}
      </VStack>
    </ScrollView>
  </NavigationStack>
}

function Review({ initial, filesOnly = false }: { initial: Shot[], filesOnly?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const [batch] = useState(() => matchSequence(initial.map(s => s.key), registerRepair))
  const [bounds, setBounds] = useState(batch.bounds)
  const [shots, setShots] = useState(() => batch.reversed ? initial.slice().reverse() : initial)
  const [reversed, setReversed] = useState(batch.reversed)
  const [detected, setJoins] = useState(batch.joins)
  const manual = useRef(new Map<string, Join>())
  const pairId = (a: Shot, b: Shot) => a.original + "/" + b.original
  const [repair, setRepair] = useState(true)
  const [experimental, setExperimental] = useState(false)
  const [cnn, setCNN] = useState(false)
  const [keepOuter, setKeepOuter] = useState(true)
  const [trimGaps, setTrimGaps] = useState(true)
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const { width, height } = shots[0].key
  const base = detected
  const mode: Mode = !repair || !experimental ? "off" : cnn ? "CNN" : "MLP"
  const request = useMemo(() => ({ shots, base, keepOuter, trimGaps, repair, mode, bounds }),
    [shots, base, keepOuter, trimGaps, repair, mode, bounds])
  // A receipt belongs to exactly one preview. Do not retain a discarded
  // preview's original images just to remember the last export.
  const ticket = useMemo(() => ({}), [request])
  type Receipt = { ticket: object, file: OutputFile, album: boolean } | null
  const [receipt, showReceipt] = useState<Receipt>(null)
  // Native toolbar callbacks may fire again before the next render.
  const lastReceipt = useRef<Receipt>(null)
  const activeTicket = useRef(ticket)
  activeTicket.current = ticket
  function setReceipt(next: Receipt) {
    lastReceipt.current = next
    showReceipt(next)
  }
  const current = receipt?.ticket === ticket ? receipt : null
  const [status, setStatus] = useState("")
  type Preview = Awaited<ReturnType<typeof prepare>>
  const [ready, setReady] = useState<{ request: typeof request, result: Preview } | null>(null)
  useEffect(() => {
    let cancelled = false
    prepare(shots, base, bounds, keepOuter, trimGaps, repair, mode, () => cancelled).then(result => {
      if (!cancelled) setReady({ request, result })
    })
    return () => { cancelled = true }
  }, [request])
  // A late callback from an old order or mode must never enable Save.
  const loading = ready?.request !== request
  const result: Preview = ready?.request === request ? ready.result : {}
  const joins = result.active ?? base
  const uncertain = joins.filter(j => j?.review).length
  const located = result.parts?.filter(p => p.bridge).length ?? 0
  const estimated = result.parts?.filter(p => p.estimate).length ?? 0
  const waves = joins.filter(j => j?.method === "wave").length

  async function reorder() {
    const order = await Navigation.present<number[] | undefined>(<Order shots={shots} />)
    if (!order || order.every((n, i) => n === i)) return
    const next = order.map(n => shots[n])
    // Keep a manually adjusted seam when the same two images still meet.
    const nextJoins = next.slice(1).map((shot, i) => {
      const saved = manual.current.get(pairId(next[i], shot))
      if (saved) return saved
      if (order[i + 1] === order[i] + 1) return detected[order[i]]
      return previewJoin(matchPair(next[i].key, shot.key, bounds, registerRepair), bounds, height)
    })
    setShots(next)
    setJoins(nextJoins)
    setReversed(false)
  }

  async function insert(i: number) {
    if (shots.length >= limit) return Dialog.alert("已达 8 张上限，请分批拼接。")
    try {
      let image: UIImage | null
      if (filesOnly) {
        const files = await DocumentPicker.pickFiles({ types: ["public.image"], allowsMultipleSelection: false })
        if (!files?.length) return
        image = UIImage.fromFile(files[0])
      } else {
        const [item] = await Photos.pick({ filter: PHPickerFilter.images(), limit: 1 })
        if (!item) return
        image = await item.uiImage()
      }
      const middle = readShot(image, shots.length, shots.length + 1)
      const next = [...shots.slice(0, i + 1), middle, ...shots.slice(i + 1)]
      const nextBounds = detectViewport(next.map(s => s.key))
      const pair = bridgeGap(shots[i].key, middle.key, shots[i + 1].key, nextBounds)
      if (!pair) {
        await Dialog.alert("未能同时对齐两侧，原预览已保留。请选择同尺寸、能看到上下两张部分正文的截图。")
        return
      }
      setBounds(nextBounds)
      setShots(next)
      setJoins([...detected.slice(0, i), ...pair, ...detected.slice(i + 1)])
    } catch (error) {
      await Dialog.alert(String(error))
    }
  }

  async function edit(i: number) {
    const join = await Navigation.present<Join | "insert" | "auto" | undefined>(
      <EditJoin a={shots[i]} b={shots[i + 1]} join={joins[i]} />
    )
    if (join === "insert") return insert(i)
    if (join) {
      const edited = join === "auto"
        ? previewJoin(matchPair(shots[i].key, shots[i + 1].key, bounds, registerRepair), bounds, height) : join
      const id = pairId(shots[i], shots[i + 1])
      if (edited?.manual) manual.current.set(id, edited)
      else manual.current.delete(id)
      setJoins(detected.map((v, j) => j === i ? edited : v))
    }
  }

  async function viewOutput() {
    if (!current || busy) return
    try {
      await QuickLook.previewURLs([current.file.path])
    } catch (error) {
      await Dialog.alert({ title: "无法打开预览", message: outputFolder + "\n" + current.file.name + "\n" + String(error) })
    }
  }

  async function finish() {
    const saved = lastReceipt.current?.ticket === ticket ? lastReceipt.current : null
    if (!result.parts || saving.current || saved?.album || saved !== current || activeTicket.current !== ticket) return
    saving.current = true
    let file = saved?.file
    try {
      if (!file && (uncertain || waves) && !await Dialog.confirm({
        title: uncertain ? `请检查 ${uncertain} 处接缝` : "请核对扭曲校正效果",
        message: (waves ? `有 ${waves} 处使用了实验性形变校正，文字和数字可能失真。` : "") +
          (estimated ? `${estimated} 处已用估计像素替代省略号。遮挡处的图案、文字和数字可能失真。` : "") +
          (located > estimated ? `${located-estimated} 处仍用省略号标记遮挡。` : "") +
          (uncertain > located ? "未定位处可能缺行或重复，保存时将用省略号标出。" : ""),
        confirmLabel: estimated ? "保存实验版" : uncertain ? "带省略号保存" : "确认保存", cancelLabel: "返回检查",
      })) return
      setBusy(true)
      setStatus("正在写入本机文件…")
      if (file && !await FileManager.exists(file.path)) {
        file = undefined
        setReceipt(null)
      }
      if (!file) {
        file = await writeOutput(result.parts, width, result.total,
          n => setStatus(`正在写入本机文件 ${n}%`), createPNGStream)
        setReceipt({ ticket, file, album: false })
      }
      if (filesOnly) return
      setStatus("文件已保存，正在加入相册…")
      await addToPhotos(file)
      setReceipt({ ticket, file, album: true })
    } catch (error) {
      await Dialog.alert({
        title: file ? "文件已保存，未确认加入相册" : "未能保存长图",
        message: String(error) + (file ? "\n\n" + outputFolder + "\n" + file.name : "\n预览仍在，可重试保存。"),
      })
    } finally {
      setStatus("")
      setBusy(false)
      saving.current = false
    }
  }

  return <NavigationStack>
    <ScrollView navigationTitle={busy ? "正在保存…" : current?.album ? "保存成功" : "长图预览"} navigationBarTitleDisplayMode="inline"
      interactiveDismissDisabled={busy}
      toolbar={{
        cancellationAction: <Button title={current ? "关闭" : "取消"} disabled={busy} action={() => dismiss()} />,
        confirmationAction: current && (current.album || filesOnly)
          ? <Button title="完成" action={() => dismiss()} />
          : <Button title={current ? "重试相册" : "保存"} disabled={busy || !result.parts} action={finish} />,
      }}>
      <VStack spacing={12} padding disabled={busy}>
        <HStack>
          <Text font="subheadline">{shots.length} 张{result.total ? ` · ${width} × ${result.total} px` : ""}</Text>
          <Spacer />
          <Button title="调整顺序" action={reorder} />
        </HStack>
        {!!status && <Text>{status}</Text>}
        {current && <VStack spacing={6}>
          <Text>{current.album ? "已保存到「照片」和本机文件" : "已保存到本机文件"}</Text>
          <Text font="footnote">{current.file.name} · {(current.file.size / 1000000).toFixed(1)} MB</Text>
          <Text font="footnote" foregroundStyle="secondaryLabel">{outputFolder}</Text>
          {current.album && <Text font="footnote">照片 → 精选集 → 最近保存</Text>}
          <Button title="打开已保存的长图" buttonStyle="bordered" action={viewOutput} />
          {!current.album && !busy && <Text font="footnote">若相册里还没有，打开长图，轻点画面，再点分享 → 保存图像。</Text>}
        </VStack>}
        {!current && !busy && <Text font="footnote" foregroundStyle="secondaryLabel">{filesOnly
          ? "保存到本机 Scripting 的 CapturePro 文件夹。打开长图后可通过分享存入相册。"
          : "保存时先在本机 Scripting 的 CapturePro 文件夹保留 PNG，再加入相册。"}</Text>}
        {reversed && <Text font="footnote" foregroundStyle="secondaryLabel">已根据滚动方向倒转图片顺序，请核对。</Text>}
        <Toggle title="保留首张顶栏和末张底栏" value={keepOuter} onChanged={setKeepOuter} />
        {uncertain > 0 && <Toggle title="去除待检查处的固定栏" value={trimGaps} onChanged={setTrimGaps} />}
        {uncertain > 0 && <Text font="footnote" foregroundStyle="secondaryLabel">{trimGaps
          ? "待检查处自动去掉重复栏。若正文被遮挡，可关闭此项对照两侧原图。"
          : "待检查处保留两侧原图。已对齐和手动调整的接缝不变。"}</Text>}
        {result.parts && <Button title="检查去栏效果" action={async () => {
          await Navigation.present(<CheckEdges parts={result.parts!} width={width} />)
        }} />}
        <Toggle title="局部修复" value={repair} onChanged={setRepair} />
        {repair && <Toggle title="小模型修复（实验）" value={experimental} onChanged={setExperimental} />}
        {repair && experimental && <Toggle title="使用 CNN（10,023 参数）" value={cnn} onChanged={setCNN} />}
        {repair && experimental && <Text font="footnote" foregroundStyle="secondaryLabel">{cnn
          ? "根据反光和透光程度自动选择浮栏 CNN 或去模糊 CNN。点「检查去栏效果」对照。关闭此开关可切回 MLP。"
          : "当前使用 225 参数的 MLP。两种模型都在本机运行，无法补回完全遮挡的文字。"}</Text>}
        {loading && <Text font="footnote">{mode === "CNN" ? "正在运行 CNN… 关闭开关可取消" : "正在生成预览…"}</Text>}
        {!!result.note && <Text font="footnote" foregroundStyle="secondaryLabel">{result.note}。请核对文字和数字。</Text>}
        {result.message != null && <Text foregroundStyle="systemOrange">{result.message}</Text>}
        {estimated > 0 && <Text font="footnote" foregroundStyle="systemOrange">{`${estimated} 处使用实验性补全，可能失真。请核对图案与文字。`}</Text>}
        {located > estimated && <Text font="footnote" foregroundStyle="systemOrange">{`${located-estimated} 处已按原图位移对齐。省略号标出仍被遮挡的区域，补图可恢复正文。`}</Text>}
        {uncertain > located && <Text font="footnote" foregroundStyle="systemOrange">{`有 ${uncertain - located} 处无法确认切口。请检查是否漏行或重复。`}</Text>}
        <ScrollView axes="horizontal">
          <HStack>
            {joins.map((j, i) => <Button key={i} buttonStyle="bordered" action={() => edit(i)}
              title={`${i + 1}–${i + 2}  ${!j ? "待对齐" : result.parts?.some(p => p.estimate && p.index === i) ? "实验补全" : result.parts?.some(p => p.bridge && p.index === i) ? "已对齐·有遮挡" : j.review ? "待检查" : j.narrowRows ? "自动对齐" : j.seam ? "分列" : j.method === "wave" ? "已校正" : j.shift === 0 ? "重复" : "微调"}`} />)}
          </HStack>
        </ScrollView>
        {result.parts && <VStack spacing={0}>
          {result.parts.map((p, i) => <VStack key={i} spacing={0}>
            <Image image={p.image} resizable scaleToFit />
            {p.gap && <HStack padding={8}>
              <Text font="caption" foregroundStyle="systemOrange">此处可能缺行或重复</Text>
              <Button title="检查" action={() => edit(p.index)} />
              <Button title="补一张" action={() => insert(p.index)} />
            </HStack>}
          </VStack>)}
        </VStack>}
      </VStack>
    </ScrollView>
  </NavigationStack>
}

export async function run(paths?: string[], filesOnly = false) {
  try {
    const initial = await load(paths, filesOnly)
    if (initial.length) await Navigation.present(<Review initial={initial} filesOnly={filesOnly} />)
  } catch (e) {
    await Dialog.alert({ title: "无法拼接", message: String(e) })
  } finally {
    Script.exit()
  }
}
