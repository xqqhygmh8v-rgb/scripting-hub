// StatusMetro · 主脚本 UI（index.tsx 用）
// 页面：线路状态摘要 → 每条线的站点状态列表（含 description）→ 刷新/设置 → 三尺寸预览（示例数据）
// 多语言：简体中文 / 繁體中文 / English / 日本語（词典在 ./i18n）

import {
  Button, HStack, List, NavigationStack, Picker, Section, Spacer, Text, Toggle, VStack,
  useEffect, useState, Canvas,
} from "scripting";
import { LINES, STATIONS, type StationDef } from "./config";
import {
  loadPrefs, loadSnapshot, savePrefs, saveSnapshot, syncAll, isStale, makeDemoSnapshot, type Prefs,
} from "./store";
import { lineAggregate, type Snapshot, type Severity, type StationStatus } from "./status";
import { buildViewModel, aggText, clockHM, drawSmall, drawMedium, drawLarge, REF_SIZE, type ViewModel } from "./map";
import {
  dictFor, labelsFor, resolveLocale, severityName, agoText, localizeDescription,
  normalizeLangPref, LOCALE_NAMES, type Locale,
} from "./i18n";
import { palette, statusColor } from "./palette";
import type { Ctx2D } from "./drawkit";

export function resolveScheme(): "light" | "dark" {
  return (Device as any).colorScheme === "light" ? "light" : "dark";
}

/** 大号 VM：10 条站视图（两条线各 5 站，换乘站重复） */
export function buildLargeVM(snapshot: Snapshot | null, now: number, offline: boolean): ViewModel {
  const vm = buildViewModel(snapshot, 0, now, { offline });
  const all: ViewModel["stations"] = [];
  for (const line of LINES) {
    for (const s of line.stations) {
      const st = snapshot?.stations?.[s.domain];
      all.push({
        domain: s.domain, name: s.name,
        severity: (st?.severity ?? "unknown") as Severity,
        description: st?.description ?? "", incident: st?.incident,
      });
    }
  }
  return { ...vm, stations: all };
}

// ---------------------------------------------------------------------------

export interface HomeProps {
  /** 自动同步（默认 true）：无快照或过期时进入即刷新 */
  autoSync?: boolean;
}

