// ============================================================
// 共享 UI 组件 — 液态玻璃卡片 / 状态视图 / 图标徽章 / 关闭按钮
// ============================================================

import {
  Button,
  HStack,
  Image,
  ProgressView,
  Script,
  Spacer,
  Text,
  VStack,
} from "scripting"
import type { Color } from "scripting"
import { ACCENT, HAS_LIQUID_GLASS } from "../utils/theme"

export function GlassCard({
  children,
  padding = 16,
  spacing = 10,
  cornerRadius = 20,
  alignment = "leading",
  height,
  fullWidth = false,
}: {
  children?: any
  padding?: number
  spacing?: number
  cornerRadius?: number
  alignment?: "leading" | "center" | "trailing"
  height?: number
  fullWidth?: boolean
}) {
  const shape = { type: "rect", cornerRadius, style: "continuous" } as const
  return (
    <VStack
      alignment={alignment}
      spacing={spacing}
      padding={padding}
      frame={height != null || fullWidth ? { maxWidth: "infinity", alignment, ...(height != null ? { height } : {}) } : undefined}
      glassEffect={HAS_LIQUID_GLASS ? { glass: UIGlass.regular().interactive(true), shape } : undefined}
      background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.12)"}
      clipShape={HAS_LIQUID_GLASS ? undefined : shape}
    >
      {children}
    </VStack>
  )
}

export function IconBadge({
  systemName,
  color = ACCENT,
  size = 44,
}: {
  systemName: string
  color?: Color
  size?: number
}) {
  const radius = Math.max(10, Math.round(size * 0.28))
  const shape = { type: "rect", cornerRadius: radius, style: "continuous" } as const
  return (
    <VStack
      alignment="center"
      frame={{ width: size, height: size }}
      glassEffect={HAS_LIQUID_GLASS ? { glass: UIGlass.regular().interactive(false), shape } : undefined}
      background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.14)"}
      clipShape={HAS_LIQUID_GLASS ? undefined : shape}
    >
      <Spacer />
      <Image systemName={systemName} font={Math.round(size * 0.42)} foregroundStyle={color} />
      <Spacer />
    </VStack>
  )
}

function GlassToolbarIconButton({
  systemName,
  label,
  action,
}: {
  systemName: string
  label: string
  action: () => void
}) {
  const shape = { type: "capsule", style: "continuous" } as const
  return (
    <Button buttonStyle="plain" action={action} accessibilityLabel={label}>
      <HStack
        alignment="center"
        frame={{ width: 36, height: 36 }}
        glassEffect={
          HAS_LIQUID_GLASS
            ? { glass: UIGlass.clear().interactive(true), shape }
            : undefined
        }
        background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.16)"}
        clipShape={HAS_LIQUID_GLASS ? undefined : shape}
        contentShape="rect"
      >
        <Image systemName={systemName} font={16} fontWeight="semibold" foregroundStyle="label" />
      </HStack>
    </Button>
  )
}

export function CloseToolbarButton({ onClose }: { onClose: () => void }) {
  return <GlassToolbarIconButton systemName="xmark" label="关闭" action={onClose} />
}

export function MinimizeToolbarButton() {
  return (
    <GlassToolbarIconButton
      systemName="minus"
      label="最小化"
      action={() => {
        try {
          if (Script.supportsMinimization()) Script.minimize()
        } catch {
          // 不可最小化时忽略
        }
      }}
    />
  )
}

export function LoadingState({ text = "加载中…" }: { text?: string }) {
  return (
    <VStack alignment="center" spacing={10} padding={20}>
      <ProgressView />
      <Text font="caption" foregroundStyle="secondaryLabel">{text}</Text>
    </VStack>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <VStack alignment="center" spacing={10} padding={20}>
      <Image systemName="exclamationmark.triangle.fill" font={26} foregroundStyle="systemOrange" />
      <Text font="subheadline" multilineTextAlignment="center">{message}</Text>
      {onRetry ? (
        <Button title="重试" systemImage="arrow.clockwise" action={onRetry} buttonStyle="bordered" />
      ) : undefined}
    </VStack>
  )
}

export function EmptyState({
  systemImage,
  title,
  subtitle,
}: {
  systemImage: string
  title: string
  subtitle?: string
}) {
  return (
    <VStack alignment="center" spacing={8} padding={24}>
      <VStack
        alignment="center"
        frame={{ width: 56, height: 56 }}
        glassEffect={HAS_LIQUID_GLASS ? { glass: UIGlass.regular().interactive(false), shape: { type: "rect", cornerRadius: 28, style: "continuous" } } : undefined}
        background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.14)"}
        clipShape={HAS_LIQUID_GLASS ? undefined : { type: "rect", cornerRadius: 28, style: "continuous" }}
      >
        <Spacer />
        <Image systemName={systemImage} font={24} foregroundStyle="secondaryLabel" />
        <Spacer />
      </VStack>
      <Text font="headline">{title}</Text>
      {subtitle ? (
        <Text font="caption" foregroundStyle="secondaryLabel" multilineTextAlignment="center">
          {subtitle}
        </Text>
      ) : undefined}
    </VStack>
  )
}

export function StatPill({ label, value, color = ACCENT }: { label: string; value: string; color?: Color }) {
  return (
    <VStack alignment="leading" spacing={2}>
      <Text font="title3" fontWeight="bold" foregroundStyle={color}>{value}</Text>
      <Text font="caption2" foregroundStyle="secondaryLabel">{label}</Text>
    </VStack>
  )
}

export function DividerLine() {
  return <HStack frame={{ height: 0.5 }} background="rgba(120,120,128,0.24)" />
}
