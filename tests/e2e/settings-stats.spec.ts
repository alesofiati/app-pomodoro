import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test } from '@playwright/test'
import { launchApp, tempUserData } from './helpers'

const btn = (name: string) => ({ name, exact: true })

test('configurações são salvas na hora, aplicadas ao timer e mantidas ao reabrir', async () => {
  const data = tempUserData()
  let { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    await expect(win.getByRole('heading', { name: 'Configurações' })).toBeVisible()

    await win.getByRole('button', btn('Aumentar foco')).click()
    await win.getByRole('button', btn('Aumentar foco')).click()
    await expect(win.getByLabel('Foco', { exact: true })).toHaveText('27 min')

    await win.getByRole('switch', { name: 'Tocar som ao terminar' }).uncheck()
    await win.getByRole('switch', { name: 'Manter janela sempre no topo' }).check()
    await expect
      .poll(() =>
        app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isAlwaysOnTop()),
      )
      .toBe(true)

    await win.keyboard.press('Escape')
    // A etapa ainda não tinha rodado: já mostra o novo tempo.
    await expect(win.getByTestId('clock')).toHaveText('27:00')
  } finally {
    await app.close()
  }

  ;({ app, win } = await launchApp(data.dir))
  try {
    await expect(win.getByTestId('clock')).toHaveText('27:00')
    await win.getByRole('button', btn('Configurações')).click()
    await expect(win.getByRole('switch', { name: 'Tocar som ao terminar' })).not.toBeChecked()
    await expect(win.getByRole('switch', { name: 'Manter janela sempre no topo' })).toBeChecked()
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('etapa em andamento mantém o tempo quando o foco muda', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Iniciar')).click()
    await win.getByRole('button', btn('Configurações')).click()
    await win.getByRole('button', btn('Diminuir foco')).click()
    await win.getByRole('button', btn('Voltar')).click()
    await expect(win.getByTestId('clock')).toHaveText(/^24:\d\d$/)
    await win.getByRole('button', btn('Reiniciar')).click()
    await expect(win.getByTestId('clock')).toHaveText('24:00')
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('limites: foco não passa de 90 nem fica abaixo de 1', async () => {
  const data = tempUserData()
  const first = await launchApp(data.dir)
  await first.app.close()
  const db = new Database(join(data.dir, 'pomodoro.db'))
  db.prepare(`INSERT INTO settings (key, value) VALUES ('focusMin', '90')`).run()
  db.close()

  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    await expect(win.getByRole('button', btn('Aumentar foco'))).toBeDisabled()
    // Mesmo pela ponte, o principal recusa valores fora do limite.
    const saved = await win.evaluate(() => window.pomodoro!.settings.set({ focusMin: 500 }))
    expect(saved.focusMin).toBe(90)
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('estatísticas batem com a tabela sessions', async () => {
  const data = tempUserData()
  const first = await launchApp(data.dir)
  await first.app.close()

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const day = (offset: number) => {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    return fmt(d)
  }
  const db = new Database(join(data.dir, 'pomodoro.db'))
  const insert = db.prepare(
    `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date)
     VALUES (?, 1500, ?, ?, '2026-01-01T00:00:00Z', '2026-01-01T00:25:00Z', ?)`,
  )
  insert.run('focus', 1500, 'completed', day(0))
  insert.run('focus', 1500, 'completed', day(0))
  insert.run('focus', 1500, 'skipped', day(0))
  insert.run('focus', 1500, 'completed', day(-1))
  insert.run('focus', 1500, 'completed', day(-2))
  insert.run('short', 300, 'completed', day(-3))
  const weekTotal = db
    .prepare(
      `SELECT COUNT(*) FROM sessions WHERE mode = 'focus' AND status = 'completed'
       AND local_date BETWEEN ? AND ?`,
    )
    .pluck()
    .get(
      (() => {
        const d = new Date()
        d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
        return fmt(d)
      })(),
      day(0),
    ) as number
  db.close()

  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Estatísticas')).click()
    await expect(win.getByTestId('stats-today')).toHaveText('2')
    await expect(win.getByText('0h50')).toBeVisible()
    await expect(win.getByTestId('stats-streak')).toHaveText('3 dias')
    await expect(win.getByTestId('stats-week')).toHaveText(
      `${weekTotal} ${weekTotal === 1 ? 'pomodoro' : 'pomodoros'}`,
    )
    await expect(win.getByTestId('stats-bar')).toHaveCount(7)
  } finally {
    await app.close()
    data.cleanup()
  }
})
