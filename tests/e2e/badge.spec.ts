import { join } from 'node:path'
import Database from 'better-sqlite3'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { clickAndWaitClose, launchApp, seedSettings, tempUserData } from './helpers'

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

test('botão do cabeçalho abre o badge, sempre no topo, e "abrir janela completa" volta', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Modo badge')).click()
    const badge = await badgeWindow(app)
    await expect(badge.getByTestId('badge-clock')).toHaveText('25:00')
    await expect(badge.getByText('Foco', { exact: true })).toBeVisible()
    // Bug: a principal só era minimizada e continuava na barra de tarefas.
    // No badge, só o badge fica aberto.
    await expect
      .poll(async () => (await windowsInfo(app)).filter((w) => w.visible).map((w) => w.badge))
      .toEqual([true])

    await expect.poll(async () => (await windowsInfo(app)).find((w) => w.badge)?.onTop).toBe(true)
    const info = (await windowsInfo(app)).find((w) => w.badge)
    expect(info?.bounds).toMatchObject({ width: 344, height: 64 })

    // Controles à mostra sem passar o mouse.
    await expect(badge.getByRole('button', btn('Pular etapa'))).toBeVisible()
    await expect(badge.getByRole('button', btn('Pausar'))).toBeHidden()
    await expect(badge.getByRole('button', btn('Iniciar'))).toBeVisible()

    // Bug: o mouse em cima redimensionava a janela sob o cursor e o ponteiro sumia.
    // Agora passar o mouse não muda a janela.
    await badge.getByTestId('badge').hover()
    await badge.mouse.move(5, 5)
    expect((await windowsInfo(app)).find((w) => w.badge)?.bounds).toEqual(info?.bounds)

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

test('abrir o app de novo com o badge aberto volta para a janela completa, sem o badge', async () => {
  const data = tempUserData()
  const { app, win } = await launchApp(data.dir)
  try {
    await win.getByRole('button', btn('Modo badge')).click()
    await badgeWindow(app)
    await expect
      .poll(async () => (await windowsInfo(app)).find((w) => !w.badge)?.visible)
      .toBe(false)

    // Segunda abertura do app (requestSingleInstanceLock repassa para esta instância).
    await app.evaluate(({ app: electronApp }) => {
      electronApp.emit('second-instance')
    })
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
  await seedSettings(data.dir, { 'profile.study': { focusMin: 1 } })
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
    await expect
      .poll(async () => (await windowsInfo(app)).find((w) => !w.badge)?.visible)
      .toBe(false)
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
    const start = await badgeBounds()
    if (!start) throw new Error('badge sem janela')

    const box = await badge.getByTestId('badge-clock').boundingBox()
    if (!box) throw new Error('relógio sem posição')
    await badge.mouse.move(box.x + 5, box.y + 5)

    // O mouse simulado não move o cursor do sistema: no início do arraste o
    // cursor está em (500, 300); depois, 100 px para a esquerda e 80 para baixo.
    await app.evaluate(({ screen }) => {
      let calls = 0
      screen.getCursorScreenPoint = () => (calls++ === 0 ? { x: 500, y: 300 } : { x: 400, y: 380 })
    })
    await badge.mouse.down()
    for (let i = 1; i <= 6; i++) await badge.mouse.move(box.x + 5 + i, box.y + 5)
    await badge.mouse.up()

    anchor = { x: start.x - 100, y: start.y + 80 }
    await expect.poll(badgeBounds).toEqual({ ...anchor, width: 344, height: 64 })
  } finally {
    await app.close()
  }

  const db = new Database(join(data.dir, 'pomodoro.db'), { readonly: true })
  const saved = db.prepare("SELECT x, y FROM window_state WHERE name = 'badge'").get()
  db.close()
  data.cleanup()
  expect(saved).toEqual(anchor)
})
