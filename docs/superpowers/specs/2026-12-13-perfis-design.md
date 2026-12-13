# Perfis Estudo e Trabalho — design

Issue: #9. Design visual: canvas "Pomodoro App - Visual" (boards Timer,
Configurações e Estatísticas, nota "Perfis Estudo e Trabalho"), tratado como
aprovado.

## Por quê

A pessoa usa o app em dois contextos com ritmos diferentes: estudo (blocos
curtos) e trabalho (blocos longos). Hoje ela precisa mexer nos tempos toda vez
que troca de contexto, e as estatísticas misturam os dois. Com perfis, ela
escolhe o contexto no começo do ciclo e vê os números de cada um separados.

## Objetivos

- Dois perfis fixos, `study` (Estudo) e `work` (Trabalho), cada um com seus
  quatro tempos: foco, pausa curta, pausa longa e "pausa longa a cada N".
- Padrões: Estudo 25 / 5 / 15 / 4 e Trabalho 50 / 10 / 20 / 3.
- Configurações: tempos de cada perfil, editáveis com os limites de hoje
  (`SETTINGS_LIMITS`), e "Restaurar padrão" por perfil.
- Timer: escolha do perfil no começo do ciclo, com o último usado como
  sugestão. Depois disso o perfil fica travado até o ciclo acabar.
- Toda sessão gravada guarda o perfil.
- Estatísticas: filtro Todos / Estudo / Trabalho para hoje, sequência, total
  da semana e gráfico.

## Fora do escopo

- Criar, renomear ou apagar perfis. Cores próprias por perfil.
- Trocar de perfil no meio do ciclo.
- Mudar o "Reiniciar" (R): ele continua reiniciando só a etapa atual e
  mantém o ciclo. Ele não destrava o perfil no meio do ciclo (decisão da
  pessoa: opção "a").
- Novo atalho de teclado para o perfil. Espaço inicia com o perfil escolhido
  (o sugerido).
- Mudanças no badge e na bandeja: em 332×52 o nome do perfil não cabe (nota do
  canvas).
- Opções gerais por perfil: som, tema, badge, bandeja, sempre no topo e
  início automático continuam únicas.

## O que seria um fracasso

- Alterar um perfil e o outro mudar junto.
- Perder as configurações ou sessões que já existem ao atualizar.
- "Todos" nas estatísticas não bater com Estudo + Trabalho.
- Lógica de timer ou escolha de perfil decidida no renderer.

## Abordagens consideradas (configurações)

- **A) Uma linha por perfil (escolhida).** Chaves `profile.study` e
  `profile.work` na tabela `settings`, cada uma com o JSON
  `{ focusMin, shortBreakMin, longBreakMin, longBreakEvery }`, mais a chave
  `lastProfile`. No TS: `settings.profiles.study.focusMin`. A migration 002
  converte as linhas antigas. Escolhida porque espelha o modelo do canvas
  (um bloco de tempos por perfil), e a separação entre perfis vem da
  estrutura, não da disciplina de quem escreve o código.
- **B) Chaves planas** (`study.focusMin`…). A migration é mais simples (só
  renomeia), mas o tipo fica com 8 campos soltos, a tela precisa montar nomes
  de chave como texto, e é mais fácil misturar os perfis.

## Desenho

### Tipos compartilhados (`src/shared`)

- `constants.ts`: `PROFILES = ['study', 'work'] as const`, `type Profile`,
  `PROFILE_DEFAULTS: Record<Profile, ProfileTimers>`.
- `settings.ts`:
  - `ProfileTimers = { focusMin, shortBreakMin, longBreakMin, longBreakEvery }`.
  - `Settings` perde os quatro campos de tempo e ganha
    `profiles: Record<Profile, ProfileTimers>` e `lastProfile: Profile`
    (padrão `'study'`).
  - `sanitizeSettings` valida `profiles` perfil a perfil e campo a campo com
    `SETTINGS_LIMITS`. Ignora perfis desconhecidos e devolve só o que é
    válido.
  - Nova função pura `mergeSettings(current, patch)`: junta um patch parcial
    (`{ profiles: { work: { focusMin: 45 } } }`) ao estado atual, campo a
    campo, sem tocar no outro perfil. Testada.
