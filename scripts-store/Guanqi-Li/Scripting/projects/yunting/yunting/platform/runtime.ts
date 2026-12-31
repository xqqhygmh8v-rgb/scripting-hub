import { Script } from "scripting"

/**
 * Identity of the current Scripting runtime surface (Home tab / script-run /
 * widget intent). Used to tell cross-runtime playback leases apart.
 */
export function runtimeOwnerId(): string {
  try {
    const env = (Script as { env?: string }).env
    if (typeof env === "string" && env.length > 0) return env
  } catch {
    // fall through
  }
  return "main"
}
