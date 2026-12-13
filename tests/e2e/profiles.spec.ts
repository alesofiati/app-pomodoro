import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test } from '@playwright/test'
import { launchApp, seedSettings, tempUserData } from './helpers'

const btn = (name: string) => ({ name, exact: true })

test('perfil escolhido no começo do ciclo vai para a sessão e é lembrado', async () => {
  const data = tempUserData()
  await seedSettings(data.dir, { badgeOnFocusStart: false })
  let { app, win } = await launchApp(data.dir)
  try {
    const clock = win.getByTestId('clock')
    await expect(clock).toHaveText('25:00')
    await win.getByRole('button', btn('Perfil do ciclo: Estudo')).click()
    await win.getByRole('menuitemradio', { name: /^Trabalho/ }).click()
    await expect(clock).toHaveText('50:00')
    await expect(win.getByText('Trabalho · ciclo 1 de 3')).toBeVisible()

    // Iniciado o ciclo, o perfil fica travado.
    await win.getByRole('button', btn('Iniciar')).click()
    await expect(win.getByRole('button', btn('Perfil do ciclo: Trabalho'))).toHaveCount(0)
    await expect(win.getByRole('img', btn('Perfil fixo'))).toBeVisible()
    await win.getByRole('button', btn('Pular etapa')).click()
    await expect(clock).toHaveText('10:00')
  } finally {
    await app.close()
  }

  const db = new Database(join(data.dir, 'pomodoro.db'), { readonly: true })
  expect(db.prepare('SELECT profile FROM sessions').pluck().all()).toEqual(['work'])
  db.close()

  // Ao reabrir, o último perfil usado é o sugerido.
  ;({ app, win } = await launchApp(data.dir))
  try {
    await expect(win.getByRole('button', btn('Perfil do ciclo: Trabalho'))).toBeVisible()
    await expect(win.getByTestId('clock')).toHaveText('50:00')
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('trocar o tempo de um perfil não mexe no outro', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    // Abre na aba do perfil ativo.
    await expect(win.getByRole('tab', btn('Estudo'))).toHaveAttribute('aria-selected', 'true')

    await win.getByRole('tab', btn('Trabalho')).click()
    await expect(win.getByLabel('Foco', { exact: true })).toHaveText('50 min')
    await win.getByRole('button', btn('Aumentar foco')).click()
    await expect(win.getByLabel('Foco', { exact: true })).toHaveText('51 min')
    await expect(win.getByText('Valores alterados')).toBeVisible()

    await win.getByRole('tab', btn('Estudo')).click()
    await expect(win.getByLabel('Foco', { exact: true })).toHaveText('25 min')
    await expect(win.getByText('Valores padrão do perfil')).toBeVisible()

    await win.getByRole('tab', btn('Trabalho')).click()
    await win.getByRole('button', btn('Restaurar padrão')).click()
    await expect(win.getByLabel('Foco', { exact: true })).toHaveText('50 min')
    await expect(win.getByText('Valores padrão do perfil')).toBeVisible()
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('estatísticas filtram por perfil e Todos é a soma', async () => {
  const data = tempUserData()
  const first = await launchApp(data.dir)
  await first.app.close()

  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const db = new Database(join(data.dir, 'pomodoro.db'))
  const insert = db.prepare(
    `INSERT INTO sessions (mode, profile, planned_sec, actual_sec, status, started_at, ended_at, local_date)
     VALUES ('focus', ?, 1500, 1500, ?, '2026-01-01T00:00:00Z', '2026-01-01T00:25:00Z', ?)`,
  )
  insert.run('study', 'completed', today)
  insert.run('study', 'completed', today)
  insert.run('work', 'completed', today)
  insert.run('work', 'completed', today)
  insert.run('work', 'completed', today)
  insert.run('work', 'skipped', today)
  db.close()

  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Estatísticas')).click()
    const count = win.getByTestId('stats-today')
    const week = win.getByTestId('stats-week')
    await expect(win.getByRole('tab', btn('Todos'))).toHaveAttribute('aria-selected', 'true')
    await expect(count).toHaveText('5')
    await expect(week).toHaveText('5 pomodoros')

    await win.getByRole('tab', btn('Estudo')).click()
    await expect(count).toHaveText('2')
    await expect(week).toHaveText('2 pomodoros')
    await expect(win.getByText('Hoje · Estudo')).toBeVisible()

    await win.getByRole('tab', btn('Trabalho')).click()
    await expect(count).toHaveText('3')
    await expect(week).toHaveText('3 pomodoros')
    await expect(win.getByText('Hoje · Trabalho')).toBeVisible()
  } finally {
    await app.close()
    data.cleanup()
  }
})
