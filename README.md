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

| Comando                     | O que faz                                   |
| --------------------------- | ------------------------------------------- |
| `npm run dev`               | App em desenvolvimento com recarga rápida   |
| `npm run lint`              | ESLint + Prettier                           |
| `npm run typecheck`         | Checagem de tipos                           |
| `npm test`                  | Vitest (unitário e banco em memória)        |
| `npm run test:e2e`          | Playwright no app compilado                 |
| `npm run test:e2e:packaged` | Playwright no app empacotado                |
| `npm run dist:win`          | Instalador NSIS e versão portátil (Windows) |
| `npm run dist:linux`        | .deb e AppImage (Linux)                     |

## Release

1. Atualize a versão no `package.json` e a seção correspondente no `CHANGELOG.md`, e
   envie para a `main`.
2. No GitHub, abra **Actions → release → Run workflow** na `main` (ou rode
   `gh workflow run release.yml --ref main`).
3. O workflow confere versão e CHANGELOG, cria a tag `v<versão>`, gera os quatro
   instaladores, testa o app empacotado e anexa tudo a um rascunho de release.
4. Instale os pacotes e siga a [lista de verificação manual](docs/checklist-release.md)
   antes de publicar o rascunho.

O CI (`ci.yml`) roda lint, typecheck e testes, inclusive e2e, em todo push na `main` e
em todo pull request, no Windows e no Linux.

## Backup

Pelo menu da bandeja, **Exportar backup…** salva uma cópia do banco sem fechar o app.

## Ícone

`build/icon.png` é provisório, gerado por `node scripts/generate-icon.mjs`. Para trocar,
substitua o arquivo por um PNG de 512×512.

## Fontes

Inter e Space Grotesk, licença SIL Open Font License 1.1 (veja `src/renderer/assets/fonts`).
