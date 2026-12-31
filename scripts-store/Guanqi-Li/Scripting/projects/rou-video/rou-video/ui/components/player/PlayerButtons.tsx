// UI layer: player icon buttons （纯白图标 + 黑底阴影）.

import { Button, Image } from "scripting"

export function PlayerIconButton({ icon, size = 20, action, disabled, hitSize }: {
  icon: string; size?: number; action: () => void; disabled?: boolean
  hitSize?: number   // 点击范围边长（图标大小不变）
}) {
  const hit = hitSize ?? size + 20
  return <Button buttonStyle="plain" action={action}>
    <Image systemName={icon} font={size} foregroundStyle="white"
      frame={{ width: hit, height: hit }}
      contentShape="rect"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 4, x: 0, y: 1 }}
      opacity={disabled ? 0.35 : 1} />
  </Button>
}

/** 全屏中间三按钮：纯白色图标 + 黑底阴影，不要液态玻璃；
 *  点击范围保持整个圆的直径大小。 */
export function CenterIconButton({ icon, size, diameter, action }: {
  icon: string; size: number; diameter: number; action: () => void
}) {
  return <Button buttonStyle="plain" action={action}>
    <Image systemName={icon} font={size} foregroundStyle="white"
      frame={{ width: diameter, height: diameter }}
      contentShape="circle"
      shadow={{ color: "rgba(0,0,0,0.85)", radius: 5, x: 0, y: 1 }} />
  </Button>
}
