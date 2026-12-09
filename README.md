# Pomodoro

App desktop de Pomodoro em Electron para Windows 10/11 e Ubuntu 22.04+ (e derivados).
Offline, sem conta, com dados num SQLite local. Regras do projeto em [CLAUDE.md](CLAUDE.md).

## Começar

```bash
npm install        # também prepara o SQLite nativo para o Electron
npm run dev
```

Requer Node 22 LTS.

### Linux / WSL

O Electron precisa de algumas bibliotecas do sistema. No Ubuntu 24.04 (e no WSL):

```bash
sudo apt install libnss3 libnspr4 libasound2t64 libgtk-3-0 libgbm1 libxss1 libnotify4
```

## Scripts

| Comando              | O que faz                                   |
| -------------------- | ------------------------------------------- |
| `npm run dev`        | App em desenvolvimento com recarga rápida   |
| `npm run lint`       | ESLint + Prettier                           |
| `npm run typecheck`  | Checagem de tipos                           |
| `npm test`           | Vitest (unitário e banco em memória)        |
| `npm run test:e2e`   | Playwright no app compilado                 |
| `npm run dist:win`   | Instalador NSIS e versão portátil (Windows) |
| `npm run dist:linux` | .deb e AppImage (Linux)                     |

## Release

Criar uma tag `v*` (ex.: `git tag v0.1.0 && git push --tags`) dispara
`.github/workflows/release.yml`, que gera os quatro instaladores e anexa a um rascunho
de release no GitHub.

## Fontes

Inter e Space Grotesk, licença SIL Open Font License 1.1 (veja `src/renderer/assets/fonts`).
