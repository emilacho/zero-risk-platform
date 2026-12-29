/**
 * 29-dic · DALE Emilio «optimizar base y tráfico» · B1 + B3 (CC3). Dos lecturas del vigía de la oficina (cada 2 min) dejan de abrir el JSON del motor:
 *  · B1 · los encargos que esperan a la cadena se filtran por la columna que calcula la base (`202612291700`), no DENTRO de `estado_del_motor`;
 *    si la columna todavía no existe, el filtro de antes (el código puede publicarse antes de aplicar la migración).
 *  · B3 · el reintento de piezas pide del motor solo `pasos_ejecutados` y `fallo` (lo único que lee `rastroDe`), no el JSON entero.
 * La migración se ensayó además en un Postgres real en memoria (pglite), fuera del repo: la evidencia está en el vault.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
// el almacén de la cadena no interviene en estas lecturas (lo arma `puertosDeReintento` al nacer): uno vacío, sin red
vi.mock('@/lib/cadena/almacen-supabase', () => ({ almacenDeSupabase: () => ({}) }))
import { COLUMNA_ESPERA_PENDIENTE, revisarEsperasDeLaCadena } from '../vigia'
import { ARTEFACTO_ESPERA_DE_LA_CADENA } from '../espera-de-la-cadena'
import { COLUMNAS_DEL_RASTRO, conMotorDelRastro, puertosDeReintento } from '../reintento-adaptador'
import { rastroDe } from '../reapertura'
import { DbFalsa } from './dbfalsa'

type Respuesta = { data: unknown; error: { message: string; code?: string } | null }
interface Llamada { tabla: string; select: string; filtros: Array<[string, string, unknown]> }

/** una base que ANOTA cada consulta (tabla, columnas y filtros) y responde en orden */
function baseQueAnota(respuestas: Respuesta[]) {
  const llamadas: Llamada[] = []
  return {
    llamadas,
    from(tabla: string) {
      const l: Llamada = { tabla, select: '', filtros: [] }
      llamadas.push(l)
      const q = {
        select(c: string) { l.select = c; return q },
        in(c: string, v: unknown) { l.filtros.push(['in', c, v]); return q },
        eq(c: string, v: unknown) { l.filtros.push(['eq', c, v]); return q },
        then(ok: (r: Respuesta) => unknown, mal?: (e: unknown) => unknown) { return Promise.resolve(respuestas.shift() ?? { data: [], error: null }).then(ok, mal) },
      }
      return q
    },
  }
}
const P = { almacen: { leerEncargo: async () => null } } as never
const RUTA_DEL_JSON = `estado_del_motor->artefactos->${ARTEFACTO_ESPERA_DE_LA_CADENA}->datos->>pendiente`

describe('B1 · el vigía busca las esperas por la columna que calcula la base', () => {
  it('🔴 filtra por la columna (= true), en cerrado y cerrado_por_tope, pide solo el id y NO toca el JSON del motor', async () => {
    const db = baseQueAnota([{ data: [], error: null }])
    expect(await revisarEsperasDeLaCadena(P, db as never)).toEqual({ revisados: [], error: null })
    expect(db.llamadas).toHaveLength(1)
    expect(db.llamadas[0]).toEqual({ tabla: 'oficina_encargos', select: 'id', filtros: [['in', 'estado', ['cerrado', 'cerrado_por_tope']], ['eq', COLUMNA_ESPERA_PENDIENTE, true]] })
    expect(JSON.stringify(db.llamadas)).not.toContain('estado_del_motor')
  })
  it('🔴 la columna todavía no existe (42703): usa el filtro de antes, idéntico, y lo que devuelve sigue su camino', async () => {
    const db = baseQueAnota([
      { data: null, error: { code: '42703', message: `column oficina_encargos.${COLUMNA_ESPERA_PENDIENTE} does not exist` } },
      { data: [{ id: 'e-1' }], error: null },
    ])
    const leidos: string[] = []
    const conAlmacen = { almacen: { leerEncargo: async (id: string) => { leidos.push(id); return null } } } as never
    expect(await revisarEsperasDeLaCadena(conAlmacen, db as never)).toEqual({ revisados: [], error: null })
    expect(db.llamadas).toHaveLength(2)
    expect(db.llamadas[1]).toEqual({ tabla: 'oficina_encargos', select: 'id', filtros: [['in', 'estado', ['cerrado', 'cerrado_por_tope']], ['eq', RUTA_DEL_JSON, 'true']] })
    expect(leidos).toEqual(['e-1'])
  })
  it('🔴 también sin código: un mensaje que nombra la columna (la caché de PostgREST) usa el filtro de antes', async () => {
    const db = baseQueAnota([{ data: null, error: { message: `Could not find the '${COLUMNA_ESPERA_PENDIENTE}' column of 'oficina_encargos' in the schema cache` } }, { data: [], error: null }])
    expect(await revisarEsperasDeLaCadena(P, db as never)).toEqual({ revisados: [], error: null })
    expect(db.llamadas).toHaveLength(2)
    expect(db.llamadas[1].filtros[1]).toEqual(['eq', RUTA_DEL_JSON, 'true'])
  })
  it('🔴 otro error de la base NO se tapa con el filtro de antes: vuelve como `error` y no hay segunda consulta', async () => {
    const db = baseQueAnota([{ data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } }])
    expect(await revisarEsperasDeLaCadena(P, db as never)).toEqual({ revisados: [], error: 'leer las esperas de la cadena: canceling statement due to statement timeout' })
    expect(db.llamadas).toHaveLength(1)
  })
})

