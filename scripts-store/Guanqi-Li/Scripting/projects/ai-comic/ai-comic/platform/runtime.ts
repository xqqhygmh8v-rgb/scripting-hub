// Platform layer: safe access to Scripting-injected globals that may
// be absent in some runtimes. No imports from other layers.

export function hideKeyboard() {
  if (typeof Keyboard !== "undefined") Keyboard.hide()
}

export function screenWidth(): number | undefined {
  return typeof Device !== "undefined" ? Device.screen?.width : undefined
}

export function animateNavigation(update: () => void) {
  if (typeof withAnimation === "function" && typeof Animation !== "undefined" && typeof Animation.easeOut === "function") {
    void withAnimation(Animation.easeOut(0.27), update)
  } else {
    update()
  }
}

export function navigationPanelTransition(height: number, width: number) {
  return typeof Transition !== "undefined" && typeof Transition.scale === "function"
    ? Transition.scale(height / width, { x: 1 - height / (2 * width), y: 0.5 }).combined(Transition.opacity())
    : undefined
}

export function navigationSelectionAnimation(activeTab: string) {
  return typeof Animation !== "undefined" && typeof Animation.easeOut === "function"
    ? { animation: Animation.easeOut(0.24), value: activeTab }
    : undefined
}

export function catalogDragGesture(
  checkDrag: (event: { translation: { width: number; height: number } }) => void,
) {
  return typeof DragGesture === "function"
    ? DragGesture({ minDistance: 3 }).onChanged(checkDrag).onEnded(checkDrag)
    : undefined
}
