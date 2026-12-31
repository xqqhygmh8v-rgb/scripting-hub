// Domain types: the native <-> WebView bridge contract.
// This folder must not import UI, services, or the Scripting runtime.

export type Screen = 'home' | 'reader'

export type BridgeMessage = {
  id?: string
  op: string
  url?: string
  referer?: string
  value?: unknown
}

/** Reply envelope sent back to the page via window.__mangeReply. */
export type BridgeReply =
  | { value: unknown }
  | { error: string }