- `ipc.ts`:
  - `parseTimerCommand` aceita `{ type: 'setProfile', profile }` com
    `profile` em `PROFILES`.
  - `StatsFilter = 'all' | Profile`, com `parseStatsFilter` (inválido vira
    `'all'`).
- `i18n/pt-BR.ts`: "Estudo", "Trabalho", "Todos", "Perfil do ciclo",
  "Começar o ciclo como", "Perfil fixo até o fim do ciclo", "Editar tempos dos
  perfis", "Tempos por perfil", "Valores padrão do perfil", "Valores
  alterados", "Hoje · {perfil}", o resumo "Foco 25 · pausas 5 e 15 min" e o
  rótulo do ciclo "{perfil} · ciclo N de M", todos como no canvas.

### Timer (`src/shared/timer`)

- `TimerState` ganha `profile: Profile`.
- `TimerSettings` passa a ser
  `{ profiles: Record<Profile, ProfileTimers>, autoStartBreaks, autoStartFocus }`.
  As funções usam `settings.profiles[state.profile]` para as durações e para
  `longBreakEvery`. A máquina continua pura.
- `initialState(settings, profile)`: o controlador passa `lastProfile`.
- Nova função pura `isCycleStart(state)`: `status === 'ready'`,
  `startedAt === null`, `mode === 'focus'`, `cycle === 1` e
  `!cycleFocusDone`. É o único momento em que o perfil pode mudar.
- Novo evento `setProfile`. Se `isCycleStart`, a máquina prepara o foco do
  ciclo 1 com os tempos do novo perfil. Fora disso, o evento é ignorado (o
  estado não muda e nada é gravado).
- `EndedStage` ganha `profile` (o perfil do estado que terminou).
- `applySettings` só refaz a etapa se mudaram os tempos do perfil ativo. Se
  mudou o outro, o efeito visível é nenhum.
- `TimerSnapshot` ganha `profile` e `canPickProfile` (= `isCycleStart`).
  `cycleLength` vem do perfil ativo.
- Depois da pausa longa, o estado volta a `isCycleStart` com o mesmo perfil.
  A escolha reaparece, e o perfil sugerido é o que acabou de ser usado.

### Processo principal

- `TimerController`: quando `setProfile` é aceito (o perfil do estado
  mudou), chama um novo `deps.onProfileChanged(profile)`. O `index.ts` grava
  `lastProfile` por ele. Gravar no momento da escolha, e não só ao iniciar,
  faz a sugestão sobreviver a fechar o app.
- `settings:set` usa `mergeSettings` antes de gravar. `settingsRepo.set`
  passa a gravar `profile.study` e `profile.work` como JSON inteiros e
  `lastProfile` como texto. `settingsRepo.get` monta `raw.profiles[p]` a
  partir das linhas `profile.<p>` antes de chamar `resolveSettings`.
- `sessionsRepo.record` grava `profile`.
- `stats:get` recebe um `StatsFilter` validado. As consultas `day`,
  `perDay` e `activeDays` recebem `profile: Profile | null` e usam
  `(:profile IS NULL OR profile = :profile)`. O resto da regra continua:
  `mode = 'focus' AND status = 'completed'`.
- O card "Hoje" da tela do Timer usa `'all'`.

### Banco: `src/main/db/migrations/002_profiles.sql`

```sql
ALTER TABLE sessions ADD COLUMN profile TEXT NOT NULL DEFAULT 'study'
  CHECK (profile IN ('study','work'));
CREATE INDEX idx_sessions_profile_date ON sessions(profile, local_date, mode, status);

INSERT INTO settings (key, value)
SELECT 'profile.study', json_group_object(key, json(value))
FROM settings
WHERE key IN ('focusMin','shortBreakMin','longBreakMin','longBreakEvery')
  AND json_valid(value)
HAVING COUNT(*) > 0;

DELETE FROM settings
WHERE key IN ('focusMin','shortBreakMin','longBreakMin','longBreakEvery');
```

- As sessões antigas ficam como Estudo (proposta da issue). O `DEFAULT`
  existe só para o `ADD COLUMN`. O código sempre grava o perfil de forma
  explícita.
