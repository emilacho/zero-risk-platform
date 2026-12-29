/**
 * 29-dic · DALE Emilio «optimizar base y tráfico» · B2 (CC3). El resumen diario de invocaciones se rehace SOLO si cambió algo (migración 202612291800,
 * cambio de función con la misma firma) y su reloj de n8n pasa de cada 15 min a cada hora (minuto 55). La función se ensayó además en un Postgres real
 * en memoria (pglite), fuera del repo: la evidencia está en el vault (`raw/evidencia/2026-12-29-cc3-base-y-trafico/`).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { construirFlujo, NODO_NUEVO, NODO_VIEJO, RELOJ_NUEVO } from '../scripts/worker-staging/UDAEhFx8FE4wD7ml/construir-reloj-por-hora.mjs'

const leer = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8').replace(/\r/g, '')
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const MIG = sinComentarios(leer('supabase/migrations/202612291800_resumen_de_invocaciones_solo_si_cambio.sql'))
const REV = sinComentarios(leer('supabase/reversas/202612291800_resumen_de_invocaciones_solo_si_cambio_REVERSA.sql'))
const VISTA = sinComentarios(leer('supabase/migrations/202605140001_agent_invocations_daily_rollup.sql'))
/** las columnas de `agent_invocations` que lee el resumen (la vista de 202605140001) */
const COLUMNAS_DEL_RESUMEN = ['agent_id', 'model', 'status', 'cost_usd', 'tokens_input', 'tokens_output', 'tokens_cache_read', 'tokens_cache_creation', 'duration_ms', 'started_at']
const DIR = 'scripts/worker-staging/UDAEhFx8FE4wD7ml'
type Flujo = { name: string; nodes: Array<{ name: string; type: string; parameters: Record<string, unknown> }>; connections: Record<string, unknown> }
const VIVO: Flujo = JSON.parse(leer(`${DIR}/refresco-VIVO-2026-12-29.json`))
const ARREGLADO: Flujo = JSON.parse(leer(`${DIR}/refresco-ARREGLADO-2026-12-29.json`))