/** 主页 */
export function HomeView(props: HomeProps) {
  const [snap, setSnap] = useState<Snapshot | null>(() => loadSnapshot());
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [busy, setBusy] = useState(false);
  const [statusLine, setStatusLine] = useState("");
  const [lastError, setLastError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [showPreview, setShowPreview] = useState(false);

  const lang: Locale = resolveLocale(prefs.lang);
  const D = dictFor(lang);
  const scheme = resolveScheme();
  const P = palette(scheme);
  const L = labelsFor(lang);

  async function doSync(silent = false) {
    if (busy) return;
    setBusy(true);
    if (!silent) setStatusLine(D.refreshing);
    try {
      const prev = loadSnapshot();
      const res = await syncAll(fetch as any, prev, prefs, Date.now());
      saveSnapshot(res.snapshot);
      setSnap(res.snapshot);
      setNow(Date.now());
      setLastError("");
      setStatusLine(res.failed.length ? D.refreshedSomeFailed(res.failed.length) : D.refreshed);
      // 刷新小组件（失败不影响）
      try { (Widget as any).reloadAll?.(); } catch { /* ignore */ }
    } catch (e: any) {
      setLastError(String(e?.message ?? e ?? "error"));
      setStatusLine(D.refreshFailed);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const s = loadSnapshot();
    const n = Date.now();
    setNow(n);
    if (props.autoSync !== false && (!s || isStale(s, n))) void doSync(true);
  }, []);

  const updatePrefs = (p: Prefs) => {
    setPrefs(p);
    savePrefs(p);
  };

  if (showPreview) {
    return <PreviewPage snap={snap} now={now} lang={lang} scheme={scheme} onBack={() => setShowPreview(false)} />;
  }

  const lineSummary = LINES.map((line) => {
    const a = lineAggregate(snap, line.stations.map((x) => x.domain));
    const overall: Severity = snap && a.unknown < line.stations.length ? a.overall : "unknown";
    const text = snap ? aggText(a, L) : D.noData;
    const col = scheme === "light" ? line.colorLight : line.colorDark;
    const lineName = line.id === "dev" ? D.lineDev : D.lineAi;
    return (
      <HStack key={line.id} spacing={8}>
        <Text font={12} foregroundStyle={col}>{"●"}</Text>
        <Text font={14} fontWeight="bold">{`${line.code} · ${lineName}`}</Text>
        <Spacer />
        <Text font={13} fontWeight="semibold" foregroundStyle={overall === "ok" ? P.textDim : statusColor(P, overall)}>{text}</Text>
      </HStack>
    );
  });

  const rowFor = (s: StationDef) => {
    const st: StationStatus | undefined = snap?.stations[s.domain];
    const sev = st?.severity ?? "unknown";
    const err = snap?.errors?.[s.domain];
    const desc = st ? (localizeDescription(st.description, lang) || severityName(sev, lang)) : D.noData;
    return (
      <HStack key={s.domain} spacing={8}>
        <Text font={12} foregroundStyle={statusColor(P, sev)}>{"●"}</Text>
        <VStack alignment="leading" spacing={1}>
          <Text font={15} fontWeight="semibold">{s.name}</Text>
          <Text font={12} foregroundStyle={P.textDim} lineLimit={2}>
            {desc}
            {st?.incident ? ` · ${st.incident}` : ""}
          </Text>
          {err ? <Text font={11} foregroundStyle={P.minor}>{D.lastSyncFailed(err)}</Text> : null}
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={1}>
          <Text font={12} fontWeight="semibold" foregroundStyle={statusColor(P, sev)}>{severityName(sev, lang)}</Text>
          {st ? <Text font={11} foregroundStyle={P.textFaint}>{agoText(st.at, now, lang)}</Text> : null}
        </VStack>
      </HStack>
    );
  };

  const enableRow = (s: StationDef) => {
    const yes = prefs.enabled[s.domain] !== false;
    return (
      <Toggle
        key={s.domain}
        title={s.name}
        value={yes}
        onChanged={(v: boolean) => updatePrefs({ ...prefs, enabled: { ...prefs.enabled, [s.domain]: v } })}
      />
    );
  };

  // 语言：菜单 Picker（自动跟随系统 / 简体中文 / 繁體中文 / English / 日本語）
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

  const snapHint = snap
    ? D.lastUpdated(clockHM(snap.fetchedAt), agoText(snap.fetchedAt, now, lang))
    : D.noSnapshotHint;

  return (
    <NavigationStack>
      <List
        navigationTitle="StatusMetro"
        navigationBarTitleDisplayMode="inline"
        listStyle="insetGroup"
        toolbar={{
          topBarTrailing: [
            <Button key="r" title={busy ? D.refreshing : D.refresh} disabled={busy} action={() => void doSync(false)} />,
          ],
        }}
      >
        <Section title={D.lines}>
          {lineSummary}
        </Section>

        {LINES.map((line) => (
          <Section key={line.id} title={`${line.code} · ${line.id === "dev" ? D.lineDev : D.lineAi}`}>
            {line.stations.map(rowFor)}
          </Section>
        ))}

        <Section title={D.refreshSection}>
          <Text font={12} foregroundStyle={P.textDim}>{snapHint}{statusLine ? ` · ${statusLine}` : ""}</Text>
          {lastError ? <Text font={12} foregroundStyle={P.major}>{lastError}</Text> : null}
          <Button title={busy ? D.refreshing : D.refreshAll} disabled={busy} action={() => void doSync(false)} />
          <Button title={D.previewWidget} action={() => setShowPreview(true)} />
        </Section>

        <Section title={D.settingsGeneral}>
          {langPicker}
          <Text font={12} foregroundStyle={P.textFaint}>{D.dataNote}</Text>
        </Section>

        <Section title={D.settingsStations}>
          {STATIONS.map(enableRow)}
        </Section>

        <Section title={D.about}>
          <Text font={12} foregroundStyle={P.textFaint}>{D.aboutText}</Text>
        </Section>
      </List>
    </NavigationStack>
  );
}

// ---------------------------------------------------------------------------
// 预览页（示例数据，不写 Storage）
// ---------------------------------------------------------------------------

export function PreviewPage(props: { snap: Snapshot | null; now: number; lang: Locale; scheme: "light" | "dark"; onBack: () => void }) {
  const { now, lang, scheme, onBack } = props;
  const D = dictFor(lang);
  const L = labelsFor(lang);
  const P = palette(scheme);

  // 示例状态：两家变黄 / 一家变红，其余正常（用于展示效果）
  const demo = makeDemoSnapshot(now, {
    "www.cloudflarestatus.com": { severity: "minor", description: "Partially Degraded Service", incident: "Increased HTTP Response Times" },
    "status.anthropic.com": { severity: "minor", description: "Degraded performance on Claude", incident: "Elevated error rates on Claude API" },
    "status.cursor.com": { severity: "major", description: "Major Service Outage", incident: "Requests failing for some users" },
  });

  const smallVM = buildViewModel(demo, 0, now, {});
  const medVMs = [buildViewModel(demo, 0, now, {}), buildViewModel(demo, 1, now, {})];
  const largeVM = buildLargeVM(demo, now, false);

  const drawSmallFn = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawSmall(ctx, s, smallVM, scheme, L, true); } catch { /* ignore */ } };
  const drawMed0 = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawMedium(ctx, s, medVMs[0], scheme, L, true); } catch { /* ignore */ } };
  const drawMed1 = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawMedium(ctx, s, medVMs[1], scheme, L, true); } catch { /* ignore */ } };
  const drawLargeFn = (ctx: Ctx2D, s: { width: number; height: number }) => { try { drawLarge(ctx, s, largeVM, scheme, L, true); } catch { /* ignore */ } };

  return (
    <NavigationStack>
      <List navigationTitle={D.previewTitle} navigationBarTitleDisplayMode="inline" listStyle="insetGroup">
        <Section title={D.sectionSmall}>
          <Canvas frame={{ width: REF_SIZE.small.width, height: REF_SIZE.small.height }} draw={drawSmallFn} />
        </Section>
        <Section title={D.sectionMedium}>
          <Canvas frame={{ width: REF_SIZE.medium.width, height: REF_SIZE.medium.height }} draw={drawMed0} />
          <Canvas frame={{ width: REF_SIZE.medium.width, height: REF_SIZE.medium.height }} draw={drawMed1} />
        </Section>
        <Section title={D.sectionLarge}>
          <Canvas frame={{ width: REF_SIZE.large.width, height: REF_SIZE.large.height }} draw={drawLargeFn} />
        </Section>
        <Section>
          <Text font={12} foregroundStyle={P.textFaint}>{D.demoNote}</Text>
          <Button title={D.back} action={onBack} />
        </Section>
      </List>
    </NavigationStack>
  );
}
