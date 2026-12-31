// App layer (调度): owns screen state and decides the order of
// operations — navigation, busy-operation gating, notices, and
// when login / channel / export flows run. It renders nothing;
// plain props + callbacks go to ui/RootView.

import { Navigation, useObservable, useState } from "scripting"
import type { Checkpoint } from "../archive"
import type {
  LatestExport, NoticeKind, Operation, Page,
} from "../domain/types"
import { rememberWait } from "../exporter"
import { hideKeyboard } from "../platform/runtime"
import { readAvatarPath } from "../services/local-cache"
import { loadLatestExport } from "../services/latest-export"
import {
  Telegram, explain, loadAPI, sessionExpired, waitSeconds,
} from "../telegram"
import type { Channel, Credentials, SavedLogin } from "../telegram"
import type { RootViewProps } from "../ui/RootView"
import { createAccountActions } from "./account-actions"
import type { ConfirmOptions, ExporterContext } from "./controller-context"
import { createExportActions } from "./export-actions"
import { CANCELLED, OPERATION_LABEL, closeClient } from "./runtime"
import type { Runtime } from "./runtime"

declare const Dialog: {
  confirm(options: {
    title: string; message: string
    confirmLabel: string; cancelLabel: string
  }): Promise<boolean>
}

export function useExporterController({ runtime, saved, startupError }: {
  runtime: Runtime; saved: SavedLogin | null; startupError?: string
}): RootViewProps {
  const dismiss = Navigation.useDismiss()
  // State that changes from async callbacks (login prompts, export progress,
  // notices) lives in Observables so updates reliably reach the native UI.
  const loginState = useObservable<SavedLogin | null>(saved)
  const pageState = useObservable<Page>("filter")
  const operationState = useObservable<Operation | undefined>(undefined)
  const selectedState = useObservable<Channel | null>(null)
  const checkpointState = useObservable<Checkpoint | null>(null)
  const avatarState = useObservable<string | null>(() => readAvatarPath())
  const toastPresented = useObservable<boolean>(!!startupError)
  const toastMessage = useObservable<string>(startupError ?? "")
  const savedApiState = useObservable<Credentials | null>(() => loadAPI())
  const channels = useObservable<Channel[]>([])
  const statusState = useObservable<string>(
    saved ? "正在获取频道列表…" : "导出聊天记录")
  const latestState = useObservable<LatestExport | null>(
    () => loadLatestExport())
  const [apiId, setApiId] = useState("")
  const [apiHash, setApiHash] = useState("")
  const [phone, setPhone] = useState("")

  const login = loginState.value
  const page = pageState.value
  const operation = operationState.value
  const selected = selectedState.value
  const checkpoint = checkpointState.value
  const busy = !!operation
  const exporting = operation === "export"

  function show(_kind: NoticeKind, text: string) {
    if (runtime.closing) return
    toastMessage.setValue(text)
    toastPresented.setValue(true)
  }

  function toast(text: string) { show("success", text) }

  function setStatus(text: string, revert = false) {
    statusState.setValue(text)
    if (revert) setTimeout(() => {
      if (statusState.value === text && !runtime.operation)
        statusState.setValue("导出聊天记录")
    }, 4000)
  }

  function updateChannels(list: Channel[]) {
    channels.setValue(
      [...list].sort((a, b) => a.name.localeCompare(b.name, "zh-Hans")))
  }

  function openCredentials(destination: "api" | "login") {
    hideKeyboard()
    const saved = loadAPI()
    savedApiState.setValue(saved)
    setApiId(destination === "login" && saved ? String(saved.apiId) : "")
    setApiHash("")
    setPhone("")
    toastPresented.setValue(false)
    pageState.setValue(destination)
  }

  // Every long action goes through here. If something is already running the
  // tap is answered with an explanation instead of being silently dropped,
  // which previously made the whole UI look dead.
  async function performConfirmed(kind: Operation, fallback: string,
      confirm: ConfirmOptions, action: () => Promise<void>) {
    if (runtime.operation) {
      show("info", `正在${OPERATION_LABEL[runtime.operation]}，请等它完成。`)
      return
    }
    if (!await Dialog.confirm({ ...confirm, cancelLabel: "返回" })) return
    perform(kind, fallback, action)
  }

  function perform(kind: Operation, fallback: string, action: () => Promise<void>) {
    if (runtime.closing) return
    if (runtime.operation) {
      show("info", `正在${OPERATION_LABEL[runtime.operation]}，请等它完成，或先取消当前操作。`)
      return
    }
    runtime.operation = kind
    operationState.setValue(kind)
    void action().catch(async error => {
      if (runtime.closing || (error instanceof Error && error.message === CANCELLED)) return
      if (login && waitSeconds(error)) rememberWait(login.account, waitSeconds(error))
      if (sessionExpired(error)) await closeClient(runtime)
      show("error", explain(error, fallback))
    }).finally(() => {
      runtime.operation = undefined
      if (!runtime.closing) operationState.setValue(undefined)
    })
  }

  async function connection(account: SavedLogin, _signal?: AbortSignal) {
    if (runtime.client) return runtime.client
    const client = new Telegram(account, account.session)
    runtime.client = client
    return client
  }

  const ctx: ExporterContext = {
    runtime, login, selected, checkpoint,
    loginState, pageState, operationState, selectedState, checkpointState,
    avatarState, toastPresented, toastMessage, savedApiState, channels,
    statusState, latestState,
    apiId, apiHash, phone, setApiId, setApiHash, setPhone,
    show, toast, setStatus, perform, performConfirmed, connection,
    updateChannels,
  }
  const account = createAccountActions(ctx)
  const exportActions = createExportActions(ctx)

  function maybeLoadChannels() {
    if (loginState.value && !channels.value.length && !runtime.operation) {
      statusState.setValue("正在获取频道列表…")
      setTimeout(exportActions.loadChannels, 400)
    }
  }

  async function goBack() {
    hideKeyboard()
    if (page === "filter") { dismiss(); return }
    if (page === "home") {
      if (!exporting) { pageState.setValue("filter"); return }
      if (exporting && !await Dialog.confirm({
        title: "导出还在进行",
        message: "关闭脚本会暂停导出，已读到的分页保存在断点里，下次打开可以继续。",
        cancelLabel: "继续导出", confirmLabel: "关闭",
      })) return
      dismiss()
      return
    }
    setApiHash("")
    setPhone("")
    toastPresented.setValue(false)
    pageState.setValue(page === "api" ? "settings" : "home")
    if (page !== "api") maybeLoadChannels()
  }

  return {
    page,
    latest: latestState.value,
    onExport: () => {
      pageState.setValue("home")
      maybeLoadChannels()
    },
    home: {
      status: statusState.value,
      loginLabel: login ? login.label : null,
      avatarPath: avatarState.value,
      channels: channels.value,
      selected,
      busy,
      exporting,
      channelsLoading: operation === "channels",
      checkpointCount: checkpoint?.count ?? 0,
      complete: !!checkpoint?.complete,
      hasProgress: !!checkpoint?.pages,
      onBack: () => { void goBack() },
      onLogin: () => openCredentials("login"),
      onSelectChannel: exportActions.select,
      onRefreshChannels: () => setTimeout(exportActions.loadChannels, 100),
      onStart: exportActions.start,
      onPause: exportActions.pause,
      onSave: exportActions.save,
      onErase: exportActions.erase,
      onOpenSettings: () => {
        toastPresented.setValue(false)
        pageState.setValue("settings")
      },
    },
    settings: {
      page: page === "filter" || page === "home" ? "settings" : page,
      toastPresented,
      toastMessage: toastMessage.value,
      savedApiId: savedApiState.value?.apiId ?? null,
      loginLabel: login ? login.label : null,
      busy,
      operation,
      apiId, apiHash, phone,
      onBack: () => { void goBack() },
      onApiIdChange: setApiId,
      onApiHashChange: setApiHash,
      onPhoneChange: setPhone,
      onSignIn: account.signIn,
      onSaveApi: account.saveApi,
      onClearApi: account.clearApi,
      onOpenApi: () => openCredentials("api"),
      onSignOutRemote: () => account.signOut(true),
      onSignOutLocal: () => account.signOut(false),
      onClearArchives: account.clearArchives,
    },
  }
}
