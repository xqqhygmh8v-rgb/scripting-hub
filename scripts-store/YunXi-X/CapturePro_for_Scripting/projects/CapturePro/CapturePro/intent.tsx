import { Intent } from "scripting"
import { run } from "./capture"

// Let the main app open each supplied image in turn.
run(Intent.imagePathsParameter)
