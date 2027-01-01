// ui/theme.ts — 设计 tokens：间距、圆角、封面比例，全站统一从这里取。

export const Theme = {
  pagePadding: 16,
  sectionSpacing: 14,
  gridSpacing: 12,
  coverCornerRadius: 8,
  coverAspectRatio: 2 / 3,
  accent: "systemBlue",
  secondaryText: "secondaryLabel",
  placeholderFill: "secondarySystemBackground",
} as const
