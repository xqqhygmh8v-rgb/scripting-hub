// App layer (调度): saved-login restore and sign-in flow.
// Credential storage/requests stay in the login service.

import { useEffect, useRef, useState } from "scripting"
import { readLogin, signIn } from "../login"
import { hideKeyboard } from "../platform/runtime"

export type ProfileController = {
  account: string
  password: string
  loggedIn: boolean
  pending: boolean
  error: string
  canSignIn: boolean
  setAccount: (value: string) => void
  setPassword: (value: string) => void
  submit: () => void
  dismissKeyboard: () => void
}

export function useProfileController({ onInteraction, onSignedIn }: {
  onInteraction: () => void
  onSignedIn?: () => void
}): ProfileController {
  const [account, setAccount] = useState("")
  const [password, setPassword] = useState("")
  const [loggedIn, setLoggedIn] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const request = useRef<AbortController | null>(null)

  useEffect(() => {
    try {
      const saved = readLogin()
      if (saved) {
        setAccount(saved.username)
        setPassword(saved.password)
        setLoggedIn(true)
      }
    } catch {
      setError("无法读取本机登录信息。")
    }
    return () => { request.current?.abort() }
  }, [])

  const canSignIn = !pending && account.trim() !== "" && password !== ""

  async function submit() {
    if (!canSignIn || request.current) return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError("")
    onInteraction()
    hideKeyboard()
    try {
      await signIn({ username: account.trim(), password }, controller.signal)
      if (!controller.signal.aborted) {
        setLoggedIn(true)
        onSignedIn?.()
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "登录失败，请重试。")
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return {
    account, password, loggedIn, pending, error, canSignIn,
    setAccount, setPassword,
    submit: () => { void submit() },
    dismissKeyboard: hideKeyboard,
  }
}
