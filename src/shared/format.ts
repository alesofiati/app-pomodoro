/** 1500 → "25:00". */
export function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec))
  const mm = String(Math.floor(sec / 60)).padStart(2, '0')
  const ss = String(sec % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

/** 4500 → "1h15". */
export function formatFocusTime(totalSec: number): string {
  const minutes = Math.max(0, Math.floor(totalSec / 60))
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`
}

/** Data local no formato AAAA-MM-DD. */
export function localDate(epochMs: number): string {
  const d = new Date(epochMs)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}
