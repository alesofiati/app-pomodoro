import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'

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
