/**
 * 21-dic · M16 (C) · CC4 · ENCENDER EL GRIS EN LA PROPUESTA · la migración 202612220100 (ESCRITA Y SIN APLICAR: la base está inactiva) y su gemela en código.
 * Fixture REAL: la plantilla `video_mesa` v12 (lo que 202612131200 escribió sobre la viva). No hay ensayo deshecho contra la base todavía:
 * cuando la base vuelva, antes de aplicar, se corre la ida en una transacción terminada en excepción y se compara con `conEnsayoEnLaPropuesta`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { conEnsayoEnLaPropuesta, ensayoEnLaPropuestaEncendido, PASO_DEL_ENSAYO_3D_PROPUESTAS, FUNCION_ENSAYO_3D_PROPUESTAS } from '../src/lib/oficina/video/ensayo-del-plano'
import { validarPlantilla } from '../src/lib/oficina/plantilla'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202612220100_oficina_video_gris_en_la_propuesta'
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8'))
const rev = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))
const leer = (f: string) => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures', f), 'utf8')); return x }
const V12 = leer('video-mesa-v12-kit-202612131200.json') as Plantilla & { version: number }
const funciones = (pl: Pick<Plantilla, 'pasos'>) => pl.pasos.map((p) => p.funcion ?? p.clave)

describe('M16 (C) · encender el gris en la propuesta: el código sobre la viva', () => {
  it('🔴 la viva está apagada; encendida, el paso va JUSTO antes de la parada del dueño y los demás no cambian ni de orden', () => {
    expect(ensayoEnLaPropuestaEncendido(V12.limites as Record<string, unknown>)).toBe(false)
    const c = conEnsayoEnLaPropuesta(structuredClone(V12))
    const i = funciones(c).indexOf(FUNCION_ENSAYO_3D_PROPUESTAS)
    expect(funciones(c).slice(i - 1, i + 2)).toEqual(['borrador_video', 'ensayo_3d_propuestas', 'aprobar_propuestas'])
    expect(c.pasos.filter((p) => p.funcion !== FUNCION_ENSAYO_3D_PROPUESTAS)).toEqual(V12.pasos)
    expect(ensayoEnLaPropuestaEncendido(c.limites as Record<string, unknown>)).toBe(true)
  })
  it('🔴 el margen sube lo que el paso puede repetirse: en la viva, aprobar 2 + revisar imágenes 1 + pedido 1 + mirar video 1 + jefatura 6 = 11', () => {
    const c = conEnsayoEnLaPropuesta(structuredClone(V12))
    expect(c.limites.margen - V12.limites.margen).toBe(11)
  })
  it('🔴 la llave entra en `limites.video` sin tocar las demás llaves de video ni de límites; no suma reparos a la validación', () => {
    const c = conEnsayoEnLaPropuesta(structuredClone(V12))
    const { ensayo_en_la_propuesta, ...restoVideo } = c.limites.video as Record<string, unknown>
    expect(ensayo_en_la_propuesta).toBe(true)
    expect(restoVideo).toEqual(V12.limites.video)
    const { margen: _m1, video: _v1, ...resto } = c.limites
    const { margen: _m2, video: _v2, ...restoViva } = V12.limites
    expect(resto).toEqual(restoViva)
    expect(validarPlantilla(c)).toEqual(validarPlantilla(structuredClone(V12)))
  })
})

describe('M16 (C) · la migración y su reversa', () => {
  it('🔴 el paso que escribe la migración es el mismo del código', () => {
    const m = sql.match(/\$paso\$(\{.*?\})\$paso\$/)
    expect(m).not.toBeNull()
    expect(JSON.parse(m![1])).toEqual(PASO_DEL_ENSAYO_3D_PROPUESTAS)
  })
  it('🔴 ida y vuelta cuentan las repeticiones igual que el código: desde la parada en adelante, hacia un paso ANTERIOR a la parada', () => {
    const regla = /WHERE a\.o >= apr\.o AND a\.p \? 'vuelve_a'\s+AND EXISTS \(SELECT 1 FROM ord d WHERE d\.p->>'clave' = a\.p->'vuelve_a'->>'paso' AND d\.o < apr\.o\)/
    expect(sql).toMatch(regla)
    expect(rev).toMatch(regla)
    expect(sql).toMatch(/'margen', \(t\.limites->>'margen'\)::numeric \+ repeticiones\.n/)
    expect(rev).toMatch(/'margen', \(t\.limites->>'margen'\)::numeric - repeticiones\.n/)
    expect(sql).toMatch(/SELECT \$paso\$.*\$paso\$::jsonb, apr\.o - 0\.5 FROM apr/)
  })
  it('🔴 ida y vuelta tocan SOLO su llave dentro de limites.video, con foto antes y post-chequeo', () => {
    expect(sql).toContain(`'video', (t.limites->'video') || '{"ensayo_en_la_propuesta": true}'::jsonb,`)
    expect(rev).toContain(`'video', (t.limites->'video') - 'ensayo_en_la_propuesta',`)
    expect(sql).toMatch(/CREATE TEMP TABLE antes_202612220100 ON COMMIT DROP AS\s+SELECT limites->'video' AS video FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa';\s+WITH g AS/)
    expect(sql).toMatch(/IF \(SELECT \(limites->'video'\) - 'ensayo_en_la_propuesta' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT video FROM antes_202612220100\) THEN\s+RAISE EXCEPTION/)
    expect(rev).toMatch(/IF \(SELECT limites->'video' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT video - 'ensayo_en_la_propuesta' FROM antes_202612220100_rev\) THEN\s+RAISE EXCEPTION/)
    for (const s of [sql, rev]) {
      expect(s).toMatch(/,ensayo_3d_propuestas,aprobar_propuestas,/)
      expect(s).toMatch(/version = t\.version \+ 1/)
    }
  })
  it('🔴 cada guarda FRENA (RAISE EXCEPTION), no avisa', () => {
    const frenos = (s: string, pref: string, mensajes: string[]) => { for (const m of mensajes) expect(s, m).toContain(`RAISE EXCEPTION '${pref}${m}`) }
    frenos(sql, '202612220100: ', ['hay encargos vivos de video_mesa', 'no hay exactamente una plantilla video_mesa', 'el ensayo 3D no está encendido', 'video_mesa no tiene exactamente un paso aprobar_propuestas', 'el paso ensayo_3d_propuestas ya existe', 'limites.video.ensayo_en_la_propuesta ya existe', 'el margen de video_mesa no es un número', 'el gris en la propuesta no quedó encendido', 'limites.video cambió', 'el paso ensayo_3d_propuestas no quedó justo antes'])
    frenos(rev, '202612220100 REVERSA: ', ['hay encargos vivos de video_mesa', 'no hay exactamente una plantilla video_mesa', 'el gris en la propuesta no está encendido', 'no hay exactamente un paso ensayo_3d_propuestas', 'el gris ya no está justo antes', 'la llave del gris no se quitó', 'limites.video cambió', 'el paso del gris no se quitó'])
    expect(`${sql}\n${rev}`).not.toMatch(/RAISE (NOTICE|WARNING|INFO|LOG|DEBUG)/)
    for (const s of [sql, rev]) expect((s.match(/^DO \$\$$/gm) ?? []).length).toBe((s.match(/^END \$\$;$/gm) ?? []).length)
  })
  // 22-dic · pedido de CC6 (#1408 🟡): cada guarda se nombra con su condición pegada a SU freno, no basta con que exista el RAISE
  const guarda = (s: string, condicion: string, mensaje: string) => {
    const e = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
    expect(s, mensaje).toMatch(new RegExp(`${e(condicion)} THEN\\s+RAISE EXCEPTION '${e(mensaje)}`))
  }
  it('🔴 la ida frena si el ensayo 3D no está encendido: pide la llave Y el paso `ensayo_3d` (s8)', () => {
    guarda(sql,
      `IF (SELECT limites->'video'->'ensayo_3d' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb
     OR NOT EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'ensayo_3d')`,
      '202612220100: el ensayo 3D no está encendido')
  })
  it('🔴 la ida frena si el paso o la llave del gris ya existen (s7)', () => {
    guarda(sql,
      `IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND (p->>'funcion' = 'ensayo_3d_propuestas' OR p->>'clave' = 'ensayo_3d_propuestas'))`,
      '202612220100: el paso ensayo_3d_propuestas ya existe')
    guarda(sql,
      `IF (SELECT coalesce(limites->'video' ? 'ensayo_en_la_propuesta', false) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')`,
      '202612220100: limites.video.ensayo_en_la_propuesta ya existe')
  })
  it('🔴 la reversa QUITA el paso del gris y lo comprueba después (r8 + r5): si no, apagaría la llave y dejaría el paso puesto', () => {
    expect(rev).toMatch(/ord AS \(\s+SELECT z\.p, z\.o FROM g, jsonb_array_elements\(g\.pasos\) WITH ORDINALITY z\(p, o\) WHERE z\.p->>'funcion' IS DISTINCT FROM 'ensayo_3d_propuestas'\s+\)/)
    expect(rev).toMatch(/nuevos AS \(\s+SELECT jsonb_agg\(ord\.p ORDER BY ord\.o\) AS pasos FROM ord\s+\)/)
    expect(rev).toMatch(/SET pasos = nuevos\.pasos,/)
    guarda(rev,
      `IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'ensayo_3d_propuestas')`,
      '202612220100 REVERSA: el paso del gris no se quitó')
  })
  // 22-dic · 🔴 de CC7 (#1408): el motor ubica al encargo por POSICIÓN; uno parado en el dueño quedaría trabado. Misma guarda que 202611201500
  it('🔴 ida y reversa se niegan con CUALQUIER encargo vivo de video_mesa (también el que espera al dueño), con la tabla bloqueada hasta el COMMIT', () => {
    for (const [s, pref] of [[sql, '202612220100: '], [rev, '202612220100 REVERSA: ']] as const) {
      guarda(s,
        `IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa')`,
        `${pref}hay encargos vivos de video_mesa`)
      expect(s, pref).not.toMatch(/oficina_turnos/)
      expect(s, pref).toMatch(/^BEGIN;\s+SET LOCAL lock_timeout = '5s';\s+LOCK TABLE public\.oficina_encargos IN SHARE MODE;\s+SELECT 1 FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;\s+DO \$\$$/m)
    }
  })
  it('🔴 el número de la migración es único en la carpeta', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202612220100'))).toEqual([`${NOMBRE}.sql`])
  })
})
