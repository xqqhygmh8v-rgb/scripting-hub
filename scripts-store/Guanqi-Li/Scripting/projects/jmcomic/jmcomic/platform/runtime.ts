import { Navigation } from "scripting"

// Platform: Scripting-injected native handles used by the entry point.
// Dialog is a global injected by the runtime, not an import.
export function presentRoot(element: any): Promise<void> {
  return Navigation.present({ element, modalPresentationStyle: "overFullScreen" })
}

export function alertStartupError(error: unknown): void {
  Dialog.alert({ title: "无法启动", message: error instanceof Error ? error.message : String(error) }).catch(() => {})
}
