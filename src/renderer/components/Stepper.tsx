import { useRef, useState, type KeyboardEvent } from 'react'
import { DRAFT_MAX_DIGITS, cleanDraft, resolveDraft, stepDraft } from '@shared/numberField'
import { t } from '@shared/i18n/pt-BR'
import styles from './Stepper.module.css'

interface StepperProps {
  label: string
  /** Unidade mostrada ao lado do número, fora do campo ("min", "ciclos"). */
  unit: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  /** Avisa quando o campo começa (true) ou termina (false) de ser editado. */
  onEditingChange?: (editing: boolean) => void
  /** Avisa que o valor digitado foi preso ao limite. */
  onClamped?: (value: number) => void
}

/**
 * Linha com rótulo, botões −/+ e o número digitável.
 * O rascunho só existe enquanto o campo está em edição; o valor salvo vem de fora.
 */
export function Stepper({
  label,
  unit,
  value,
  min,
  max,
  onChange,
  onEditingChange,
  onClamped,
}: StepperProps) {
  const [draft, setDraft] = useState<string | null>(null)
  // Esc: o blur que vem depois não confirma.
  const cancelled = useRef(false)
  // Clique: o mouseup logo após o foco não desfaz a seleção.
  const justFocused = useRef(false)

  const endEdit = () => {
    setDraft(null)
    onEditingChange?.(false)
  }

  const commit = (text: string) => {
    const result = resolveDraft(text, min, max)
    endEdit()
    if (!result) return
    if (result.value !== value) onChange(result.value)
    if (result.clamped) onClamped?.(result.value)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur()
    } else if (e.key === 'Escape') {
      // Não deixa o Esc chegar à tela (ele volta ao timer).
      e.stopPropagation()
      cancelled.current = true
      e.currentTarget.blur()
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      setDraft(stepDraft(draft ?? '', value, e.key === 'ArrowUp' ? 1 : -1, min, max))
    }
  }

  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <div className={styles.controls}>
        <button
          className={styles.button}
          aria-label={t.settings.decrease(label)}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          −
        </button>
        <label className={styles.field}>
          <input
            className={styles.input}
            type="text"
            inputMode="numeric"
            maxLength={DRAFT_MAX_DIGITS}
            aria-label={t.settings.fieldLabel(label, unit, min, max)}
            value={draft ?? String(value)}
            onFocus={(e) => {
              cancelled.current = false
              justFocused.current = true
              setDraft(String(value))
              e.currentTarget.select()
              onEditingChange?.(true)
            }}
            onMouseUp={(e) => {
              if (justFocused.current) e.preventDefault()
              justFocused.current = false
            }}
            onChange={(e) => setDraft(cleanDraft(e.currentTarget.value))}
            onKeyDown={onKeyDown}
            onBlur={(e) => {
              justFocused.current = false
              if (cancelled.current) {
                cancelled.current = false
                endEdit()
              } else {
                commit(e.currentTarget.value)
              }
            }}
          />
          <span className={styles.unit} aria-hidden="true">
            {unit}
          </span>
        </label>
        <button
          className={styles.button}
          aria-label={t.settings.increase(label)}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          +
        </button>
      </div>
    </div>
  )
}
