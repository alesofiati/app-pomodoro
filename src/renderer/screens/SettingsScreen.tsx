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
import { Toggle } from '../components/Toggle'
import { useSettings } from '../hooks/useSettings'
import styles from './SubScreen.module.css'

type NumberKey = keyof ProfileTimers
type BooleanKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

const TIMES: { key: NumberKey; format: (n: number) => string }[] = [
  { key: 'focusMin', format: t.settings.minutes },
  { key: 'shortBreakMin', format: t.settings.minutes },
  { key: 'longBreakMin', format: t.settings.minutes },
  { key: 'longBreakEvery', format: t.settings.cycles },
]

const TOGGLES: BooleanKey[] = [
  'badgeOnFocusStart',
  'autoStartBreaks',
  'autoStartFocus',
  'sound',
  'alwaysOnTop',
  'closeToTray',
]

interface SettingsScreenProps {
  /** Perfil do timer agora: a aba que abre selecionada. */
  activeProfile: Profile
  onBack: () => void
}

export function SettingsScreen({ activeProfile, onBack }: SettingsScreenProps) {
  const [settings, update] = useSettings()
  const [tab, setTab] = useState<Profile>(activeProfile)
  const timers = settings?.profiles[tab]
  const isDefault =
    timers !== undefined &&
    (Object.keys(PROFILE_DEFAULTS[tab]) as NumberKey[]).every(
      (k) => timers[k] === PROFILE_DEFAULTS[tab][k],
    )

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
          <div
            className={`${styles.segmented} ${styles.segmentedTwo}`}
            role="tablist"
            aria-label={t.settings.profileTabs}
          >
            {PROFILES.map((profile) => (
              <button
                key={profile}
                role="tab"
                aria-selected={tab === profile}
                className={styles.segment}
                onClick={() => setTab(profile)}
              >
                {t.profiles[profile]}
              </button>
            ))}
          </div>
          <div className={styles.group} role="tabpanel" aria-label={t.profiles[tab]}>
            {timers &&
              TIMES.map(({ key, format }) => (
                <Stepper
                  key={key}
                  label={t.settings[key]}
                  value={timers[key]}
                  min={SETTINGS_LIMITS[key].min}
                  max={SETTINGS_LIMITS[key].max}
                  format={format}
                  onChange={(value) => update({ profiles: { [tab]: { [key]: value } } })}
                />
              ))}
          </div>
          <div className={styles.restoreRow}>
            <span className={styles.hint} role="status">
              {isDefault ? t.settings.defaultValues : t.settings.changedValues}
            </span>
            <button
              className={styles.linkButton}
              onClick={() => update({ profiles: { [tab]: PROFILE_DEFAULTS[tab] } })}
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
