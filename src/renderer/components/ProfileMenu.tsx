import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { PROFILES, type Profile, type ProfileTimers } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import { CheckIcon, ChevronDownIcon, LockIcon } from './icons'
import styles from './ProfileMenu.module.css'

interface ProfileMenuProps {
  profile: Profile
  /** Começo do ciclo: dá para escolher. Senão, o perfil aparece com cadeado. */
  canPick: boolean
  /** Tempos de cada perfil, para o resumo no menu. Null até as configurações chegarem. */
  timers: Record<Profile, ProfileTimers> | null
  onPick: (profile: Profile) => void
  onEditTimes: () => void
}

/** Perfil do ciclo no cabeçalho do timer (canvas "Timer"). Quem decide a troca é o principal. */
export function ProfileMenu({ profile, canPick, timers, onPick, onEditTimes }: ProfileMenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const isOpen = open && canPick
  /** O foco do teclado estava aqui dentro (menu, botão ou cadeado). */
  const focusInside = useRef(false)

  // Quando o ciclo começa ou a escolha volta, o menu fecha e não reabre sozinho.
  const [lastCanPick, setLastCanPick] = useState(canPick)
  if (lastCanPick !== canPick) {
    setLastCanPick(canPick)
    setOpen(false)
  }

  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      focusInside.current = root.current?.contains(e.target as Node) ?? false
    }
    document.addEventListener('focusin', onFocusIn)
    return () => document.removeEventListener('focusin', onFocusIn)
  }, [])

  // O ciclo começou por fora (Espaço, bandeja, badge) com o foco aqui: o elemento
  // focado sumiu; o foco vai para o que ficou no lugar, em vez de cair no vazio.
  useEffect(() => {
    const lost = !document.activeElement || document.activeElement === document.body
    if (focusInside.current && lost) {
      root.current?.querySelector<HTMLElement>('button, [tabindex="0"]')?.focus()
    }
  }, [canPick])

  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    // Foco no item marcado, para o teclado seguir dali.
    root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [isOpen])

  const label = t.profiles[profile]

  if (!canPick) {
    return (
      <div className={styles.root} ref={root}>
        <span
          className={styles.locked}
          tabIndex={0}
          data-tip={t.profileMenu.locked}
          data-tip-align="start"
        >
          <span>{label}</span>
          <span className={styles.muted} role="img" aria-label={t.profileMenu.lockedIcon}>
            <LockIcon />
          </span>
        </span>
      </div>
    )
  }

  const close = () => {
    setOpen(false)
    button.current?.focus()
  }

  // Com o menu aberto, as teclas ficam nele: Espaço não inicia o timer, Esc só fecha.
  const onMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = [...(root.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
      const i = items.indexOf(document.activeElement as HTMLElement)
      const next = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
      items[next]?.focus()
    }
  }

  return (
    <div className={styles.root} ref={root}>
      <button
        ref={button}
        className={styles.trigger}
        aria-label={t.profileMenu.button(label)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        data-tip={isOpen ? undefined : t.profileMenu.tip}
        data-tip-align="start"
        onClick={() => setOpen((v) => !v)}
      >
        <span>{label}</span>
        <span className={styles.muted}>
          <ChevronDownIcon />
        </span>
      </button>
      {isOpen && (
        <div
          className={styles.menu}
          role="menu"
          aria-label={t.profileMenu.menu}
          onKeyDown={onMenuKeyDown}
          onBlur={(e) => {
            // Tab para fora do menu (o foco foi para outro lugar da tela): fecha.
            if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false)
          }}
        >
          <span className={styles.title} aria-hidden="true">
            {t.profileMenu.title}
          </span>
          {PROFILES.map((p) => {
            const tm = timers?.[p]
            return (
              <button
                key={p}
                role="menuitemradio"
                aria-checked={p === profile}
                className={styles.item}
                onClick={() => {
                  onPick(p)
                  close()
                }}
              >
                <span className={styles.itemText}>
                  <span className={styles.itemLabel}>{t.profiles[p]}</span>
                  {tm && (
                    <span className={styles.itemSummary}>
                      {t.profileMenu.summary(tm.focusMin, tm.shortBreakMin, tm.longBreakMin)}
                    </span>
                  )}
                </span>
                {p === profile && (
                  <span className={styles.check}>
                    <CheckIcon />
                  </span>
                )}
              </button>
            )
          })}
          <button role="menuitem" className={styles.edit} onClick={onEditTimes}>
            {t.profileMenu.edit}
          </button>
        </div>
      )}
    </div>
  )
}
