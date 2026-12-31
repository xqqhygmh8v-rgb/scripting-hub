import { NavigationStack } from "scripting"
import { useAccountListController } from "./app/use-account-list-controller"
import { usePersonalController } from "./app/use-personal-controller"
import { AccountListView } from "./ui/AccountListView"
import { PersonalAppView } from "./ui/PersonalAppView"
import type { AccountListKind, AccountPage } from "./jm-account-parser"
import type { ComicSourceAdapter, OnlineComic } from "./types"

// Legacy path kept for compatibility (app containers): scheduling lives in
// app/use-*-controller, rendering in ui/*View, rows in ui/ComicRows.
export { JMComicRows } from "./ui/ComicRows"

export function JMAccountListPage(props: { kind: AccountListKind; initial: AccountPage; onOpen: (comic: OnlineComic) => void }) {
  return AccountListView(useAccountListController(props))
}

export function JMPersonalApp(props: { adapter: ComicSourceAdapter; onOpen: (comic: OnlineComic, onUpdate: () => void) => Promise<void> }) {
  const controller = usePersonalController({
    ...props,
    renderAccountListPage: (kind, initial, onOpen) =>
      <NavigationStack><JMAccountListPage kind={kind} initial={initial} onOpen={onOpen} /></NavigationStack>,
  })
  return PersonalAppView(controller)
}
