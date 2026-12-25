// SkyDeck · 主脚本 UI（index.tsx 用）
// 今日天象摘要 → 位置设置（城市搜索 / 经纬度）→ 云量刷新 → 指数解释 → 示意预览。
// 网络只在这里触发（经 geo.ts / cloud.ts），组件只读快照。

import {
  Button, Canvas, HStack, List, NavigationStack, Picker, Section, Spacer, Text, TextField,
  Toggle, Widget, useEffect, useRef, useState,
} from "scripting";
import { SunsetLiveActivity, type SunsetState } from "../live_activity";
import { formatMinutes, formatDayLength, sunDay } from "./astro";
import { buildModel, makeDemoSnapshot, snapshotForPlaceChange, addDays, dateISO, type Place, type Snapshot } from "./model";
import { loadPrefs, savePrefs, loadSnapshot, saveSnapshot, effectivePlace, type Prefs } from "./store";
import { syncCloud } from "./sync";
import { searchCity, parseLatLonInput } from "./geo";
import { placeFromLocation } from "./location";
import { drawSmall, drawMedium, drawLarge, REF_SIZE } from "./skydeck";
import { dictFor, gradeName, resolveLocale, normalizeLangPref, LOCALE_NAMES, type Locale } from "./i18n";
import { palette } from "./palette";
import type { Ctx2D } from "./drawkit";

export function resolveScheme(): "light" | "dark" {
  return (Device as any).colorScheme === "light" ? "light" : "dark";
}

function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai";
  } catch {
    return "Asia/Shanghai";
  }
}

/** 请求 iOS 刷新全部尺寸组件。Widget 必须从 "scripting" 导入（不是全局对象），
 * 漏导入时引用会抛错被 catch 吞掉，组件就停在旧地点——0.1.0 小号不更新的根因。 */
function reloadWidget(): void {
  try { (Widget as any).reloadAll?.(); } catch { /* ignore */ }
}

export interface HomeProps {
  /** 进入时自动刷新云量（默认 true，快照过期或无云量时） */
  autoSync?: boolean;
}

