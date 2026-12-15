// 组件里共用的视觉零件。深色是主题（Steam 的深蓝黑），所以在浅色壁纸上也是同一种样子。
import { HStack, Image, Spacer, Text, VStack } from "scripting"
import { hours } from "./model"
import type { Deal, Game, Profile } from "./model"
import { t } from "./i18n"
import { W } from "./theme"

export { W } from "./theme"

/** 状态点的颜色跟着主题走 */
export function dotColor(status: Profile["status"]): string {
  if (status === "ingame") return W.statusIngame
  if (status === "online") return W.statusOnline
  if (status === "away" || status === "snooze" || status === "busy") return W.statusIdle
  return W.statusOff
}

export function Brand({ size = 11, name = false }: { size?: number; name?: boolean }) {
  return (
    <HStack spacing={3} alignment="center">
      <Image systemName="gamecontroller.fill" resizable scaleToFit frame={{ width: size, height: size }} foregroundStyle={W.accent} />
      {name ? <Text font={8} fontWeight="bold" foregroundStyle={W.faint}>STEAM</Text> : null}
    </HStack>
  )
}

export function Avatar({ url, size }: { url: string; size: number }) {
  const holder = <VStack frame={{ width: size, height: size }} background={W.panel} clipShape="circle" />
  if (!url) return holder
  return (
    <Image
      imageUrl={url}
      resizable
      scaleToFill
      frame={{ width: size, height: size }}
      clipShape="circle"
      placeholder={holder}
    />
  )
}

/** 状态文字：游戏中 · 游戏名 / 在线 / 离线 / 私密资料 */
export function statusLabel(p: Profile): string {
  if (p.status === "ingame") return p.game || t("ingame")
  if (p.status === "private") return t("privateProfile")
  if (p.status === "online") return p.statusText || t("online")
  if (p.status === "away") return t("statusAway")
  if (p.status === "busy") return t("statusBusy")
  if (p.status === "snooze") return t("statusSnooze")
  return p.statusText || t("offline")
}

export function Status({ p, font = 9, compact = false }: { p: Profile; font?: number; compact?: boolean }) {
  const text = p.status === "ingame"
    ? (compact ? t("ingame") : `${t("ingame")} · ${p.game || t("ingame")}`)
    : statusLabel(p)
  return (
    <HStack spacing={3} alignment="center" frame={{ maxWidth: "infinity" }}>
      <VStack frame={{ width: 5, height: 5 }} background={dotColor(p.status)} clipShape="circle" />
      <Text font={font} lineLimit={1} minScaleFactor={0.7} foregroundStyle={W.muted}>{text}</Text>
      <Spacer minLength={0} />
    </HStack>
  )
}

/** 两行时长块：标签 + 大数字 + 单位 */
export function HoursBlock({ minutes, label, size = 24, unit = 9 }: { minutes: number; label: string; size?: number; unit?: number }) {
  return (
    <VStack spacing={0} alignment="leading">
      <Text font={unit - 0.5} lineLimit={1} foregroundStyle={W.muted}>{label}</Text>
      <HStack spacing={2} alignment="firstTextBaseline">
        <Text font={size} fontWeight="bold" fontDesign="rounded" foregroundStyle={W.accent} lineLimit={1} minScaleFactor={0.7}>{hours(minutes)}</Text>
        <Text font={unit} foregroundStyle={W.muted}>h</Text>
      </HStack>
    </VStack>
  )
}

export function SectionTitle({ text, right }: { text: string; right?: string }) {
  return (
    <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Text font={8.5} fontWeight="semibold" foregroundStyle={W.faint} lineLimit={1}>{text}</Text>
      <Spacer minLength={0} />
      {right ? <Text font={8.5} foregroundStyle={W.faint} lineLimit={1}>{right}</Text> : null}
    </HStack>
  )
}

/** 心愿单打折一行：折扣贴纸 + 名字 + 折后价 */
export function DealRow({ d, font = 9.5, chip = 8 }: { d: Deal; font?: number; chip?: number }) {
  return (
    <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Text
        font={chip}
        fontWeight="bold"
        foregroundStyle={W.green}
        lineLimit={1}
        padding={{ horizontal: 3, vertical: 0.5 }}
        background={W.greenSoft}
        cornerRadius={2.5}
      >{`-${d.cut}%`}</Text>
      <Text font={font} foregroundStyle={W.text} lineLimit={1} minScaleFactor={0.7}>{d.name}</Text>
      <Spacer minLength={2} />
      <Text font={font} fontWeight="semibold" foregroundStyle={W.green} lineLimit={1} minScaleFactor={0.7}>{d.final}</Text>
    </HStack>
  )
}

/** 游戏一行：小图标 + 名字 + 时长 */
export function GameRow({ g, font = 9.5, icon = 15, minutes, accent }: { g: Game; font?: number; icon?: number; minutes: number; accent?: boolean }) {
  return (
    <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Image imageUrl={g.icon} resizable scaleToFill frame={{ width: icon, height: icon }} cornerRadius={3} placeholder={<VStack frame={{ width: icon, height: icon }} background={W.panel} cornerRadius={3} />} />
      <Text font={font} foregroundStyle={W.text} lineLimit={1} minScaleFactor={0.7}>{g.name}</Text>
      <Spacer minLength={2} />
      <Text font={font - 0.5} fontWeight="semibold" foregroundStyle={accent ? W.accent : W.muted} lineLimit={1}>{`${hours(minutes)}h`}</Text>
    </HStack>
  )
}

export function Divider() {
  return <VStack frame={{ maxWidth: "infinity", height: 0.5 }} background={W.hair} />
}

export function Footer({ left, right }: { left: string; right: string }) {
  return (
    <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Text font={8} foregroundStyle={W.faint} lineLimit={1} minScaleFactor={0.7}>{left}</Text>
      <Spacer minLength={2} />
      {right ? <Text font={8} foregroundStyle={W.faint} lineLimit={1} minScaleFactor={0.7}>{right}</Text> : null}
    </HStack>
  )
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <VStack spacing={6} alignment="center" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Brand size={16} />
      <Text font={11.5} fontWeight="semibold" foregroundStyle={W.text} lineLimit={1} minScaleFactor={0.8} multilineTextAlignment="center">{title}</Text>
      <Text font={9} foregroundStyle={W.muted} lineLimit={2} multilineTextAlignment="center">{body}</Text>
    </VStack>
  )
}
