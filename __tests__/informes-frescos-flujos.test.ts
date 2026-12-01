/**
 * ENCARGO 14/18 (30-nov) · los DOS flujos del refresco de informes, construidos desde código y SIN tocar n8n (--salida a carpeta temporal).
 *  · semanal (lunes 9:00): mercado y competencia SIEMPRE · al_vencer (diario 10:00): vencido o base cambiada;
 *  · ningún cron en el código de la app: el reloj vive en el flujo; el flujo NO lee tablas: pregunta a /refresco y manda el sobre a la mesa;
 *  · dry_run se DECIDE (reloj = real; webhook puede ensayar), la firma de la corrida viaja, y ninguna llave queda escrita en el JSON.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

type Nodo = { name: string; type: string; parameters: { rule: { interval: Array<{ expression: string }> }; url: string; jsonBody: string; headerParameters: { parameters: unknown[] }; options: { timeout: number; response: { response: { neverError: boolean } } } }; onError?: string }
type Flujo = { name: string; nodes: Nodo[]; connections: Record<string, { main: Array<Array<{ node: string }>> }>; settings: Record<string, unknown> }

const CARPETA = join(process.cwd(), 'scripts', 'worker-staging', 'informes-frescos')
const dir = fs.mkdtempSync(join(os.tmpdir(), 'informes-frescos-'))
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))
execFileSync(process.execPath, [join(CARPETA, 'construir.mjs'), `--salida=${dir}`], { encoding: 'utf8' })
const semanal = JSON.parse(fs.readFileSync(join(dir, 'informes-frescos-semanal.json'), 'utf8')) as Flujo
const alVencer = JSON.parse(fs.readFileSync(join(dir, 'informes-frescos-al-vencer.json'), 'utf8')) as Flujo
const nodo = (f: Flujo, nombre: string) => f.nodes.find((n) => n.name === nombre)!

// el harness de un nodo code de n8n: $input / $('nodo') / $workflow / $execution como los ve el código del nodo
const correr = (archivo: string, items: unknown[], porNombre: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => {
  const js = fs.readFileSync(join(CARPETA, archivo), 'utf8')
  const input = { first: () => ({ json: items[0] }), all: () => items.map((j) => ({ json: j })) }
  const $ = (n: string) => ({ first: () => ({ json: porNombre[n] }) })
  const fn = new Function('$input', '$', '$workflow', '$execution', js) as (...a: unknown[]) => Array<{ json: Record<string, any> }>
  return fn(input, $, extra.workflow ?? { id: 'WF1' }, extra.execution ?? { id: 9001 })
}

describe('los dos flujos del refresco · estructura', () => {
  it('🔴 cada flujo: webhook + reloj → entrada → GET refresco (solo lectura) → sobres → POST mesa → cierre; ejecución v1', () => {
    for (const f of [semanal, alVencer]) {
      expect(f.nodes.map((n) => n.name)).toEqual(['Webhook · a mano (ensayo con dry_run)', 'Reloj del refresco', '⓪ Entrada', '① Qué refrescar (solo lectura)', '② Armar los sobres', '③ Mesa de análisis (la puerta que gasta)', '④ Cierre'])
      expect(f.settings).toEqual({ executionOrder: 'v1' })
      expect(f.connections['⓪ Entrada'].main[0]).toEqual([{ node: '① Qué refrescar (solo lectura)', type: 'main', index: 0 }])
      expect(f.connections['② Armar los sobres'].main[0]).toEqual([{ node: '③ Mesa de análisis (la puerta que gasta)', type: 'main', index: 0 }])
    }
  })
  it('🔴 el reloj: semanal lunes 9:00, al_vencer diario 10:00 — el cron vive en el flujo, NO en el código de la app', () => {
    expect(nodo(semanal, 'Reloj del refresco').parameters.rule.interval[0].expression).toBe('0 9 * * 1')
    expect(nodo(alVencer, 'Reloj del refresco').parameters.rule.interval[0].expression).toBe('0 10 * * *')
  })
  it('🔴 el GET pregunta a /refresco con SU criterio y la llave interna como expresión (nunca escrita); neverError en ambos HTTP', () => {
    expect(nodo(semanal, '① Qué refrescar (solo lectura)').parameters.url).toBe('https://zero-risk-platform.vercel.app/api/planeacion/mesa-de-analisis/refresco?criterio=semanal')
    expect(nodo(alVencer, '① Qué refrescar (solo lectura)').parameters.url).toBe('https://zero-risk-platform.vercel.app/api/planeacion/mesa-de-analisis/refresco?criterio=al_vencer')
    for (const f of [semanal, alVencer]) for (const n of ['① Qué refrescar (solo lectura)', '③ Mesa de análisis (la puerta que gasta)']) {
      const p = nodo(f, n).parameters
      expect(p.headerParameters.parameters).toContainEqual({ name: 'x-api-key', value: '={{ $env.INTERNAL_API_KEY }}' })
      expect(p.options.response.response.neverError).toBe(true)
      expect(nodo(f, n).onError).toBe('continueRegularOutput')
    }
    // ninguna llave escrita en el JSON («zero-risk» trae «sk-», por eso el patrón exige forma de llave real)
    expect(JSON.stringify([semanal, alVencer])).not.toMatch(/\bsk-[A-Za-z0-9]{10,}|eyJ[A-Za-z0-9_-]{20,}/)
  })
  it('el POST va a la puerta de la mesa con el sobre del elemento, y un elemento inerte manda {dry_run:true} (la puerta contesta sin gastar)', () => {
    const p = nodo(semanal, '③ Mesa de análisis (la puerta que gasta)').parameters
    expect(p.url).toBe('https://zero-risk-platform.vercel.app/api/planeacion/mesa-de-analisis')
    expect(p.jsonBody).toBe('={{ JSON.stringify($json.sobre || { dry_run: true }) }}')
    expect(p.options.timeout).toBe(790000)
  })
  it('un criterio desconocido revienta el constructor (no nace un flujo a medias)', async () => {
    const m = (await import(pathToFileURL(join(CARPETA, 'construir.mjs')).href)) as { construirRefresco: (c: string) => unknown }
    expect(() => m.construirRefresco('mensual')).toThrow(/criterio desconocido/)
  })
})

describe('⓪ Entrada · dry_run DECIDIDO y la firma real', () => {
  it('🔴 el reloj (sin body) corre de verdad (dry_run false) con la firma del flujo; el webhook puede ensayar con dry_run true', () => {
    expect(correr('n0-entrada.js', [{}])[0].json).toEqual({ dry_run: false, workflow_id: 'WF1', workflow_execution_id: '9001' })
    expect(correr('n0-entrada.js', [{ body: { dry_run: true } }])[0].json.dry_run).toBe(true)
    expect(correr('n0-entrada.js', [{ body: { dry_run: false } }])[0].json.dry_run).toBe(false)
  })
  it('🔴 un dry_run que no es true/false DETIENE el flujo antes de gastar', () => {
    expect(() => correr('n0-entrada.js', [{ body: { dry_run: 'si' } }])).toThrow(/REFRESCO_DRY_RUN_INVALIDO/)
  })
})

describe('② Armar los sobres · un sobre por cliente con algo que refrescar', () => {
  const ENT = { dry_run: false, workflow_id: 'WF1', workflow_execution_id: '9001' }
  it('🔴 arma el sobre con firma + origen + un pedido por tipo (motivo en el objetivo); el cliente sin nada que refrescar no genera sobre', () => {
    const out = correr('n1-sobres.js', [{ criterio: 'al_vencer', clientes: [
      { client_id: 'c-1', refrescar: [{ tipo: 'voz_del_publico', motivo: 'vencido desde 2026-11-17' }], omitidos: [] },
      { client_id: 'c-2', refrescar: [], omitidos: [{ tipo: 'retencion', motivo: 'vigente' }] },
    ] }], { '⓪ Entrada': ENT })
    expect(out).toHaveLength(1)
    expect(out[0].json.sobre).toEqual({
      client_id: 'c-1', dry_run: false, workflow_id: 'WF1', workflow_execution_id: '9001', origen: 'refresco_de_informes',
      pedidos: [{ objetivo: 'informe de voz_del_publico (refresco: vencido desde 2026-11-17)', orden: 1, params: { tipo: 'voz_del_publico' } }],
    })
  })
  it('sin clientes (o palanca apagada): UN elemento inerte sin sobre, con el motivo que vino de /refresco', () => {
    const out = correr('n1-sobres.js', [{ criterio: 'semanal', clientes: [], motivo: 'sin clientes listados' }], { '⓪ Entrada': ENT })
    expect(out).toEqual([{ json: { nada_que_refrescar: true, criterio: 'semanal', motivo: 'sin clientes listados', dry_run: false } }])
  })
})

describe('④ Cierre · resume lo que contestó la mesa', () => {
  it('un renglón por respuesta con estado y archivado; una salida sin respuestas lo dice con su detalle', () => {
    const out = correr('n2-cierre.js', [
      { respuestas: [{ objetivo: 'informe de mercado', estado: 'trajo', hallazgos: 3, costo_usd: 0.4, archivado: { ok: true } }, { objetivo: 'informe de competencia', estado: 'sin_dato', motivo: 'declaró «sin dato»' }] },
      { apagado: true },
    ])
    expect(out[0].json).toEqual({ respuestas: 2, resumen: [
      { objetivo: 'informe de mercado', estado: 'trajo', hallazgos: 3, costo_usd: 0.4, archivado: true, motivo: undefined },
      { objetivo: 'informe de competencia', estado: 'sin_dato', hallazgos: undefined, costo_usd: undefined, archivado: undefined, motivo: 'declaró «sin dato»' },
    ] })
    expect(out[1].json).toMatchObject({ sin_respuestas: true, detalle: expect.stringContaining('apagado') })
  })
})
