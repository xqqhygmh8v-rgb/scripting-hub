// FlipCal · 主脚本 UI（index.tsx 用）
// 页面：今天摘要 → 我的倒数日（增删改）→ 发薪日 → 节假日数据 → 设置 → 预览
// 多语言：简体中文 / 繁體中文 / English / 日本語（词典在 ./i18n）

import {
  Button, Canvas, DatePicker, HStack, List, NavigationStack, Picker, Section,
  Spacer, Text, TextField, VStack, useEffect, useState,
} from "scripting";
import {
  localDateStr, MAX_EVENTS, parseDateStr, type UserEvent,
} from "./model";
import {
  loadEvents, loadHolidayCaches, loadPrefs, mergeHolidayDays, saveEvents,
  saveHolidayCaches, savePrefs, type Prefs,
} from "./store";
import { needsRefresh, refreshHolidays, type HolidayCaches } from "./holiday";
import {
  countdownText, dictFor, LOCALE_NAMES, normalizeLangPref, resolveLocale, type Locale,
} from "./i18n";
import {
  buildViewModel, drawFlipCal, eventLine, holidayLine, lunarLine, makeupLine,
  makeDemoInput, paydayLine, REF_SIZE, type Family,
} from "./flipcal";
import { palette, type Scheme } from "./palette";
import type { Ctx2D } from "./drawkit";

export function resolveScheme(prefs: Prefs): Scheme {
  if (prefs.theme === "dark" || prefs.theme === "light") return prefs.theme;
  return (Device as any).colorScheme === "light" ? "light" : "dark";
}

function reloadWidget(): void {
  try { (Widget as any).reloadAll?.(); } catch { /* ignore */ }
}

/** DatePicker 用的毫秒值（本地正午，避免时区跨日） */
function dateToMs(date: string): number {
  const { year, month, day } = parseDateStr(date);
  return new Date(year, month - 1, day, 12, 0, 0).getTime();
}

interface EditingState {
  /** 正在编辑的事件 id；"new" = 新增 */
  id: string;
  name: string;
  emoji: string;
  date: string;
  repeat: "yearly" | "once";
}