describe('B2 · la función rehace el resumen solo si cambió la huella', () => {
  const huella = /SELECT count\(\*\)::text \|\| ':' \|\| coalesce\(sum\(hashtextextended\(format\(([\s\S]*?)\s+INTO nueva/.exec(MIG)?.[1] ?? ''
  it('🔴 la huella cubre TODAS las columnas que lee el resumen (y el id), cada una con su lugar en el formato', () => {
    expect(huella).not.toBe('')
    for (const c of COLUMNAS_DEL_RESUMEN) {
      expect(VISTA, `la vista lee ${c}`).toMatch(new RegExp(`\\b${c}\\b`))
      expect(huella, `la huella lleva ${c}`).toMatch(new RegExp(`ai\\.${c}\\b`))
    }
    expect(huella).toMatch(/ai\.id\b/)
    const marcas = (huella.match(/%s/g) ?? []).length
    const campos = (huella.match(/\bai\.[a-z_]+/g) ?? []).length
    expect(marcas).toBe(campos) // un %s por campo: ningún dato se queda fuera del hash
  })
  it('🔴 rehace SOLO si la huella cambió, y guarda la huella nueva DESPUÉS de rehacer', () => {
    const cuerpo = MIG.slice(MIG.indexOf('AS $$'))
    const si = cuerpo.indexOf("IF guardada IS DISTINCT FROM nueva OR guardada_en IS NULL OR guardada_en < clock_timestamp() - interval '24 hours' THEN")
    const rehace = cuerpo.indexOf('REFRESH MATERIALIZED VIEW CONCURRENTLY public.agent_invocations_daily_rollup;')
    const guarda = cuerpo.indexOf('INSERT INTO public.agent_invocations_rollup_huella')
    const fin = cuerpo.indexOf('END IF;')
    expect(si).toBeGreaterThan(-1)
    expect(si < rehace && rehace < guarda && guarda < fin).toBe(true)
    expect(cuerpo.match(/REFRESH MATERIALIZED VIEW/g)).toHaveLength(1)
    // la huella se calcula ANTES de rehacer (si algo llega en medio, la próxima vuelta lo ve)
    expect(cuerpo.indexOf('INTO nueva')).toBeLessThan(si)
  })
  it('🔴 aunque nada cambie, rehace si la huella guardada tiene más de 24 h (el vigía de gastos muestra «refrescado hace X h»)', () => {
    expect(MIG).toContain('SELECT h.huella, h.calculada_en INTO guardada, guardada_en FROM public.agent_invocations_rollup_huella h WHERE h.id = 1;')
    expect(MIG).toMatch(/OR guardada_en IS NULL OR guardada_en < clock_timestamp\(\) - interval '24 hours' THEN/)
    // la hora guardada es la de cuando se rehízo (la misma fila que la huella): si no se actualiza, el «una vez al día» no se cumple
    expect(MIG).toContain('ON CONFLICT (id) DO UPDATE SET huella = EXCLUDED.huella, calculada_en = EXCLUDED.calculada_en;')
  })
  it('🔴 misma firma y mismo contrato de vuelta: lo que lee n8n no cambia', () => {
    expect(MIG).toContain('CREATE OR REPLACE FUNCTION public.refresh_agent_invocations_daily_rollup()\nRETURNS TABLE (refreshed_at timestamptz, row_count bigint, duration_ms numeric)')
    expect(MIG).toContain('RETURN QUERY SELECT t_end, rc, round(extract(epoch FROM (t_end - t_start)) * 1000)::numeric;')
    const log = VIVO.nodes.find((n) => n.name === 'Log Refresh Result')!.parameters.jsCode as string
    expect(log).toContain('row?.refreshed_at')
  })
  it('🔴 permisos: solo el servidor la ejecuta, y la tabla de la huella no la toca ningún rol de la API', () => {
    expect(MIG).toMatch(/REVOKE ALL ON FUNCTION public\.refresh_agent_invocations_daily_rollup\(\) FROM public, anon, authenticated;/)
    expect(MIG).toMatch(/GRANT EXECUTE ON FUNCTION public\.refresh_agent_invocations_daily_rollup\(\) TO service_role;/)
    expect(MIG).toMatch(/REVOKE ALL ON public\.agent_invocations_rollup_huella FROM PUBLIC, anon, authenticated, service_role;/)
    expect(MIG).toMatch(/ALTER TABLE public\.agent_invocations_rollup_huella ENABLE ROW LEVEL SECURITY;/)
    expect(MIG).not.toMatch(/GRANT [^;]* ON (TABLE )?public\.agent_invocations_rollup_huella/i)
    expect(MIG).toMatch(/SET search_path = public, pg_temp/)
  })
  it('🔴 la migración no borra ni cambia datos: sin DROP, DELETE, TRUNCATE ni UPDATE fuera de la fila de la huella', () => {
    expect(MIG).not.toMatch(/\b(DROP|DELETE|TRUNCATE)\b/i)
    const updates = MIG.match(/\bUPDATE\b[^;]*/gi) ?? []
    expect(updates.every((u) => /^UPDATE SET huella = EXCLUDED\.huella/.test(u))).toBe(true)
    expect(MIG.trim()).toMatch(/^BEGIN;[\s\S]*COMMIT;$/)
  })
  it('🔴 la reversa devuelve la función de antes (rehace siempre) y quita la tabla de la huella', () => {
    expect(REV).toContain('REFRESH MATERIALIZED VIEW CONCURRENTLY agent_invocations_daily_rollup;')
    expect(REV).not.toMatch(/huella IS DISTINCT|hashtextextended/)
    expect(REV).toContain('ALTER FUNCTION public.refresh_agent_invocations_daily_rollup() RESET search_path;')
    expect(REV).toContain('DROP TABLE IF EXISTS public.agent_invocations_rollup_huella;')
    expect(REV.match(/\bDROP\b/gi)).toHaveLength(1)
  })
})

describe('B2 · el reloj de n8n pasa a cada hora, en el minuto 55', () => {
  it('🔴 el arreglado es exactamente lo que construye el guion desde la foto viva', () => {
    expect(construirFlujo(VIVO)).toEqual(ARREGLADO)
  })
  it('🔴 solo cambia el reloj (expresión y nombre del nodo con su conexión) y el nombre del flujo', () => {
    const reloj = ARREGLADO.nodes.find((n) => n.name === NODO_NUEVO)!
    expect(reloj.parameters).toEqual({ rule: { interval: [{ field: 'cronExpression', expression: RELOJ_NUEVO }] } })
    expect(RELOJ_NUEVO).toBe('55 * * * *')
    expect(ARREGLADO.nodes.find((n) => n.name === NODO_VIEJO)).toBeUndefined()
    expect(ARREGLADO.connections[NODO_NUEVO]).toEqual(VIVO.connections[NODO_VIEJO])
    expect(ARREGLADO.connections[NODO_VIEJO]).toBeUndefined()
    // todo lo demás, igual
    const resto = (f: Flujo) => ({ ...f, name: '', nodes: f.nodes.filter((n) => n.type !== 'n8n-nodes-base.scheduleTrigger'), connections: Object.fromEntries(Object.entries(f.connections).filter(([k]) => k !== NODO_VIEJO && k !== NODO_NUEVO)) })
    expect(resto(ARREGLADO)).toEqual(resto(VIVO))
  })
  it('🔴 el minuto 55 cae ANTES del vigía de gastos (minuto 0), su único lector', () => {
    const vigia = JSON.parse(leer('scripts/worker-staging/Gi2wq9baSRB3jQ0L/watchdog-ARREGLADO.json')) as Flujo
    const relojDelVigia = vigia.nodes.find((n) => n.type === 'n8n-nodes-base.scheduleTrigger')!.parameters as { rule: { interval: Array<{ expression: string }> } }
    expect(relojDelVigia.rule.interval[0].expression).toBe('0 * * * *')
    expect(Number(RELOJ_NUEVO.split(' ')[0])).toBeGreaterThan(0)
  })
  it('🔴 una foto que no es la esperada no se transforma a ciegas', () => {
    const otra = structuredClone(VIVO)
    ;(otra.nodes[0].parameters as { rule: { interval: Array<{ expression: string }> } }).rule.interval[0].expression = '*/5 * * * *'
    expect(() => construirFlujo(otra)).toThrow(/la foto no es la esperada/)
  })
})
