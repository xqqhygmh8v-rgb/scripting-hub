import { NavigationStack, useRef } from "scripting"
import { useEntryVisibility, useVisibleResume } from "./checks"
import type { EntryVisibility } from "./checks"
import { useHub } from "./hub"
import type { Startup } from "./hub"
import { HubLaunch } from "./pages/components"
import { DiscoverPage } from "./pages/discover"
export { shouldAutoRefresh } from "./checks"

export function HomeHub() {
  const reselect = useRef<(() => void) | undefined>(undefined)
  const entry = useEntryVisibility(reselect)
  return <HubLaunch content={(startup) => <ReadyHome startup={startup} entry={entry} reselect={reselect} />} />
}

function ReadyHome({ startup, entry, reselect }: {
  startup: Startup
  entry: EntryVisibility
  reselect: { current: (() => void) | undefined }
}) {
  const app = useHub({ startup })
  useVisibleResume(app, entry)

  return <NavigationStack>
    <DiscoverPage app={app} home={{
      reselect,
      onOpenInstalled() {
        void app.syncFromStorageAsync().then(() => app.scan()).then(app.verify)
      },
    }} />
  </NavigationStack>
}
