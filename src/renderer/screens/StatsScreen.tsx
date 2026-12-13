import { useState } from 'react'
import { PROFILES } from '@shared/constants'
import { formatFocusTime } from '@shared/format'
import { t } from '@shared/i18n/pt-BR'
import type { StatsFilter, StatsSummary } from '@shared/ipc'
import { ScreenHeader } from '../components/ScreenHeader'
import { Tabs, tabId, tabPanelId } from '../components/Tabs'
import { useStats } from '../hooks/useStats'
import sub from './SubScreen.module.css'
import styles from './StatsScreen.module.css'

const FILTERS: StatsFilter[] = ['all', ...PROFILES]
const TABS_ID = 'stats-filter'

export function StatsScreen({ onBack }: { onBack: () => void }) {
  // Só o estado da tela: abre em Todos, não fica salvo.
  const [filter, setFilter] = useState<StatsFilter>('all')
  const stats = useStats(filter)

  return (
    <main className={sub.screen}>
      <ScreenHeader title={t.stats.title} onBack={onBack} />
      <Tabs
        label={t.stats.filterLabel}
        options={FILTERS.map((f) => ({ value: f, label: t.stats.filters[f] }))}
        value={filter}
        onChange={setFilter}
        idPrefix={TABS_ID}
        className={`${sub.segmented} ${styles.filters}`}
        tabClassName={sub.segment}
      />
      <div
        id={tabPanelId(TABS_ID)}
        className={styles.panel}
        role="tabpanel"
        aria-labelledby={tabId(TABS_ID, filter)}
      >
        {stats && (
          <>
            <section className={`${styles.card} ${styles.todayCard}`}>
              <div className={styles.todayMain}>
                <span className={styles.eyebrow}>
                  {/* Título dos números na tela, não do filtro recém-clicado. */}
                  {stats.filter === 'all'
                    ? t.stats.today
                    : t.stats.todayOf(t.profiles[stats.filter])}
                </span>
                <span className={styles.todayCount} data-testid="stats-today">
                  {stats.today.pomodoros}
                </span>
                <span className={styles.todayCaption}>
                  {t.stats.completed(stats.today.pomodoros)}
                </span>
              </div>
              <div className={styles.todayFocus}>
                <span className={styles.focusTime}>{formatFocusTime(stats.today.focusSec)}</span>
                <span className={styles.label}>{t.stats.ofFocus}</span>
              </div>
            </section>

            <div className={styles.pair}>
              <section className={`${styles.card} ${styles.small}`}>
                <span className={styles.label}>{t.stats.streak}</span>
                <span className={styles.smallValue} data-testid="stats-streak">
                  {t.stats.days(stats.streakDays)}
                </span>
              </section>
              <section className={`${styles.card} ${styles.small}`}>
                <span className={styles.label}>{t.stats.thisWeek}</span>
                <span className={styles.smallValue} data-testid="stats-week">
                  {t.stats.pomodoros(stats.week.total)}
                </span>
              </section>
            </div>

            <WeekChart week={stats.week} />
          </>
        )}
      </div>
    </main>
  )
}

function WeekChart({ week }: { week: StatsSummary['week'] }) {
  const max = Math.max(1, ...week.days.map((d) => d.pomodoros))
  const parts = week.days.map((d, i) => t.stats.bar(t.stats.weekdays[i] ?? '', d.pomodoros))

  return (
    <section className={`${styles.card} ${styles.chartCard}`}>
      <h2 className={styles.chartTitle}>{t.stats.perDay}</h2>
      <div className={styles.bars} role="img" aria-label={t.stats.chartLabel(parts)}>
        {week.days.map((day, i) => {
          const isToday = i === week.todayIndex
          const empty = day.pomodoros === 0
          return (
            <div
              key={day.date}
              title={parts[i]}
              data-testid="stats-bar"
              className={`${styles.bar} ${empty ? styles.barEmpty : ''} ${isToday && !empty ? styles.barToday : ''}`}
              style={empty ? undefined : { height: `${(day.pomodoros / max) * 100}%` }}
            />
          )
        })}
      </div>
      <div className={styles.weekdays} aria-hidden="true">
        {t.stats.weekdays.map((label, i) => (
          <span key={label} className={i === week.todayIndex ? styles.weekdayToday : undefined}>
            {label}
          </span>
        ))}
      </div>
    </section>
  )
}
