// App layer: account flows — sign-in, sign-out, API credentials,
// and clearing local caches. Scheduling only; Telegram/keychain
// work itself lives in telegram.ts (legacy service module).

import { hideKeyboard } from "../platform/runtime"
import { clearArchiveCache } from "../services/local-cache"
import {
  API_KEY, LOGIN_KEY, Telegram, clearSecret, loadAPI, loadLogin,
  saveSecret, sessionExpired, validAPI,
} from "../telegram"
import type { Credentials } from "../telegram"
import type { ExporterContext } from "./controller-context"
import { CANCELLED, closeClient } from "./runtime"

declare const Dialog: {
  prompt(options: {
    title: string; message?: string; placeholder?: string
    confirmLabel: string; cancelLabel: string
  }): Promise<string | null>
  alert(options: {
    title: string; message: string; buttonLabel: string
  }): Promise<void>
}

export function createAccountActions(ctx: ExporterContext) {
  const { runtime, login } = ctx

  function credentials(reuseSaved: boolean): Credentials {
    const id = ctx.apiId.trim()
    const hash = ctx.apiHash.trim()
    if (reuseSaved && !hash) {
      const api = loadAPI()
      if (api && (!id || Number(id) === api.apiId)) return api
      if (api && id) throw new Error("API ID 已更改，请同时填写新的 API Hash。")
    }
    if (!/^\d+$/.test(id) || !validAPI(Number(id), hash)) {
      throw new Error("请填写数字 API ID 和 32 位十六进制 API Hash。")
    }
    return { apiId: Number(id), apiHash: hash }
  }

  // Login challenges use a native prompt dialog. Rendering an inline form
  // from an async callback proved unreliable (the code field never appeared),
  // and the dialog also handles its own keyboard.
  async function promptInput(title: string, message?: string, placeholder?: string) {
    for (;;) {
      if (runtime.closing) throw new Error(CANCELLED)
      const value = await Dialog.prompt({
        title, message, placeholder,
        confirmLabel: "提交", cancelLabel: "取消登录",
      })
      if (value === null) throw new Error(CANCELLED)
      if (value.trim()) return value.trim()
      await Dialog.alert({ title, message: "输入不能为空，请重新输入。", buttonLabel: "好" })
    }
  }

  function signIn() {
    hideKeyboard()
    ctx.perform("login", "登录失败。请检查网络与 API 配置后重试。", async () => {
      // A saved session may exist even when the UI state has none (for example
      // after a startup keychain error). Restore it instead of dead-ending.
      let existing = null as ReturnType<typeof loadLogin>
      try { existing = loadLogin() } catch { existing = null }
      if (existing) {
        ctx.loginState.setValue(existing)
        await Dialog.alert({
          title: "已登录",
          message: `已恢复本机保存的登录会话：${existing.label}。请点左上角「返回」回到主页。`,
          buttonLabel: "好",
        })
        return
      }
      const number = ctx.phone.replace(/[\s()-]/g, "")
      if (!/^\+[1-9]\d{6,14}$/.test(number)) {
        throw new Error("请填写带国际区号的手机号，例如 +86 开头。")
      }
      const api = credentials(true)
      saveSecret(API_KEY, api)
      const client = new Telegram(api)
      runtime.client = client
      try {
        ctx.show("info", "正在连接 Telegram，验证码会以弹窗形式让你填写…")
        const account = await client.signIn(number, {
          code: viaApp => promptInput(
            "Telegram 登录验证码",
            viaApp ? "请打开已登录的 Telegram，查看官方发来的验证码。" : "请输入 Telegram 发给你的验证码。",
            "验证码"),
          password: hint => promptInput(
            "两步验证密码",
            hint ? `密码提示：${hint}` : "请输入你的两步验证密码。",
            "密码"),
          email: () => promptInput("Telegram 登录邮箱", "请输入邮箱地址。", "邮箱"),
          emailCode: () => promptInput("邮箱验证码", "请输入发送到邮箱的验证码。", "验证码"),
          invalid: async message => {
            await Dialog.alert({ title: "请重试", message, buttonLabel: "好" })
          },
        })
        if (!runtime.closing) {
          saveSecret(LOGIN_KEY, account)
          ctx.loginState.setValue(account)
          ctx.setApiHash("")
          ctx.setPhone("")
          await closeClient(runtime)
          await Dialog.alert({
            title: "登录成功",
            message: `已登录：${account.label}。请点左上角「返回」回到主页，再点「选择频道」。`,
            buttonLabel: "好",
          })
        }
      } catch (error) {
        await closeClient(runtime)
        throw error
      }
    })
  }

  function signOut(remote: boolean) {
    void ctx.performConfirmed("signout", "操作失败，请稍后重试。", {
      title: remote ? "退出 Telegram 登录？" : "清除本机登录信息？",
      message: remote ? "将撤销本脚本的 Telegram 登录，并移除钥匙串中的会话。" :
        "将移除本脚本钥匙串中的登录会话及 API 配置。",
      confirmLabel: remote ? "退出登录" : "清除",
    }, async () => {
      let serverConfirmed = true
      if (remote && login) {
        try { await (await ctx.connection(login)).signOut() }
        catch (error) { serverConfirmed = sessionExpired(error) }
      }
      await closeClient(runtime)
      clearSecret(LOGIN_KEY)
      if (!remote) { clearSecret(API_KEY); ctx.savedApiState.setValue(null) }
      ctx.loginState.setValue(null)
      ctx.updateChannels([])
      ctx.selectedState.setValue(null)
      ctx.checkpointState.setValue(null)
      ctx.statusState.setValue("导出聊天记录")
      ctx.pageState.setValue("home")
      ctx.show("success", serverConfirmed ? "本机登录会话已清除。" :
        "本机登录会话已清除。Telegram 未确认撤销，请在 Telegram 的「设置 → 设备」中结束此会话。")
    })
  }

  function clearArchives() {
    void ctx.performConfirmed("settings", "无法清除本地导出缓存。", {
      title: "删除本机导出缓存？",
      message: "将清除本机所有账号的频道分页和断点。已经保存的导出文件会保留。",
      confirmLabel: "删除",
    }, async () => {
      clearArchiveCache()
      ctx.checkpointState.setValue(null)
      ctx.show("success", "已删除本机导出缓存。")
    })
  }

  function clearApi() {
    void ctx.performConfirmed("settings", "无法清除 API 配置。", {
      title: "清除已保存的 API 配置？",
      message: "清除后登录时需要重新填写 API ID 和 API Hash。",
      confirmLabel: "清除",
    }, async () => {
      clearSecret(API_KEY)
      ctx.savedApiState.setValue(null)
      ctx.setApiId("")
      ctx.setApiHash("")
      ctx.show("success", "已清除保存的 API 配置。")
    })
  }

  function saveApi() {
    hideKeyboard()
    ctx.perform("settings", "无法保存 API 配置。", async () => {
      saveSecret(API_KEY, credentials(false))
      ctx.savedApiState.setValue(loadAPI())
      ctx.setApiHash("")
      ctx.pageState.setValue("settings")
      ctx.show("success", "已保存 API 配置。")
    })
  }

  return { signIn, signOut, clearArchives, clearApi, saveApi }
}
