import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { ActiveTheme } from '@shared/ipc'
import { App } from './App'
import './styles/global.css'

// O badge fica sempre escuro (tokens.css): marca a janela antes de pintar.
if (window.location.hash === '#badge') document.documentElement.dataset.window = 'badge'

// Tema decidido pelo principal (escuro ou claro), aplicado como data-theme.
const setTheme = (theme: ActiveTheme) => {
  document.documentElement.dataset.theme = theme
}
window.pomodoro.theme.onChange(setTheme)
void window.pomodoro.theme.get().then(setTheme)

const root = document.getElementById('root')
if (!root) throw new Error('Elemento #root não encontrado')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
