import { Intent, Navigation, NavigationStack, Script } from "scripting"
import { parseAppLink } from "./api"
import { ComparePage } from "./pages/compare"
import { HomePage } from "./pages/home"

// Share sheet entry: open the comparison directly for a shared App Store link.
async function run() {
  const inputs = [...(Intent.urlsParameter ?? []), ...(Intent.textsParameter ?? [])].map(String)
  const link = inputs.map(parseAppLink).find(Boolean)
  await Navigation.present(
    link ? (
      <NavigationStack>
        <ComparePage appId={link.id} linkRegion={link.region} isRoot />
      </NavigationStack>
    ) : (
      <HomePage initialQuery={inputs[0]} />
    ),
  )
  Script.exit()
}

run()
