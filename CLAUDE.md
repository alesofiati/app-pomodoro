# Pomodoro Desktop

App de Pomodoro em Electron para Windows 10/11 e Ubuntu 22.04+ e derivados.
Offline, sem conta, dados em SQLite local. Interface em pt-BR.
Design de referência: canvas "Pomodoro App - Visual" (Timer, Configurações,
Estatísticas, Modo badge, Estados do badge).

## Comandos

- `npm run dev`        app em modo desenvolvimento (electron-vite)
- `npm run lint`       ESLint + Prettier (precisa passar sem avisos)
- `npm run typecheck`  tsc --noEmit
- `npm test`           Vitest (unitário e banco em memória)
- `npm run test:e2e`   Playwright no app compilado (`out/`)
- `npm run test:e2e:packaged`  Playwright no app empacotado (antes de release)
- `npm run dist:win` / `npm run dist:linux`  instaladores (electron-builder)

Antes de dizer que uma tarefa está pronta: lint, typecheck e test passando.

## Estrutura

- `src/main/`      processo principal: index, timer, windows, tray, notify
- `src/main/db/`   conexão, repositórios e `migrations/NNN_nome.sql`
- `src/preload/`   única ponte entre telas e principal (contextBridge)
- `src/renderer/`  React: timer, settings, stats, badge e `components/`
- `src/shared/`    tipos, constantes e regras puras do timer (sem Electron)
- `tests/`         `unit/`, `db/`, `e2e/`

## Arquitetura (regras obrigatórias)

- O estado do timer vive SÓ no processo principal. As telas apenas mostram
  `timer:state` e enviam `timer:command`. Nunca crie timer no renderer.
- O timer conta por `endAt` (horário de término), nunca decrementando um
  contador. Trate `powerMonitor` `resume` encerrando a etapa uma única vez.
- Regras de ciclo (próximo modo, pular, reiniciar) ficam em `src/shared/timer`
  como funções puras, testadas com relógio simulado.
- Todo canal IPC novo: nome `dominio:acao`, tipado em `src/shared/ipc.ts`,
  exposto no preload como função nomeada e validado no principal.
- Uma instância só (`requestSingleInstanceLock`).

## Segurança

- Toda BrowserWindow: `contextIsolation: true`, `nodeIntegration: false`,
  `sandbox: true`. Criar janelas só por `createSecureWindow` (`src/main/windows.ts`).
- Nunca exponha `ipcRenderer`, `require` ou `fs` ao renderer.
- CSP `default-src 'self'`. Sem CDN, sem scripts ou fontes externas.
- Bloquear navegação (`will-navigate`) e novas janelas (`setWindowOpenHandler`).
- Validar tipos e limites de tudo que chega por IPC (ex.: foco 1–90 min).

## Banco de dados (SQLite)

- Biblioteca: better-sqlite3, usada só em `src/main/db/`.
- Mudança de esquema = nova migration numerada. Nunca edite uma já publicada.
  Versão controlada por `PRAGMA user_version`.
- `PRAGMA journal_mode = WAL`; gravações em transação.
- Sempre SQL parametrizado (`?` ou `:nome`). Nunca concatenar valores.
- Datas: `started_at`/`ended_at` em ISO UTC; `local_date` (AAAA-MM-DD local)
  gravada no momento do registro.
- Toda etapa encerrada gera uma linha em `sessions` (completed, skipped, reset).
  Estatísticas contam só `mode = 'focus' AND status = 'completed'`.
- Nada derivado (sequência, total da semana) é salvo: calcular por consulta.
- Após mudar o `package.json`, rodar `electron-builder install-app-deps`.

## Interface

- Seguir o canvas de design. Não inventar telas, cores ou espaçamentos.
- Cores só por tokens em `src/renderer/styles/tokens.css`:
  fundo #16171C, superfície #1C1D23, borda #25272F, texto #ECEDF1,
  texto secundário #9A9EAA, foco #FF6B57, pausa #3FCFB0, pausado #6B6F7A.
- Fontes Inter e Space Grotesk empacotadas em `src/renderer/assets/fonts`.
- Janela principal 380×640 fixa; badge 332×52 com os controles sempre à mostra
  (não redimensionar com o mouse: o ponteiro some no Windows/Linux).
- Textos de interface (telas e notificações) só em `src/shared/i18n/pt-BR.ts`,
  nunca soltos no JSX.
- Ícones em SVG inline com `currentColor`. Sem emoji.
- Acessibilidade: `<button>` reais, `aria-label` em botões só de ícone,
  contraste mínimo 4.5:1, alvos de clique ≥ 40 px.

## Windows e Linux

- `app.setAppUserModelId` igual ao `appId` antes de qualquer notificação.
  O valor vive em `src/shared/constants.ts` e em `electron-builder.yml`.
- Nunca depender só da bandeja: sem tray, fechar minimiza em vez de esconder.
- Badge transparente pode falhar no Linux: manter fundo sólido como plano B.
- No Wayland o app não posiciona janelas: não tratar isso como erro.
- Caminhos sempre com `path.join` e `app.getPath`. Nada fixo como `C:\` ou `/home`.
- Recurso que só existe num sistema (ex.: `setProgressBar` no Linux) precisa
  falhar em silêncio no outro.

## Testes

- Toda regra nova do timer ou consulta nova do banco vem com teste.
- Testes de banco usam SQLite em memória (`:memory:`) com as migrations reais.
- Não usar `setTimeout` real em testes: relógio simulado do Vitest.
- Bug corrigido = teste que reproduz o bug.

## Código e Git

- TypeScript estrito (`strict: true`). Sem `any` sem comentário explicando.
- Nomes de código em inglês; textos de interface e commits em português.
- Commits no padrão Conventional Commits (`feat:`, `fix:`, `chore:`...).
- Uma branch por tarefa (`feat/badge-hover`); PR com descrição e prints
  das telas alteradas.
- Sem novas dependências sem justificar no PR. Nada que precise de rede.

## Não fazer

- Não adicionar login, nuvem, telemetria ou analytics.
- Não guardar dados fora do banco SQLite (nada de localStorage para dados).
- Não mudar o fluxo do timer sem atualizar `src/shared/timer` e os testes.
- Não desativar regras de segurança do Electron para "fazer funcionar".
