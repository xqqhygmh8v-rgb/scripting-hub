import { App } from "./app/App"
import { presentRoot, alertStartupError } from "./platform/runtime"

// Thin entry: present the app, report startup failure. Composition and
// scheduling live in app/, rendering in ui/, I/O in services/.
presentRoot(<App />).catch(alertStartupError)
