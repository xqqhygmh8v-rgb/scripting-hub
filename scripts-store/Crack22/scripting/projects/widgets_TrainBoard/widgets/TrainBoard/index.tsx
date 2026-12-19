// index.tsx —— TrainBoard 主脚本页（暗色控制台风格，与 LED 组件同一套配色）
//
// 入口硬约束（真机验证过的写法）：
//   try { await Navigation.present(<Main />) } catch (e) { Dialog.alert(...) } finally { Script.exit() }
// 不能直接调用组件函数（useState 必须在渲染上下文里）。
// 多语言：currentLang() 读 Device.preferredLanguages[0]，支持 zh-Hans / zh-Hant / en / ja。

import { Button, DatePicker, HStack, Navigation, NavigationStack, RoundedRectangle, ScrollView, Spacer, Text, TextField, Toggle, VStack, Widget, useEffect, useState } from "scripting"
import { SEAT_DEFS, SEAT_KEYS, seatCell, seatName, type SeatKey, type Train } from "./lib/seats"
import { cstDate, cstTimestamp, cnDate, dayLabel } from "./lib/time"
import {
  loadPrefs, loadSnapshot, savePrefs, resolveDate, describeError, expandStationCache, loadStationCache,
  type Prefs, type Snapshot,
} from "./lib/store"
import { favoritesText, parseFavorites, sync } from "./lib/sync"
import { T, currentLang, type Lang } from "./lib/i18n"

/* ------------------------------------------------------------------ */
/* 配色（与 LED 组件一致）                                                */
/* ------------------------------------------------------------------ */

const C = {
  bg: "#0A0A0C",
  card: "#151518",
  cardLine: "rgba(255,255,255,0.07)",
  field: "#0F0F12",
  fieldLine: "rgba(255,255,255,0.11)",
  chip: "#1F1F24",
  text: "#F2EFE9",
  sub: "#9E9A90",
  faint: "#6F6B63",
  amber: "#FFC24A",
  amberDim: "#B79E70",
  ink: "#1A1300",
  green: "#4CE0B0",
  red: "#FF6559",
}

/* ------------------------------------------------------------------ */
/* 基础小件                                                             */
/* ------------------------------------------------------------------ */

