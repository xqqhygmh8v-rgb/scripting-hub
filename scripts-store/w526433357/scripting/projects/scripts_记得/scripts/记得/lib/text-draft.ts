export interface TextDraft { value: string; baseline: string }
export function createTextDraft(value: string): TextDraft { return { value, baseline: value } }
export function draftIsDirty(draft: TextDraft): boolean { return draft.value !== draft.baseline }
/** Refresh saved data without replacing local edits. Mutable holder supports lifecycle callbacks. */
export function refreshTextDraft(draft: TextDraft, saved: string): string {
  const dirty = draftIsDirty(draft)
  draft.baseline = saved
  if (!dirty) draft.value = saved
  return draft.value
}
export function editTextDraft(draft: TextDraft, value: string): string { draft.value = value; return value }
/** Acknowledge the actual committed text, not a later async UI snapshot. */
export function commitTextDraft(draft: TextDraft, saved: string): string {
  draft.baseline = saved
  draft.value = saved
  return saved
}
