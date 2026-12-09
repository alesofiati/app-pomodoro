import { resolve } from 'node:path'
import { test, expect, _electron as electron } from '@playwright/test'

test('abre a janela principal com a ponte segura', async () => {
  const app = await electron.launch({ args: [resolve(__dirname, '../../out/main/index.js')] })
  try {
    const win = await app.firstWindow()
    await expect(win).toHaveTitle('Pomodoro')
    await expect(win.getByTestId('app-version')).toBeVisible()

    const exposed = await win.evaluate(() => ({
      bridge: typeof window.pomodoro?.getAppInfo,
      require: typeof (window as unknown as { require?: unknown }).require,
      process: typeof (window as unknown as { process?: unknown }).process,
    }))
    expect(exposed).toEqual({ bridge: 'function', require: 'undefined', process: 'undefined' })

    const size = await win.evaluate(() => [window.innerWidth, window.innerHeight])
    expect(size).toEqual([380, 640])
  } finally {
    await app.close()
  }
})
