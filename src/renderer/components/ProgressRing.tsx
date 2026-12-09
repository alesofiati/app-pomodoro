import type { ReactNode } from 'react'
import styles from './ProgressRing.module.css'

interface ProgressRingProps {
  /** Lado do quadrado, em px. */
  size: number
  strokeWidth: number
  /** Fração que ainda falta, de 0 a 1. O anel esvazia conforme cai. */
  remaining: number
  /** Cor do arco (variável CSS). */
  color: string
  /** Versão pequena do badge: trilho mais claro e sem folga na borda. */
  compact?: boolean
  children?: ReactNode
}

/** Anel que esvazia com o tempo. Usado na janela principal e no badge. */
export function ProgressRing({
  size,
  strokeWidth,
  remaining,
  color,
  compact = false,
  children,
}: ProgressRingProps) {
  const center = size / 2
  // Canvas: r=118 no anel de 260 (traço 10); r=13 no de 32 (traço 4).
  const radius = compact ? center - strokeWidth + 1 : center - strokeWidth - 2
  const circumference = 2 * Math.PI * radius
  const fraction = Math.min(1, Math.max(0, remaining))
  const offset = circumference * (1 - fraction)

  return (
    <div className={styles.ring} style={{ width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} aria-hidden="true" className={styles.svg}>
        <circle
          cx={center}
          cy={center}
          r={radius}
          className={compact ? `${styles.track} ${styles.trackCompact}` : styles.track}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          className={styles.arc}
          strokeWidth={strokeWidth}
          style={{ stroke: color, strokeDasharray: circumference, strokeDashoffset: offset }}
        />
      </svg>
      {children && <div className={styles.content}>{children}</div>}
    </div>
  )
}