export function HomeView(props: HomeProps) {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [snap, setSnap] = useState<Snapshot | null>(() => loadSnapshot());
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [statusLine, setStatusLine] = useState("");
  const [cityInput, setCityInput] = useState("");
  const [candidates, setCandidates] = useState<Place[]>([]);
  const [latLonInput, setLatLonInput] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [showPreview, setShowPreview] = useState(false);
  const syncSeq = useRef(0);
  const liveRef = useRef<any>(null);
  const liveTimer = useRef<any>(null);
  const [liveOn, setLiveOn] = useState(false);

  const lang: Locale = resolveLocale(prefs.lang);
  const d = dictFor(lang);
  const scheme = resolveScheme();
  const p = palette(scheme);
  const { place, isDefault } = effectivePlace(prefs);
  const model = buildModel(snap, place, isDefault, now, { tideEnabled: prefs.tideEnabled });

  async function doSync(forPlace: Place, silent = false) {
    // 不用 busy 守卫直接返回：换城市时若自动同步还在飞，旧地点的结果会覆盖新快照。
    // 用序号让最后一次同步生效，旧请求回来直接丢弃。
    const seq = ++syncSeq.current;
    setBusy(true);
    if (!silent) setStatusLine(d.refreshing);
    try {
      const res = await syncCloud(fetch as any, forPlace, loadSnapshot(), Date.now(), { tideEnabled: loadPrefs().tideEnabled });
      if (seq !== syncSeq.current) return;
      saveSnapshot(res.snapshot);
      setSnap(res.snapshot);
      setNow(Date.now());
      setStatusLine(res.ok ? d.refreshed : d.refreshFailed(res.error ?? ""));
      reloadWidget();
    } finally {
      if (seq === syncSeq.current) setBusy(false);
    }
  }

  useEffect(() => {
    // 打开主脚本就无条件刷新全部尺寸：导入新版后某尺寸时间线可能还停在旧渲染
    // （0.2.1 小号月面细节没生效），靠这个兜底，不等 30 分钟系统调度。
    reloadWidget();
    const s = loadSnapshot();
    const n = Date.now();
    setNow(n);
    const stale = !s || !s.cloud || n - s.fetchedAt > 3 * 60 * 60 * 1000;
    if (props.autoSync !== false && stale) void doSync(effectivePlace(loadPrefs()).place, true);
  }, []);

  const updatePrefs = (next: Prefs) => {
    setPrefs(next);
    savePrefs(next);
    reloadWidget();
  };

  async function doSearch() {
    if (busy || !cityInput.trim()) return;
    setBusy(true);
    setStatusLine(d.searching);
    try {
      const found = await searchCity(fetch as any, cityInput, lang);
      setCandidates(found);
      setStatusLine(found.length ? "" : d.cityNotFound);
    } catch (e: any) {
      setCandidates([]);
      setStatusLine(d.refreshFailed(String(e?.message ?? e ?? "error")));
    } finally {
      setBusy(false);
    }
  }

  function choosePlace(next: Place) {
    const nextPrefs = { ...prefs, place: next };
    // 先落盘新位置 + 新位置快照（旧云量作废）并立即刷新组件，
    // 不等云量请求回来——否则组件会停在旧地点/默认北京。
    savePrefs(nextPrefs);
    setPrefs(nextPrefs);
    const pending = snapshotForPlaceChange(next);
    saveSnapshot(pending);
    setSnap(pending);
    reloadWidget();
    setCandidates([]);
    setCityInput("");
    void doSync(next);
  }

  function useLatLon() {
    const parsed = parseLatLonInput(latLonInput);
    if (!parsed) {
      setStatusLine(d.latLonInvalid);
      return;
    }
    choosePlace({
      name: `${parsed.lat.toFixed(4)}, ${parsed.lon.toFixed(4)}`,
      lat: parsed.lat,
      lon: parsed.lon,
      timezone: deviceTimezone(),
    });
    setLatLonInput("");
  }

  async function useCurrentLocation() {
    if (locating) return;
    setLocating(true);
    setStatusLine(d.locating);
    try {
      // Location 是 Scripting 全局 API（无需 import）；组件进程不定位，只读快照。
      const loc: any = await (Location as any).requestCurrent({ forceRequest: true });
      const lat = Number(loc?.latitude);
      const lon = Number(loc?.longitude);
      if (!loc || !isFinite(lat) || !isFinite(lon)) {
        setStatusLine(d.locationDenied);
        return;
      }
      let placemarks: any = null;
      try {
        placemarks = await (Location as any).reverseGeocode({
          latitude: lat,
          longitude: lon,
          locale: lang === "zh-Hans" ? "zh-Hans" : lang === "zh-Hant" ? "zh-Hant" : lang === "ja" ? "ja-JP" : "en-US",
        });
      } catch { /* 反查失败用兜底命名，不影响定位本身 */ }
      const next = placeFromLocation(lat, lon, placemarks, d.currentLocationName, deviceTimezone());
      if (!next) {
        setStatusLine(d.locationDenied);
        return;
      }
      choosePlace(next); // 与手动换地区同一条路径：存位置→写快照→刷新组件→拉云量
    } catch {
      setStatusLine(d.locationDenied);
    } finally {
      setLocating(false);
    }
  }

  /** 下一次日落的绝对时刻（ms）：今天还没落用今天，已落用明天；极昼/极夜返回 null */
  function nextSunsetMs(): number | null {
    const { y, mo, d: dd, minutes, tzOffsetMin } = model.local;
    const baseUtc = Date.UTC(y, mo - 1, dd) - tzOffsetMin * 60000;
    if (model.sun.sunsetMin != null && model.sun.sunsetMin > minutes) {
      return baseUtc + model.sun.sunsetMin * 60000;
    }
    const tmr = addDays(y, mo, dd, 1);
    const tmrSun = sunDay(place.lat, place.lon, tmr.y, tmr.mo, tmr.d, tzOffsetMin);
    if (tmrSun.sunsetMin == null) return null;
    return Date.UTC(tmr.y, tmr.mo - 1, tmr.d) - tzOffsetMin * 60000 + tmrSun.sunsetMin * 60000;
  }

  async function startLive() {
    const sunsetMs = nextSunsetMs();
    if (sunsetMs == null) {
      setStatusLine(d.liveNoSunset);
      return;
    }
    const startMs = Date.now();
    const state: SunsetState = {
      place: place.name,
      title: d.liveTitle,
      sunsetLabel: d.liveSunsetAt(formatMinutes((sunsetMs / 60000 + model.local.tzOffsetMin) % 1440)),
      startMs,
      sunsetMs,
    };
    try {
      // 官方示例路径：keepAlive 保活 → start → 每分钟 update → 日落时 end。
      // 倒计时本身由系统 TimerIntervalLabel 走字，update 只为到点自动结束。
      if (!(await (BackgroundKeeper as any).keepAlive())) throw new Error("keepAlive");
      const activity = SunsetLiveActivity();
      if (!(await activity.start(state, { staleDate: sunsetMs }))) {
        await (BackgroundKeeper as any).stopKeepAlive();
        throw new Error("start");
      }
      liveRef.current = activity;
      setLiveOn(true);
      setStatusLine(d.liveStarted);
      const tick = () => {
        liveTimer.current = setTimeout(async () => {
          if (Date.now() >= sunsetMs) {
            try { await activity.end(state, { dismissTimeInterval: 1800 }); } catch { /* ignore */ }
            try { await (BackgroundKeeper as any).stopKeepAlive(); } catch { /* ignore */ }
            liveRef.current = null;
            setLiveOn(false);
          } else {
            try { await activity.update(state, { staleDate: sunsetMs }); } catch { /* ignore */ }
            tick();
          }
        }, 60000);
      };
      tick();
    } catch {
      setStatusLine(d.liveFailed);
    }
  }

  async function endLive() {
    if (liveTimer.current) clearTimeout(liveTimer.current);
    try {
      await liveRef.current?.end(
        { place: place.name, title: d.liveTitle, sunsetLabel: "", startMs: Date.now(), sunsetMs: Date.now() },
        { dismissTimeInterval: 0 },
      );
    } catch { /* ignore */ }
    try { await (BackgroundKeeper as any).stopKeepAlive(); } catch { /* ignore */ }
    liveRef.current = null;
    setLiveOn(false);
    setStatusLine(d.liveEnded);
  }

  if (showPreview) {
    return <PreviewPage now={now} lang={lang} scheme={scheme} onBack={() => setShowPreview(false)} />;
  }

  const sun = model.sun;
  const todayRows: [string, string][] = [
    [d.sunrise, sun.polar ? (sun.polar === "day" ? d.polarDay : d.polarNight) : formatMinutes(sun.sunriseMin)],
    [d.sunset, sun.polar ? (sun.polar === "day" ? d.polarDay : d.polarNight) : formatMinutes(sun.sunsetMin)],
    [d.civilDawn, formatMinutes(sun.civilDawnMin)],
    [d.civilDusk, formatMinutes(sun.civilDuskMin)],
    [d.goldenHour, sun.polar ? "--:--" : `${formatMinutes(sun.goldenEveningStartMin)}–${formatMinutes(sun.sunsetMin)}`],
    [d.dayLength, formatDayLength(sun.dayLengthMin)],
    [d.solarNoon, formatMinutes(sun.solarNoonMin)],
    [
      d.moonNames[model.moon.phaseIndex] ?? "",
      `${d.illumination} ${Math.round(model.moon.illumination * 100)}% · ${d.moonAge(model.moon.ageDays.toFixed(1))}`,
    ],
    [
      d.moonrise,
      model.moonTimes.riseMin != null ? formatMinutes(model.moonTimes.riseMin) : d.noMoonrise,
    ],
    [
      d.moonset,
      model.moonTimes.setMin != null ? formatMinutes(model.moonTimes.setMin) : d.noMoonset,
    ],
    [
      d.stargazing,
      model.tonight.avgCloud != null && !model.cloudOffline
        ? `${gradeName(model.grade, d)} · ${d.tonightCloud} ${d.avgCloud(Math.round(model.tonight.avgCloud))}`
        : gradeName(model.grade, d),
    ],
  ];

  const langPicker = (
    <Picker
      key="lang"
      title={d.language}
      value={prefs.lang}
      onChanged={(v: string) => updatePrefs({ ...prefs, lang: normalizeLangPref(v) })}
      pickerStyle="menu"
    >
      <Text tag="auto">{d.langAuto}</Text>
      <Text tag="zh-Hans">{LOCALE_NAMES["zh-Hans"]}</Text>
      <Text tag="zh-Hant">{LOCALE_NAMES["zh-Hant"]}</Text>
      <Text tag="en">{LOCALE_NAMES.en}</Text>
      <Text tag="ja">{LOCALE_NAMES.ja}</Text>
    </Picker>
  );

  return (
    <NavigationStack>
      <List
        navigationTitle="SkyDeck"
        navigationBarTitleDisplayMode="inline"
        listStyle="insetGroup"
        toolbar={{
          topBarTrailing: [
            <Button key="r" title={busy ? d.refreshing : d.refresh} disabled={busy} action={() => void doSync(place)} />,
          ],
        }}
      >
        <Section title={d.todaySection}>
          {todayRows.map(([label, value]) => (
            <HStack key={label} spacing={8}>
              <Text font={15}>{label}</Text>
              <Spacer />
              <Text font={15} fontWeight="semibold" foregroundStyle={p.textDim}>{value}</Text>
            </HStack>
          ))}
          {model.tonight.maxPrecipProb != null && !model.cloudOffline ? (
            <Text font={12} foregroundStyle={p.textFaint}>{d.precipProb(Math.round(model.tonight.maxPrecipProb))}</Text>
          ) : null}
          {!snap?.cloud ? <Text font={12} foregroundStyle={p.textFaint}>{d.noCloudHint}</Text> : null}
          {statusLine ? <Text font={12} foregroundStyle={p.textDim}>{statusLine}</Text> : null}
          <Button title={d.refreshCloud} disabled={busy} action={() => void doSync(place)} />
          <Button title={d.previewWidget} action={() => setShowPreview(true)} />
        </Section>

        <Section title={d.placeSection}>
          <Text font={12} foregroundStyle={p.textDim}>
            {d.currentPlace(place.name, place.lat.toFixed(4), place.lon.toFixed(4), place.timezone)}
            {isDefault ? ` · ${d.defaultPlaceHint}` : ""}
          </Text>
          <Text font={12} foregroundStyle={p.textFaint}>{d.widgetRefreshHint}</Text>
          <Button title={locating ? d.locating : d.useCurrentLocation} disabled={locating} action={() => void useCurrentLocation()} />
          <TextField title="" value={cityInput} onChanged={setCityInput} prompt={d.cityPlaceholder} />
          <Button title={busy ? d.searching : d.searchCity} disabled={busy} action={() => void doSearch()} />
          {candidates.map((c, i) => (
            <Button
              key={`${c.lat},${c.lon},${i}`}
              title={`${c.name} · ${c.lat.toFixed(2)}, ${c.lon.toFixed(2)}`}
              action={() => choosePlace(c)}
            />
          ))}
          <TextField title="" value={latLonInput} onChanged={setLatLonInput} prompt={d.latLonPlaceholder} />
          <Button title={d.useLatLon} disabled={busy} action={useLatLon} />
        </Section>

        <Section title={d.meteorSection}>
          {model.meteor.active ? (
            <Text font={15}>{d.meteorActive(model.meteor.active.names[lang], model.meteor.active.zhr)}</Text>
          ) : null}
          <Text font={15}>
            {model.meteor.daysToPeak === 0
              ? d.meteorPeakToday(model.meteor.next.names[lang], model.meteor.next.zhr)
              : d.meteorNext(
                  model.meteor.next.names[lang],
                  dateISO(model.meteor.peakDate.y, model.meteor.peakDate.mo, model.meteor.peakDate.d).slice(5),
                  model.meteor.daysToPeak,
                  model.meteor.next.zhr,
                )}
          </Text>
          <Text font={12} foregroundStyle={p.textFaint}>
            {`${model.meteor.next.constellation[lang]} · ${d.meteorNote}`}
          </Text>
        </Section>

        <Section title={d.tideSection}>
          <Toggle
            title={d.tideToggle}
            value={prefs.tideEnabled}
            onChanged={(v: boolean) => {
              updatePrefs({ ...prefs, tideEnabled: v });
              if (v) void doSync(place);
            }}
          />
          {prefs.tideEnabled && model.tide.length > 0
            ? model.tide.map((t, i) => (
                <HStack key={`${t.kind}-${i}`} spacing={8}>
                  <Text font={15}>{t.kind === "high" ? d.tideHigh : d.tideLow}</Text>
                  <Spacer />
                  <Text font={15} fontWeight="semibold" foregroundStyle={p.textDim}>
                    {`${formatMinutes(t.min)} · ${t.height >= 0 ? "+" : ""}${t.height.toFixed(2)} m`}
                  </Text>
                </HStack>
              ))
            : null}
          {prefs.tideEnabled && model.tideNoData ? (
            <Text font={12} foregroundStyle={p.textFaint}>{snap?.tideError ? d.refreshFailed(snap.tideError) : d.tideNoData}</Text>
          ) : null}
          <Text font={12} foregroundStyle={p.textFaint}>{d.tideNote}</Text>
        </Section>

        <Section title={d.liveSection}>
          {liveOn ? (
            <Button title={d.liveEnd} action={() => void endLive()} />
          ) : (
            <Button title={d.liveStart} action={() => void startLive()} />
          )}
        </Section>

        <Section title={d.gradeRuleTitle}>
          <Text font={12} foregroundStyle={p.textDim}>{d.gradeRuleText}</Text>
        </Section>

        <Section title={d.settingsSection}>
          {langPicker}
        </Section>

        <Section title={d.about}>
          <Text font={12} foregroundStyle={p.textFaint}>{d.aboutText}</Text>
        </Section>
      </List>
    </NavigationStack>
  );
}

