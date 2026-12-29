// 29-dic · decisión de Lenovo 07:17Z (S4-14 adoptada): 202612291000 mete el paso `limpieza_de_voz` en la plantilla viva `video_grabado` (cierra el 🟡 2 de CC6/CC7).
// Sin base: se lee el SQL. La ida es EXACTAMENTE `conLaLimpiezaDeVoz(fila viva)` (la misma función que usa la prueba de punta a punta de la conexión),
// la reversa devuelve la fila de antes, y las dos llevan la guarda de vivos del precedente 202611201500 (sin excepción para el que espera al dueño).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { conLaLimpiezaDeVoz, limpiezaEncendida, PASO_LIMPIEZA_DE_VOZ } from '../video/limpieza-de-voz'
import type { Paso } from '../tipos'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612291000_oficina_video_grabado_limpieza_de_voz.sql')
const VUELTA = leer('reversas', '202612291000_oficina_video_grabado_limpieza_de_voz_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const pasoDelSql = (): unknown => JSON.parse(/\$s\$([\s\S]*?)\$s\$/.exec(IDA)![1])
const plano = <T>(x: T): T => JSON.parse(JSON.stringify(x))
// lo que hace el UPDATE de la ida: cada paso, y detrás del paso que nombra el SQL (`WHERE p->>'funcion' = '…'` del LATERAL), el paso del SQL
const anclaDelSql = (): string => /\$s\$::jsonb, 1\s*WHERE p->>'funcion' = '([a-z_]+)'/.exec(sinComentarios(IDA))![1]
const idaSimulada = (pasos: Paso[]): Paso[] => { const a = anclaDelSql(); return pasos.flatMap((p) => (p.funcion === a ? [p, pasoDelSql() as Paso] : [p])) }
// lo que hace el UPDATE de la reversa: todos menos el que nombra el SQL
const quitaDelSql = (): string => /WHERE p->>'funcion' IS DISTINCT FROM '([a-z_]+)'/.exec(sinComentarios(VUELTA))![1]
const vueltaSimulada = (pasos: Paso[]): Paso[] => { const q = quitaDelSql(); return pasos.filter((p) => p.funcion !== q) }
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

describe('202612291000 · la limpieza de voz en video_grabado (apagada)', () => {
  it('🔴 el paso del SQL es EXACTAMENTE el del código', () => {
    expect(pasoDelSql()).toEqual(plano(PASO_LIMPIEZA_DE_VOZ))
  })

  it('🔴 la ida sobre la fila viva da EXACTAMENTE `conLaLimpiezaDeVoz` (el camino que prueba la conexión de punta a punta)', () => {
    const viva = plano(VIDEO_GRABADO_BORRADOR.pasos)
    const despues = idaSimulada(viva)
    expect(despues).toEqual(plano(conLaLimpiezaDeVoz(VIDEO_GRABADO_BORRADOR.pasos)))
    const funciones = despues.map((p) => p.funcion)
    expect(funciones.indexOf('limpieza_de_voz')).toBe(funciones.indexOf('leer_material_grabado') + 1)
    expect(funciones.filter((f) => f === 'limpieza_de_voz')).toHaveLength(1)
    // lo demás, en el mismo orden
    expect(vueltaSimulada(despues)).toEqual(viva)
    // 🟡 CC6 29-dic 07:36Z: la simulación es fiel solo si el SQL ordena igual: cada paso vivo (j = 0) y DETRÁS el nuevo (j = 1), por posición y luego j ascendente
    const ida = sinComentarios(IDA)
    expect(ida).toMatch(/SELECT jsonb_agg\(q ORDER BY i, j\)\n/)
    expect(ida).toMatch(/SELECT p AS q, 0 AS j\n/)
    expect(ida).toMatch(/\$s\$::jsonb, 1\n/)
    expect(ida.match(/ORDER BY/g)).toHaveLength(2) // el del UPDATE y el del chequeo final; ninguno más
  })

  it('🔴 la reversa devuelve EXACTAMENTE la fila de antes', () => {
    const viva = plano(VIDEO_GRABADO_BORRADOR.pasos)
    expect(vueltaSimulada(idaSimulada(viva))).toEqual(viva)
    expect(sinComentarios(VUELTA)).toMatch(/WHERE p->>'funcion' IS DISTINCT FROM 'limpieza_de_voz'/)
  })

  it('🔴 no enciende nada: la plantilla viva no trae `limpiar_voz` y la migración no toca límites, indicaciones, tope ni activo', () => {
    expect(limpiezaEncendida(VIDEO_GRABADO_BORRADOR)).toBe(false)
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s).not.toMatch(/\blimites\s*=/)
      expect(s).not.toMatch(/\bindicaciones\s*=/)
      expect(s).not.toMatch(/\btope_encargo_usd\s*=/)
      expect(s).not.toMatch(/\bactivo\s*=/)
      expect(s).not.toMatch(/familias_activas/)
    }
  })

  it('🔴 guarda de vivos (precedente 202611201500): tabla de encargos bloqueada, fila FOR UPDATE y la guarda DENTRO del UPDATE, sin excepción para el que espera al dueño', () => {
    for (const [nombre, sql] of [['ida', IDA], ['reversa', VUELTA]] as const) {
      const s = sinComentarios(sql)
      expect(s, nombre).toMatch(/SET LOCAL lock_timeout = '5s';/)
      expect(s, nombre).toMatch(/LOCK TABLE public\.oficina_encargos IN SHARE MODE;/)
      expect(s, nombre).toMatch(/SELECT 1 FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_grabado' FOR UPDATE;/)
      // el orden: bloqueo → fila → cambio
      expect(s.indexOf('LOCK TABLE'), nombre).toBeLessThan(s.indexOf('FOR UPDATE'))
      expect(s.indexOf('FOR UPDATE'), nombre).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo g'))
      const u = elUpdate(sql)
      expect(u, nombre).toMatch(/AND NOT EXISTS \(SELECT 1 FROM public\.oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\) AND e\.familia = 'video_grabado'\);/)
      // ninguna excepción por paso o por espera del dueño
      expect(u, nombre).not.toMatch(/ultimo|paso_actual|esperando|aprobar_|NOT IN/)
      expect(s, nombre).toMatch(/IF n <> 1 THEN\s*RAISE EXCEPTION/)
    }
  })

  it('🔴 la ida se niega si ya está el paso o si no hay un único lugar donde ponerlo, y comprueba el orden al final', () => {
    const s = sinComentarios(IDA)
    expect(s).toMatch(/p->>'clave' = 'limpieza_de_voz' OR p->>'funcion' = 'limpieza_de_voz'\)\) THEN\s*RAISE EXCEPTION '202612291000: video_grabado ya tiene/)
    expect(s).toMatch(/p->>'funcion' = 'leer_material_grabado'\) IS DISTINCT FROM 1 THEN\s*RAISE EXCEPTION/)
    expect(s).toMatch(/NOT LIKE '%,leer_material_grabado,limpieza_de_voz,%' THEN\s*RAISE EXCEPTION/)
    expect(s).toMatch(/version = g\.version \+ 1/)
    expect(sinComentarios(VUELTA)).toMatch(/version = g\.version \+ 1/)
  })

  it('cada `DO $$` cierra, y cada archivo abre y cierra su transacción', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect((s.match(/\$\$/g) ?? []).length % 2).toBe(0)
      expect((s.match(/^DO \$\$$/gm) ?? []).length).toBe((s.match(/^END \$\$;$/gm) ?? []).length)
      expect(s.trimStart().startsWith('BEGIN;')).toBe(true)
      expect(s).toMatch(/COMMIT;\nNOTIFY pgrst, 'reload schema';\s*$/)
    }
  })
})
