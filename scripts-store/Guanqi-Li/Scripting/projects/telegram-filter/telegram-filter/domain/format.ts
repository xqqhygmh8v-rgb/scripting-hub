// Pure formatting rules. No I/O, no UI, no runtime access.

/** 1234567 -> "12•••67" */
export function maskApiId(id: number): string {
  const text = String(id)
  return text.length > 4 ? `${text.slice(0, 2)}•••${text.slice(-2)}` : text
}
