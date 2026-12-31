// UI layer: native Menu dropdown picker （排序/状态）.

import { Button, HStack, Image, Menu, Text } from "scripting"

export function MenuPicker({ title, value, options, onPick }: {
  title: string
  value: string
  options: { value: string; label: string }[]
  onPick: (value: string) => void
}) {
  const current = options.find(option => option.value === value)?.label ?? ""
  // 标签和值字号统一 subheadline；给足最长选项 + 箭头的横向宽度，一行不折行。
  // 保持紧凑高度（v1.2.0 上下内边距 11 撑出大块空白，真机反馈太高），
  // 只留小内边距，不加背景/边框，不做胶囊。原生 Menu 小下拉框（用户不要
  // v1.4.0 的底部 actionSheet）。label 与 Menu 本身都给显式高度和
  // contentShape，确保整块标签命中——真机上视频栏排序字看得见却点不到、
  // 点击漏到下面视频卡，能点范围与看见位置没对上。
  const longest = Math.max(...options.map(option => option.label.length), 2)
  // 按 subheadline 实际字宽收紧（v1.1.0 的 *17+8 偏宽，剧集两个按钮
  // 并排时间隔看着太宽，用户要求改回去）；4 字仍一行不折、箭头不挤。
  const valueWidth = longest * 15 + 4
  return <Menu
      frame={{ height: 32 }}
      contentShape={{ kind: "interaction", shape: { type: "rect", cornerRadius: 8 } }}
      zIndex={1}
      label={
    <HStack spacing={8}
        padding={{ horizontal: 4, vertical: 4 }}
        frame={{ height: 32 }}
        contentShape={{ kind: "interaction", shape: { type: "rect", cornerRadius: 8 } }}>
      <Text font="subheadline" foregroundStyle="secondaryLabel">{title}</Text>
      <HStack spacing={4} frame={{ width: valueWidth + 16, alignment: "leading" }}>
        <Text font="subheadline" lineLimit={1} foregroundStyle="#007aff"
          frame={{ width: valueWidth, alignment: "leading" }}>{current}</Text>
        <Image systemName="chevron.up.chevron.down" font={11}
          foregroundStyle="#007aff" />
      </HStack>
    </HStack>
  }>
    {options.map(option =>
      <Button key={option.value || "default"} title={option.label}
        systemImage={option.value === value ? "checkmark" : undefined}
        action={() => onPick(option.value)} />)}
  </Menu>
}
