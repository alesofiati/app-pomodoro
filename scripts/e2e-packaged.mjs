// Empacota o app para o sistema atual (sem instalador) e roda os testes e2e nele.
// Uso: npm run test:e2e:packaged
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const isWin = process.platform === 'win32'

function run(cmd, args, env = process.env) {
  const result = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: isWin, env })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run('npx', ['electron-vite', 'build'])
run('npx', ['electron-builder', '--dir', '--publish', 'never'])

const executable = isWin
  ? join(root, 'release', version, 'win-unpacked', 'Pomodoro.exe')
  : join(root, 'release', version, 'linux-unpacked', 'pomodoro')
if (!existsSync(executable)) {
  console.error(`Executável não encontrado: ${executable}`)
  process.exit(1)
}

run('npx', ['playwright', 'test'], { ...process.env, E2E_EXECUTABLE: executable })
