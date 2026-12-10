# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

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
