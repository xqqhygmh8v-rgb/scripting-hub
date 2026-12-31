// UI composition only: picks which page to show from app state.
// The filter home is the legacy filter.tsx module (classified as UI).

import { NavigationStack } from "scripting"
import type { LatestExport, Page } from "../domain/types"
import { FilterHome } from "../filter"
import { ExportHomePage } from "./pages/ExportHomePage"
import type { ExportHomePageProps } from "./pages/ExportHomePage"
import { SettingsPage } from "./pages/SettingsPage"
import type { SettingsPageProps } from "./pages/SettingsPage"

export type RootViewProps = {
  page: Page
  latest: LatestExport | null
  onExport: () => void
  home: ExportHomePageProps
  settings: SettingsPageProps
}

export function RootView(props: RootViewProps) {
  if (props.page === "filter") {
    return <NavigationStack>
      <FilterHome latest={props.latest} onExport={props.onExport} />
    </NavigationStack>
  }
  if (props.page === "home") {
    return <NavigationStack>
      <ExportHomePage {...props.home} />
    </NavigationStack>
  }
  return <NavigationStack>
    <SettingsPage {...props.settings} />
  </NavigationStack>
}
