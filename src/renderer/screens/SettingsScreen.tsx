import { useState } from 'react'
import {
  PROFILE_DEFAULTS,
  PROFILES,
  SETTINGS_LIMITS,
  THEMES,
  type Profile,
  type ProfileTimers,
} from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import type { Settings } from '@shared/settings'
import { ScreenHeader } from '../components/ScreenHeader'
import { Stepper } from '../components/Stepper'
import { Tabs, tabId, tabPanelId } from '../components/Tabs'
import { Toggle } from '../components/Toggle'
import { useSettings } from '../hooks/useSettings'
import styles from './SubScreen.module.css'

type NumberKey = keyof ProfileTimers
type BooleanKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

const TIMES: { key: NumberKey; unit: string }[] = [
  { key: 'focusMin', unit: t.settings.units.min },
  { key: 'shortBreakMin', unit: t.settings.units.min },
  { key: 'longBreakMin', unit: t.settings.units.min },
  { key: 'longBreakEvery', unit: t.settings.units.cycles },
]

/** Dica abaixo dos tempos: limites durante a edição, ou aviso de valor ajustado. */
type TimesHint = { kind: 'editing'; key: NumberKey } | { kind: 'clamped'; text: string } | null

const TOGGLES: BooleanKey[] = [
  'badgeOnFocusStart',
  'autoStartBreaks',
  'autoStartFocus',
  'sound',
  'alwaysOnTop',
  'closeToTray',
]

const TABS_ID = 'settings-profile'

interface SettingsScreenProps {
  /** Perfil do timer agora: a aba que abre selecionada. */
  activeProfile: Profile
  onBack: () => void
}

export function SettingsScreen({ activeProfile, onBack }: SettingsScreenProps) {
  const [settings, update] = useSettings()
  const [tab, setTab] = useState<Profile>(activeProfile)
  const [hint, setHint] = useState<TimesHint>(null)
  const timers = settings?.profiles[tab]
  const isDefault =
    timers !== undefined &&
    (Object.keys(PROFILE_DEFAULTS[tab]) as NumberKey[]).every(
      (k) => timers[k] === PROFILE_DEFAULTS[tab][k],
    )

  let hintText: string = isDefault ? t.settings.defaultValues : t.settings.changedValues
  if (hint?.kind === 'editing') {
    const { min, max } = SETTINGS_LIMITS[hint.key]
    const unit = TIMES.find((x) => x.key === hint.key)?.unit ?? ''
    hintText = t.settings.editingHint(min, max, unit)
  } else if (hint?.kind === 'clamped') {
    hintText = hint.text
  }

  return (
    <main className={styles.screen}>
      <ScreenHeader title={t.settings.title} onBack={onBack} />
      {settings && (
        <div className={styles.scroll}>
          <h2 className={styles.section}>{t.settings.appearanceSection}</h2>
          <div className={styles.segmented} role="radiogroup" aria-label={t.settings.theme}>
            {THEMES.map((theme) => (
              <button
                key={theme}
                role="radio"
                aria-checked={settings.theme === theme}
                className={styles.segment}
                onClick={() => update({ theme })}
              >
                {t.settings.themes[theme]}
              </button>
            ))}
          </div>

          <h2 className={`${styles.section} ${styles.sectionSpaced}`}>{t.settings.timesSection}</h2>
          <Tabs
            label={t.settings.profileTabs}
            options={PROFILES.map((p) => ({ value: p, label: t.profiles[p] }))}
            value={tab}
            onChange={(p) => {
              setTab(p)
              setHint(null)
            }}
            idPrefix={TABS_ID}
            className={`${styles.segmented} ${styles.segmentedTwo}`}
            tabClassName={styles.segment}
          />
          <div
            id={tabPanelId(TABS_ID)}
            className={styles.group}
            role="tabpanel"
            aria-labelledby={tabId(TABS_ID, tab)}
          >
            {timers &&
              TIMES.map(({ key, unit }) => (
                <Stepper
                  key={key}
                  label={t.settings[key]}
                  unit={unit}
                  value={timers[key]}
                  min={SETTINGS_LIMITS[key].min}
                  max={SETTINGS_LIMITS[key].max}
                  onChange={(value) => {
                    setHint((h) => (h?.kind === 'editing' ? h : null))
                    update({ profiles: { [tab]: { [key]: value } } })
                  }}
                  onEditingChange={(editing) =>
                    setHint((h) =>
                      editing ? { kind: 'editing', key } : h?.kind === 'editing' ? null : h,
                    )
                  }
                  onClamped={(value) =>
                    setHint({ kind: 'clamped', text: t.settings.clampedHint(value, unit) })
                  }
                />
              ))}
          </div>
          <div className={styles.restoreRow}>
            <span
              className={`${styles.hint} ${hint?.kind === 'clamped' ? styles.hintWarning : ''}`}
              role="status"
              data-testid="times-hint"
            >
              {hintText}
            </span>
            <button
              className={styles.linkButton}
              onClick={() => {
                setHint(null)
                update({ profiles: { [tab]: PROFILE_DEFAULTS[tab] } })
              }}
            >
              {t.settings.restoreDefaults}
            </button>
          </div>

          <h2 className={`${styles.section} ${styles.sectionSpaced}`}>
            {t.settings.behaviorSection}
          </h2>
          <div className={styles.group}>
            {TOGGLES.map((key) => (
              <Toggle
                key={key}
                label={t.settings[key]}
                checked={settings[key]}
                onChange={(checked) => update({ [key]: checked })}
              />
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
