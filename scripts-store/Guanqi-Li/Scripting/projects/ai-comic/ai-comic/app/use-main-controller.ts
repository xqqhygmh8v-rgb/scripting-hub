// App layer (调度): home categories/catalog paging, tabs, history,
// login-return flow, navigation dismissal and request cancellation.
// Rendering lives in ui/RootView; requests/caches stay in services.

import { Script, useEffect, useRef, useState } from "scripting"
import {
  appendCatalog, clearLegacyCatalogCache, fetchCatalog, fetchCategories,
} from "../catalog"
import type {
  CatalogEntry, Category, ChapterDirectoryCache, Comic, MainTab,
  ReadingRecord,
} from "../domain/types"
import { getReadingHistory } from "../reading-history"
import {
  ApiError, isAuthenticationError, isTransientRequestError,
} from "../request"
import { CoverCache } from "../services/cover-cache"
import { ReaderCache } from "../services/reader-image-cache"

export function useMainController() {
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [selectedCategoryID, setSelectedCategoryID] = useState<number | null>(null)
  const [categoryError, setCategoryError] = useState<{ message: string; needsLogin: boolean } | null>(null)
  const [selectedBook, setSelectedBook] = useState<Comic | null>(null)
  const [activeTab, setActiveTab] = useState<MainTab>("home")
  const closeNavigation = useRef<(() => void) | null>(null)
  const openedNavigationOnLaunch = useRef(false)
  const returningFromLogin = useRef(false)
  const [history, setHistory] = useState<ReadingRecord[]>([])
  const [historyError, setHistoryError] = useState("")
  const categoryPositions = useRef(new Map<number, string>())
  const readerCacheRef = useRef<ReaderCache | null>(null)
  const readerCache = readerCacheRef.current ?? (readerCacheRef.current = new ReaderCache())
  const details = useRef(new Map<number, Comic>())
  const directories = useRef<ChapterDirectoryCache>(new Map())
  const [entries, setEntries] = useState<Record<number, CatalogEntry>>({})
  const current = useRef(entries)
  const categoryRequest = useRef<AbortController | null>(null)
  const pageRequests = useRef(new Map<number, AbortController>())
  const coverCache = useRef<CoverCache | null>(null)
  const covers = coverCache.current ?? (coverCache.current = new CoverCache())

  useEffect(() => {
    clearLegacyCatalogCache()
    refreshHistory()
    void loadCategories()
    return cancelRequests
  }, [])

  function refreshHistory() {
    try {
      setHistory(getReadingHistory())
      setHistoryError("")
    } catch {
      setHistoryError("无法读取观看历史。")
    }
  }

  function cancelRequests() {
    categoryRequest.current?.abort()
    categoryRequest.current = null
    for (const controller of pageRequests.current.values()) controller.abort()
    pageRequests.current.clear()
    covers.clear()
  }

  async function loadCategories() {
    if (categoryRequest.current) return
    const controller = new AbortController()
    categoryRequest.current = controller
    setCategoryError(null)
    try {
      const loaded = await retryHomeRequest(() => fetchCategories(controller.signal), controller.signal)
      if (controller.signal.aborted) return
      setCategories(loaded)
      const first = loaded[0]
      if (first) selectCategory(first.id)
    } catch (error) {
      if (!controller.signal.aborted) setCategoryError(homeError(error))
    } finally {
      if (categoryRequest.current === controller) categoryRequest.current = null
    }
  }

  function updateCatalog(id: number, entry: CatalogEntry) {
    current.current = { ...current.current, [id]: entry }
    setEntries(current.current)
  }

  function selectCategory(id: number) {
    setSelectedCategoryID(id)
    if (!current.current[id]) void loadPage(id)
  }

  async function loadPage(id: number) {
    if (pageRequests.current.has(id)) return
    const data = current.current[id]?.data
    if (data && data.page >= data.totalPage) return

    const controller = new AbortController()
    pageRequests.current.set(id, controller)
    updateCatalog(id, { data, loading: true })
    try {
      const next = data
        ? await fetchCatalog(id, data.page + 1, controller.signal)
        : await retryHomeRequest(() => fetchCatalog(id, 1, controller.signal), controller.signal)
      if (controller.signal.aborted) return
      const combined = appendCatalog(data, next)
      updateCatalog(id, { data: combined })
    } catch (error) {
      if (!controller.signal.aborted) {
        const { message, needsLogin } = homeError(error)
        updateCatalog(id, { data, error: message, needsLogin })
      }
    } finally {
      if (pageRequests.current.get(id) === controller) pageRequests.current.delete(id)
    }
  }

  function selectTab(tab: MainTab) {
    if (tab !== "profile") returningFromLogin.current = false
    if (tab === "history") refreshHistory()
    setActiveTab(tab)
  }

  function dismissNavigation() {
    closeNavigation.current?.()
  }

  function openLoginForHome() {
    dismissNavigation()
    returningFromLogin.current = true
    setActiveTab("profile")
  }

  function resumeHomeAfterLogin() {
    if (!returningFromLogin.current) return
    returningFromLogin.current = false
    setActiveTab("home")
    if (categoryError) void loadCategories()
    else if (selectedCategoryID !== null) void loadPage(selectedCategoryID)
  }

  function openBook(book: Comic) {
    dismissNavigation()
    setSelectedBook(book)
  }

  function exit() {
    cancelRequests()
    Script.exit()
  }

  async function minimize() {
    dismissNavigation()
    await Script.minimize()
  }

  return {
    categories,
    selectedCategoryID,
    categoryError,
    selectedBook,
    activeTab,
    closeNavigation,
    openedNavigationOnLaunch,
    history,
    historyError,
    categoryPositions: categoryPositions.current,
    readerCache,
    details: details.current,
    directories: directories.current,
    entries,
    covers,
    refreshHistory,
    loadCategories: () => { void loadCategories() },
    selectCategory,
    loadPage: (id: number) => { void loadPage(id) },
    selectTab,
    dismissNavigation,
    openLoginForHome,
    resumeHomeAfterLogin,
    openBook,
    closeBook: () => setSelectedBook(null),
    exit,
    minimize: () => { void minimize() },
    supportsMinimization: Script.supportsMinimization(),
  }
}

function homeError(error: unknown) {
  const needsLogin = isAuthenticationError(error)
  return { needsLogin, message: needsLogin ? "请登录后重试。" : errorMessage(error) }
}

async function retryHomeRequest<T>(request: () => Promise<T>, signal: AbortSignal): Promise<T> {
  try {
    return await request()
  } catch (error) {
    if (signal.aborted || !isTransientRequestError(error) ||
      (error instanceof ApiError && (error.code ?? error.status) === 429)) throw error
    await new Promise<void>(resolve => setTimeout(resolve, 500))
    if (signal.aborted) throw error
    return request()
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
