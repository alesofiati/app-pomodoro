import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { clickAndWaitClose, launchApp, tempUserData } from './helpers'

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

    await clickAndWaitClose(badge, badge.getByRole('button', btn('Abrir janela completa')))
    // Restaurar a janela leva um instante no X11: espera em vez de ler uma vez.
    await expect
      .poll(async () => {
        const all = await windowsInfo(app)
        return all.length === 1 ? all[0] : all.length
      })
      .toMatchObject({ badge: false, visible: true, minimized: false })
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

test('posição salva do badge é restaurada ao abrir', async () => {
  const data = tempUserData()
  const first = await launchApp(data.dir)
  await first.app.close()
  const db = new Database(join(data.dir, 'pomodoro.db'))
  db.prepare("INSERT INTO window_state (name, x, y) VALUES ('badge', 300, 200)").run()
  db.close()

  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Modo badge')).click()
    await badgeWindow(app)
    await expect
      .poll(async () => (await windowsInfo(app)).find((w) => w.badge)?.bounds)
      .toMatchObject({ x: 300, y: 200 })
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('fechar para a bandeja esconde a janela em vez de encerrar', async () => {
  const data = tempUserData()
  const { app } = await launchApp(data.dir)
  try {
    // Espera a janela aparecer de fato (no X11 o show é assíncrono) antes de fechar.
    await expect.poll(async () => (await windowsInfo(app))[0]?.visible).toBe(true)
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close())
    await expect.poll(async () => (await windowsInfo(app))[0]?.visible).toBe(false)
    expect(await windowsInfo(app)).toHaveLength(1)
  } finally {
    await app.close()
    data.cleanup()
  }
})

test('arrastar a pílula move a janela e a posição fica salva', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  const badgeBounds = async () => (await windowsInfo(app)).find((w) => w.badge)?.bounds
  let anchor: { x: number; y: number } | undefined
  try {
    await win.getByRole('button', btn('Modo badge')).click()
    const badge = await badgeWindow(app)
    // Espera o X11 posicionar a janela antes de ler a posição inicial.
    await expect.poll(async () => (await badgeBounds())?.x ?? -1).toBeGreaterThanOrEqual(0)
    const collapsed = await badgeBounds()
    if (!collapsed) throw new Error('badge sem janela')

    // Como uma pessoa: o mouse chega à pílula, ela expande, e só então arrasta.
    const box = await badge.getByTestId('badge-clock').boundingBox()
    if (!box) throw new Error('relógio sem posição')
    // Expandida, a janela cresce para a direita ou, sem espaço, para a esquerda.
    const area = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea)
    const expandedX = Math.min(collapsed.x, area.x + area.width - 344)
    await badge.mouse.move(box.x + 5, box.y + 5)
    await expect.poll(badgeBounds).toMatchObject({ x: expandedX, width: 344 })
    const expanded = { x: expandedX, y: collapsed.y }

    // O mouse simulado não move o cursor do sistema: no início do arraste o
    // cursor está em (500, 300); depois, 100 px para a esquerda e 80 para baixo.
    await app.evaluate(({ screen }) => {
      let calls = 0
      screen.getCursorScreenPoint = () => (calls++ === 0 ? { x: 500, y: 300 } : { x: 400, y: 380 })
    })
    await badge.mouse.down()
    for (let i = 1; i <= 6; i++) await badge.mouse.move(box.x + 5 + i, box.y + 5)
    await badge.mouse.up()

    // A pílula andou 100 px para a esquerda e 80 para baixo. Ao liberar a captura,
    // o Chromium pode avisar que o mouse saiu e a pílula recolhe: os dois valem.
    anchor = { x: collapsed.x - 100, y: collapsed.y + 80 }
    const moved = [
      { x: expanded.x - 100, y: anchor.y, width: 344 },
      { x: anchor.x, y: anchor.y, width: 212 },
      // Recolheu e expandiu de novo a partir da nova posição (perto da borda, para a esquerda).
      { x: Math.min(anchor.x, area.x + area.width - 344), y: anchor.y, width: 344 },
    ]
    await expect
      .poll(async () => {
        const b = await badgeBounds()
        if (process.env['DEBUG_DRAG'])
          console.log('DRAG', JSON.stringify({ b, collapsed, expanded }))
        return moved.some((m) => m.x === b?.x && m.y === b.y && m.width === b.width)
      })
      .toBe(true)
  } finally {
    await app.close()
  }

  const db = new Database(join(data.dir, 'pomodoro.db'), { readonly: true })
  const saved = db.prepare("SELECT x, y FROM window_state WHERE name = 'badge'").get()
  db.close()
  data.cleanup()
  // Salva a posição da pílula recolhida, mesmo tendo arrastado expandida.
  expect(saved).toEqual(anchor)
})
