import { useEffect, useState } from 'react'
import { t } from './i18n/pt-BR'
import styles from './App.module.css'

export function App() {
  const [version, setVersion] = useState<string | null>(null)

  useEffect(() => {
    void window.pomodoro.getAppInfo().then((info) => setVersion(info.version))
  }, [])

  return (
    <main className={styles.screen}>
      <h1 className={styles.brand}>{t.appName}</h1>
      <p className={styles.title}>{t.placeholder.title}</p>
      <p className={styles.subtitle}>{t.placeholder.subtitle}</p>
      {version && (
        <p className={styles.version} data-testid="app-version">
          {t.placeholder.version(version)}
        </p>
      )}
    </main>
  )
}
