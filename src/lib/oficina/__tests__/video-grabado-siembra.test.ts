// 16-dic · GO Lenovo 09:20Z punto 1 (a) · la siembra de video_grabado: el dato sembrado es EXACTAMENTE el del código, nace apagada y la reversa no borra lo que corrió.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { VIDEO_GRABADO_SIEMBRA_1000 as VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado-siembra-1000'
import { aplicarTopesPorDuracion } from '../topes-por-duracion'

// 16-dic · 🟡 de CC6: con autocrlf de Windows la migración llega con CRLF; se normaliza a LF para que las anclas ^…$ midan igual que en el CI
const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const IDA = fs.readFileSync(path.join(RAIZ, 'supabase', 'migrations', '202612161000_oficina_video_grabado_siembra.sql'), 'utf8').replace(/\r\n/g, '\n')
const VUELTA = fs.readFileSync(path.join(RAIZ, 'supabase', 'reversas', '202612161000_oficina_video_grabado_siembra_REVERSA.sql'), 'utf8').replace(/\r\n/g, '\n')
const toma = (m: string): unknown => JSON.parse(new RegExp(`\\$${m}\\$([\\s\\S]*?)\\$${m}\\$`).exec(IDA)![1])
const plano = (x: unknown): unknown => JSON.parse(JSON.stringify(x))
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')

describe('S4 · siembra de video_grabado (202612161000)', () => {
  it('🔴 el dato sembrado es EXACTAMENTE el que produce el código', () => {
    expect(toma('pasos')).toEqual(plano(VIDEO_GRABADO_BORRADOR.pasos))
    expect(toma('ind')).toEqual(plano(VIDEO_GRABADO_BORRADOR.indicaciones))
    expect(toma('lim')).toEqual(plano(VIDEO_GRABADO_BORRADOR.limites))
  })

  it('🔴 la fila: tipo y familia video_grabado, clase video, rondas y tope del código, APAGADA', () => {
    const fila = /'video_grabado', 'video_grabado',[\s\S]*?\$lim\$::jsonb,\s*(\d+), ([\d.]+), (true|false), '([a-z_]+)'\s*\);/.exec(IDA)
    expect(fila).not.toBeNull()
    expect(Number(fila![1])).toBe(VIDEO_GRABADO_BORRADOR.limites.max_rondas)
    expect(Number(fila![2])).toBe(VIDEO_GRABADO_BORRADOR.limites.tope_encargo_usd)
    expect(fila![3]).toBe('false')
    expect(fila![4]).toBe(VIDEO_GRABADO_BORRADOR.clase)
  })

  it('🔴 el montaje del editor de video lleva tope 0,8 en la base', () => {
    const montar = (toma('pasos') as Array<{ clave: string; tope_usd: number }>).find((p) => p.clave === 'montar')
    expect(montar?.tope_usd).toBe(0.8)
  })

  it('🔴 la plantilla sembrada pasa los topes por duración (si no, al cargar quedaría inactiva para siempre)', () => {
    expect(aplicarTopesPorDuracion(VIDEO_GRABADO_BORRADOR).errores).toEqual([])
  })

  it('🔴 la ida no enciende nada: ni activo=true ni familias_activas ni el directorio', () => {
    const sql = sinComentarios(IDA)
    expect(sql).not.toMatch(/activo\s*=\s*true/i)
    expect(sql).not.toMatch(/UPDATE\s+public\.oficina_config/i)
    expect(sql).not.toMatch(/oficina_directorio/i)
    expect(sql).not.toMatch(/\bDELETE\b|\bDROP\b|\bTRUNCATE\b/i)
  })

  it('🔴 guardas de la ida: niega con encargos vivos y si video_grabado ya existe; comprueba al final que quedó apagada', () => {
    expect(IDA).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_encargos WHERE estado IN \('abierto', 'en_paso'\)\) THEN\s*RAISE EXCEPTION/)
    expect(IDA).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_tipos_de_grupo WHERE tipo = 'video_grabado' OR familia = 'video_grabado'\) THEN\s*RAISE EXCEPTION/)
    expect(IDA).toMatch(/WHERE familia = 'video_grabado' AND activo = false AND clase = 'video'\) <> 1 THEN\s*RAISE EXCEPTION/)
    expect(IDA).toMatch(/'video_grabado' = ANY\(familias_activas\)\) THEN\s*RAISE EXCEPTION/)
    // 16-dic · 🟡 de CC6 (i16): sin `BEGIN;` el indexOf da -1 y pasaba; sin la transacción, si el post-chequeo frena, la fila ya quedó insertada
    expect(IDA).toMatch(/^BEGIN;$/m)
    expect(IDA).toMatch(/^COMMIT;$/m)
    expect(IDA.indexOf('BEGIN;')).toBeGreaterThanOrEqual(0)
    expect(IDA.indexOf('BEGIN;')).toBeLessThan(IDA.indexOf('INSERT INTO'))
    expect(IDA.lastIndexOf('END $$;')).toBeLessThan(IDA.indexOf('COMMIT;'))
    expect(IDA.trimEnd().endsWith("NOTIFY pgrst, 'reload schema';")).toBe(true)
  })

  it('🔴 la reversa niega con cualquier encargo de video_grabado o si está encendida, y borra solo la fila apagada', () => {
    expect(VUELTA).toMatch(/IF EXISTS \(SELECT 1 FROM public\.oficina_encargos WHERE familia = 'video_grabado'\) THEN\s*RAISE EXCEPTION/)
    expect(VUELTA).toMatch(/familia = 'video_grabado' AND activo = true\)\s*OR EXISTS \(SELECT 1 FROM public\.oficina_config WHERE 'video_grabado' = ANY\(familias_activas\)\) THEN\s*RAISE EXCEPTION/)
    // la reversa también va en una transacción: la guarda y el borrado juntos
    expect(VUELTA).toMatch(/^BEGIN;$/m)
    expect(VUELTA).toMatch(/^COMMIT;$/m)
    expect(VUELTA.indexOf('BEGIN;')).toBeLessThan(VUELTA.indexOf('DO $$'))
    expect(VUELTA.indexOf('DELETE FROM')).toBeLessThan(VUELTA.indexOf('COMMIT;'))
    const borrados = sinComentarios(VUELTA).match(/DELETE FROM [^;]*;/g) ?? []
    expect(borrados).toEqual(["DELETE FROM public.oficina_tipos_de_grupo WHERE tipo = 'video_grabado' AND familia = 'video_grabado' AND activo = false;"])
  })

  describe('los bloques DO están bien cerrados (un signo perdido rompe la migración)', () => {
    for (const [nombre, sql] of [['ida', IDA], ['reversa', VUELTA]] as const) {
      it(`${nombre}: cada DO $$ tiene su END $$; y no hay signos sueltos`, () => {
        const esperados = nombre === 'ida' ? 2 : 1
        expect(sql.match(/^DO \$\$$/gm)?.length ?? 0).toBe(esperados)
        expect(sql.match(/^END \$\$;$/gm)?.length ?? 0).toBe(esperados)
        expect(sql.split('\n').filter((l) => /^\s*DO\b/.test(l)).every((l) => l === 'DO $$')).toBe(true)
        expect(sql.match(/\$\$/g)?.length ?? 0).toBe(esperados * 2)
        const sinEtiquetas = sql.replace(/\$(pasos|ind|lim)\$/g, '').replace(/\$\$/g, '')
        expect(sinEtiquetas).not.toMatch(/\$/)
      })
    }
  })
})
