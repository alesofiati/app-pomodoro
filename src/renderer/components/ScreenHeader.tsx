import { useEffect } from 'react'
import { t } from '@shared/i18n/pt-BR'
import { BackIcon } from './icons'
import styles from './ScreenHeader.module.css'

/** Cabeçalho das telas secundárias: voltar + título. Esc também volta. */
export function ScreenHeader({ title, onBack }: { title: string; onBack: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack])

  return (
    <header className={styles.header}>
      <button
        className={styles.back}
        aria-label={t.nav.back}
        data-tip={t.nav.back}
        data-tip-align="start"
        onClick={onBack}
      >
        <BackIcon />
      </button>
      <h1 className={styles.title}>{title}</h1>
    </header>
  )
}