export function HomeView() {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [events, setEvents] = useState<UserEvent[]>(() => loadEvents());
  const [caches, setCaches] = useState<HolidayCaches>(() => loadHolidayCaches());
  const [busy, setBusy] = useState(false);
  const [statusLine, setStatusLine] = useState("");
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [now] = useState(() => Date.now());

  const lang: Locale = resolveLocale(prefs.lang);
  const D = dictFor(lang);
  const scheme = resolveScheme(prefs);
  const P = palette(scheme);
  const today = localDateStr(now);
  const holidayDays = mergeHolidayDays(caches);
  const offline = !caches[String(parseDateStr(today).year)]?.days?.length;
  const vm = buildViewModel({ today, holidayDays, events, payday: prefs.payday, lang, offline });

  async function doRefresh(silent = false) {
    if (busy) return;
    setBusy(true);
    if (!silent) setStatusLine(D.refreshing);
    try {
      const res = await refreshHolidays(fetch as any, loadHolidayCaches(), today, Date.now());
      saveHolidayCaches(res.caches);
      setCaches(res.caches);
      if (res.okYears.length && !res.failedYears.length) {
        setStatusLine(D.refreshOk(res.okYears.join(" / ")));
      } else if (res.okYears.length) {
        setStatusLine(D.refreshPartial(res.okYears.join(" / "), res.failedYears.join(" / ")));
      } else {
        setStatusLine(D.refreshFail);
      }
      reloadWidget();
    } catch {
      setStatusLine(D.refreshFail);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    // 进入时缓存过期/缺失/跨年 → 自动刷新一次（失败静默降级）
    if (needsRefresh(today, loadHolidayCaches(), Date.now())) void doRefresh(true);
  }, []);

  const updatePrefs = (p: Prefs) => {
    setPrefs(p);
    savePrefs(p);
    reloadWidget();
  };

  const commitEvents = (next: UserEvent[]) => {
    const clean = saveEvents(next);
    setEvents(clean);
    reloadWidget();
  };

  const startAdd = () => {
    if (events.length >= MAX_EVENTS) return;
    setEditing({ id: "new", name: "", emoji: "📌", date: today, repeat: "yearly" });
  };

  const startEdit = (e: UserEvent) => {
    setEditing({ id: e.id, name: e.name, emoji: e.emoji, date: e.date, repeat: e.repeat });
  };

  const saveEditing = () => {
    if (!editing || !editing.name.trim()) return;
    if (editing.id === "new") {
      const id = `e${Date.now().toString(36)}`;
      commitEvents([...events, { id, name: editing.name, emoji: editing.emoji, date: editing.date, repeat: editing.repeat }]);
    } else {
      commitEvents(events.map((e) => (e.id === editing.id
        ? { ...e, name: editing.name, emoji: editing.emoji, date: editing.date, repeat: editing.repeat }
        : e)));
    }
    setEditing(null);
  };

  const deleteEditing = () => {
    if (!editing || editing.id === "new") return;
    commitEvents(events.filter((e) => e.id !== editing.id));
    setEditing(null);
  };

  if (showPreview) {
    return <PreviewPage lang={lang} scheme={scheme} onBack={() => setShowPreview(false)} />;
  }

  const cacheYears = Object.keys(caches).sort();
  const latestFetched = cacheYears.length
    ? Math.max(...cacheYears.map((y) => caches[y].fetchedAt))
    : 0;
  const cacheInfo = cacheYears.length
    ? D.holidayCacheInfo(
        cacheYears.join(" / "),
        new Date(latestFetched).toLocaleDateString(),
      )
    : D.holidayNoCache;

  const langPicker = (
    <Picker
      key="lang"
      title={D.language}
      value={prefs.lang}
      onChanged={(v: string) => updatePrefs({ ...prefs, lang: normalizeLangPref(v) })}
      pickerStyle="menu"
    >
      <Text tag="auto">{D.langAuto}</Text>
      <Text tag="zh-Hans">{LOCALE_NAMES["zh-Hans"]}</Text>
      <Text tag="zh-Hant">{LOCALE_NAMES["zh-Hant"]}</Text>
      <Text tag="en">{LOCALE_NAMES.en}</Text>
      <Text tag="ja">{LOCALE_NAMES.ja}</Text>
    </Picker>
  );

  const themePicker = (
    <Picker
      key="theme"
      title={D.theme}
      value={prefs.theme}
      onChanged={(v: string) => updatePrefs({ ...prefs, theme: v === "dark" || v === "light" ? v : "auto" })}
      pickerStyle="menu"
    >
      <Text tag="auto">{D.themeAuto}</Text>
      <Text tag="dark">{D.themeDark}</Text>
      <Text tag="light">{D.themeLight}</Text>
    </Picker>
  );

  const paydayPicker = (
    <Picker
      key="payday"
      title={D.payday}
      value={prefs.payday == null ? "off" : String(prefs.payday)}
      onChanged={(v: string) => updatePrefs({ ...prefs, payday: v === "off" ? null : Number(v) })}
      pickerStyle="menu"
    >
      <Text tag="off">{D.paydayOff}</Text>
      {Array.from({ length: 31 }, (_, i) => (
        <Text key={i + 1} tag={String(i + 1)}>{D.paydayDay(i + 1)}</Text>
      ))}
    </Picker>
  );

  const mk = makeupLine(vm);
  const evLine = eventLine(vm);
  const payLine = paydayLine(vm);

  return (
    <NavigationStack>
      <List
        navigationTitle="FlipCal"
        navigationBarTitleDisplayMode="inline"
        listStyle="insetGroup"
        toolbar={{
          topBarTrailing: [
            <Button key="r" title={busy ? D.refreshing : D.refreshHoliday} disabled={busy} action={() => void doRefresh(false)} />,
          ],
        }}
      >
        {/* ── 今天摘要 ── */}
        <Section title={`${D.yearMonth(vm.year, vm.month)} · ${D.weekdays[vm.weekday]}`}>
          <HStack spacing={10} alignment="center">
            <Text font={40} fontWeight="bold" foregroundStyle={P.text}>{String(vm.day)}</Text>
            <VStack alignment="leading" spacing={2}>
              <Text font={14} fontWeight="semibold">{lunarLine(vm)}</Text>
              <Text font={12} foregroundStyle={P.dim}>
                {`${D.weekN(vm.week)} · ${D.yearProgress(Math.round(vm.progress.percent))} · ${D.dayOfYear(vm.progress.dayOfYear, vm.progress.totalDays)}`}
              </Text>
            </VStack>
            <Spacer />
          </HStack>
          <Text font={14} fontWeight="semibold" foregroundStyle={vm.holiday ? P.accent : P.dim}>
            {`${D.nextHoliday}：${holidayLine(vm)}`}
          </Text>
          {mk ? <Text font={12} foregroundStyle={P.warn}>{`⚠ ${mk}`}</Text> : null}
          {evLine ? <Text font={13} foregroundStyle={P.dim}>{evLine}</Text> : null}
          {payLine ? <Text font={13} foregroundStyle={P.dim}>{payLine}</Text> : null}
        </Section>

        {/* ── 我的倒数日 ── */}
        <Section title={D.eventsSection}>
          {vm.events.length === 0 && !editing ? (
            <Text font={12} foregroundStyle={P.dim}>{D.emptyEvents}</Text>
          ) : null}
          {vm.events.map((occ) => (
            <Button key={occ.event.id} buttonStyle="plain" action={() => startEdit(occ.event)}>
              <HStack spacing={8}>
                <Text font={16}>{occ.event.emoji}</Text>
                <VStack alignment="leading" spacing={1}>
                  <Text font={15} fontWeight="semibold">
                    {occ.event.name}
                    {occ.years != null && occ.years > 0 ? ` · ${D.yearsN(occ.years)}` : ""}
                  </Text>
                  <Text font={11} foregroundStyle={P.faint}>
                    {`${occ.date} · ${occ.event.repeat === "yearly" ? D.repeatYearly : D.repeatOnce}`}
                  </Text>
                </VStack>
                <Spacer />
                <Text font={13} fontWeight="semibold" foregroundStyle={occ.passed ? P.faint : P.accent}>
                  {countdownText(occ.daysUntil, lang)}
                </Text>
              </HStack>
            </Button>
          ))}

          {editing ? (
            <VStack alignment="leading" spacing={10}>
              <Text font={13} fontWeight="bold">
                {editing.id === "new" ? D.addEvent : D.editEvent}
              </Text>
              <HStack spacing={8}>
                <TextField
                  value={editing.emoji}
                  onChanged={(v: string) => setEditing({ ...editing, emoji: v })}
                  prompt="📌"
                  textFieldStyle="plain"
                  font={18}
                  frame={{ width: 52 }}
                />
                <TextField
                  value={editing.name}
                  onChanged={(v: string) => setEditing({ ...editing, name: v })}
                  prompt={D.eventNamePlaceholder}
                  textFieldStyle="plain"
                  font={16}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                />
              </HStack>
              <DatePicker
                title={D.eventDate}
                value={dateToMs(editing.date)}
                onChanged={(v: number) => setEditing({ ...editing, date: localDateStr(v) })}
                displayedComponents={["date"]}
                datePickerStyle="compact"
              />
              <Picker
                title={D.repeatYearly}
                value={editing.repeat}
                onChanged={(v: string) => setEditing({ ...editing, repeat: v === "once" ? "once" : "yearly" })}
                pickerStyle="menu"
              >
                <Text tag="yearly">{D.repeatYearly}</Text>
                <Text tag="once">{D.repeatOnce}</Text>
              </Picker>
              <HStack spacing={12}>
                <Button title={D.save} disabled={!editing.name.trim()} action={saveEditing} />
                <Button title={D.cancel} action={() => setEditing(null)} />
                <Spacer />
                {editing.id !== "new" ? (
                  <Button title={D.delete} tint="#E0654F" action={deleteEditing} />
                ) : null}
              </HStack>
            </VStack>
          ) : (
            <Button
              title={D.addEvent}
              disabled={events.length >= MAX_EVENTS}
              action={startAdd}
            />
          )}
          <Text font={11} foregroundStyle={P.faint}>{D.maxEventsNote(MAX_EVENTS)}</Text>
        </Section>

        {/* ── 发薪日 ── */}
        <Section title={D.paydaySection}>
          {paydayPicker}
        </Section>

        {/* ── 节假日数据 ── */}
        <Section title={D.nextHoliday}>
          <Text font={12} foregroundStyle={P.dim}>{cacheInfo}</Text>
          {statusLine ? <Text font={12} foregroundStyle={P.accent}>{statusLine}</Text> : null}
          <Button title={busy ? D.refreshing : D.refreshHoliday} disabled={busy} action={() => void doRefresh(false)} />
          <Button title={D.previewWidget} action={() => setShowPreview(true)} />
        </Section>

        {/* ── 设置 ── */}
        <Section title={D.settingsSection}>
          {langPicker}
          {themePicker}
          <Text font={12} foregroundStyle={P.faint}>{D.dataNote}</Text>
        </Section>

        <Section title={D.about}>
          <Text font={12} foregroundStyle={P.faint}>{D.aboutText}</Text>
        </Section>
      </List>
    </NavigationStack>
  );
}

