/**
 * Sprint 4 · CC2 · el flujo «Estudio · describir clips» (APAGADO hasta el «¿le doy?» de Emilio) · comprobación estática del JSON que arma el constructor.
 * Corre los dos nodos de código con un n8n de mentira para probar el seco, la firma y el tope de vueltas.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { construirDescribirClips, N, NOMBRE, PUERTA } from '../scripts/worker-staging/estudio-describir-clips/construir-describir-clips.mjs'

type Nodo = { name: string; type: string; parameters: Record<string, unknown>; retryOnFail?: boolean; disabled?: boolean }
const flujo = construirDescribirClips() as unknown as { name: string; nodes: Nodo[]; connections: Record<string, { main: Array<Array<{ node: string }>> }>; active?: boolean }
const nodo = (n: string) => flujo.nodes.find((x) => x.name === n)!
const salidas = (n: string, i: number) => (flujo.connections[n]?.main[i] ?? []).map((x) => x.node)
const DIR = join(__dirname, '..', 'scripts', 'worker-staging', 'estudio-describir-clips')

/** corre un nodo de código como lo haría n8n (solo lo que usan estos nodos) */
function correr(archivo: string, entrada: unknown, o: { webhook?: unknown; armado?: unknown } = {}) {
  const codigo = readFileSync(join(DIR, archivo), 'utf8')
  const $input = { first: () => ({ json: entrada }) }
  const $ = (n: string) => ({ first: () => ({ json: n === N.web ? o.webhook : o.armado }) })
  const fn = new Function('$input', '$', '$workflow', '$execution', codigo)
  return fn($input, $, { id: 'wfDescribir' }, { id: 'ex9', resumeUrl: 'https://n8n/webhook-waiting/ex9' }) as Array<{ json: Record<string, unknown> }>
}
const ctx = (intento: number) => ({ video_id: 'v1', duracion_s: 7.5, intento })
const preparado = (intento = 1, step_name: unknown = `describir_clip:v1:abababababababababababababababababababababababababababababababab:v${intento}`) => ({ estado: 'pedir', pedido: { agent: 'marketing_video_optimization_specialist', client_id: 'cli', task: 't', images: ['u1', 'u2'], step_name }, contexto: ctx(intento) })

describe('el flujo «Estudio · describir clips»', () => {
  it('se llama como se acordó, no trae `active` y ningún nodo está desactivado', () => {
    expect(flujo.name).toBe(NOMBRE)
    expect(NOMBRE).toBe('Estudio · describir clips')
    expect(flujo.active).toBeUndefined()
    expect(flujo.nodes.filter((x) => x.disabled)).toEqual([])
  })

  it('ningún nodo tiene reintento (el agente paga: una llamada, un resultado)', () => {
    expect(flujo.nodes.filter((x) => x.retryOnFail)).toEqual([])
  })

  it('el agente solo se llama desde ② Agente, después de «¿En seco?» = falso y con el cuerpo armado', () => {
    const llaman = flujo.nodes.filter((x) => x.type === 'n8n-nodes-base.httpRequest' && String(x.parameters.url).includes('/api/agents/run-sdk'))
    expect(llaman.map((x) => x.name)).toEqual([N.agente])
    expect(salidas(N.seco, 0)).toEqual([N.recibir])
    expect(salidas(N.seco, 1)).toEqual([N.agente])
  })

  it('el camino: preparar → (pedir) → turno → recibir → (vuelve) → turno; lo demás termina', () => {
    expect(salidas(N.web, 0)).toEqual([N.preparar])
    expect(salidas(N.preparar, 0)).toEqual([N.pedir])
    expect(salidas(N.pedir, 0)).toEqual([N.armar])
    expect(salidas(N.pedir, 1)).toEqual([])
    expect(salidas(N.acepto, 0)).toEqual([N.espera])
    expect(salidas(N.acepto, 1)).toEqual([])
    expect(salidas(N.vuelta, 0)).toEqual([N.recibir])
    expect(salidas(N.vuelve, 0)).toEqual([N.armar])
    expect(salidas(N.vuelve, 1)).toEqual([])
  })

  it('preparar y recibir van a la puerta de la plataforma, firmados con el flujo y EN SECO salvo `dry_run:false` explícito', () => {
    for (const n of [N.preparar, N.recibir]) {
      const p = JSON.stringify(nodo(n).parameters)
      expect(p).toContain(PUERTA)
      expect(p).toContain('workflow_id: $workflow.id')
      expect(p).toContain('workflow_execution_id: String($execution.id)')
      expect(p).toContain('dry_run !== false')
    }
  })

  it('CC6 c7 · toda llamada HTTP entrega salida: neverError y sigue con la salida normal', () => {
    const https = flujo.nodes.filter((x) => x.type === 'n8n-nodes-base.httpRequest') as Array<Nodo & { onError?: string }>
    expect(https.map((x) => x.name).sort()).toEqual([N.agente, N.preparar, N.recibir].sort())
    for (const h of https) {
      expect((h.parameters.options as { response?: { response?: { neverError?: boolean } } }).response?.response?.neverError, h.name).toBe(true)
      expect(h.onError, h.name).toBe('continueRegularOutput')
    }
  })

  it('CC6 c8 · las condiciones comparan el estado con el valor correcto: «pedir» sigue al turno, «vuelve» repite', () => {
    const condicion = (n: string) => (nodo(n).parameters.conditions as { conditions: Array<{ leftValue: string; rightValue: string; operator: { operation: string } }> }).conditions
    expect(condicion(N.pedir)).toEqual([expect.objectContaining({ leftValue: '={{ $json.estado }}', rightValue: 'pedir', operator: expect.objectContaining({ operation: 'equals' }) })])
    expect(condicion(N.vuelve)).toEqual([expect.objectContaining({ leftValue: '={{ $json.estado }}', rightValue: 'vuelve', operator: expect.objectContaining({ operation: 'equals' }) })])
    expect(condicion(N.seco)).toEqual([expect.objectContaining({ leftValue: '={{ $json.simulado }}', operator: expect.objectContaining({ operation: 'true' }) })])
  })

  it('«¿Aceptó?» espera solo con `accepted:true` (como la oficina)', () => {
    expect(JSON.stringify(nodo(N.acepto).parameters)).toContain('$json.accepted === true }}')
  })
})

