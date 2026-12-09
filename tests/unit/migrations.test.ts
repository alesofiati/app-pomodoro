import { describe, expect, it } from 'vitest'
import { MIGRATIONS, parseMigrations } from '../../src/main/db/migrations'

describe('parseMigrations', () => {
  it('ordena pelo número do arquivo', () => {
    const list = parseMigrations({
      './migrations/002_b.sql': 'B',
      './migrations/001_a.sql': 'A',
    })
    expect(list.map((m) => [m.version, m.name])).toEqual([
      [1, 'a'],
      [2, 'b'],
    ])
  })

  it('recusa nome fora do padrão NNN_nome.sql', () => {
    expect(() => parseMigrations({ './migrations/init.sql': '' })).toThrow(/inválido/)
  })

  it('recusa buracos na sequência', () => {
    expect(() =>
      parseMigrations({ './migrations/001_a.sql': '', './migrations/003_c.sql': '' }),
    ).toThrow(/sequência/)
  })

  it('encontra as migrations reais do projeto', () => {
    expect(MIGRATIONS[0]).toMatchObject({ version: 1, name: 'init' })
  })
})
