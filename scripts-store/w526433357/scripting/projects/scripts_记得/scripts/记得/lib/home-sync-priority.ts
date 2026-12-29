/** Only the currently started unit may delay a foreground write. Invalidating a
 * pass never cancels native writes already in flight and never drops their lock. */
export function createHomeSyncPriority() {
  let epoch = 0
  let active: Promise<void> | undefined
  return {
    token: () => epoch,
    invalidate: () => { epoch++ },
    accepts: (token: number) => token === epoch,
    async unit<T>(token: number, work: () => Promise<T>): Promise<{ value: T } | undefined> {
      if (token !== epoch || active) return
      const task = Promise.resolve().then(work)
      const settled = task.then(() => {}, () => {})
      active = settled
      try { return { value: await task } }
      finally { if (active === settled) active = undefined }
    },
    drain: () => active ?? Promise.resolve(),
    inFlight: () => active,
  }
}
