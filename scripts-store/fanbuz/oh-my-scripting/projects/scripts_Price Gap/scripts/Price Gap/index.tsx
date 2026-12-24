import { Navigation, NavigationStack, Script } from "scripting"
import { ComparePage } from "./pages/compare"
import { HomePage } from "./pages/home"

async function run() {
  // Set when a widget is tapped.
  const { app, item } = Script.queryParameters
  await Navigation.present(
    app ? (
      <NavigationStack>
        <ComparePage appId={app} itemId={item} isRoot />
      </NavigationStack>
    ) : (
      <HomePage />
    ),
  )
  Script.exit()
}

run()
