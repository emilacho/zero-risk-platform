// 30-dic · Emilio dice SÍ a activar video_grabado (Lenovo 18:28Z) · CC5 · 202612302220 alinea la fila viva (v3, sin mesa) con el código;
// 202612302221 la activa (CC7 21:19Z: `activo` también por migración certificada). Sin base: se lee el SQL y se compara con el CÓDIGO y con la
// FOTO de la fila viva v3 (solo lectura, 30-dic). El ensayo en un Postgres en memoria (pglite, 37/37) está en la evidencia de CC5 del 30-dic.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VIDEO_GRABADO_BORRADOR as C } from '../plantillas/video-grabado'
import { conLaLimpiezaDeVoz, FUNCION_LIMPIEZA_DE_VOZ } from '../video/limpieza-de-voz'
import { aplicarTopesPorDuracion } from '../topes-por-duracion'
import type { Plantilla } from '../tipos'
import VIVA from './fixtures/video-grabado-fila-viva-v3-2026-12-30.json'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const N = '202612302220', A = '202612302221'
const IDA = leer('migrations', `${N}_oficina_video_grabado_alinea_con_el_codigo.sql`)
const REV = leer('reversas', `${N}_oficina_video_grabado_alinea_con_el_codigo_REVERSA.sql`)
const ACT = leer('migrations', `${A}_oficina_video_grabado_activa.sql`)
const ACTR = leer('reversas', `${A}_oficina_video_grabado_activa_REVERSA.sql`)
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
/** todas las apariciones de un literal `$k$…$k$` (deben ser iguales entre sí) */
const tomas = (sql: string, k: string): unknown[] => [...sql.matchAll(new RegExp(`\\$${k}\\$([\\s\\S]*?)\\$${k}\\$`, 'g'))].map((m) => JSON.parse(m[1]))
const toma = (sql: string, k: string): unknown => {
  const t = tomas(sql, k)
  expect(t.length, `${k} aparece`).toBeGreaterThan(0)
  for (const x of t) expect(x, `${k}: todas las copias iguales`).toEqual(t[0])
  return t[0]
}
const plano = <T>(x: T): T => JSON.parse(JSON.stringify(x))
const LLAVES = ['limpiar_voz', 'reglas_del_editor', 'guia_de_corte']
const viva = plano(VIVA) as unknown as { version: number; activo: boolean; tope_encargo_usd: number; max_rondas: number; pasos: Plantilla['pasos']; indicaciones: Plantilla['indicaciones']; limites: Record<string, unknown> & { video: Record<string, unknown> } }
const { video: videoViva, ...limVivaSinVideo } = viva.limites
const PASOS = plano(conLaLimpiezaDeVoz(C.pasos))
/** la fila tal como queda tras la ida (lo que hace el SET, con los literales del SQL) */
const alineada = (): Plantilla => {
  const lim = toma(IDA, 'lim') as Record<string, unknown> & { video: Record<string, unknown> }
  return { ...C, pasos: toma(IDA, 'pasos') as Plantilla['pasos'], indicaciones: toma(IDA, 'ind') as Plantilla['indicaciones'], limites: { ...lim, video: { ...videoViva, ...lim.video } } } as unknown as Plantilla
}

describe('la foto de la fila viva de video_grabado (30-dic, después de la 25)', () => {
  it('🔴 v3, apagada, tope 5, sin mesa, con la limpieza y `limpiar_voz: true`', () => {
    expect(viva).toMatchObject({ version: 3, activo: false, tope_encargo_usd: 5, max_rondas: 2 })
    expect(viva.pasos.map((p) => p.clave)).not.toContain('mesa')
    expect(viva.pasos.some((p) => p.funcion === FUNCION_LIMPIEZA_DE_VOZ)).toBe(true)
    expect(videoViva.limpiar_voz).toBe(true)
  })
})