// ---------------------------------------------------------------------------
// 预览页（示意数据，不写 Storage）
// ---------------------------------------------------------------------------

export function PreviewPage(props: { lang: Locale; scheme: Scheme; onBack: () => void }) {
  const D = dictFor(props.lang);
  const P = palette(props.scheme);
  const input = makeDemoInput(props.lang);
  const vm = buildViewModel(input);
  const drawFor = (family: Family) => (ctx: Ctx2D, s: { width: number; height: number }) => {
    try { drawFlipCal(ctx, s, vm, props.scheme, family, input.holidayDays); } catch { /* ignore */ }
  };
  return (
    <NavigationStack>
      <List navigationTitle={D.previewTitle} navigationBarTitleDisplayMode="inline" listStyle="insetGroup">
        <Section title={D.sectionSmall}>
          <Canvas frame={{ width: REF_SIZE.small.width, height: REF_SIZE.small.height }} draw={drawFor("small")} />
        </Section>
        <Section title={D.sectionMedium}>
          <Canvas frame={{ width: REF_SIZE.medium.width, height: REF_SIZE.medium.height }} draw={drawFor("medium")} />
        </Section>
        <Section title={D.sectionLarge}>
          <Canvas frame={{ width: REF_SIZE.large.width, height: REF_SIZE.large.height }} draw={drawFor("large")} />
        </Section>
        <Section>
          <Text font={12} foregroundStyle={P.faint}>{D.demoNote}</Text>
          <Button title={D.back} action={props.onBack} />
        </Section>
      </List>
    </NavigationStack>
  );
}
