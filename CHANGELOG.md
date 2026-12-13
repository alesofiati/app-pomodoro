# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.4.0] - 2026-12-13

### Adicionado

- Em Configurações, dá para clicar no número de cada tempo e digitar o valor, além de usar − e +. Enter ou sair do campo salva, Esc cancela e ↑ / ↓ ajustam de 1 em 1. Durante a edição, a dica mostra o limite (ex.: "De 1 a 90 min · Enter confirma"); um valor fora do limite é ajustado ao limite, com aviso.

## [0.3.0] - 2026-12-13

### Adicionado

- Perfis Estudo e Trabalho, cada um com seus tempos (Estudo: foco 25, pausas 5 e 15, longa a cada 4; Trabalho: foco 50, pausas 10 e 20, longa a cada 3). O perfil é escolhido no começo do ciclo, pelo nome no cabeçalho do timer, e fica fixo até o ciclo acabar. O app lembra o último perfil usado.
- Em Configurações, os tempos de cada perfil e "Restaurar padrão".
- Em Estatísticas, o filtro Todos, Estudo e Trabalho.

### Alterado

- As sessões e os tempos salvos antes desta versão passam a ser do perfil Estudo.

### Corrigido

- No Ubuntu com Wayland, o badge não arrastava. Agora o app roda pelo XWayland nesse caso, e o badge arrasta e volta à posição salva.

## [0.2.1] - 2026-12-10

### Corrigido

- O ponteiro do mouse sumia ao passar sobre o badge. A pílula agora tem tamanho fixo, com os controles sempre à mostra, e não muda de tamanho com o mouse.
- No modo badge, a janela principal continuava aberta na barra de tarefas. Agora só o badge fica aberto, e a janela completa volta quando a pessoa pede: "Abrir janela completa", "Mostrar" na bandeja ou abrir o app de novo.
- O ícone de Configurações parecia um sol. Agora é a engrenagem do canvas.
- Apertar Espaço (ou Iniciar/Pausar) duas vezes rápido às vezes não pausava o timer. Agora quem decide entre iniciar e pausar é o processo principal, com o estado real.

### Alterado

- Durante o modo badge, o progresso não aparece mais no ícone da barra de tarefas, porque a janela principal fica escondida. O tempo continua no badge e na bandeja.

## [0.2.0] - 2026-12-09

### Adicionado

- Tema claro e escolha de tema em Configurações (Escuro, Claro ou Sistema). O badge continua escuro.
- Dicas ao passar o mouse nos botões de ícone, com o atalho de teclado (ex.: "Reiniciar (R)").

### Alterado

- Botões de ícone do cabeçalho com fundo ao passar o mouse, como no canvas; Configurações rolam.

## [0.1.0] - 2026-12-09

Primeira versão: o MVP da proposta técnica.

### Adicionado

- Timer de foco, pausa curta e pausa longa, com ciclo configurável, iniciar automaticamente e atalhos Espaço, R e S. Conta pelo relógio do sistema e encerra uma vez só ao acordar da suspensão.
- Notificação nativa e som curto ao fim de cada etapa.
- Tela de configurações: tempos, ciclos até a pausa longa e seis opções, salvas na hora.
- Tela de estatísticas: pomodoros e tempo de foco do dia, sequência de dias, total e gráfico da semana.
- Modo badge: pílula flutuante, sempre no topo e arrastável, com controles ao passar o mouse e estados de foco, pausa, pausado e último minuto.
- Ícone na bandeja com o tempo restante, menu do timer e exportação de backup do banco.
- Progresso no ícone da barra de tarefas.
- Dados num banco SQLite local, com migrações versionadas.
- Instaladores para Windows (NSIS e portátil) e Linux (.deb e AppImage).
