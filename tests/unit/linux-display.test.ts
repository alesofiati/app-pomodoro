import { describe, expect, it } from 'vitest'
import { X11_FLAG, x11Relaunch } from '../../src/main/linux-display'

const wayland = { XDG_SESSION_TYPE: 'wayland', WAYLAND_DISPLAY: 'wayland-0', DISPLAY: ':0' }
const argv = ['/opt/Pomodoro/pomodoro']

describe('x11Relaunch', () => {
  // Bug: no Ubuntu (Wayland) o badge não arrastava e ficava no meio da tela.
  it('Ubuntu com Wayland: reabre pelo XWayland', () => {
    expect(x11Relaunch('linux', wayland, argv)).toEqual({ args: [X11_FLAG] })
  })

  it('mantém os argumentos que já vieram (ex.: o script no modo não empacotado)', () => {
    expect(x11Relaunch('linux', wayland, ['/electron', 'out/main/index.js'])).toEqual({
      args: ['out/main/index.js', X11_FLAG],
    })
  })

  it('AppImage: reabre pelo arquivo .AppImage, não pelo binário montado', () => {
    const env = { ...wayland, APPIMAGE: '/home/x/Pomodoro.AppImage' }
    expect(x11Relaunch('linux', env, argv)).toEqual({
      args: [X11_FLAG],
      execPath: '/home/x/Pomodoro.AppImage',
    })
  })

  it('não reabre se já veio com a flag (sem laço de reinícios)', () => {
    expect(x11Relaunch('linux', wayland, [...argv, X11_FLAG])).toBeNull()
  })

  it('respeita quem pediu outra plataforma de propósito', () => {
    expect(x11Relaunch('linux', wayland, [...argv, '--ozone-platform=wayland'])).toBeNull()
  })

  it('sem XWayland (sem DISPLAY) fica no Wayland mesmo', () => {
    expect(x11Relaunch('linux', { ...wayland, DISPLAY: undefined }, argv)).toBeNull()
  })

  it('sessão X11 não precisa de nada', () => {
    expect(x11Relaunch('linux', { XDG_SESSION_TYPE: 'x11', DISPLAY: ':0' }, argv)).toBeNull()
  })

  it('Windows não muda', () => {
    expect(x11Relaunch('win32', wayland, argv)).toBeNull()
  })
})
