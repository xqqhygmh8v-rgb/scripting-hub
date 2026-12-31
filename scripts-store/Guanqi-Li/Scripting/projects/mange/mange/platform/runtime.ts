// Platform layer: shapes of the native objects Scripting injects
// as globals. Services use these to talk to the device; the UI only
// receives the WebView controller as an opaque handle prop.

export type WebController = {
  addScriptMessageHandler(
    name: string,
    handler: (params: never) => unknown,
  ): Promise<unknown>
  loadHTML(html: string): Promise<boolean>
  evaluateJavaScript(js: string): Promise<unknown>
  dispose(): void
}

export type StorageLike = {
  get(key: string): unknown
  set(key: string, value: unknown): boolean
}

export type DialogLike = {
  alert(options: { message: string }): Promise<void>
}
