// Platform layer: shapes of the native objects Scripting injects,
// plus tiny wrappers around globals that must never break an action.

export type Observable<T> = {
  value: T
  setValue(value: T): void
}

export function hideKeyboard() {
  try {
    const keyboard = (globalThis as { Keyboard?: { hide(): void } }).Keyboard
    keyboard?.hide()
  } catch { /* never let keyboard handling break an action */ }
}
