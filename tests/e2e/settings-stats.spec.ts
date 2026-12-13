import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test, type Page } from '@playwright/test'
import { focusField, launchApp, seedSettings, tempUserData } from './helpers'

const btn = (name: string) => ({ name, exact: true })
const timesHint = (page: Page) => page.getByTestId('times-hint')

test('configurações são salvas na hora, aplicadas ao timer e mantidas ao reabrir', async () => {
  const data = tempUserData()
  let { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    await expect(win.getByRole('heading', { name: 'Configurações' })).toBeVisible()

    await win.getByRole('button', btn('Aumentar foco')).click()
    await win.getByRole('button', btn('Aumentar foco')).click()
    await expect(focusField(win)).toHaveValue('27')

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

test('tema: claro e escuro mudam as cores, a escolha fica salva e o badge segue escuro', async () => {
  const data = tempUserData()
  const bg = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  let { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    await expect(win.getByRole('radio', { name: 'Sistema' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await win.getByRole('radio', { name: 'Claro' }).click()
    await expect(win.getByRole('radio', { name: 'Claro' })).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => bg(win)).toBe('rgb(247, 247, 249)')
    expect(await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe('light')

    await win.getByRole('radio', { name: 'Escuro' }).click()
    await expect.poll(() => bg(win)).toBe('rgb(22, 23, 28)')
    await win.getByRole('radio', { name: 'Claro' }).click()
  } finally {
    await app.close()
  }

  ;({ app, win } = await launchApp(data.dir))
  try {
    await expect.poll(() => bg(win)).toBe('rgb(247, 247, 249)')
    await win.getByRole('button', btn('Modo badge')).click()
    const badge =
      app.windows().find((w) => w.url().endsWith('#badge')) ??
      (await app.waitForEvent('window', { predicate: (w) => w.url().endsWith('#badge') }))
    await expect(badge.getByTestId('badge')).toBeVisible()
    const pill = await badge
      .getByTestId('badge')
      .evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(pill).toBe('rgb(22, 23, 28)')
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('etapa em andamento mantém o tempo quando o foco muda', async () => {
  const data = tempUserData()
  // Teste na janela principal: com o badge, ela fica escondida.
  await seedSettings(data.dir, { badgeOnFocusStart: false })
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Iniciar')).click()
    await win.getByRole('button', btn('Configurações')).click()
    await win.getByRole('button', btn('Diminuir foco')).click()
    await win.getByRole('button', btn('Voltar ao timer')).click()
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
  db.prepare(`INSERT INTO settings (key, value) VALUES ('profile.study', '{"focusMin":90}')`).run()
  db.close()

  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    await expect(win.getByRole('button', btn('Aumentar foco'))).toBeDisabled()
    // Mesmo pela ponte, o principal recusa valores fora do limite.
    const saved = await win.evaluate(() =>
      window.pomodoro!.settings.set({ profiles: { study: { focusMin: 500 } } }),
    )
    expect(saved.profiles.study.focusMin).toBe(90)
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('digitar o foco: Enter salva e o timer mostra o novo tempo', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    const field = focusField(win)
    await field.click()
    // O valor fica todo selecionado: digitar substitui.
    await expect(timesHint(win)).toHaveText('De 1 a 90 min · Enter confirma')
    await win.keyboard.type('50')
    await win.keyboard.press('Enter')
    await expect(field).toHaveValue('50')
    await expect(field).not.toBeFocused()
    await expect(timesHint(win)).toHaveText('Valores alterados')

    // ↑ / ↓ ajustam o rascunho; sair do campo confirma.
    await field.focus()
    await win.keyboard.press('ArrowUp')
    await win.keyboard.press('ArrowUp')
    await win.keyboard.press('ArrowDown')
    await expect(field).toHaveValue('51')
    await win.getByRole('heading', { name: 'Configurações' }).click()
    await expect(field).toHaveValue('51')

    await win.getByRole('button', btn('Voltar ao timer')).click()
    await expect(win.getByTestId('clock')).toHaveText('51:00')
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('digitar fora do limite prende ao limite e a dica avisa', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    const field = focusField(win)
    await field.click()
    // Só dígitos e no máximo 2: "120" vira "12"; "99" passa do limite.
    await win.keyboard.type('120')
    await expect(field).toHaveValue('12')
    await win.keyboard.press('Control+A')
    await win.keyboard.type('a99')
    await expect(field).toHaveValue('99')
    await win.keyboard.press('Enter')
    await expect(field).toHaveValue('90')
    await expect(timesHint(win)).toHaveText('Ajustado ao limite: 90 min')
    await expect(win.getByRole('button', btn('Aumentar foco'))).toBeDisabled()
    const saved = await win.evaluate(() => window.pomodoro!.settings.get())
    expect(saved.profiles.study.focusMin).toBe(90)
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('Esc cancela a edição e vazio não salva', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Configurações')).click()
    const field = focusField(win)
    await field.click()
    await win.keyboard.type('40')
    await win.keyboard.press('Escape')
    await expect(field).toHaveValue('25')
    // O Esc do campo não volta ao timer.
    await expect(win.getByRole('heading', { name: 'Configurações' })).toBeVisible()
    await expect(timesHint(win)).toHaveText('Valores padrão do perfil')

    await field.click()
    await win.keyboard.press('Backspace')
    await expect(field).toHaveValue('')
    await win.keyboard.press('Enter')
    await expect(field).toHaveValue('25')
    const saved = await win.evaluate(() => window.pomodoro!.settings.get())
    expect(saved.profiles.study.focusMin).toBe(25)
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
