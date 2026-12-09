import { join } from 'node:path'
import { BrowserWindow, type BrowserWindowConstructorOptions } from 'electron'

/**
 * Cria uma janela com as regras de segurança obrigatórias aplicadas.
 * Toda BrowserWindow do app deve passar por aqui.
 */
export function createSecureWindow(options: BrowserWindowConstructorOptions): BrowserWindow {
  const win = new BrowserWindow({
    ...options,
    webPreferences: {
      ...options.webPreferences,
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  })

  win.webContents.on('will-navigate', (event, url) => {
    if (url !== win.webContents.getURL()) event.preventDefault()
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  return win
}

/** Carrega a tela: servidor do Vite em desenvolvimento, arquivo empacotado em produção. */
export function loadRenderer(win: BrowserWindow, hash = ''): Promise<void> {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) return win.loadURL(`${devUrl}#${hash}`)
  return win.loadFile(join(__dirname, '../renderer/index.html'), { hash })
}
