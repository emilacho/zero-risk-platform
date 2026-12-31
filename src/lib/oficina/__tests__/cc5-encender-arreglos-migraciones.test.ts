// 30-dic · LISTA aprobada por Lenovo (21:08Z), grupo (a) · CC5 enciende sus arreglos que no gastan: 22 `bloques_en_la_revision` (video_mesa),
// 23 `reglas_del_editor` y 24 `guia_de_corte` (video_grabado). Una migración por llave, con la forma de 202612301930 (ensayada por CC6 en pglite 16/16).
// Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva de cada plantilla (solo lectura, 30-dic). La reversa devuelve los límites de antes.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { bloquesEnLaRevisionEncendido } from '../video/bloques'
import { guiaDeCorteEncendida } from '../video/guia-de-corte'
import { reglasDelEditorEncendidas } from '../video/reglas-del-editor'
import GRABADO from './fixtures/video-grabado-fila-viva-2026-12-30.json'
import MESA from './fixtures/video-mesa-fila-viva-2026-12-30.json'
import type { Plantilla } from '../tipos'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]
const plano = <T>(x: T): T => JSON.parse(JSON.stringify(x))
type Fila = { familia: string; version: number; activo: boolean; pasos: unknown[]; limites: Record<string, unknown> & { video?: Record<string, unknown> } }

const CASOS = [
  { n: '202612302210', nombre: 'oficina_video_grabado_enciende_reglas_del_editor', familia: 'video_grabado', llave: 'reglas_del_editor', foto: GRABADO, encendida: (pl: Plantilla) => reglasDelEditorEncendidas(pl) },
  { n: '202612302211', nombre: 'oficina_video_grabado_enciende_guia_de_corte', familia: 'video_grabado', llave: 'guia_de_corte', foto: GRABADO, encendida: (pl: Plantilla) => guiaDeCorteEncendida(pl) },
  { n: '202612302212', nombre: 'oficina_video_mesa_enciende_bloques_en_la_revision', familia: 'video_mesa', llave: 'bloques_en_la_revision', foto: MESA, encendida: (pl: Plantilla) => bloquesEnLaRevisionEncendido(pl) },
] as const

describe.each(CASOS)('$n · enciende `$llave` en $familia (sin tocar nada más)', (c) => {
  const IDA = leer('migrations', `${c.n}_${c.nombre}.sql`)
  const VUELTA = leer('reversas', `${c.n}_${c.nombre}_REVERSA.sql`)
  const viva = (): Fila => plano(c.foto) as unknown as Fila
  // lo que hace el SET de la ida: `jsonb_set(limites, '{video,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL
  const ida = (f: Fila): Fila => {
    const m = /SET limites = jsonb_set\(g\.limites, '\{video,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
    expect(m, 'el SET de la ida no tiene la forma esperada').not.toBeNull()
    return { ...f, version: f.version + 1, limites: { ...f.limites, video: { ...(f.limites.video ?? {}), [m![1]]: JSON.parse(m![2]) } } }
  }
  const vuelta = (f: Fila): Fila => {
    const m = /SET limites = jsonb_set\(g\.limites, '\{video\}', \(g\.limites->'video'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(VUELTA))
    expect(m, 'el SET de la reversa no tiene la forma esperada').not.toBeNull()
    const { [m![1]]: _fuera, ...resto } = f.limites.video ?? {}
    return { ...f, version: f.version + 1, limites: { ...f.limites, video: resto } }
  }

  it('🔴 la foto es de esa plantilla y la llave todavía no está', () => {
    const v = viva()
    expect(v.familia).toBe(c.familia)
    expect(v.limites.video).not.toHaveProperty(c.llave)
    expect(c.encendida(v as unknown as Plantilla)).toBe(false)
  })
  it('🔴 sobre la fila viva: SOLO aparece la llave en `true`; pasos, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    const despues = ida(antes)
    expect(c.encendida(despues as unknown as Plantilla)).toBe(true)
    expect(despues.limites.video).toEqual({ ...antes.limites.video, [c.llave]: true })
    expect({ ...despues.limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(despues.pasos).toEqual(antes.pasos)
    expect(despues.activo).toBe(antes.activo)
    expect(despues.version).toBe(antes.version + 1)
  })
  it('🔴 sobre la viva de HOY (grabado v3 = la foto + `limpiar_voz: true`, aplicada 21:16Z; mesa sin cambios): la llave se suma y `limpiar_voz` queda', () => {
    const hoy = viva()
    if (c.familia === 'video_grabado') hoy.limites.video = { ...(hoy.limites.video ?? {}), limpiar_voz: true }
    const despues = ida(hoy)
    expect(despues.limites.video).toEqual({ ...hoy.limites.video, [c.llave]: true })
    expect(vuelta(despues).limites).toEqual(hoy.limites)
  })
  it('🔴 el valor es el booleano `true` y la plantilla es la suya (el código enciende solo con `=== true`)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,${c.llave}}', 'true'::jsonb, true)`)
    expect(elUpdate(IDA)).toContain(`WHERE g.familia = '${c.familia}'`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva, sin tocar pasos', () => {
    const antes = viva()
    const v = vuelta(ida(antes))
    expect(v.limites).toEqual(antes.limites)
    expect(v.pasos).toEqual(antes.pasos)
    expect(elUpdate(VUELTA)).toContain(`WHERE g.familia = '${c.familia}'`)
  })
  it('🔴 ninguna de las dos toca `activo`, los pasos ni las indicaciones', () => {
    for (const sql of [IDA, VUELTA]) {
      const u = elUpdate(sql)
      expect(u).not.toMatch(/\bactivo\b/)
      expect(u).not.toMatch(/\bpasos\s*=/)
      expect(u).not.toMatch(/\bindicaciones\b/)
    }
  })
  it('🔴 la guarda de 0 vivos de SU familia va DENTRO del UPDATE, con la tabla de encargos bloqueada y el conteo que niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = '${c.familia}');`)
      expect(s).toMatch(/IF n <> 1 THEN\s+RAISE EXCEPTION/)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('COMMIT;')
    }
  })
  it('🔴 la ida se niega si la llave ya está encendida (no se pisa)', () => {
    expect(sinComentarios(IDA)).toContain(`(SELECT limites->'video'->'${c.llave}' FROM public.oficina_tipos_de_grupo WHERE familia = '${c.familia}') = 'true'::jsonb THEN`)
  })
})

describe('los números de las tres migraciones', () => {
  it('🔴 son únicos en la carpeta y van después de 202612301930 (la limpieza)', () => {
    const todas = fs.readdirSync(path.join(RAIZ, 'supabase', 'migrations')).map((x) => x.slice(0, 12))
    for (const c of CASOS) {
      expect(todas.filter((x) => x === c.n), c.n).toHaveLength(1)
      expect(Number(c.n)).toBeGreaterThan(202612301930)
    }
  })
})
