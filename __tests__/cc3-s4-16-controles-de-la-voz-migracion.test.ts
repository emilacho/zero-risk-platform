/**
 * 22-dic · S4-16 (b) · CC3 · la migración 202612221800 (expresión e idioma del perfil de voz) y su reversa, leídas como texto. SIN APLICAR.
 * Lo que cuida: aditiva (columnas NULL, sin tocar filas), lo que admite la base es lo mismo que admite el código, depende de 202611291600 y no la
 * toca, y la reversa no borra una expresión o un idioma aprobados.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EXPRESIONES_DE_LA_VOZ, esIdioma } from '../src/lib/voz/controles'

const MIG = readFileSync(join(__dirname, '../supabase/migrations/202612221800_oficina_perfiles_de_voz_expresion_e_idioma.sql'), 'utf8')
const REV = readFileSync(join(__dirname, '../supabase/reversas/202612221800_oficina_perfiles_de_voz_expresion_e_idioma_REVERSA.sql'), 'utf8')
const sinComentarios = (s: string) => s.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')

describe('202612221800 · expresión e idioma del perfil de voz', () => {
  it('🔴 número único entre las migraciones', () => {
    expect(readdirSync(join(__dirname, '../supabase/migrations')).filter((f) => f.startsWith('202612221800'))).toHaveLength(1)
  })
  it('🔴 aditiva: dos columnas NULL, sin UPDATE, INSERT ni DELETE de filas, y la tabla de 202611291600 no se crea ni se borra aquí', () => {
    const s = sinComentarios(MIG)
    expect(s).toMatch(/ADD COLUMN IF NOT EXISTS expresion text NULL;/)
    expect(s).toMatch(/ADD COLUMN IF NOT EXISTS idioma text NULL;/)
    expect(s).not.toMatch(/\b(UPDATE|INSERT|DELETE)\b/i)
    expect(s).not.toMatch(/CREATE TABLE|DROP TABLE|DROP COLUMN|SET NOT NULL|DEFAULT/i)
    expect(s).toMatch(/aplicar antes 202611291600/)
  })
  it('🔴 la base admite lo mismo que el código: las tres expresiones y el idioma de dos letras', () => {
    const lista = /expresion IN \(([^)]*)\)/.exec(MIG)![1].split(',').map((x) => x.trim().replace(/'/g, ''))
    expect(lista).toEqual([...EXPRESIONES_DE_LA_VOZ])
    const re = new RegExp(/idioma ~ '([^']+)'/.exec(MIG)![1])
    for (const x of ['es', 'en', 'pt', 'EN', 'esp', 'e', '']) expect(re.test(x), x).toBe(esIdioma(x))
  })
  it('🔴 un solo BEGIN/COMMIT y cada bloque $$ cerrado', () => {
    for (const s of [MIG, REV]) {
      expect(s.match(/^BEGIN;$/gm)).toHaveLength(1)
      expect(s.match(/^COMMIT;$/gm)).toHaveLength(1)
      expect((s.match(/DO \$\$/g) ?? []).length).toBe((s.match(/END \$\$;/g) ?? []).length)
    }
  })
  it('🔴 la reversa se niega si algún perfil usa expresión o idioma, y no toca la tabla ni lo demás', () => {
    const s = sinComentarios(REV)
    expect(s).toMatch(/WHERE expresion IS NOT NULL OR idioma IS NOT NULL\) THEN\s+RAISE EXCEPTION/)
    expect(s).toMatch(/DROP COLUMN IF EXISTS expresion;/)
    expect(s).toMatch(/DROP COLUMN IF EXISTS idioma;/)
    expect(s).not.toMatch(/DROP TABLE/)
    expect(s.match(/DROP COLUMN/g)).toHaveLength(2)
  })
})