- `json_valid` é obrigatório: um valor corrompido (já testado hoje em
  `repos.test.ts`) faria `json()` falhar e a migration travaria o app. O
  valor corrompido é descartado e cai no padrão.
- Se só parte das chaves antigas existia, os campos que faltam caem nos
  padrões de Estudo (o `sanitizeSettings` completa).
- O `idx_sessions_date` continua servindo o filtro "Todos".

### Telas (`src/renderer`)

Seguem o canvas, com cores só de `tokens.css` (tema escuro e claro).

- **Timer:** no cabeçalho, o nome do perfil. Com `canPickProfile`, ele é um
  botão (`aria-haspopup`, `aria-expanded`) que abre um menu
  (`role="menu"`, itens `menuitemradio`) com os dois perfis e o resumo dos
  tempos, mais o link "Editar tempos dos perfis" para Configurações. Escolher
  envia `timer:command { type: 'setProfile' }`, e quem muda o estado é o
  principal. Sem `canPickProfile`, aparece o nome com o ícone de cadeado e a
  dica "Perfil fixo até o fim do ciclo". O menu fecha com Esc, com clique
  fora e quando o timer inicia. O rótulo do ciclo e os pontos usam o perfil
  ativo.
- **Configurações:** seção "Tempos por perfil" com abas Estudo / Trabalho
  (`role="tablist"`). Ao abrir, a aba selecionada é o perfil ativo do timer.
  O Stepper atual é reaproveitado. "Restaurar padrão" volta só o perfil da
  aba, e a dica mostra "Valores padrão do perfil" ou "Valores alterados".
- **Estatísticas:** abas Todos / Estudo / Trabalho (`role="tablist"`) acima
  dos cards. O filtro fica no estado da tela, abre em Todos e não é salvo.
  Com filtro, o título do card vira "Hoje · Estudo". `useStats` recebe o
  filtro.
- **Badge e bandeja:** sem mudanças.

## Testes

- **Unitários (`tests/unit`), com relógio simulado:** durações por perfil;
  `setProfile` aceito só em `isCycleStart` e ignorado em todos os outros
  casos (rodando, pausado, ciclo > 1, pausa, foco já começado); a volta a
  `isCycleStart` depois da pausa longa mantém o perfil; `EndedStage.profile`;
  `applySettings` ao mudar o perfil ativo e o outro; `longBreakEvery`
  diferente por perfil; `sanitizeSettings` e `mergeSettings` (um perfil não
  afeta o outro, limites, lixo); `parseTimerCommand` com `setProfile`;
  `parseStatsFilter`; o controlador chamando `onProfileChanged`.
- **Banco (`tests/db`, `:memory:`, migrations reais):** a 002 sobre um banco
  na versão 1 com sessões e configurações antigas (as sessões viram `study`,
  as 4 chaves viram `profile.study`, também com chaves parciais e sem
  nenhuma); o CHECK recusa um perfil inválido; as consultas de estatística
  por filtro; Todos = Estudo + Trabalho.
- **e2e:** os testes atuais não concluem um foco de verdade (as estatísticas
  são conferidas com sessões inseridas direto no banco). Por isso: (1)
  escolher Trabalho, ver que o relógio mostra 50:00, iniciar, ver o cadeado,
  pular e conferir no banco a sessão `profile = 'work'`; reabrir o app e ver
  Trabalho sugerido; (2) inserir sessões dos dois perfis no banco e conferir
  hoje, sequência, semana e gráfico em Todos, Estudo e Trabalho, com Todos =
  soma.
- **Testes existentes a ajustar:** os que usam as chaves planas
  (`focusMin` em `repos.test.ts`, `settings.test.ts`, `backup.test.ts`,
  `timer-controller.test.ts`, `seedSettings({ focusMin: 1 })` no
  `badge.spec.ts`, e `settings.set({ focusMin: 500 })` e a inserção de
  `focusMin` no `settings-stats.spec.ts`) passam a usar `profiles` /
  `profile.study`.

## Fica a cargo de quem implementar

- Divisão do componente do menu de perfil e dos CSS modules.
- Prints das telas alteradas, nos temas escuro e claro, em
  `docs/prints/perfis/` para o PR.
- Linha no CHANGELOG.