describe('B1 · la migración 202612291700 (aditiva) y su reversa', () => {
  const raiz = path.resolve(__dirname, '../../../..')
  const sinComentarios = (s: string) => s.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n')
  const sql = sinComentarios(fs.readFileSync(path.join(raiz, 'supabase/migrations/202612291700_oficina_encargos_espera_pendiente.sql'), 'utf8'))
  const reversa = sinComentarios(fs.readFileSync(path.join(raiz, 'supabase/reversas/202612291700_oficina_encargos_espera_pendiente_REVERSA.sql'), 'utf8'))
  it('🔴 la columna que lee el vigía es la que crea la migración, calculada y guardada por la base, con la MISMA ruta del motor', () => {
    expect(sql).toContain(`ADD COLUMN IF NOT EXISTS ${COLUMNA_ESPERA_PENDIENTE} boolean`)
    expect(sql).toMatch(/GENERATED ALWAYS AS \([\s\S]*\) STORED/)
    expect(sql).toContain(`estado_del_motor #>> '{artefactos,${ARTEFACTO_ESPERA_DE_LA_CADENA},datos,pendiente}'`)
    // la misma comparación que el filtro de antes (`->>pendiente = 'true'`), y sin la marca vale false (nunca NULL)
    expect(sql).toContain(`coalesce((estado_del_motor #>> '{artefactos,${ARTEFACTO_ESPERA_DE_LA_CADENA},datos,pendiente}') = 'true', false)`)
  })
  it('🔴 solo agrega: sin DROP, DELETE, UPDATE ni TRUNCATE, y dentro de una transacción', () => {
    expect(sql).not.toMatch(/\b(DROP|DELETE|UPDATE|TRUNCATE)\b/i)
    expect(sql.trim()).toMatch(/^BEGIN;[\s\S]*COMMIT;$/)
  })
  it('🔴 la reversa quita SOLO esa columna', () => {
    expect(reversa).toContain(`DROP COLUMN IF EXISTS ${COLUMNA_ESPERA_PENDIENTE};`)
    expect(reversa.match(/\bDROP\b/gi)).toHaveLength(1)
    expect(reversa).not.toMatch(/\b(DELETE|UPDATE|TRUNCATE)\b/i)
  })
})

describe('B3 · el reintento pide del motor solo lo que lee el rastro', () => {
  const PARTE = 'parte-1'
  it('🔴 la consulta pide `pasos_ejecutados` y `fallo` del motor, nunca el JSON entero', async () => {
    const db = baseQueAnota([{ data: [], error: null }])
    await puertosDeReintento(db as never, {}).briefsConEncargo(PARTE)
    expect(db.llamadas).toEqual([{ tabla: 'oficina_encargos', select: COLUMNAS_DEL_RASTRO, filtros: [['eq', 'parte_id', PARTE], ['eq', 'dry_run', false]] }])
    const columnas = COLUMNAS_DEL_RASTRO.split(',')
    expect(columnas).not.toContain('estado_del_motor')
    expect(columnas.filter((c) => c.includes('estado_del_motor'))).toEqual(['motor_pasos_ejecutados:estado_del_motor->pasos_ejecutados', 'motor_fallo:estado_del_motor->fallo'])
  })
  const filaEntera = (estado: string, motor: Record<string, unknown> | null) => ({ brief_id: 'BRF-1', tipo_de_grupo: 'imagen', estado, gasto_usd: 0, version_encargo: 2, estado_del_motor: motor })
  const CASOS: Array<[string, ReturnType<typeof filaEntera>]> = [
    ['fallido cortado por causa nuestra', filaEntera('fallido', { pasos_ejecutados: 0, fallo: { motivo: 'saldo', corte_nuestro: { origen: 'saldo' } }, artefactos: { grande: { datos: 'x'.repeat(5000) } } })],
    ['fallido sin marca', filaEntera('fallido', { pasos_ejecutados: 0, fallo: { motivo: 'el agente no respondió' } })],
    ['cerrado con pasos', filaEntera('cerrado', { pasos_ejecutados: 7, artefactos: {} })],
    ['sin motor', filaEntera('fallido', null)],
  ]
  for (const [nombre, f] of CASOS) {
    it(`🔴 el rastro de la fila liviana es IGUAL al de la fila entera · ${nombre}`, async () => {
      const db = new DbFalsa().semilla('oficina_encargos', [{ id: 'e-1', parte_id: PARTE, dry_run: false, ...f }])
      const liviana = ((await db.from('oficina_encargos').select(COLUMNAS_DEL_RASTRO).eq('parte_id', PARTE)) as { data: Array<Record<string, unknown>> }).data[0]
      expect(JSON.stringify(liviana)).not.toContain('xxxxx') // lo pesado del motor no viaja
      expect(rastroDe(conMotorDelRastro(liviana))).toEqual(rastroDe(f))
    })
  }
  it('🔴 PostgREST devuelve null en una clave que falta: el rastro sale igual que sin la clave', () => {
    const liviana = { brief_id: 'BRF-1', tipo_de_grupo: 'imagen', estado: 'fallido', gasto_usd: 0, version_encargo: 1, motor_pasos_ejecutados: null, motor_fallo: null }
    expect(rastroDe(conMotorDelRastro(liviana))).toEqual(rastroDe({ estado: 'fallido', gasto_usd: 0, version_encargo: 1, estado_del_motor: {} }))
    expect(conMotorDelRastro(liviana)).not.toHaveProperty('motor_fallo')
  })
})
