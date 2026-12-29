export const haptic = {
  threshold: () => HapticFeedback.rigidImpact(),
  favorite: () => HapticFeedback.mediumImpact(),
  selection: () => HapticFeedback.selection(),
  success: () => HapticFeedback.notificationSuccess(),
}
