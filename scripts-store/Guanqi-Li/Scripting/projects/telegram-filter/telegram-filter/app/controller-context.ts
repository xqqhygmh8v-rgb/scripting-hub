// The contract between the controller hook (state owner) and the
// action factories (login / channels / export / settings flows).
// Actions receive a fresh context on every render, so snapshot
// values (login / selected / checkpoint) match the original
// single-file closure semantics.

import type { Checkpoint } from "../archive"
import type { LatestExport, NoticeKind, Operation, Page } from "../domain/types"
import type { Observable } from "../platform/runtime"
import type { Channel, Credentials, SavedLogin, Telegram } from "../telegram"
import type { Runtime } from "./runtime"

export type ConfirmOptions = {
  title: string
  message: string
  confirmLabel: string
}

export type ExporterContext = {
  runtime: Runtime
  // Snapshot values from the current render.
  login: SavedLogin | null
  selected: Channel | null
  checkpoint: Checkpoint | null
  // Observable state owned by the controller hook.
  loginState: Observable<SavedLogin | null>
  pageState: Observable<Page>
  operationState: Observable<Operation | undefined>
  selectedState: Observable<Channel | null>
  checkpointState: Observable<Checkpoint | null>
  avatarState: Observable<string | null>
  toastPresented: Observable<boolean>
  toastMessage: Observable<string>
  savedApiState: Observable<Credentials | null>
  channels: Observable<Channel[]>
  statusState: Observable<string>
  latestState: Observable<LatestExport | null>
  // Credential form fields.
  apiId: string
  apiHash: string
  phone: string
  setApiId: (value: string) => void
  setApiHash: (value: string) => void
  setPhone: (value: string) => void
  // Shared scheduling helpers.
  show: (kind: NoticeKind, text: string) => void
  toast: (text: string) => void
  setStatus: (text: string, revert?: boolean) => void
  perform: (kind: Operation, fallback: string,
    action: () => Promise<void>) => void
  performConfirmed: (kind: Operation, fallback: string,
    confirm: ConfirmOptions, action: () => Promise<void>) => Promise<void>
  connection: (account: SavedLogin,
    signal?: AbortSignal) => Promise<Telegram>
  updateChannels: (list: Channel[]) => void
}