describe('② Armar el turno (nodo de código)', () => {
  it('por omisión es EN SECO: respuesta simulada que cubre el clip, sin cuerpo para el agente', () => {
    const [r] = correr('describir-n1-armar.js', preparado(), { webhook: { body: {} } })
    expect(r.json.simulado).toBe(true)
    expect(r.json.cuerpo).toBeUndefined()
    expect(JSON.parse(String(r.json.respuesta)).descripcion).toEqual([{ desde: 0, hasta: 7.5, texto: '(simulado) lo que se ve' }])
  })

  it('con `dry_run:false`: el cuerpo de run-sdk lleva el flujo, la ejecución, la espera, las imágenes y un tope de gasto', () => {
    const [r] = correr('describir-n1-armar.js', preparado(), { webhook: { body: { dry_run: false } } })
    expect(r.json.simulado).toBe(false)
    expect(r.json.cuerpo).toMatchObject({
      agent: 'marketing_video_optimization_specialist', client_id: 'cli', workflow_id: 'wfDescribir', workflow_execution_id: 'ex9',
      callback_url: 'https://n8n/webhook-waiting/ex9', dry_run: false, images: ['u1', 'u2'], max_budget_usd: 0.25,
    })
  })

  it('GO 16-dic · el cuerpo lleva el `step_name` propio del clip (el corredor no devuelve la respuesta de otro clip) y pide llamada nueva', () => {
    const a = correr('describir-n1-armar.js', preparado(1, 'describir_clip:v1:abababababababababababababababababababababababababababababababab:v1'), { webhook: { body: { dry_run: false } } })[0].json.cuerpo as Record<string, unknown>
    const b = correr('describir-n1-armar.js', preparado(1, 'describir_clip:v2:cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd:v1'), { webhook: { body: { dry_run: false } } })[0].json.cuerpo as Record<string, unknown>
    expect(a.step_name).toBe('describir_clip:v1:abababababababababababababababababababababababababababababababab:v1')
    expect(b.step_name).toBe('describir_clip:v2:cdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd:v1')
    expect(a.force_restart).toBe(true)
  })

  it('GO 16-dic · sin `step_name` propio se DETIENE sin pagar, también en seco', () => {
    const sinCampo = preparado(1) as { pedido: Record<string, unknown> }
    delete sinCampo.pedido.step_name
    const malos = [sinCampo, ...[null, '', 'marketing_video_optimization_specialist', 42].map((m) => preparado(1, m))]
    for (const p of malos) {
      expect(() => correr('describir-n1-armar.js', p, { webhook: { body: { dry_run: false } } })).toThrow(/SIN_PASO/)
      expect(() => correr('describir-n1-armar.js', p, { webhook: { body: {} } })).toThrow(/SIN_PASO/)
    }
  })

  it('un tercer intento (o sin pedido) se DETIENE sin pagar', () => {
    expect(() => correr('describir-n1-armar.js', preparado(3), { webhook: { body: { dry_run: false } } })).toThrow(/TOPE_DE_VUELTAS/)
    expect(() => correr('describir-n1-armar.js', preparado(0), { webhook: { body: { dry_run: false } } })).toThrow(/TOPE_DE_VUELTAS/)
    expect(() => correr('describir-n1-armar.js', { estado: 'pedir' }, { webhook: { body: {} } })).toThrow(/SIN_PEDIDO/)
    expect(correr('describir-n1-armar.js', preparado(2), { webhook: { body: { dry_run: false } } })[0].json.simulado).toBe(false)
  })
})

describe('② Vuelta (nodo de código)', () => {
  const armado = { contexto: ctx(1), dry_run: false }
  it('toma el texto y el costo que reporta el corredor', () => {
    const [r] = correr('describir-n2-vuelta.js', { response: '{"resumen":"x"}', cost_usd: 0.031 }, { armado })
    expect(r.json).toMatchObject({ respuesta: '{"resumen":"x"}', costo_usd: 0.031, contexto: ctx(1) })
  })
  it('un fallo declarado no es una vuelta: no usa el texto parcial', () => {
    const [r] = correr('describir-n2-vuelta.js', { success: false, error: 'tope', response: '{"resumen":"a medias"}' }, { armado })
    expect(r.json).toMatchObject({ respuesta: '', fallo_del_agente: 'tope' })
  })
})
