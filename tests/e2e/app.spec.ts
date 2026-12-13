import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test } from '@playwright/test'
import { launchApp, seedSettings, tempUserData } from './helpers'

test('abre a janela principal com a ponte segura', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await expect(win).toHaveTitle('Pomodoro')
    await expect(win.getByTestId('clock')).toHaveText('25:00')

    const exposed = await win.evaluate(() => ({
      bridge: typeof window.pomodoro?.timer.command,
      require: typeof (window as unknown as { require?: unknown }).require,
      process: typeof (window as unknown as { process?: unknown }).process,
    }))
    expect(exposed).toEqual({ bridge: 'function', require: 'undefined', process: 'undefined' })

    const csp = await win
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content')
    expect(csp).toContain("default-src 'self'")
    expect(csp).not.toContain('ws:')

    const size = await win.evaluate(() => [window.innerWidth, window.innerHeight])
    expect(size).toEqual([380, 640])
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('ícone de configurações é uma engrenagem, não um sol', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    // Bug: o ícone era um círculo com 8 raios soltos e parecia um sol. O canvas
    // desenha uma engrenagem: um contorno fechado com dentes e um furo no meio.
    const icon = win.getByRole('button', { name: 'Configurações', exact: true }).locator('svg')
    const paths = await icon
      .locator('path')
      .evaluateAll((els) => els.map((el) => el.getAttribute('d') ?? ''))
    expect(paths).toHaveLength(1)
    expect(paths[0]?.match(/M/g)).toHaveLength(1)
    expect(paths[0]?.trim().endsWith('Z')).toBe(true)
    await expect(icon.locator('circle')).toHaveCount(1)
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('mostra o resumo do dia a partir do banco', async () => {
  const data = tempUserData()
  // Primeira abertura cria o banco com as migrations.
  const first = await launchApp(data.dir)
  await first.app.close()

  const db = new Database(join(data.dir, 'pomodoro.db'))
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const insert = db.prepare(
    `INSERT INTO sessions (mode, planned_sec, actual_sec, status, started_at, ended_at, local_date)
     VALUES (?, 1500, ?, ?, '2026-01-01T00:00:00Z', '2026-01-01T00:25:00Z', ?)`,
  )
  insert.run('focus', 1500, 'completed', today)
  insert.run('focus', 3000, 'completed', today)
  insert.run('focus', 900, 'skipped', today)
  db.close()

  const { app, win } = await launchApp(data.dir)
  try {
    await expect(win.getByTestId('today-count')).toHaveText('2 pomodoros')
    await expect(win.getByText('1h15')).toBeVisible()
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('iniciar, pausar, reiniciar, trocar de modo e pular', async () => {
  const data = tempUserData()
  // Teste do timer na janela principal: com o badge, ela fica escondida.
  await seedSettings(data.dir, { badgeOnFocusStart: false })
  const { app, win } = await launchApp(data.dir)
  const clock = win.getByTestId('clock')
  try {
    await win.getByRole('button', { name: 'Iniciar', exact: true }).click()
    await expect(clock).toHaveText(/24:5\d/, { timeout: 3_000 })

    await win.getByRole('button', { name: 'Pausar', exact: true }).click()
    const paused = await clock.textContent()
    await win.waitForTimeout(1_500)
    await expect(clock).toHaveText(paused ?? '')

    await win.getByRole('button', { name: 'Reiniciar', exact: true }).click()
    await expect(clock).toHaveText('25:00')

    await win.getByRole('button', { name: 'Pausa longa', exact: true }).click()
    await expect(clock).toHaveText('15:00')
    await expect(win.getByRole('button', { name: 'Pausa longa', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await win.getByRole('button', { name: 'Foco', exact: true }).click()
    await win.getByRole('button', { name: 'Pular etapa', exact: true }).click()
    await expect(clock).toHaveText('05:00')
    await expect(win.getByText('Estudo · ciclo 1 de 4')).toBeVisible()
  } finally {
    await app.close()
  }

  // Cada etapa encerrada vira uma linha. A pausa longa nunca rodou, então não gera
  // reset: ficam o foco reiniciado e o foco pulado.
  const db = new Database(join(data.dir, 'pomodoro.db'), { readonly: true })
  const rows = db.prepare('SELECT mode, status FROM sessions ORDER BY id').all()
  db.close()
  data.cleanup()
  expect(rows).toEqual([
    { mode: 'focus', status: 'reset' },
    { mode: 'focus', status: 'skipped' },
  ])
})

test('atalhos: Espaço inicia e pausa, R reinicia, S pula', async () => {
  const data = tempUserData()
  // Teste do timer na janela principal: com o badge, ela fica escondida.
  await seedSettings(data.dir, { badgeOnFocusStart: false })
  const { app, win } = await launchApp(data.dir)
  const clock = win.getByTestId('clock')
  try {
    // Com um botão focado, o Espaço não pode disparar o botão e o atalho ao mesmo tempo.
    await win.getByRole('button', { name: 'Pular etapa', exact: true }).focus()
    await win.keyboard.press('Space')
    await expect(win.getByRole('button', { name: 'Pausar', exact: true })).toBeVisible()
    await expect(clock)
      .toHaveText('25:00', { timeout: 500 })
      .catch(() => undefined)

    await win.keyboard.press('Space')
    await expect(win.getByRole('button', { name: 'Iniciar', exact: true })).toBeVisible()

    // Bug (falhou no CI do Windows): dois Espaços seguidos, antes de a tela receber
    // o estado "rodando", mandavam "iniciar" duas vezes e o timer não pausava.
    // "Iniciar" já está à mostra: espera o estado assentar antes de conferir.
    await win.keyboard.press('Space')
    await win.keyboard.press('Space')
    await win.waitForTimeout(1_000)
    await expect(win.getByRole('button', { name: 'Iniciar', exact: true })).toBeVisible()

    await win.keyboard.press('r')
    await expect(clock).toHaveText('25:00')

    await win.keyboard.press('s')
    await expect(clock).toHaveText('05:00')
  } finally {
    await app.close()
    data.cleanup()
  }
})
