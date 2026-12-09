import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launchApp, tempUserData } from './helpers'

const btn = (name: string) => ({ name, exact: true })

async function badgeWindow(app: ElectronApplication): Promise<Page> {
  const existing = app.windows().find((w) => w.url().endsWith('#badge'))
  const page =
    existing ?? (await app.waitForEvent('window', { predicate: (w) => w.url().endsWith('#badge') }))
  await page.getByTestId('badge-clock').waitFor()
  return page
}

/** Estado das janelas no processo principal. */
function windowsInfo(app: ElectronApplication) {
  return app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((w) => ({
      badge: w.webContents.getURL().endsWith('#badge'),
      visible: w.isVisible(),
      minimized: w.isMinimized(),
      onTop: w.isAlwaysOnTop(),
      bounds: w.getBounds(),
    })),
  )
}

async function seedSettings(dir: string, values: Record<string, unknown>) {
  const first = await launchApp(dir)
  await first.app.close()
  const db = new Database(join(dir, 'pomodoro.db'))
  const insert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
  for (const [k, v] of Object.entries(values)) insert.run(k, JSON.stringify(v))
  db.close()
}

test('botão do cabeçalho abre o badge, sempre no topo, e "abrir janela completa" volta', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    // O WSLg ignora minimize(); então confere que o app pediu para minimizar.
    await app.evaluate(({ BrowserWindow }) => {
      const g = globalThis as unknown as { minimized: number }
      g.minimized = 0
      const original = BrowserWindow.prototype.minimize
      BrowserWindow.prototype.minimize = function (this: Electron.BrowserWindow) {
        g.minimized++
        return original.call(this)
      }
    })
    await win.getByRole('button', btn('Modo badge')).click()
    const badge = await badgeWindow(app)
    await expect(badge.getByTestId('badge-clock')).toHaveText('25:00')
    await expect(badge.getByText('Foco', { exact: true })).toBeVisible()
    expect(
      await app.evaluate(() => (globalThis as unknown as { minimized: number }).minimized),
    ).toBe(1)

    await expect.poll(async () => (await windowsInfo(app)).find((w) => w.badge)?.onTop).toBe(true)
    const info = (await windowsInfo(app)).find((w) => w.badge)
    expect(info?.bounds).toMatchObject({ width: 212, height: 64 })

    // Passar o mouse expande a pílula e mostra os controles.
    await badge.getByTestId('badge').hover()
    await expect
      .poll(async () => (await windowsInfo(app)).find((w) => w.badge)?.bounds.width)
      .toBe(344)
    await expect(badge.getByRole('button', btn('Pular etapa'))).toBeVisible()

    await badge.getByRole('button', btn('Abrir janela completa')).click()
    await expect.poll(async () => (await windowsInfo(app)).length).toBe(1)
    const main = (await windowsInfo(app))[0]
    expect(main).toMatchObject({ badge: false, visible: true, minimized: false })
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('iniciar o foco vira badge; controles do badge comandam o timer', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Iniciar')).click()
    const badge = await badgeWindow(app)
    await expect(badge.getByTestId('badge-clock')).toHaveText(/^24:\d\d$/)

    await badge.getByTestId('badge').hover()
    await badge.getByRole('button', btn('Pausar')).click()
    await expect(badge.getByText('Pausado', { exact: true })).toBeVisible()
    await expect(win.getByRole('button', btn('Iniciar'))).toBeVisible()

    await badge.getByRole('button', btn('Pular etapa')).click()
    await expect(badge.getByTestId('badge-clock')).toHaveText('05:00')
    await expect(badge.getByText('Pausa curta', { exact: true })).toBeVisible()
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('com "virar badge ao iniciar" desligado, iniciar não abre o badge', async () => {
  const data = tempUserData()
  await seedSettings(data.dir, { badgeOnFocusStart: false })
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Iniciar')).click()
    await expect(win.getByTestId('clock')).toHaveText(/^24:\d\d$/)
    expect(await windowsInfo(app)).toHaveLength(1)
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('último minuto acende a borda e mostra "Quase lá"', async () => {
  const data = tempUserData()
  await seedSettings(data.dir, { focusMin: 1 })
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Iniciar')).click()
    const badge = await badgeWindow(app)
    await expect(badge.getByText('Quase lá', { exact: true })).toBeVisible()
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('posição do badge é salva e restaurada', async () => {
  const data = tempUserData()
  let { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Modo badge')).click()
    await badgeWindow(app)
    await app.evaluate(({ BrowserWindow }) => {
      const badge = BrowserWindow.getAllWindows().find((w) =>
        w.webContents.getURL().endsWith('#badge'),
      )
      badge?.setPosition(300, 200)
    })
    // No X11 a mudança chega um pouco depois.
    await expect.poll(async () => (await windowsInfo(app)).find((w) => w.badge)?.bounds.x).toBe(300)
  } finally {
    await app.close()
  }

  ;({ app, win } = await launchApp(data.dir))
  try {
    await win.getByRole('button', btn('Modo badge')).click()
    await badgeWindow(app)
    const bounds = (await windowsInfo(app)).find((w) => w.badge)?.bounds
    expect(bounds).toMatchObject({ x: 300, y: 200 })
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('fechar para a bandeja esconde a janela em vez de encerrar', async () => {
  const data = tempUserData()
  const { app } = await launchApp(data.dir)
  try {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close())
    await expect.poll(async () => (await windowsInfo(app))[0]?.visible).toBe(false)
    expect(await windowsInfo(app)).toHaveLength(1)
  } finally {
    await app.close()
    data.cleanup()
  }
})