describe(`${N} · alinea video_grabado con el código (sigue apagada)`, () => {
  it('🔴 escribe EXACTAMENTE el código (pasos con la limpieza en su lugar, indicaciones, límites) y la guarda exige EXACTAMENTE la foto v3', () => {
    expect(toma(IDA, 'pasos')).toEqual(PASOS)
    expect(toma(IDA, 'ind')).toEqual(plano(C.indicaciones))
    expect(toma(IDA, 'lim')).toEqual(plano(C.limites))
    expect(toma(IDA, 'pasos_antes')).toEqual(viva.pasos)
    expect(toma(IDA, 'ind_antes')).toEqual(viva.indicaciones)
    expect(toma(IDA, 'lim_antes')).toEqual(limVivaSinVideo)
    expect(toma(IDA, 'video_antes')).toEqual(Object.fromEntries(Object.entries(videoViva).filter(([k]) => !LLAVES.includes(k))))
    expect(IDA).toMatch(/\(SELECT tope_encargo_usd FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_grabado'\) IS DISTINCT FROM 5\.00 THEN/)
    expect(IDA).toMatch(/tope_encargo_usd = 12\.00,\n\s+max_rondas = 2,/)
  })
  it('🔴 la alineada: la mesa antes del montaje, la limpieza justo después del material, `limpiar_voz` conservada, y carga sin errores', () => {
    const pl = alineada()
    const claves = pl.pasos.map((p) => p.clave)
    expect(claves.indexOf('mesa')).toBeGreaterThan(-1)
    expect(claves.indexOf('mesa')).toBeLessThan(claves.indexOf('montar'))
    expect(pl.pasos[claves.indexOf('leer_material') + 1].funcion).toBe(FUNCION_LIMPIEZA_DE_VOZ)
    expect((pl.limites.video as Record<string, unknown>).limpiar_voz).toBe(true)
    expect((pl.limites.video as Record<string, unknown>).material_grabado).toBe(true)
    expect(pl.limites.mesa).toBe(true)
    expect(aplicarTopesPorDuracion(pl).errores).toEqual([])
  })
  it('🔴 conserva las llaves de limites.video: video = la de hoy || la del código; la post-comprobación exige `limpiar_voz` en true', () => {
    expect(sinComentarios(IDA)).toContain(`jsonb_build_object('video', (g.limites->'video') || ($lim$`)
    expect(sinComentarios(IDA)).toContain(`(limites->'video') - ARRAY['limpiar_voz', 'reglas_del_editor', 'guia_de_corte']`)
    expect(sinComentarios(IDA)).toMatch(/limites->'video'->'limpiar_voz' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_grabado'\) IS DISTINCT FROM 'true'::jsonb/)
  })
  it('🔴 la guarda «nunca corrió» (CUALQUIER encargo de video_grabado) va DENTRO del UPDATE, con la tabla de encargos bloqueada', () => {
    const s = sinComentarios(IDA)
    expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
    expect(s.indexOf('LOCK TABLE')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
    expect(s).toContain("WHERE g.familia = 'video_grabado' AND g.activo = false\n    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.familia = 'video_grabado');")
    expect(s).toMatch(/IF n <> 1 THEN\s+RAISE EXCEPTION '202612302220: video_grabado ya tiene encargos/)
  })
  it('🔴 no enciende nada: ni `activo`, ni la config; un solo UPDATE, a la plantilla', () => {
    for (const sql of [IDA, REV]) {
      const s = sinComentarios(sql)
      expect(s).not.toMatch(/\bactivo\s*=\s*true\s*[,;\n]|SET\s+activo/i)
      expect(s).not.toMatch(/UPDATE\s+public\.oficina_config|\bINSERT\b|\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i)
      expect(s.match(/UPDATE public\.[a-z_]+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s.trimEnd().endsWith("NOTIFY pgrst, 'reload schema';")).toBe(true)
      expect(s.indexOf('COMMIT;')).toBeGreaterThan(s.lastIndexOf('END $$;'))
    }
  })
  it('🔴 la reversa devuelve EXACTAMENTE la foto v3 (tope 5) quitando solo `material_grabado`, y se niega encendida', () => {
    expect(toma(REV, 'pasos_antes')).toEqual(viva.pasos)
    expect(toma(REV, 'ind_antes')).toEqual(viva.indicaciones)
    expect(toma(REV, 'lim_antes')).toEqual(limVivaSinVideo)
    expect(toma(REV, 'pasos')).toEqual(PASOS)
    expect(sinComentarios(REV)).toContain(`jsonb_build_object('video', (g.limites->'video') - 'material_grabado')`)
    expect(REV).toMatch(/tope_encargo_usd = 5\.00,/)
    expect(REV).toMatch(/está encendida; primero la reversa de 202612302221/)
    expect(sinComentarios(REV)).toContain("WHERE g.familia = 'video_grabado' AND g.activo = false\n    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.familia = 'video_grabado');")
  })
  it('🔴 la reversa (quita la mesa y corre las posiciones) se niega con CUALQUIER encargo de video_grabado, no solo los vivos: un «cotizado» vuelve al motor', () => {
    const s = sinComentarios(REV)
    expect(s).not.toMatch(/e\.estado IN/)
    expect(s).toMatch(/IF n <> 1 THEN\s+RAISE EXCEPTION 'REVERSA 202612302220: video_grabado ya tiene encargos o se encendió; si ya corrió, se apaga con la reversa de 202612302221/)
  })
  it('🔴 cada DO $$ tiene su END $$; y no hay signos sueltos fuera de los literales', () => {
    for (const sql of [IDA, REV, ACT, ACTR]) {
      expect(sql.match(/^DO \$\$$/gm)?.length).toBe(sql.match(/^END \$\$;$/gm)?.length)
      expect(sinComentarios(sql).replace(/\$(pasos|ind|lim|video)(_antes)?\$[\s\S]*?\$\1\2\$/g, '').replace(/\$\$/g, '')).not.toMatch(/\$/)
    }
  })
})

describe(`${A} · activa video_grabado (después de la alineación)`, () => {
  it('🔴 enciende las DOS puertas: `activo = true` y video_grabado en familias_activas (sin repetir); nada más', () => {
    const s = sinComentarios(ACT)
    expect(s).toContain('SET activo = true, version = g.version + 1')
    expect(s).toContain("SET familias_activas = array_append(c.familias_activas, 'video_grabado'), actualizado_en = now()")
    expect(s).toContain("WHERE c.id = 1 AND NOT ('video_grabado' = ANY(c.familias_activas));")
    expect(s.match(/UPDATE public\.[a-z_]+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo', 'UPDATE public.oficina_config'])
    expect(s).not.toMatch(/\bpasos\s*=|\blimites\s*=|\bindicaciones\s*=|tope_encargo_usd\s*=\s*\d/)
  })
  it('🔴 se niega si no está alineada (los pasos EXACTOS del código y tope 12) y con un encargo vivo, dentro del UPDATE', () => {
    expect(toma(ACT, 'pasos')).toEqual(PASOS)
    expect(ACT).toMatch(/IS DISTINCT FROM 12\.00 THEN\s+RAISE EXCEPTION '202612302221: video_grabado no está alineada con el código; primero 202612302220'/)
    const s = sinComentarios(ACT)
    expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
    expect(s).toContain("AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');")
    expect(s).toMatch(/video_grabado no quedó encendida/)
  })
  it('🔴 la reversa apaga las dos puertas y no toca pasos ni límites', () => {
    const s = sinComentarios(ACTR)
    expect(s).toContain('SET activo = false, version = g.version + 1')
    expect(s).toContain("SET familias_activas = array_remove(c.familias_activas, 'video_grabado'), actualizado_en = now()")
    expect(s).not.toMatch(/\bpasos\s*=|\blimites\s*=|\bindicaciones\s*=/)
    expect(s).toContain("AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');")
  })
})

describe('los números', () => {
  it('🔴 únicos en la carpeta y después de los encendidos 22/23/24', () => {
    const todas = fs.readdirSync(path.join(RAIZ, 'supabase', 'migrations')).map((x) => x.slice(0, 12))
    for (const n of [N, A]) expect(todas.filter((x) => x === n), n).toHaveLength(1)
    expect(Number(N)).toBeGreaterThan(202612302212)
  })
})
