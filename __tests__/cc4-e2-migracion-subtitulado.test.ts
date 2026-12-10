/**
 * 10-dic · E2 (CC4 · encargo «subtítulos: los hace el agente») · la migración 202612102000 y su gemela en código (`conSubtitulado`).
 * Fixtures REALES: la plantilla `video_mesa` viva (v9, leída el 10-dic) y lo que la migración escribió sobre ella en un ensayo DESHECHO
 * (una transacción terminada en excepción: nada quedó escrito). En el mismo ensayo, la reversa devolvió la v9 exacta (pasos y límites).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { conSubtitulado, INDICACION_DEL_SUBTITULADO, pasosDelSubtitulado, PASO_COMPONER_SUBTITULOS, PASO_SUBTITULAR, subtituladoEncendido } from '../src/lib/oficina/video/subtitulado'
import { FUNCIONES_REGISTRADAS, validarPlantilla } from '../src/lib/oficina/plantilla'
import { ESQUEMAS } from '../src/lib/oficina/salida'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202612102000_oficina_video_subtitulado_agente'
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8'))
const rev = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))
const leer = (f: string) => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures', f), 'utf8')); return x }
const V9 = leer('video-mesa-v9-2026-12-10.json') as Plantilla & { version: number }
const IDA = leer('video-mesa-v10-subtitulado-202612102000.json') as { pasos: Plantilla['pasos']; limites: Plantilla['limites']; indicaciones: Plantilla['indicaciones']; version: number }
const claves = (pl: Pick<Plantilla, 'pasos'>) => pl.pasos.map((p) => p.clave)

describe('E2 · encender el subtitulado del agente: el código', () => {
  it('🔴 el código da EXACTAMENTE lo que escribió la migración sobre la plantilla viva', () => {
    const c = conSubtitulado(structuredClone(V9))
    expect(c.pasos).toEqual(IDA.pasos)
    expect(c.limites).toEqual(IDA.limites)
    expect(c.indicaciones).toEqual(IDA.indicaciones)
    expect(IDA.version).toBe(V9.version + 1)
  })
  it('🔴 en la viva (con director) los 2 pasos van tras `unir_dirigido`; el margen sube 14 (2 × 7 vueltas posibles)', () => {
    const k = claves(IDA)
    const i = k.indexOf('unir_dirigido')
    expect(k.slice(i, i + 3)).toEqual(['unir_dirigido', PASO_SUBTITULAR, PASO_COMPONER_SUBTITULOS])
    expect(k.filter((x) => x !== PASO_SUBTITULAR && x !== PASO_COMPONER_SUBTITULOS)).toEqual(claves(V9))
    expect(IDA.limites.margen - V9.limites.margen).toBe(14)
  })
  it('🔴 las reglas de video-editor se SUMAN a las que tenga, no pisan las de otros agentes; y no se suman dos veces', () => {
    expect(IDA.indicaciones['video-editor']).toEqual(INDICACION_DEL_SUBTITULADO)
    const { 'video-editor': _ve, ...otras } = IDA.indicaciones
    expect(otras).toEqual(V9.indicaciones)
    const previa = { regla: 'una regla de antes', aplica: 'guia' }
    const conPrevia = { ...structuredClone(V9), indicaciones: { ...V9.indicaciones, 'video-editor': [previa] } }
    expect(conSubtitulado(conPrevia).indicaciones['video-editor']).toEqual([previa, ...INDICACION_DEL_SUBTITULADO])
    const yaEsta = { ...structuredClone(V9), indicaciones: { ...V9.indicaciones, 'video-editor': [INDICACION_DEL_SUBTITULADO[1]] } }
    expect(() => conSubtitulado(yaEsta)).toThrow(/ya tiene la indicación/)
  })
  it('🔴 la viva está apagada y la encendida, encendida; no se agrega ningún reparo de la validación de plantillas', () => {
    expect(subtituladoEncendido(V9)).toBe(false)
    expect(subtituladoEncendido(IDA as unknown as Plantilla)).toBe(true)
    expect(validarPlantilla(conSubtitulado(structuredClone(V9)))).toEqual(validarPlantilla(structuredClone(V9)))
  })
  it('🔴 lo que la migración inserta es lo que el código define (la función `video` registrada y el esquema existe)', () => {
    for (const p of pasosDelSubtitulado()) expect(sql).toContain(`$paso$${JSON.stringify(p)}$paso$`)
    expect(sql).toContain(`$ind$${JSON.stringify(INDICACION_DEL_SUBTITULADO)}$ind$`)
    expect(rev).toContain(`$ind$${JSON.stringify(INDICACION_DEL_SUBTITULADO)}$ind$`)
    expect(FUNCIONES_REGISTRADAS).toContain('video')
    expect(ESQUEMAS['subtitulado.v1']).toBeDefined()
  })
})

describe('E2 · la migración y su reversa: las guardas', () => {
  it('🔴 la ida se niega con encargos vivos, plantilla ausente o doble, paso video no único, pasos o llave ya puestos, margen no numérico', () => {
    for (const g of ['hay encargos de la oficina vivos', 'video_mesa no tiene limites.video.segundos_max', 'no hay exactamente una plantilla video_mesa', 'no tiene exactamente un paso video', 'los pasos del subtitulado ya existen', 'limites.video.subtitulado ya existe', 'el margen de video_mesa no es un número', 'la indicación del subtitulado ya está']) expect(sql).toContain(g)
  })
  it('🔴 n12 de CC6 · la guarda de segundos_max mira el TIPO (número) y que sea > 0, no solo su mensaje', () => {
    const g = /IF \(SELECT jsonb_typeof\(limites->'video'->'segundos_max'\) FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM 'number'\s+OR \(SELECT \(limites->'video'->>'segundos_max'\)::numeric FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) <= 0 THEN\s+RAISE EXCEPTION '202612102000: video_mesa no tiene limites\.video\.segundos_max/
    expect(sql.replace(/\r\n/g, '\n')).toMatch(g)
  })
  it('🔴 la ida comprueba después: llave encendida, límites intactos salvo la llave, margen exacto, 2 pasos más, en su lugar; y es una transacción', () => {
    for (const g of ['el subtitulado no quedó encendido', 'limites.video cambió en algo más que subtitulado', 'el margen no subió lo contado', 'no quedaron exactamente 2 pasos más', 'no quedaron justo después del paso que une', 'las indicaciones cambiaron en algo más']) expect(sql).toContain(g)
    expect(sql).toMatch(/^\s*BEGIN;/m)
    expect(sql).toMatch(/^\s*COMMIT;/m)
    expect(sql).toContain('version = t.version + 1')
  })
  it('🔴 la reversa quita solo lo suyo: los 2 pasos, la llave y el mismo margen; con sus guardas antes y después', () => {
    for (const g of ['hay encargos de la oficina vivos', 'el subtitulado no está encendido', 'no hay exactamente un paso subtitular y uno componer_subtitulos', 'ya no están justo después del paso que une', 'el margen no bajó lo contado', 'no quedaron exactamente 2 pasos menos', 'quedó un paso del subtitulado', 'la indicación del subtitulado no está entera', 'cambiaron las indicaciones de otros agentes', 'quedó una regla de la indicación']) expect(rev).toContain(g)
    expect(rev).toContain("(t.limites->'video') - 'subtitulado'")
    expect(rev).toContain("NOT IN ('subtitular', 'componer_subtitulos')")
    expect(rev).not.toMatch(/\bDELETE\b|\bDROP TABLE\b(?! IF)/)
  })
})
