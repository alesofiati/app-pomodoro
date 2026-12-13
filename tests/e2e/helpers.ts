import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import Database from 'better-sqlite3'
import {
  _electron as electron,
  type ElectronApplication,
  type Locator,
  type Page,
} from '@playwright/test'

export const MAIN_ENTRY = resolve(__dirname, '../../out/main/index.js')

/** Pasta de dados descartável: o app nunca toca no banco real nos testes. */
export function tempUserData(): { dir: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'pomodoro-e2e-'))
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

/**
 * Com E2E_EXECUTABLE, os testes rodam no app empacotado (npm run test:e2e:packaged);
 * sem ele, no build de desenvolvimento em out/.
 */
const packaged = process.env['E2E_EXECUTABLE']

export async function launchApp(
  userDataDir: string,
): Promise<{ app: ElectronApplication; win: Page }> {
  const app = await electron.launch({
    ...(packaged ? { executablePath: packaged, args: [] } : { args: [MAIN_ENTRY] }),
    env: { ...process.env, POMODORO_USER_DATA_DIR: userDataDir },
  })
  const win = await app.firstWindow()
  await win.getByTestId('clock').waitFor()
  return { app, win }
}

/**
 * Clica num botão que fecha a própria janela e espera ela fechar.
 * O Playwright ainda conversa com a página depois do clique; se ela fecha
 * antes disso (comum no CI), o clique dá "Target page ... has been closed"
 * mesmo tendo funcionado. Só esse erro é aceito.
 */
export async function clickAndWaitClose(page: Page, target: Locator): Promise<void> {
  const closed = page.waitForEvent('close')
  const click = target.click().then(
    () => null,
    (err: unknown) => err,
  )
  await closed
  const err = await click
  if (err && !/has been closed/.test(String(err))) throw err
}

/** Grava configurações no banco antes de abrir o app (abre e fecha uma vez para criar o banco). */
export async function seedSettings(dir: string, values: Record<string, unknown>) {
  const first = await launchApp(dir)
  await first.app.close()
  const db = new Database(join(dir, 'pomodoro.db'))
  const insert = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
  for (const [k, v] of Object.entries(values)) insert.run(k, JSON.stringify(v))
  db.close()
}

/** Campo do tempo de foco em Configurações. */
export const focusField = (page: Page): Locator =>
  page.getByRole('textbox', { name: 'Foco, em min, de 1 a 90' })