// ---------------------------------------------------------------------------
// 示意预览（假云量，不写 Storage）
// ---------------------------------------------------------------------------

export function PreviewPage(props: { now: number; lang: Locale; scheme: "light" | "dark"; onBack: () => void }) {
  const { now, lang, scheme, onBack } = props;
  const d = dictFor(lang);
  const p = palette(scheme);
  const demo = makeDemoSnapshot(now);
  const model = buildModel(demo, demo.place, false, now, { tideEnabled: true });

  const drawSmallFn = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawSmall(ctx, s, model, scheme, d, true, lang); } catch { /* ignore */ } };
  const drawMediumFn = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawMedium(ctx, s, model, scheme, d, true, lang); } catch { /* ignore */ } };
  const drawLargeFn = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawLarge(ctx, s, model, scheme, d, true, lang); } catch { /* ignore */ } };

  return (
    <NavigationStack>
      <List navigationTitle={d.previewTitle} navigationBarTitleDisplayMode="inline" listStyle="insetGroup">
        <Section title={d.sectionSmall}>
          <Canvas frame={{ width: REF_SIZE.small.width, height: REF_SIZE.small.height }} draw={drawSmallFn} />
        </Section>
        <Section title={d.sectionMedium}>
          <Canvas frame={{ width: REF_SIZE.medium.width, height: REF_SIZE.medium.height }} draw={drawMediumFn} />
        </Section>
        <Section title={d.sectionLarge}>
          <Canvas frame={{ width: REF_SIZE.large.width, height: REF_SIZE.large.height }} draw={drawLargeFn} />
        </Section>
        <Section>
          <Text font={12} foregroundStyle={p.textFaint}>{d.demoNote}</Text>
          <Button title={d.back} action={onBack} />
        </Section>
      </List>
    </NavigationStack>
  );
}
