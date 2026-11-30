/**
 * 29-nov · Sprint 3 · M4a (CC4) · la migración que ENCIENDE la composición del video (`limites.video.componer = true` en `video_mesa`).
 * Sin base: la forma del archivo. Escribe UNA llave (jsonb_set), se niega con encargos vivos o si la llave ya existe, verifica lo escrito,
 * y la reversa vive fuera de `migrations` (una herramienta de migraciones la correría sola). El código lee la llave con `componerEncendido`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { componerEncendido } from '../src/lib/oficina/orquestador-video'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202611291500_oficina_video_componer_encendido'
const MIGRACION = path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`)
const REVERSA = path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`)
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(MIGRACION, 'utf8'))
const rev = sinComentarios(fs.readFileSync(REVERSA, 'utf8'))

describe('M4a · encender la composición del video', () => {
  it('el número de migración es único', () => {
    const iguales = fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202611291500'))
    expect(iguales).toEqual([`${NOMBRE}.sql`])
  })
  it('escribe UNA llave de video_mesa con jsonb_set y nada más', () => {
    expect(sql.match(/UPDATE public\.\w+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
    expect(sql).toMatch(/SET limites = jsonb_set\(limites, '\{video,componer\}', 'true'::jsonb, true\),\s*version = version \+ 1\s*WHERE familia = 'video_mesa';/)
    expect(sql).not.toMatch(/tope_encargo_usd\s*=/)
    for (const peligro of [/DROP /i, /TRUNCATE/i, /DELETE\s+FROM/i, /ALTER TABLE/i, /INSERT INTO/i]) expect(sql).not.toMatch(peligro)
    expect(sql.trim()).toMatch(/^BEGIN;[\s\S]*COMMIT;$/)
  })
  it('se niega con encargos vivos (salvo los parados esperando al dueño), si la llave ya existe o si no hay limites.video; y verifica lo escrito', () => {
    expect(sql).toMatch(/e\.estado IN \('abierto', 'en_paso'\)/)
    expect(sql).toMatch(/t\.tipo = 'dueno'/)
    expect(sql).toMatch(/RAISE EXCEPTION '202611291500: hay encargos de la oficina vivos/)
    expect(sql).toMatch(/limites->'video' \? 'componer'[\s\S]*RAISE EXCEPTION '202611291500: limites\.video\.componer ya existe/)
    expect(sql).toMatch(/jsonb_typeof\(limites->'video'\)[\s\S]*IS DISTINCT FROM 'object'/)
    expect(sql).toMatch(/limites->'video'->'componer'[^;]*IS DISTINCT FROM 'true'::jsonb THEN\s*RAISE EXCEPTION '202611291500: la composición no quedó encendida'/)
  })
  it('la reversa existe fuera de migrations, quita solo esa llave y se niega si no está encendida', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).some((f) => /REVERSA/i.test(f))).toBe(false)
    expect(rev).toMatch(/jsonb_set\(limites, '\{video\}', \(limites->'video'\) - 'componer'\)/)
    expect(rev).toMatch(/IS DISTINCT FROM 'true'::jsonb THEN\s*RAISE EXCEPTION '202611291500 \(reversa\): limites\.video\.componer no está encendida/)
    expect(rev).toMatch(/e\.estado IN \('abierto', 'en_paso'\)/)
    expect(rev.match(/UPDATE public\.\w+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
  })
  it('lo que escribe es lo que el código lee: `componer: true` enciende; sin la llave (la reversa), apagada', () => {
    const pl = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Plantilla
    expect(componerEncendido(pl({ resolucion: '720p', componer: true }))).toBe(true)
    expect(componerEncendido(pl({ resolucion: '720p' }))).toBe(false)
    expect(componerEncendido(pl({ componer: 'true' }))).toBe(false)
  })
})
