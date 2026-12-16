// 16-dic · DECISIÓN de Emilio 18:06Z · 202612161900 reescribe la fila video_grabado (sigue APAGADA) con la mesa: el dato es EXACTAMENTE el del código,
// la guarda exige la fila EXACTA de 202612161000 y la reversa la devuelve igual. Sin base: se lee el SQL.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { VIDEO_GRABADO_SIEMBRA_1000 } from '../plantillas/video-grabado-siembra-1000'
import { aplicarTopesPorDuracion } from '../topes-por-duracion'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612161900_oficina_video_grabado_con_mesa.sql')
const VUELTA = leer('reversas', '202612161900_oficina_video_grabado_con_mesa_REVERSA.sql')
const SIEMBRA = leer('migrations', '202612161000_oficina_video_grabado_siembra.sql')
const toma = (sql: string, m: string): unknown => JSON.parse(new RegExp(`\\$${m}\\$([\\s\\S]*?)\\$${m}\\$`).exec(sql)![1])
const plano = (x: unknown): unknown => JSON.parse(JSON.stringify(x))
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const dato = (pl: typeof VIDEO_GRABADO_BORRADOR) => ({ pasos: plano(pl.pasos), ind: plano(pl.indicaciones), lim: plano(pl.limites) })

describe('202612161900 · video_grabado con la mesa (apagada)', () => {
  it('🔴 la ida escribe EXACTAMENTE el código nuevo y la guarda exige EXACTAMENTE la siembra', () => {
    const nuevo = dato(VIDEO_GRABADO_BORRADOR), viejo = dato(VIDEO_GRABADO_SIEMBRA_1000)
    for (const k of ['pasos', 'ind', 'lim'] as const) {
      expect(toma(IDA, k), k).toEqual(nuevo[k])
      expect(toma(IDA, `${k}_antes`), `${k}_antes`).toEqual(viejo[k])
      // la guarda de la ida mira lo MISMO que escribió la siembra (no una copia a mano)
      expect(toma(IDA, `${k}_antes`), `${k} = siembra`).toEqual(toma(SIEMBRA, k))
    }
    expect(IDA).toMatch(/\(SELECT tope_encargo_usd FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_grabado'\) IS DISTINCT FROM 5\.00 THEN/)
    expect(IDA).toMatch(/tope_encargo_usd = 12\.00,/)
    expect(IDA).toMatch(new RegExp(`max_rondas = ${VIDEO_GRABADO_BORRADOR.limites.max_rondas},`))
  })
  it('🔴 la reversa devuelve EXACTAMENTE la siembra y su guarda exige EXACTAMENTE lo que dejó la ida', () => {
    const nuevo = dato(VIDEO_GRABADO_BORRADOR), viejo = dato(VIDEO_GRABADO_SIEMBRA_1000)
    for (const k of ['pasos', 'ind', 'lim'] as const) {
      expect(toma(VUELTA, k), k).toEqual(viejo[k])
      expect(toma(VUELTA, `${k}_ida`), `${k}_ida`).toEqual(nuevo[k])
    }
    expect(VUELTA).toMatch(/tope_encargo_usd = 5\.00,/)
    expect(VUELTA).toMatch(/IS DISTINCT FROM 12\.00 THEN\s*RAISE EXCEPTION 'REVERSA 202612161900: la fila video_grabado no es la que dejó/)
  })
  it('🔴 lo que escribe carga sin errores (si no, la fila quedaría inactiva para siempre)', () => {
    expect(aplicarTopesPorDuracion(VIDEO_GRABADO_BORRADOR).errores).toEqual([])
    expect(aplicarTopesPorDuracion(VIDEO_GRABADO_SIEMBRA_1000).errores).toEqual([])
  })
  for (const [nombre, sql, quien] of [['ida', IDA, '202612161900'], ['reversa', VUELTA, 'REVERSA 202612161900']] as const) {
    it(`🔴 ${nombre}: no enciende nada, solo actualiza la fila apagada, sube la versión y va en una transacción`, () => {
      const s = sinComentarios(sql)
      expect(s).not.toMatch(/activo\s*=\s*true\s*[,;]|SET\s+activo/i)
      expect(s).not.toMatch(/UPDATE\s+public\.oficina_config|oficina_directorio|\bINSERT\b|\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i)
      expect(s.match(/UPDATE public\.[a-z_]+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
      expect(s).toMatch(/version = version \+ 1\n WHERE familia = 'video_grabado' AND activo = false;/)
      expect(s).toMatch(/^BEGIN;$/m)
      expect(s.indexOf('BEGIN;')).toBeLessThan(s.indexOf('DO $$'))
      expect(s.indexOf('UPDATE')).toBeLessThan(s.indexOf('COMMIT;'))
      expect(s.lastIndexOf('END $$;')).toBeLessThan(s.indexOf('COMMIT;'))
      expect(s.trimEnd().endsWith("NOTIFY pgrst, 'reload schema';")).toBe(true)
    })
    it(`🔴 ${nombre}: guardas antes del cambio (encargos vivos, video_grabado que ya corrió, una sola fila, encendida)`, () => {
      const g = sql.slice(0, sql.indexOf('UPDATE'))
      expect(g).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_encargos WHERE estado IN \('abierto', 'en_paso'\)\) THEN\s*RAISE EXCEPTION/)
      expect(g).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_encargos WHERE familia = 'video_grabado'\) THEN\s*RAISE EXCEPTION/)
      expect(g).toMatch(/WHERE familia = 'video_grabado'\) IS DISTINCT FROM 1 THEN\s*RAISE EXCEPTION/)
      expect(g).toMatch(/familia = 'video_grabado' AND activo = true\)\s*OR EXISTS \(SELECT 1 FROM public\.oficina_config WHERE 'video_grabado' = ANY\(familias_activas\)\) THEN\s*RAISE EXCEPTION/)
      expect(g).toContain(`RAISE EXCEPTION '${quien}:`)
    })
    it(`🔴 ${nombre}: cada DO $$ tiene su END $$; y no hay signos sueltos`, () => {
      expect(sql.match(/^DO \$\$$/gm)?.length ?? 0).toBe(2)
      expect(sql.match(/^END \$\$;$/gm)?.length ?? 0).toBe(2)
      expect(sql.split('\n').filter((l) => /^\s*DO\b/.test(l)).every((l) => l === 'DO $$')).toBe(true)
      expect(sql.match(/\$\$/g)?.length ?? 0).toBe(4)
      expect(sql.replace(/\$(pasos|ind|lim)(_antes|_ida)?\$/g, '').replace(/\$\$/g, '')).not.toMatch(/\$/)
    })
  }
  it('🔴 la post-comprobación de la ida exige la fila igual al código y APAGADA', () => {
    const post = IDA.slice(IDA.indexOf('UPDATE'))
    expect(post).toMatch(/RAISE EXCEPTION '202612161900: la plantilla no quedó igual al código'/)
    expect(post).toMatch(/AND activo = false AND clase = 'video'\) <> 1\s*OR EXISTS \(SELECT 1 FROM public\.oficina_config WHERE 'video_grabado' = ANY\(familias_activas\)\) THEN\s*RAISE EXCEPTION '202612161900: video_grabado no quedó apagada'/)
  })
})
