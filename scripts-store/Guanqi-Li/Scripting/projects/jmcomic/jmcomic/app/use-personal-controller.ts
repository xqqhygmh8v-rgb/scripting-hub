import { Navigation, useEffect, useObservable, useRef } from "scripting"
import { fetchJMAccountPage, loadJMAccount, loginJMAccount, openJMAccountBrowser, saveJMCredentials } from "../jm-account"
import { appearanceModeLabel, loadAppearanceMode, saveAppearanceMode, setActiveThemeScheme, readSystemColorScheme } from "../theme"
import type { AccountListKind, AccountPage } from "../jm-account-parser"
import type { AppearanceMode, ComicSourceAdapter, OnlineComic, OnlineSortMode } from "../types"

const auth = { email: "", password: "", token: "", host: "go2778" as const }
const sorts: OnlineSortMode[] = ["dd", "ld", "vd", "da"]
const labels: Record<OnlineSortMode, string> = { dd: "最新", ld: "最多爱心", vd: "总排行", da: "日排行" }

// Scheduling for the personal app: shelf refresh coalescing, login flows,
// search generations, home recommendations and appearance. The view only
// renders this state and reports intent back through these actions.
export function usePersonalController(props: {
  adapter: ComicSourceAdapter
  onOpen: (comic: OnlineComic, onUpdate: () => void) => Promise<void>
  renderAccountListPage: (kind: AccountListKind, initial: AccountPage, onOpen: (comic: OnlineComic) => void) => any
}) {
  const tab = useObservable("library")
  const username = useObservable(() => loadJMAccount().username)
  const password = useObservable(() => loadJMAccount().password)
  const loggedIn = useObservable(false)
  const loginBusy = useObservable(false)
  const loginError = useObservable("")
  const shelfBusy = useObservable(false)
  const shelfError = useObservable("")
  const favourites = useObservable<AccountPage>({ docs: [], page: 1 })
  const history = useObservable<AccountPage>({ docs: [], page: 1 })
  const keyword = useObservable("")
  const submittedKeyword = useObservable("")
  const sort = useObservable<OnlineSortMode>("dd")
  const results = useObservable<OnlineComic[]>([])
  const page = useObservable(1)
  const pages = useObservable(1)
  const searchBusy = useObservable(false)
  const searchError = useObservable("")
  const appearance = useObservable<AppearanceMode>(() => loadAppearanceMode())
  const searchGeneration = useRef(0)
  const retrySearchPage = useRef(1)
  const active = useRef(true)
  const refreshPending = useRef(false)
  const openingComic = useRef(false)
  const lastShelfRefresh = useRef(0)
  const home = useObservable<OnlineComic[]>([])
  const homeBusy = useObservable(false)
  const homeError = useObservable("")
  const loadHome = async (): Promise<void> => {
    if (!active.current || homeBusy.value || !props.adapter.getHomeRecommendations) return
    homeBusy.setValue(true); homeError.setValue("")
    try { const docs = await props.adapter.getHomeRecommendations(); if (active.current) home.setValue(docs) }
    catch (error) { if (active.current) homeError.setValue(error instanceof Error ? error.message : "推荐加载失败") }
    finally { if (active.current) homeBusy.setValue(false) }
  }

  const refresh = async (force = false): Promise<void> => {
    if (!active.current || !loadJMAccount().username) return
    if (shelfBusy.value) { if (force) refreshPending.current = true; return }
    if (!force && Date.now() - lastShelfRefresh.current < 30000) return
    shelfBusy.setValue(true); shelfError.setValue("")
    try {
      const albums = await fetchJMAccountPage("albums")
      if (!active.current) return
      favourites.setValue(albums); loggedIn.setValue(true)
      const watchlist = await fetchJMAccountPage("watchlist")
      if (!active.current) return
      history.setValue(watchlist)
      lastShelfRefresh.current = Date.now()
    } catch (e) { if (active.current) shelfError.setValue(e instanceof Error ? e.message : "书架加载失败") }
    finally {
      if (active.current) {
        shelfBusy.setValue(false)
        if (refreshPending.current) { refreshPending.current = false; refresh(true).catch(() => {}) }
      }
    }
  }
  const onUpdate = (): void => { refresh(true).catch(() => {}) }
  const openComic = (comic: OnlineComic): void => {
    if (!active.current || openingComic.current) return
    openingComic.current = true
    props.onOpen(comic, onUpdate).then(onUpdate).catch(e => { if (active.current) Dialog.alert({ title: "打开失败", message: String(e instanceof Error ? e.message : e) }).catch(() => {}) })
      .finally(() => { openingComic.current = false })
  }
  const openMore = async (kind: AccountListKind): Promise<void> => {
    const initial = kind === "albums" ? favourites.value : history.value
    await Navigation.present({ element: props.renderAccountListPage(kind, initial, openComic) })
    await refresh(true)
  }
  const login = async (): Promise<void> => {
    if (loginBusy.value || shelfBusy.value) return
    loginBusy.setValue(true); loginError.setValue("")
    try {
      const changed = loadJMAccount().username !== username.value.trim() || loadJMAccount().password !== password.value
      lastShelfRefresh.current = 0
      saveJMCredentials(username.value, password.value)
      if (changed) { favourites.setValue({ docs: [], page: 1 }); history.setValue({ docs: [], page: 1 }); home.setValue([]) }
      loggedIn.setValue(false)
      await loginJMAccount()
      if (!active.current) return
      loggedIn.setValue(true)
      await refresh(true)
    } catch (e) { if (active.current) loginError.setValue(e instanceof Error ? e.message : "登录失败") }
    finally { if (active.current) loginBusy.setValue(false) }
  }
  const browserLogin = async (): Promise<void> => {
    if (loginBusy.value || shelfBusy.value) return
    loginBusy.setValue(true); loginError.setValue("")
    try {
      const changed = loadJMAccount().username !== username.value.trim() || loadJMAccount().password !== password.value
      saveJMCredentials(username.value, password.value)
      lastShelfRefresh.current = 0; loggedIn.setValue(false)
      if (changed) { favourites.setValue({ docs: [], page: 1 }); history.setValue({ docs: [], page: 1 }); home.setValue([]) }
      await openJMAccountBrowser()
      await refresh(true)
    } catch (e) { if (active.current) loginError.setValue(e instanceof Error ? e.message : "网页验证失败") }
    finally { if (active.current) loginBusy.setValue(false) }
  }
  const search = async (targetPage = 1, newQuery = true): Promise<void> => {
    if (!active.current) return
    const query = newQuery ? keyword.value.trim() : submittedKeyword.value
    if (query && searchBusy.value && query === submittedKeyword.value) return
    retrySearchPage.current = targetPage
    if (!query) {
      searchGeneration.current += 1; submittedKeyword.setValue(""); results.setValue([]); page.setValue(1); pages.setValue(1)
      searchBusy.setValue(false); searchError.setValue("")
      if (!home.value.length) await loadHome()
      return
    }
    const generation = ++searchGeneration.current
    submittedKeyword.setValue(query)
    searchBusy.setValue(true); searchError.setValue("")
    if (newQuery) { page.setValue(1); pages.setValue(1) }
    // Do not leave results from an older query under a newer query's error message.
    results.setValue([])
    try {
      const result = await props.adapter.getMangaList(auth, { keyword: query || undefined, page: targetPage, sort: sort.value })
      if (!active.current || generation !== searchGeneration.current) return
      results.setValue(result.docs); page.setValue(result.page); pages.setValue(result.pages)
    } catch (e) {
      if (active.current && generation === searchGeneration.current) searchError.setValue(e instanceof Error ? e.message : "搜索失败")
    } finally { if (active.current && generation === searchGeneration.current) searchBusy.setValue(false) }
  }

  useEffect(() => { active.current = true; refresh().catch(() => {}); return () => { active.current = false; searchGeneration.current += 1 } }, [])
  useEffect(() => { if (tab.value === "library") refresh().catch(() => {}) }, [tab.value])
  useEffect(() => { if (tab.value === "search" && !submittedKeyword.value && !home.value.length) loadHome().catch(() => {}) }, [tab.value])
  useEffect(() => { setActiveThemeScheme(appearance.value === "auto" ? null : appearance.value) }, [appearance.value])
  const onKeywordChanged = (v: string): void => {
    keyword.setValue(v)
    if (!v.trim()) {
      searchGeneration.current += 1; submittedKeyword.setValue(""); results.setValue([]); pages.setValue(1); page.setValue(1)
      searchBusy.setValue(false); searchError.setValue("")
      if (!home.value.length) loadHome().catch(() => {})
    }
  }
  const cycleSort = (): void => {
    sort.setValue(sorts[(sorts.indexOf(sort.value) + 1) % sorts.length]); search(1, false).catch(() => {})
  }
  const cycleAppearance = (): void => {
    const modes: AppearanceMode[] = ["auto", "light", "dark"]
    const next = modes[(modes.indexOf(appearance.value) + 1) % modes.length]
    saveAppearanceMode(next); appearance.setValue(next)
  }
  return {
    tab, username, password, loggedIn, loginBusy, loginError, shelfBusy, shelfError,
    favourites, history, keyword, submittedKeyword, sort, results, page, pages,
    searchBusy, searchError, appearance, home, homeBusy, homeError,
    loadHome, refresh, onUpdate, openComic, openMore, login, browserLogin, search,
    retrySearchPage, onKeywordChanged, cycleSort, cycleAppearance,
    accountUsername: () => loadJMAccount().username,
    isActive: () => active.current,
    sortLabel: () => labels[sort.value],
    appearanceLabel: () => appearanceModeLabel(appearance.value, readSystemColorScheme()),
  }
}
export type PersonalController = ReturnType<typeof usePersonalController>
