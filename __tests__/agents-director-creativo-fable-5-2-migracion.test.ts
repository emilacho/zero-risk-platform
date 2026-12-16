/**
 * 16-dic · DECISION de Emilio 18:38Z · el director creativo a Fable 5.2 · la FORMA de la migración y de su reversa (pruebas permanentes · US$ 0).
 * Debe: ampliar `agents_model_check` (los 9 ids vivos + Fable 5.2), cambiar SOLO la fila del director y solo desde Opus 5.5, con guardas antes y después;
 * la reversa devuelve todo y se niega si otro agente usa Fable 5.2. El id nuevo tiene que estar en el mapa del corredor y tener precio (si no, correría en Sonnet).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAPA_DE_MODELOS, PRECIOS_OFICIALES, modeloDeLaFila } from '../services/agent-runner/src/lib/modelo-por-corrida'

const RAIZ = process.cwd()
const MIGRACION = 'supabase/migrations/202612162000_agents_director_creativo_fable_5_2.sql'
const REVERSA = 'supabase/reversas/202612162000_agents_director_creativo_fable_5_2_REVERSA.sql'
const sql = (rel: string): string => fs.readFileSync(path.join(RAIZ, rel), 'utf8').replace(/\r/g, '').split('\n').map((l) => l.replace(/--.*$/, '')).join('\n')
const ids = (s: string): string[] => [...(/ARRAY\[([\s\S]*?)\]/.exec(s)?.[1] ?? '').matchAll(/'([^']+)'::text/g)].map((m) => m[1])
const ANTES = ['claude-haiku', 'claude-sonnet', 'claude-opus', 'claude-haiku-4-5-20251001', 'claude-sonnet-4-6', 'claude-opus-4-6', 'claude-opus-4-7', 'claude-sonnet-5-5', 'claude-opus-5-5']

describe('migración · el director creativo a Fable 5.2', () => {
  it('existe, la reversa también y no está en supabase/migrations; el número 202612162000 es único', () => {
    expect(fs.existsSync(path.join(RAIZ, MIGRACION))).toBe(true)
    expect(fs.existsSync(path.join(RAIZ, REVERSA))).toBe(true)
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202612162000'))).toHaveLength(1)
  })
  it('la restricción conserva los 9 ids de 202610281500 y agrega EXACTAMENTE claude-fable-5-2', () => {
    const anterior = ids(sql('supabase/migrations/202610281500_agents_model_check_opus_5_5.sql'))
    expect(anterior).toEqual(ANTES)
    expect(ids(sql(MIGRACION))).toEqual([...ANTES, 'claude-fable-5-2'])
  })
  it('🔴 cambia SOLO la fila del director y SOLO desde Opus 5.5 (el director de la gran idea no se toca)', () => {
    const s = sql(MIGRACION)
    const updates = [...s.matchAll(/UPDATE public\.agents SET ([\s\S]*?);/g)].map((m) => m[1].replace(/\s+/g, ' ').trim())
    expect(updates).toEqual(["model = 'claude-fable-5-2', updated_at = now() WHERE name = 'creative-director-mesa' AND model = 'claude-opus-5-5'"])
    expect(s).not.toContain('director-gran-idea')
    for (const prohibido of [/\bTRUNCATE\b/i, /\bDELETE\s+FROM\b/i, /\bINSERT\s+INTO\b/i, /\bDROP\s+(TABLE|COLUMN)\b/i]) expect(s, String(prohibido)).not.toMatch(prohibido)
    expect(new Set([...s.matchAll(/public\.([a-z_]+)/g)].map((m) => m[1]))).toEqual(new Set(['agents']))
  })
  it('🔴 guardas: antes exige UNA fila del director en Opus 5.5 y nadie en Fable 5.2; después exige que SOLO el director quedó en Fable 5.2; todo en una transacción', () => {
    const s = sql(MIGRACION)
    expect(s).toMatch(/^\s*BEGIN;/m)
    expect(s).toMatch(/COMMIT;/)
    const guarda = s.indexOf("WHERE name = 'creative-director-mesa' AND model = 'claude-opus-5-5';\n  IF n <> 1")
    expect(guarda).toBeGreaterThan(-1)
    expect(s).toMatch(/SELECT count\(\*\) INTO n FROM public\.agents WHERE model = 'claude-fable-5-2';\n\s*IF n <> 0 THEN RAISE EXCEPTION/)
    expect(guarda).toBeLessThan(s.indexOf('DROP CONSTRAINT'))
    const post = s.lastIndexOf("IF n <> 1 THEN RAISE EXCEPTION 'POST")
    expect(post).toBeGreaterThan(s.indexOf('UPDATE public.agents'))
    expect(s).toMatch(/IF NOT EXISTS \(SELECT 1 FROM public\.agents WHERE name = 'creative-director-mesa' AND model = 'claude-fable-5-2'\) THEN RAISE EXCEPTION/)
    expect(s.indexOf('UPDATE public.agents')).toBeGreaterThan(s.indexOf('ADD CONSTRAINT'))
  })
  it('🔴 la reversa devuelve el director a Opus 5.5 y los 9 ids, y SE NIEGA si otro agente usa Fable 5.2 (antes de tocar nada)', () => {
    const r = sql(REVERSA)
    expect(ids(r)).toEqual(ANTES)
    expect(r).toMatch(/WHERE model = 'claude-fable-5-2' AND name <> 'creative-director-mesa';\n\s*IF n <> 0 THEN RAISE EXCEPTION 'REVERSA ABORTADA/)
    expect(r.replace(/\s+/g, ' ')).toContain("UPDATE public.agents SET model = 'claude-opus-5-5', updated_at = now() WHERE name = 'creative-director-mesa' AND model = 'claude-fable-5-2';")
    expect(r.indexOf('RAISE EXCEPTION')).toBeLessThan(r.indexOf('UPDATE public.agents'))
    expect(r.indexOf('UPDATE public.agents')).toBeLessThan(r.indexOf('DROP CONSTRAINT'))
  })
  it('🔴 el id nuevo lo conoce el corredor y tiene precio oficial (si no, el director correría en Sonnet)', () => {
    expect(MAPA_DE_MODELOS['claude-fable-5-2']).toBe('claude-fable-5-2')
    expect(modeloDeLaFila('claude-fable-5-2')).toEqual({ id: 'claude-fable-5-2', conocido: true })
    expect(PRECIOS_OFICIALES['claude-fable-5-2']).toEqual({ entrada: 8, salida: 40, lecturaCache: 0.2 })
    // todos los ids que admite la restricción nueva los conoce el corredor (ninguna fila válida cae en silencio)
    for (const id of ids(sql(MIGRACION))) expect(modeloDeLaFila(id).conocido, id).toBe(true)
  })
})
