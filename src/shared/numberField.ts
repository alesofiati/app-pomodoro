/**
 * Regras do número digitável das Configurações (Stepper). Só ajudam a tela:
 * o limite de verdade continua em `sanitizeSettings`, no principal.
 */

/** Dígitos aceitos no campo. */
export const DRAFT_MAX_DIGITS = 2

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** O que a pessoa digitou, só com dígitos e no máximo 2. */
export function cleanDraft(input: string): string {
  return input.replace(/\D/g, '').slice(0, DRAFT_MAX_DIGITS)
}

/**
 * Valor a salvar ao confirmar. `null` quando vazio ou inválido (não salva).
 * Fora do limite, prende ao limite e marca `clamped`.
 */
export function resolveDraft(
  draft: string,
  min: number,
  max: number,
): { value: number; clamped: boolean } | null {
  if (!/^\d+$/.test(draft)) return null
  const n = Number(draft)
  const value = clamp(n, min, max)
  return { value, clamped: value !== n }
}

/** ↑ / ↓: um a mais ou a menos, partindo do rascunho (ou do salvo, se vazio). */
export function stepDraft(
  draft: string,
  saved: number,
  step: 1 | -1,
  min: number,
  max: number,
): string {
  const base = /^\d+$/.test(draft) ? Number(draft) : saved
  return String(clamp(base + step, min, max))
}
