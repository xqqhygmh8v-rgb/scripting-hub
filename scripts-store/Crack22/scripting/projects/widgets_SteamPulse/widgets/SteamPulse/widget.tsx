// 主屏组件：小 / 中 / 大 + 锁屏配件。
// 组件只能读本地快照（同步在主脚本里做），一次渲染就结束，不要在这里 await。
import { HStack, Image, Script, Spacer, Text, VStack, Widget } from "scripting"
import { hours, sortDeals, topDeal } from "./lib/model"
import type { Snapshot } from "./lib/model"
import { t } from "./lib/i18n"
import { loadPrefs, loadSnapshot } from "./lib/store"
import { applyPalette } from "./lib/theme"
import { Avatar, Brand, DealRow, Divider, Empty, Footer, GameRow, HoursBlock, SectionTitle, Status, W } from "./lib/ui"

function stamp(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return ""
  const d = new Date(ts)
  const now = new Date()
  const p = (n: number) => `${n}`.padStart(2, "0")
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  return sameDay ? `${p(d.getHours())}:${p(d.getMinutes())}` : `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function gamesOf(snap: Snapshot) {
  return snap.hasKey && snap.recent.length ? snap.recent : snap.mostPlayed
}

function gameMinutes(snap: Snapshot, g: { recent: number; total: number }) {
  return snap.hasKey ? g.recent || g.total : g.total
}

function Small({ snap, wish }: { snap: Snapshot; wish: boolean }) {
  const deal = wish ? topDeal(snap.deals) : null
  const games = gamesOf(snap)
  const first = games[0]
  const second = games[1]
  return (
    <VStack spacing={4} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={5} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Avatar url={snap.profile.avatar} size={22} />
        <VStack spacing={0.5} alignment="leading" frame={{ maxWidth: "infinity" }}>
          <Text font={11} fontWeight="semibold" lineLimit={1} minScaleFactor={0.65} foregroundStyle={W.strong}>{snap.profile.name}</Text>
          <Status p={snap.profile} font={8} compact />
        </VStack>
        <Brand size={9} />
      </HStack>

      <HoursBlock minutes={snap.weekMinutes} label={t("lastTwoWeeks")} size={24} unit={8} />

      {first ? <GameRow g={first} font={8.5} icon={11} minutes={gameMinutes(snap, first)} /> : (
        <Text font={8.5} foregroundStyle={W.muted} lineLimit={1}>{t("noRecent")}</Text>
      )}
      {deal ? <DealRow d={deal} font={8.5} chip={7.5} /> : second ? (
        <GameRow g={second} font={8.5} icon={11} minutes={gameMinutes(snap, second)} />
      ) : null}
      <Spacer minLength={0} />
      <Footer left={snap.hasKey ? "" : t("noKeyHint")} right={stamp(snap.fetchedAt)} />
    </VStack>
  )
}

function Medium({ snap, wish }: { snap: Snapshot; wish: boolean }) {
  const games = gamesOf(snap).slice(0, wish ? 2 : 3)
  const deals = sortDeals(snap.deals).slice(0, 2)
  return (
    <VStack spacing={wish ? 6 : 4} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={7} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Avatar url={snap.profile.avatar} size={30} />
        <VStack spacing={0.5} alignment="leading" frame={{ maxWidth: "infinity" }}>
          <Text font={12.5} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={W.strong}>{snap.profile.name}</Text>
          <Status p={snap.profile} font={8.5} />
        </VStack>
        <Spacer minLength={4} />
        <HoursBlock minutes={snap.weekMinutes} label={t("lastTwoWeeks")} size={20} unit={8.5} />
      </HStack>

      {wish ? <Divider /> : null}

      {wish ? (
        <HStack spacing={9} alignment="top" frame={{ maxWidth: "infinity" }}>
          <VStack spacing={4} alignment="leading" frame={{ maxWidth: "infinity" }}>
            <SectionTitle text={snap.hasKey && snap.recent.length ? t("recentPlay") : t("mostPlayed")} />
            {games.length ? games.map(g => <GameRow key={g.appid} g={g} font={9} icon={13} minutes={gameMinutes(snap, g)} />) : (
              <Text font={8.5} foregroundStyle={W.muted} lineLimit={1}>{t("noRecent")}</Text>
            )}
          </VStack>

          <VStack spacing={0} frame={{ width: 0.5, maxHeight: "infinity" }} background={W.hair} />

          <VStack spacing={4} alignment="leading" frame={{ maxWidth: "infinity" }}>
            <SectionTitle text={t("wishlistDeals")} right={snap.deals.length ? t("dealsCount", snap.deals.length) : undefined} />
            {deals.length ? deals.map(d => <DealRow key={d.appid} d={d} font={9} chip={7.5} />) : (
              <Text font={8.5} foregroundStyle={W.muted} lineLimit={1}>{t("noDeals")}</Text>
            )}
          </VStack>
        </HStack>
      ) : (
        <VStack spacing={4} alignment="leading" frame={{ maxWidth: "infinity" }}>
          <SectionTitle text={snap.hasKey && snap.recent.length ? t("recentPlay") : t("mostPlayed")} right={snap.hasKey ? t("lastTwoWeeks") : undefined} />
          {games.length ? games.map(g => <GameRow key={g.appid} g={g} font={9.5} icon={13} minutes={gameMinutes(snap, g)} />) : (
            <Text font={9} foregroundStyle={W.muted} lineLimit={1}>{t("noRecent")}</Text>
          )}
        </VStack>
      )}

      {wish ? <Spacer minLength={2} /> : null}
      <Footer
        left={wish ? `${t("wishTotal")} ${snap.wishTotal}` : t("gamesCount", games.length)}
        right={stamp(snap.fetchedAt)}
      />
    </VStack>
  )
}

function Panel({ children, spacing = 5 }: { children?: any; spacing?: number }) {
  return (
    <VStack spacing={spacing} alignment="leading" frame={{ maxWidth: "infinity" }} padding={{ horizontal: 9, vertical: 7 }} background={W.panel} cornerRadius={10}>
      {children}
    </VStack>
  )
}

function Large({ snap, wish }: { snap: Snapshot; wish: boolean }) {
  const games = gamesOf(snap).slice(0, wish ? 3 : 7)
  const deals = sortDeals(snap.deals).slice(0, 4)
  return (
    <VStack spacing={0} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={8} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Avatar url={snap.profile.avatar} size={34} />
        <VStack spacing={1} alignment="leading" frame={{ maxWidth: "infinity" }}>
          <Text font={14} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={W.strong}>{snap.profile.name}</Text>
          <Status p={snap.profile} font={9} />
        </VStack>
        <Spacer minLength={4} />
        <HoursBlock minutes={snap.weekMinutes} label={t("lastTwoWeeks")} size={22} unit={9} />
      </HStack>

      <Spacer minLength={8} />
      <Panel spacing={wish ? 5 : 7}>
        <SectionTitle
          text={snap.hasKey && snap.recent.length ? t("recentPlay") : t("mostPlayed")}
          right={snap.hasKey ? undefined : t("noKeyHint")}
        />
        {games.length ? games.map(g => (
          <GameRow key={g.appid} g={g} font={wish ? 9.5 : 10} icon={wish ? 16 : 18} minutes={gameMinutes(snap, g)} accent />
        )) : (
          <Text font={9} foregroundStyle={W.muted} lineLimit={1}>{t("noRecent")}</Text>
        )}
      </Panel>

      {wish ? (
        <>
          <Spacer minLength={8} />
          <Panel>
            <SectionTitle text={t("wishlistDeals")} right={snap.deals.length ? t("dealsCount", snap.deals.length) : undefined} />
            {deals.length ? deals.map(d => <DealRow key={d.appid} d={d} font={9.5} chip={8} />) : (
              <Text font={9} foregroundStyle={W.muted} lineLimit={1}>{t("noDeals")}</Text>
            )}
          </Panel>
        </>
      ) : null}

      <Spacer minLength={8} />
      <Footer
        left={wish
          ? `${t("wishTotal")} ${snap.wishTotal}${snap.checked ? ` · ${t("checked", snap.checked)}` : ""}${snap.hasKey ? "" : ` · ${t("noKeyHint")}`}`
          : `${t("gamesCount", games.length)} · ${t("lastTwoWeeks")} ${hours(snap.weekMinutes)}h`}
        right={stamp(snap.fetchedAt)}
      />
    </VStack>
  )
}

function Accessory({ snap, family }: { snap: Snapshot | null; family: string }) {
  if (!snap) return <Text font={10}>{t("pending")}</Text>
  const deal = topDeal(snap.deals)
  if (family === "accessoryCircular") {
    return (
      <VStack spacing={0} alignment="center">
        <Text font={17} fontWeight="bold" fontDesign="rounded">{`${snap.weekMinutes > 0 ? Math.round(snap.weekMinutes / 60) : 0}h`}</Text>
        <Text font={8} lineLimit={1}>{t("lastTwoWeeks")}</Text>
      </VStack>
    )
  }
  if (family === "accessoryInline") {
    return <Text font={11}>{`${t("lastTwoWeeks")} ${Math.round(snap.weekMinutes / 60)}h${deal ? ` · -${deal.cut}%` : ""}`}</Text>
  }
  return (
    <VStack spacing={1} alignment="leading" frame={{ maxWidth: "infinity" }}>
      <HStack spacing={3} alignment="center" frame={{ maxWidth: "infinity" }}>
        <Image systemName="gamecontroller.fill" resizable scaleToFit frame={{ width: 9, height: 9 }} />
        <Text font={10} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7}>{`${t("lastTwoWeeks")} ${Math.round(snap.weekMinutes / 60)}h`}</Text>
        <Spacer minLength={2} />
        <Text font={9} lineLimit={1} minScaleFactor={0.7}>{snap.profile.name}</Text>
      </HStack>
      <Text font={9.5} lineLimit={1} minScaleFactor={0.7}>
        {deal ? `${deal.name} -${deal.cut}% ${deal.final}` : snap.deals.length ? t("dealsCount", snap.deals.length) : t("noDeals")}
      </Text>
    </VStack>
  )
}

function Root() {
  const prefs = loadPrefs()
  applyPalette(prefs.theme)
  const snap = loadSnapshot()
  const family = Widget.family || "systemMedium"
  const route = Script.createRunURLScheme(Script.name || "Steam Pulse", { page: "sync" })

  if (family === "accessoryCircular" || family === "accessoryRectangular" || family === "accessoryInline") {
    return <VStack widgetURL={route} alignment="center">{<Accessory snap={snap} family={family} />}</VStack>
  }

  const small = family === "systemSmall"
  const large = family === "systemLarge" || family === "systemExtraLarge"
  const side = small ? 12 : 15

  return (
    <VStack
      widgetURL={route}
      alignment="leading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      padding={{ horizontal: side, vertical: small ? 12 : 14 }}
      widgetBackground={W.bg}
    >
      {!snap
        ? <Empty title={"Steam Pulse"} body={t("open")} />
        : small ? <Small snap={snap} wish={prefs.showWishlist !== false} />
          : large ? <Large snap={snap} wish={prefs.showWishlist !== false} />
            : <Medium snap={snap} wish={prefs.showWishlist !== false} />}
    </VStack>
  )
}

Widget.present(<Root />, { policy: "after", date: new Date(Date.now() + 30 * 60 * 1000) })
Script.exit()