function Card(props: { children?: any }) {
  return (
    <VStack
      alignment="leading"
      spacing={14}
      padding={{ horizontal: 16, vertical: 14 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={{ style: C.card, shape: { type: "rect", cornerRadius: 18 } }}
      overlay={<RoundedRectangle cornerRadius={18} stroke={{ shapeStyle: C.cardLine, strokeStyle: { lineWidth: 1 } }} />}
    >
      {props.children}
    </VStack>
  )
}

function SectionTitle(props: { text: string }) {
  return (
    <Text font={12} fontWeight="semibold" kerning={1.2} foregroundStyle={C.amberDim} padding={{ leading: 4 }}>
      {props.text}
    </Text>
  )
}

function Field(props: { label: string; value: string; onChange: (v: string) => void; prompt?: string }) {
  return (
    <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{props.label}</Text>
      <TextField
        value={props.value}
        onChanged={props.onChange}
        prompt={props.prompt}
        textFieldStyle="plain"
        font={16}
        padding={{ horizontal: 12, vertical: 11 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
        background={{ style: C.field, shape: { type: "rect", cornerRadius: 12 } }}
        overlay={<RoundedRectangle cornerRadius={12} stroke={{ shapeStyle: C.fieldLine, strokeStyle: { lineWidth: 1 } }} />}
      />
    </VStack>
  )
}

function Chip(props: { label: string; selected: boolean; onTap: () => void; disabled?: boolean }) {
  return (
    <Button buttonStyle="plain" action={props.onTap} disabled={props.disabled} contentShape="rect">
      <Text
        font={13}
        fontWeight={props.selected ? "bold" : "medium"}
        foregroundStyle={props.disabled ? C.faint : props.selected ? C.ink : C.text}
        padding={{ horizontal: 11, vertical: 7 }}
        background={{ style: props.selected ? C.amber : C.chip, shape: { type: "capsule" } }}
        lineLimit={1}
      >
        {props.label}
      </Text>
    </Button>
  )
}

/** 一组 chips，自动按每行最多 per 个换行 */
function ChipRow<T extends string | number>(props: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  per?: number
}) {
  const per = props.per ?? 4
  const rows: { value: T; label: string }[][] = []
  for (let i = 0; i < props.options.length; i += per) rows.push(props.options.slice(i, i + per))
  return (
    <VStack alignment="leading" spacing={6}>
      {rows.map((r, ri) => (
        <HStack key={ri} spacing={6}>
          {r.map(o => (
            <Chip key={String(o.value)} label={o.label} selected={o.value === props.value} onTap={() => props.onChange(o.value)} />
          ))}
        </HStack>
      ))}
    </VStack>
  )
}

function StatusPill(props: { text: string; color: string }) {
  return (
    <Text font={11} fontWeight="semibold" foregroundStyle={props.color} padding={{ horizontal: 8, vertical: 3 }}
      background={{ style: "rgba(255,255,255,0.06)", shape: { type: "capsule" } }}>
      {props.text}
    </Text>
  )
}

/* ------------------------------------------------------------------ */
/* 列车结果卡片                                                          */
/* ------------------------------------------------------------------ */

function trainStatus(t: Train, lang: Lang, past: boolean): { text: string; color: string } {
  if (past) return { text: T(lang, "w.status.departed"), color: C.sub }
  const any = Object.values(t.seats).some(v => v && (v.status === "num" || v.status === "many"))
  if (any) return { text: T(lang, "w.status.live"), color: C.green }
  if (t.waitlist) return { text: T(lang, "w.status.wait"), color: C.red }
  return { text: T(lang, "w.status.none"), color: C.red }
}

function chipTone(tone: string): string {
  switch (tone) {
    case "good": return C.green
    case "few": return C.amber
    case "bad": return C.red
    default: return C.faint
  }
}

function SeatChips(props: { train: Train; preferred: SeatKey; lang: Lang }) {
  const { train: t, preferred, lang } = props
  const cells = SEAT_DEFS.filter(d => t.seats[d.key] && t.seats[d.key]!.status !== "absent").map(d => seatCell(t, d, preferred, lang))
  if (!cells.length) return <Text font={12} foregroundStyle={C.faint}>{T(lang, "seat.dash")}</Text>
  const rows: (typeof cells)[] = []
  for (let i = 0; i < cells.length; i += 4) rows.push(cells.slice(i, i + 4))
  return (
    <VStack alignment="leading" spacing={6}>
      {rows.map((r, ri) => (
        <HStack key={ri} spacing={6}>
          {r.map(c => {
            const sel = c.key === preferred
            return (
              <Text key={c.key} font={12} fontWeight={sel ? "bold" : "regular"} foregroundStyle={chipTone(c.tone)}
                padding={{ horizontal: 8, vertical: 4 }}
                background={{ style: sel ? "rgba(255,194,74,0.14)" : "rgba(255,255,255,0.045)", shape: { type: "rect", cornerRadius: 8 } }}>
                {`${c.label}  ${c.text}`}
              </Text>
            )
          })}
        </HStack>
      ))}
    </VStack>
  )
}

function TrainCard(props: { train: Train; preferred: SeatKey; favorite: boolean; lang: Lang; past: boolean; onToggle: () => void }) {
  const { train: t, preferred, favorite, lang, past } = props
  const st = trainStatus(t, lang, past)
  return (
    <VStack alignment="leading" spacing={9} padding={{ horizontal: 14, vertical: 12 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={{ style: C.card, shape: { type: "rect", cornerRadius: 16 } }}
      overlay={<RoundedRectangle cornerRadius={16} stroke={{ shapeStyle: C.cardLine, strokeStyle: { lineWidth: 1 } }} />}>
      <HStack spacing={10} alignment="center">
        <Text font={22} fontWeight="bold" monospacedDigit foregroundStyle={past ? C.sub : C.amber}>{t.depart}</Text>
        <VStack alignment="leading" spacing={2}>
          <HStack spacing={7} alignment="firstTextBaseline">
            <Text font={15} fontWeight="semibold" foregroundStyle={C.text}>{t.code}</Text>
            <Text font={11} fontWeight="semibold" foregroundStyle={st.color}>{st.text}</Text>
            {!t.bookable ? <Text font={11} foregroundStyle={C.amberDim}>{T(lang, "ui.suspended")}</Text> : null}
          </HStack>
          <Text font={12} foregroundStyle={C.sub} lineLimit={1}>{`${t.fromStation} → ${t.toStation} · ${T(lang, "w.arrPrefix")}${t.arrive} · ${t.duration}`}</Text>
        </VStack>
        <Spacer />
        <Button title={favorite ? "★" : "☆"} buttonStyle="plain" tint={C.amber} action={props.onToggle} />
      </HStack>
      <SeatChips train={t} preferred={preferred} lang={lang} />
    </VStack>
  )
}

/* ------------------------------------------------------------------ */
/* 主页面                                                               */
/* ------------------------------------------------------------------ */

function Main() {
  const dismiss = Navigation.useDismiss()
  const lang = currentLang()
  const t = (key: string, vars?: Record<string, string | number>) => T(lang, key, vars)
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = loadPrefs()
    if (!p.from && !p.to) return { ...p, from: "北京南", to: "上海虹桥", fromCode: "VNP", toCode: "AOH" }
    return p
  })
  const [snap, setSnap] = useState<Snapshot | null>(() => loadSnapshot())
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [favText, setFavText] = useState(() => favoritesText(prefs.favorites))
  const [favSet, setFavSet] = useState<Set<string>>(() => new Set(prefs.favorites))
  const [suggest, setSuggest] = useState<{ for: "" | "from" | "to"; list: { name: string; code: string }[] }>({ for: "", list: [] })
  const [stationList, setStationList] = useState<{ name: string; code: string }[]>([])

  useEffect(() => {
    try {
      const cached = expandStationCache(loadStationCache()) ?? []
      if (cached.length) setStationList(cached.map((s: any) => ({ name: s.name as string, code: s.code as string })))
    } catch { /* ignore */ }
  }, [])

  const update = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    savePrefs(next)
  }

  const filterStations = (v: string) => {
    const k = v.trim().replace(/站$/, "")
    if (!k || !stationList.length) return []
    return stationList.filter(s => s.name.startsWith(k) || s.name.includes(k)).slice(0, 5)
  }
  const onFrom = (v: string) => { update({ from: v, fromCode: undefined }); setSuggest({ for: "from", list: filterStations(v) }) }
  const onTo = (v: string) => { update({ to: v, toCode: undefined }); setSuggest({ for: "to", list: filterStations(v) }) }
  const pickStation = (which: "from" | "to", name: string, code: string) => {
    if (which === "from") update({ from: name, fromCode: code })
    else update({ to: name, toCode: code })
    setSuggest({ for: "", list: [] })
  }
  const swapStations = () => {
    update({ from: prefs.to, to: prefs.from, fromCode: prefs.toCode, toCode: prefs.fromCode })
    setSuggest({ for: "", list: [] })
  }

  const onSync = async () => {
    if (busy) return
    setBusy(true); setError(""); setMessage("")
    try {
      const next = { ...prefs, favorites: parseFavorites(favText) }
      const res = await sync(next, { now: Date.now(), quiet: false })
      if (!res.ok) {
        const old = loadSnapshot()
        if (old) setSnap(old)
        setError(`${res.error ?? t("err.syncFail", { msg: "" })}${old ? ` · ${t("ui.sync.keepOld")}` : ""}`)
      } else if (res.snapshot) {
        setSnap(res.snapshot)
        if (next.dateMode === "custom" && !next.customDate) next.customDate = res.snapshot.date
        savePrefs(next)
        setPrefs(next)
        const parts = [t("ui.sync.ok", { n: res.snapshot.trains.length, total: res.total ?? 0 })]
        if (res.notify) parts.push(res.notify)
        setMessage(parts.join(" · "))
        try { (Widget as any).reloadAll?.() } catch { /* ignore */ }
        try {
          const cached = expandStationCache(loadStationCache()) ?? []
          if (cached.length && stationList.length === 0) setStationList(cached.map((s: any) => ({ name: s.name as string, code: s.code as string })))
        } catch { /* ignore */ }
      }
    } catch (e: any) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }

  const now = Date.now()
  const today = cstDate(now)
  const queryDate = resolveDate(prefs, now)
  const datePickerValue = cstDayStartMs(prefs.customDate || queryDate)
  const routeText = (prefs.from || "—") + " → " + (prefs.to || "—")
  const dayOptions: { value: Prefs["dateMode"]; label: string }[] = [
    { value: "today", label: t("date.today") },
    { value: "tomorrow", label: t("date.tomorrow") },
    { value: "custom", label: t("ui.day.custom") },
  ]
  const lookOptions: { value: Prefs["displayMode"]; label: string }[] = [
    { value: "auto", label: t("ui.pref.lookAuto") },
    { value: "led", label: "LED" },
    { value: "paper", label: t("ui.pref.lookPaper") },
  ]
  const rowOptions = [4, 5, 6, 7, 8].map(n => ({ value: n, label: t("ui.pref.rowsN", { n }) }))
  const notifyOptions = [0, 15, 30, 60, 120].map(n => ({ value: n, label: n === 0 ? t("ui.notify.off") : t("ui.notify.minN", { n }) }))
  const seatChips: { value: SeatKey; label: string }[] = SEAT_KEYS.map(k => ({ value: k, label: seatName(k, lang) }))

  return (
    <NavigationStack preferredColorScheme="dark">
      <ScrollView
        navigationTitle="TrainBoard"
        navigationBarTitleDisplayMode="inline"
        toolbar={{ cancellationAction: <Button title={t("ui.close")} action={() => dismiss()} /> }}
        background={C.bg}
        scrollContentBackground="hidden"
      >
        <VStack alignment="leading" spacing={18} padding={{ horizontal: 16, top: 6, bottom: 30 }} frame={{ maxWidth: "infinity", alignment: "leading" }}>

          {/* ── 页头 ── */}
          <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ top: 2, horizontal: 2 }}>
            <Text font={11} fontWeight="semibold" kerning={2} foregroundStyle={C.amberDim}>{t("ui.kicker")}</Text>
            <Text font={26} fontWeight="bold" foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.7}>{routeText}</Text>
            <HStack spacing={8}>
              <StatusPill text={t("ui.date.willQuery", { d: cnDate(queryDate, lang), rel: dayLabel(queryDate, today, lang) }).replace(/^.*?[：:]\s*/, "")} color={C.amber} />
              <StatusPill text={snap ? `${t("w.updated")} ${snap.syncedText ?? timeOf(snap.syncedAt)}` : t("ui.noSnapshot")} color={snap ? C.green : C.sub} />
              {snap ? <StatusPill text={`${snap.trains.length} ${lang === "en" ? "trains" : ""}`.trim()} color={C.sub} /> : null}
            </HStack>
          </VStack>

          {/* ── 行程 ── */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle text={t("ui.sec.trip")} />
            <Card>
              <HStack spacing={8} alignment="bottom">
                <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Field label={t("ui.from")} value={prefs.from} onChange={onFrom} prompt={t("ui.fromPh")} />
                </VStack>
                <Button title="⇅" buttonStyle="plain" tint={C.amber} action={swapStations} padding={{ bottom: 4 }} />
              </HStack>
              {suggest.for === "from" && suggest.list.length > 0 ? (
                <HStack spacing={6}>
                  {suggest.list.slice(0, 5).map(s => <Chip key={s.code} label={s.name} selected={false} onTap={() => pickStation("from", s.name, s.code)} />)}
                </HStack>
              ) : null}
              <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Field label={t("ui.to")} value={prefs.to} onChange={onTo} prompt={t("ui.toPh")} />
              </VStack>
              {suggest.for === "to" && suggest.list.length > 0 ? (
                <HStack spacing={6}>
                  {suggest.list.slice(0, 5).map(s => <Chip key={s.code} label={s.name} selected={false} onTap={() => pickStation("to", s.name, s.code)} />)}
                </HStack>
              ) : null}
              <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{t("ui.date.pickTitle", { d: dayLabel(queryDate, today, lang) })}</Text>
                <ChipRow options={dayOptions} value={prefs.dateMode} onChange={(v: any) => update({ dateMode: v })} per={3} />
              </VStack>
              {prefs.dateMode === "custom" ? (
                <DatePicker
                  title={cnDate(queryDate, lang)}
                  value={datePickerValue}
                  onChanged={(v: number) => update({ customDate: cstDate(v) })}
                  displayedComponents={["date"]}
                  startDate={cstDayStartMs(today)}
                  endDate={cstDayStartMs(today) + 14 * 86400000}
                  datePickerStyle="compact"
                  tint={C.amber}
                />
              ) : null}
            </Card>
          </VStack>

          {/* ── 偏好 ── */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle text={t("ui.sec.pref")} />
            <Card>
              <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{t("ui.pref.seat")}</Text>
                <ChipRow options={seatChips} value={prefs.preferred} onChange={(v: any) => update({ preferred: v as SeatKey })} per={4} />
              </VStack>
              <Field label={t("ui.pref.fav")} value={favText} prompt={t("ui.pref.favPh")}
                onChange={(v: string) => { setFavText(v); const arr = parseFavorites(v); setFavSet(new Set(arr)); update({ favorites: arr }) }} />
              <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{`${t("ui.pref.window")} · ${t("ui.pref.windowHint")}`}</Text>
                <HStack spacing={10}>
                  <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font={10} foregroundStyle={C.faint}>{t("ui.pref.from")}</Text>
                    <TextField value={prefs.timeFrom} onChanged={(v: string) => update({ timeFrom: v.trim() })} prompt="06:00"
                      textFieldStyle="plain" font={15} padding={{ horizontal: 10, vertical: 9 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
                      background={{ style: C.field, shape: { type: "rect", cornerRadius: 10 } }}
                      overlay={<RoundedRectangle cornerRadius={10} stroke={{ shapeStyle: C.fieldLine, strokeStyle: { lineWidth: 1 } }} />} />
                  </VStack>
                  <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text font={10} foregroundStyle={C.faint}>{t("ui.pref.to")}</Text>
                    <TextField value={prefs.timeTo} onChanged={(v: string) => update({ timeTo: v.trim() })} prompt="12:00"
                      textFieldStyle="plain" font={15} padding={{ horizontal: 10, vertical: 9 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
                      background={{ style: C.field, shape: { type: "rect", cornerRadius: 10 } }}
                      overlay={<RoundedRectangle cornerRadius={10} stroke={{ shapeStyle: C.fieldLine, strokeStyle: { lineWidth: 1 } }} />} />
                  </VStack>
                </HStack>
              </VStack>
              <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{t("ui.pref.look")}</Text>
                <ChipRow options={lookOptions} value={prefs.displayMode} onChange={(v: any) => update({ displayMode: v })} per={3} />
              </VStack>
              <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
                <Text font={14} foregroundStyle={C.text} frame={{ maxWidth: "infinity", alignment: "leading" }}>{t("ui.pref.waitlist")}</Text>
                <Toggle value={prefs.showWaitlist} onChanged={(v: boolean) => update({ showWaitlist: v })} tint={C.amber} />
              </HStack>
              <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{t("ui.pref.maxRows")}</Text>
                <ChipRow options={rowOptions} value={prefs.maxRows} onChange={(v: any) => update({ maxRows: Number(v) })} per={5} />
              </VStack>
            </Card>
            <Text font={11} foregroundStyle={C.faint} padding={{ horizontal: 4 }}>{t("ui.pref.foot")}</Text>
          </VStack>

          {/* ── 通知 ── */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle text={t("ui.sec.notify")} />
            <Card>
              <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub} kerning={0.6}>{t("ui.notify.depart")}</Text>
                <ChipRow options={notifyOptions} value={prefs.notifyBeforeMin} onChange={(v: any) => update({ notifyBeforeMin: Number(v) })} per={3} />
              </VStack>
              <HStack spacing={10} frame={{ maxWidth: "infinity" }}>
                <Text font={14} foregroundStyle={C.text} frame={{ maxWidth: "infinity", alignment: "leading" }}>{t("ui.notify.ticket")}</Text>
                <Toggle value={prefs.notifyOnTicket} onChanged={(v: boolean) => update({ notifyOnTicket: v })} tint={C.amber} />
              </HStack>
            </Card>
            <Text font={11} foregroundStyle={C.faint} padding={{ horizontal: 4 }}>{t("ui.notify.foot")}</Text>
          </VStack>

          {/* ── 同步按钮 ── */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Button action={onSync} disabled={busy} buttonStyle="borderedProminent" tint={C.amber} controlSize="large"
              buttonBorderShape={{ roundedRectangleRadius: 14 }}>
              <HStack spacing={8}>
                <Text font={16} fontWeight="bold" foregroundStyle={C.ink}>{busy ? t("ui.syncing") : t("ui.sync")}</Text>
              </HStack>
            </Button>
            {message ? <Text font={12} foregroundStyle={C.green} padding={{ horizontal: 4 }}>{message}</Text> : null}
            {error ? <Text font={12} foregroundStyle={C.red} padding={{ horizontal: 4 }}>{`${t("err.syncFail", { msg: "" }).replace(/[：:]\s*$/, "")}: ${error}`}</Text> : null}
            {snap ? (
              <Text font={11} foregroundStyle={C.faint} padding={{ horizontal: 4 }}>
                {t("ui.sync.last", { from: snap.fromName, to: snap.toName, day: dayLabel(snap.date, today, lang), date: snap.date, n: snap.trains.length, total: snap.totalBeforeFilter }) + (snap.date !== queryDate ? t("ui.sync.diffDate") : "")}
              </Text>
            ) : (
              <Text font={11} foregroundStyle={C.faint} padding={{ horizontal: 4 }}>{t("ui.sync.none")}</Text>
            )}
          </VStack>

          {/* ── 结果 ── */}
          {snap ? (
            <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <SectionTitle text={t("ui.results", { n: snap.trains.length })} />
              {snap.trains.length === 0 ? (
                <Text font={12} foregroundStyle={C.sub} padding={{ horizontal: 4 }}>{t("ui.results.empty")}</Text>
              ) : (
                <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  {snap.trains.map(t2 => (
                    <TrainCard
                      key={`${t2.code}-${t2.depart}-${t2.fromStation}`}
                      train={t2}
                      preferred={snap.preferred}
                      favorite={favSet.has(t2.code)}
                      lang={lang}
                      past={cstTimestamp(snap.date, t2.depart) < now}
                      onToggle={() => {
                        const set = new Set(favSet)
                        if (set.has(t2.code)) set.delete(t2.code)
                        else set.add(t2.code)
                        setFavSet(set)
                        const arr = Array.from(set).slice(0, 20)
                        update({ favorites: arr })
                        setFavText(favoritesText(arr))
                      }}
                    />
                  ))}
                </VStack>
              )}
            </VStack>
          ) : null}

          {/* ── 说明 ── */}
          <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }} padding={{ horizontal: 4 }}>
            <SectionTitle text={t("ui.about")} />
            <Text font={11} foregroundStyle={C.faint} lineSpacing={3}>{t("ui.about.text")}</Text>
          </VStack>

        </VStack>
      </ScrollView>
    </NavigationStack>
  )
}

function cstDayStartMs(date: string): number {
  // 该日 00:00（上海时间）的时间戳（DatePicker 用）
  const [y, m, d] = date.split("-").map(Number)
  return Date.UTC(y, m - 1, d, -8, 0, 0)
}

function timeOf(ts: number): string {
  try { return new Date(ts + 8 * 3600 * 1000).toISOString().slice(11, 16) } catch { return "--:--" }
}

/** 测试用：直接渲染主页面组件（真机不调用） */
export function __main() { return Main() }

async function run() {
  try {
    await Navigation.present(<Main />)
  } catch (e: any) {
    try {
      await Dialog.alert({ title: "TrainBoard", message: e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e) })
    } catch { /* ignore */ }
  } finally {
    Script.exit()
  }
}

run()
