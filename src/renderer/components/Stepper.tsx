import { t } from '@shared/i18n/pt-BR'
import styles from './Stepper.module.css'

interface StepperProps {
  label: string
  value: number
  min: number
  max: number
  format: (n: number) => string
  onChange: (value: number) => void
}

/** Linha com rótulo e botões −/+. */
export function Stepper({ label, value, min, max, format, onChange }: StepperProps) {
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
        <output className={styles.value} aria-live="polite" aria-label={label}>
          {format(value)}
        </output>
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
