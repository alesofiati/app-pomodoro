# Lista de verificação manual do release

O comportamento de janela, bandeja e notificação muda de um ambiente gráfico para outro e não dá para cobrir só com testes automáticos. Antes de publicar um release, instale o pacote numa máquina limpa e confira cada item abaixo.

Ambientes: Windows 11, Ubuntu 24.04 (GNOME, Wayland e X11), Linux Mint (Cinnamon) e Kubuntu (KDE).

Para testar mais rápido, ponha o foco em 1 minuto nas configurações.

## Instalação

| Item                                                  | Win 11 | Ubuntu Wayland | Ubuntu X11 | Mint | Kubuntu |
| ----------------------------------------------------- | ------ | -------------- | ---------- | ---- | ------- |
| Instalador (.exe ou .deb) instala e cria o atalho     |        |                |            |      |         |
| Versão portátil (.exe) ou AppImage abre sem instalar  |        |                |            |      |         |
| Abrir o app duas vezes traz a janela existente        |        |                |            |      |         |
| O ícone do app aparece na barra de tarefas ou no dock |        |                |            |      |         |

## Timer

| Item                                                                                  | Win 11 | Ubuntu Wayland | Ubuntu X11 | Mint | Kubuntu |
| ------------------------------------------------------------------------------------- | ------ | -------------- | ---------- | ---- | ------- |
| Depois de 25 min, o timer está no máximo 1 s fora do relógio, com a janela minimizada |        |                |            |      |         |
| Ciclo completo: foco → curta 3 vezes, depois foco → longa                             |        |                |            |      |         |
| Notificação nativa ao fim de cada etapa ("Hora da pausa curta")                       |        |                |            |      |         |
| Som curto ao fim de cada etapa; desligado em "Tocar som", não toca                    |        |                |            |      |         |
| Suspender o computador durante um foco e voltar depois do fim: uma notificação só     |        |                |            |      |         |
| Espaço, R e S funcionam com a janela em foco                                          |        |                |            |      |         |

## Perfis

| Item                                                                                   | Win 11 | Ubuntu Wayland | Ubuntu X11 | Mint | Kubuntu |
| -------------------------------------------------------------------------------------- | ------ | -------------- | ---------- | ---- | ------- |
| Atualizar da 0.2.1: tempos e histórico antigos aparecem no perfil Estudo               |        |                |            |      |         |
| No começo do ciclo, o nome do perfil abre a escolha; Trabalho mostra 50:00             |        |                |            |      |         |
| Depois de iniciar, o perfil mostra o cadeado e não troca até o fim do ciclo            |        |                |            |      |         |
| Reabrir o app sugere o último perfil usado                                             |        |                |            |      |         |
| Configurações: mudar Trabalho não muda Estudo; "Restaurar padrão" volta só a aba atual |        |                |            |      |         |
| Estatísticas: Todos = Estudo + Trabalho em hoje, semana e gráfico                      |        |                |            |      |         |
| Configurações: clicar no número e digitar 50; Enter salva e o timer mostra 50:00       |        |                |            |      |         |
| Configurações: digitar 99 no foco vira 90 com aviso; Esc mantém o valor anterior       |        |                |            |      |         |

## Modo badge

| Item                                                                                          | Win 11 | Ubuntu Wayland | Ubuntu X11 | Mint | Kubuntu |
| --------------------------------------------------------------------------------------------- | ------ | -------------- | ---------- | ---- | ------- |
| Abre ao iniciar o foco e a janela principal some (nem na barra de tarefas)                    |        |                |            |      |         |
| Fundo transparente fora da pílula (sem retângulo preto)                                       |        |                |            |      |         |
| Fica por cima de outras janelas, inclusive em tela cheia no Windows                           |        |                |            |      |         |
| Arrastar pela alça funciona                                                                   |        |                |            |      |         |
| Volta à mesma posição depois de reiniciar o app (no Wayland, pelo XWayland)                   |        |                |            |      |         |
| Controles sempre à mostra; passar o mouse não muda o tamanho nem some o ponteiro              |        |                |            |      |         |
| Estados: pausado (tracejado, cinza) e último minuto (borda acesa)                             |        |                |            |      |         |
| "Abrir janela completa" e fechar o badge trazem a janela principal                            |        |                |            |      |         |
| Com o badge aberto, "Mostrar" na bandeja ou abrir o app de novo fecha o badge e traz a janela |        |                |            |      |         |

## Bandeja e barra de tarefas

| Item                                                                    | Win 11 | Ubuntu Wayland | Ubuntu X11 | Mint | Kubuntu |
| ----------------------------------------------------------------------- | ------ | -------------- | ---------- | ---- | ------- |
| Ícone na bandeja muda de cor com o modo                                 |        |                |            |      |         |
| Tooltip mostra o tempo restante (onde o sistema mostra tooltip)         |        |                |            |      |         |
| Menu: Mostrar, Iniciar/Pausar, Pular, Modo badge, Exportar backup, Sair |        |                |            |      |         |
| "Exportar backup…" salva um arquivo .db que abre num leitor de SQLite   |        |                |            |      |         |
| Fechar a janela com "Fechar para a bandeja" ligado só esconde           |        |                |            |      |         |
| Progresso no ícone da barra de tarefas fora do badge (Windows, KDE)     |        | n/a            | n/a        | n/a  |         |

## Dados

| Item                                                                                            | Win 11 | Ubuntu Wayland | Ubuntu X11 | Mint | Kubuntu |
| ----------------------------------------------------------------------------------------------- | ------ | -------------- | ---------- | ---- | ------- |
| Configurações e histórico iguais depois de fechar e reabrir                                     |        |                |            |      |         |
| Estatísticas batem com o número de pomodoros feitos no dia e na semana                          |        |                |            |      |         |
| Banco em `%APPDATA%\Pomodoro\pomodoro.db` (Windows) ou `~/.config/Pomodoro/pomodoro.db` (Linux) |        |                |            |      |         |

## Problemas conhecidos

- No Wayland o app roda pelo XWayland (`--ozone-platform=x11`), senão o badge não arrasta. Sem XWayland, o sistema escolhe a posição das janelas e o badge não sai do lugar.
- No GNOME sem a extensão AppIndicator, o ícone da bandeja não aparece. Como a janela some ao fechar, abra o app de novo para trazê-la de volta, ou desligue "Fechar para a bandeja".
- Sem assinatura de código, o Windows mostra o aviso do SmartScreen na primeira instalação.
