/**
 * Wayland x X11 no Linux, sem Electron, para poder testar.
 *
 * Desde o Electron 38 o app roda nativo no Wayland quando a sessão é Wayland
 * (padrão do Ubuntu). Lá o app não move a própria janela nem lê o cursor fora
 * dela: o badge não arrasta, abre no meio da tela e não fica sempre no topo.
 * Pelo XWayland tudo isso funciona. A plataforma é escolhida antes de o JS
 * rodar (appendSwitch não adianta), por isso a flag vem na linha de comando:
 * no atalho do menu (executableArgs) ou, se faltar, reabrindo o app com ela.
 */
export const X11_FLAG = '--ozone-platform=x11'

export interface Relaunch {
  args: string[]
  /** No AppImage o binário fica num ponto de montagem que some ao sair. */
  execPath?: string
}

export function x11Relaunch(
  platform: NodeJS.Platform,
  env: Record<string, string | undefined>,
  argv: readonly string[],
): Relaunch | null {
  if (platform !== 'linux') return null
  if (env['XDG_SESSION_TYPE'] !== 'wayland') return null
  // Sem XWayland não há para onde ir: fica no Wayland, só sem posicionar.
  if (!env['DISPLAY']) return null
  // Já escolheram a plataforma (este app ou a pessoa, de propósito).
  if (argv.some((a) => a.startsWith('--ozone-platform'))) return null

  const args = [...argv.slice(1), X11_FLAG]
  const appImage = env['APPIMAGE']
  return appImage ? { args, execPath: appImage } : { args }
}
