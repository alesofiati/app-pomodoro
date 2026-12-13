import { useRef, type KeyboardEvent } from 'react'

interface TabsProps<T extends string> {
  /** Nome do grupo para leitores de tela. */
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  /** Prefixo dos ids: a aba `${idPrefix}-tab-<valor>` controla `${idPrefix}-panel`. */
  idPrefix: string
  className?: string
  tabClassName?: string
}

export const tabPanelId = (idPrefix: string) => `${idPrefix}-panel`
export const tabId = (idPrefix: string, value: string) => `${idPrefix}-tab-${value}`

/**
 * Abas no desenho segmentado do canvas. Só a aba ativa entra no Tab; setas,
 * Home e End trocam de aba (padrão WAI-ARIA de seleção automática).
 */
export function Tabs<T extends string>({
  label,
  options,
  value,
  onChange,
  idPrefix,
  className,
  tabClassName,
}: TabsProps<T>) {
  const list = useRef<HTMLDivElement>(null)

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = options.findIndex((o) => o.value === value)
    const last = options.length - 1
    const next =
      e.key === 'ArrowRight'
        ? i === last
          ? 0
          : i + 1
        : e.key === 'ArrowLeft'
          ? i === 0
            ? last
            : i - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null
    if (next === null) return
    e.preventDefault()
    const option = options[next]
    if (!option) return
    onChange(option.value)
    list.current?.querySelector<HTMLElement>(`#${tabId(idPrefix, option.value)}`)?.focus()
  }

  return (
    <div className={className} role="tablist" aria-label={label} ref={list} onKeyDown={onKeyDown}>
      {options.map((o) => (
        <button
          key={o.value}
          id={tabId(idPrefix, o.value)}
          role="tab"
          aria-selected={o.value === value}
          aria-controls={tabPanelId(idPrefix)}
          tabIndex={o.value === value ? 0 : -1}
          className={tabClassName}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
