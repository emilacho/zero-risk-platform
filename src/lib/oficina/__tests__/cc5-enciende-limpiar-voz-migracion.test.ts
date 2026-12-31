// 30-dic · Emilio dijo SÍ a encender la limpieza (vía Lenovo 17:50Z); Lenovo 18:27Z: sí a (a), y NO activar el grabado.
// 202612301930 enciende SOLO `limites.video.limpiar_voz` en video_grabado. Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva
// (`fixtures/video-grabado-fila-viva-2026-12-30.json`, leída en solo lectura). La reversa quita la llave y devuelve los límites de antes.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { limpiezaEncendida } from '../video/limpieza-de-voz'
import FILA_VIVA from './fixtures/video-grabado-fila-viva-2026-12-30.json'
import type { Plantilla } from '../tipos'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612301930_oficina_video_grabado_enciende_limpiar_voz.sql')
const VUELTA = leer('reversas', '202612301930_oficina_video_grabado_enciende_limpiar_voz_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]
const plano = <T>(x: T): T => JSON.parse(JSON.stringify(x))
type Fila = { familia: string; version: number; activo: boolean; pasos: unknown[]; limites: Record<string, unknown> & { video?: Record<string, unknown> } }
const viva = (): Fila => plano(FILA_VIVA) as unknown as Fila

// lo que hace el SET de la ida: `jsonb_set(limites, '{video,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL
function idaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{video,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
  expect(m, 'el SET de la ida no tiene la forma esperada').not.toBeNull()
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: { ...(f.limites.video ?? {}), [m![1]]: JSON.parse(m![2]) } } }
}
// lo que hace el SET de la reversa: `(g.limites->'video') - '<llave>'`
function vueltaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{video\}', \(g\.limites->'video'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(VUELTA))
  expect(m, 'el SET de la reversa no tiene la forma esperada').not.toBeNull()
  const { [m![1]]: _fuera, ...resto } = f.limites.video ?? {}
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: resto } }
}

describe('202612301930 · enciende la llave de la limpieza de voz en video_grabado (sin activar el grabado)', () => {
  it('🔴 sobre la fila viva: SOLO aparece `limpiar_voz: true`; pasos, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(limpiezaEncendida(antes as unknown as Plantilla)).toBe(false)
    const despues = idaSimulada(antes)
    expect(limpiezaEncendida(despues as unknown as Plantilla)).toBe(true)
    expect(despues.limites.video).toEqual({ ...antes.limites.video, limpiar_voz: true })
    expect({ ...despues.limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(despues.pasos).toEqual(antes.pasos)
    expect(despues.activo).toBe(false)
    expect(despues.version).toBe(antes.version + 1)
  })

  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,limpiar_voz}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN`)
  })

  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const antes = viva()
    const ida = idaSimulada(antes)
    const vuelta = vueltaSimulada(ida)
    expect(vuelta.limites).toEqual(antes.limites)
    expect(vuelta.pasos).toEqual(antes.pasos)
    expect(vuelta.limites.video).not.toHaveProperty('limpiar_voz')
  })

  it('🔴 ninguna de las dos activa la plantilla ni toca los pasos (Lenovo 18:27Z: activar es decisión de Emilio)', () => {
    for (const sql of [IDA, VUELTA]) {
      const u = elUpdate(sql)
      expect(u).not.toMatch(/\bactivo\b/)
      expect(u).not.toMatch(/\bpasos\s*=/)
      expect(u).not.toMatch(/\bindicaciones\b/)
    }
  })

  it('🔴 la guarda de 0 vivos va DENTRO del UPDATE, con la tabla de encargos bloqueada y el conteo de filas que niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_grabado');`)
      expect(s).toMatch(/IF n <> 1 THEN\s+RAISE EXCEPTION/)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('COMMIT;')
    }
  })

  it('🔴 la ida se niega sin el paso que mide o con la llave ya encendida (no se pisa)', () => {
    const s = sinComentarios(IDA)
    expect(s).toContain(`p->>'funcion' = 'limpieza_de_voz') IS DISTINCT FROM 1 THEN`)
    expect(s).toContain(`(SELECT limites->'video'->'limpiar_voz' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_grabado') = 'true'::jsonb THEN`)
    // la foto viva cumple las dos: tiene un paso que mide y la llave no está
    const v = viva()
    expect((v.pasos as Array<{ funcion?: string }>).filter((p) => p.funcion === 'limpieza_de_voz')).toHaveLength(1)
    expect(v.limites.video).not.toHaveProperty('limpiar_voz')
  })
})
