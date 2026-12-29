import type { ScrollPhase } from "scripting"

// One app scroll view, one serial renderer. Neither scroll positions nor
// progress through the gesture are published as component state.
type Job = {
  draw?: () => Promise<UIImage>
  publish?: (image: UIImage | null) => void
  result?: UIImage | null
}
const thumbs = new Set<Job>()
const previews = new Set<Job>()
let scheduled: number | undefined
let busy = false
let moving = false

function schedule() {
  if (busy || moving || scheduled !== undefined || !(thumbs.size || previews.size)) return
  scheduled = setTimeout(run, 0)
}

// Effect cleanup callbacks may outlive a completed job. Clear its references
// as soon as the queue no longer owns it so old native bitmaps/closures are
// not held by those callbacks until the next selection or dismissal.
function release(job: Job) {
  job.draw = undefined
  job.publish = undefined
  job.result = undefined
}

function cancelJob(queue: Set<Job>, job: Job) {
  if (queue.delete(job)) release(job)
}

async function run() {
  scheduled = undefined
  if (moving || busy) return
  const queue = thumbs.size ? thumbs : previews
  const job = queue.values().next().value
  if (!job) return
  busy = true
  try {
    if (job.result === undefined) {
      const draw = job.draw
      job.draw = undefined
      let result: UIImage | null = null
      try {
        result = draw ? await draw() : null
      } catch { /* the caller owns the fallback view */ }
      // Cancellation while native drawing is in flight releases the completed
      // bitmap instead of retaining/publishing it through an obsolete job.
      if (!queue.has(job)) return
      job.result = result
    }
    // A swipe may start, or the user may change designs, during an async draw.
    // Hold the result until idle. A cancelled job can never update its old view.
    if (!moving && queue.delete(job)) {
      const publish = job.publish
      const result = job.result ?? null
      release(job)
      publish?.(result)
    }
  } finally {
    busy = false
    schedule()
  }
}

export function renderWhenIdle(priority: "thumbnail" | "preview", draw: NonNullable<Job["draw"]>, publish: NonNullable<Job["publish"]>) {
  const queue = priority === "thumbnail" ? thumbs : previews
  const job: Job = {draw,publish}
  queue.add(job)
  schedule()
  return () => { cancelJob(queue, job) }
}

// A completed preview can be swapped immediately except during scrolling.
export function whenIdle(publish: () => void) {
  if (!moving) {
    publish()
    return () => {}
  }
  const job: Job = {result:null, publish}
  previews.add(job)
  return () => { cancelJob(previews, job) }
}

function phaseChanged(_previous: ScrollPhase, phase: ScrollPhase) {
  moving = phase !== "idle"
  if (!moving) schedule()
}

// No visibility callbacks and no per-frame JS work. iOS 17 still uses the
// same fixed images and serial renderer without the optional pause signal.
export const scrollPhaseChanged = typeof Device !== "undefined" &&
  (Device.isiPhone || Device.isiPad) && parseInt(Device.systemVersion,10)>=18
  ? phaseChanged : undefined
