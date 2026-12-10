import { SETTINGS_LIMITS, THEMES } from '@shared/constants'
import { t } from '@shared/i18n/pt-BR'
import type { Settings } from '@shared/settings'
import { ScreenHeader } from '../components/ScreenHeader'
import { Stepper } from '../components/Stepper'
import { Toggle } from '../components/Toggle'
import { useSettings } from '../hooks/useSettings'
import styles from './SubScreen.module.css'

type NumberKey = keyof typeof SETTINGS_LIMITS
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

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const [settings, update] = useSettings()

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
          <div className={styles.group}>
            {TIMES.map(({ key, format }) => (
              <Stepper
                key={key}
                label={t.settings[key]}
                value={settings[key]}
                min={SETTINGS_LIMITS[key].min}
                max={SETTINGS_LIMITS[key].max}
                format={format}
                onChange={(value) => update({ [key]: value })}
              />
            ))}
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
