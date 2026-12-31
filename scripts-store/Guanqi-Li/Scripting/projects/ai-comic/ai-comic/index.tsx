// Entry point only: present the app, report a fatal open failure, exit.
// Feature code lives in app/ (调度), ui/, services/, domain/, platform/,
// plus classified legacy modules at the root.

import { Dialog, Navigation, Script } from "scripting"
import { App } from "./app/App"

async function main() {
  try {
    await Navigation.present({
      element: <App />,
      modalPresentationStyle: "fullScreen",
    })
  } catch (error) {
    await Dialog.alert({ title: "启动失败", message: error instanceof Error ? error.message : String(error) })
  } finally {
    Script.exit()
  }
}
main()
