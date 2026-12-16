/**
 * 16-dic · DECISION de Emilio 18:38Z · EL MAPA DE MODELOS del corredor. US$ 0, sin red.
 * Lo que cuida: cada agente corre en el modelo que dice su fila (el director creativo, `claude-opus-5-5`, ya no cae a Sonnet) · los nombres de siempre no cambian
 * de modelo · Fable 5.2 entra con su precio oficial · un nombre desconocido se AVISA (registro de errores + `metadata.modelo_desconocido`), no se reemplaza en silencio.
 */
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

vi.mock('@anthropic-ai/claude-agent-sdk', () => ({ query: () => ({}) }))
const { _costFor } = await import('../agent-sdk-runner')
const { MAPA_DE_MODELOS, MODELO_POR_OMISION, PRECIOS_OFICIALES, MODELOS_POR_CORRIDA, MODELOS_SOLO_POR_FILA, modeloDeLaFila } = await import('../modelo-por-corrida')
const { opcionDeRazonamiento } = await import('../tope-por-corrida')
const M = 1_000_000
const casi = (a: number, b: number) => expect(a).toBeCloseTo(b, 9)

describe('los nombres de siempre NO cambian de modelo', () => {
  it.each([
    // lo que había en el mapa viejo, exactamente igual
    ['claude-haiku', 'claude-haiku-4-5-20251001'],
    ['claude-sonnet', 'claude-sonnet-4-6'],
    ['claude-opus', 'claude-opus-4-6'],
    ['claude-haiku-4-5', 'claude-haiku-4-5-20251001'],
    ['claude-sonnet-4-6', 'claude-sonnet-4-6'],
    ['claude-opus-4-6', 'claude-opus-4-6'],
    ['claude-sonnet-5-5', 'claude-sonnet-5-5'],
  ])('%s → %s', (fila, id) => {
    expect(modeloDeLaFila(fila)).toEqual({ id, conocido: true })
  })
  it('sin fila (vacía, null o espacios) → el alias de siempre, Sonnet 4.6, como conocido (no es un nombre mal escrito)', () => {
    for (const f of [undefined, null, '', '   ']) expect(modeloDeLaFila(f)).toEqual({ id: 'claude-sonnet-4-6', conocido: true })
  })
})

describe('🔴 los nombres que antes caían EN SILENCIO a Sonnet ahora corren en su modelo', () => {
  it.each([
    // las 5 filas vivas fuera del mapa viejo (lectura de la base 16-dic): director creativo y gran idea (opus-5-5), seo-orchestrator (opus-4-7), review-responder y seo-technical (haiku con fecha)
    ['claude-opus-5-5', 'claude-opus-5-5'],
    ['claude-opus-4-7', 'claude-opus-4-7'],
    ['claude-haiku-4-5-20251001', 'claude-haiku-4-5-20251001'],
    // el resto de los ids con precio oficial
    ['claude-opus-5', 'claude-opus-5'],
    ['claude-opus-4-8', 'claude-opus-4-8'],
    ['claude-fable-5-1', 'claude-fable-5-1'],
    ['claude-fable-5-2', 'claude-fable-5-2'],
  ])('%s → %s (conocido)', (fila, id) => {
    expect(modeloDeLaFila(fila)).toEqual({ id, conocido: true })
  })
  it('cada id con precio oficial está en el mapa y corre con su propio nombre (ninguno con precio queda fuera)', () => {
    for (const id of [...MODELOS_POR_CORRIDA, ...MODELOS_SOLO_POR_FILA]) expect(MAPA_DE_MODELOS[id], id).toBe(id)
    for (const id of Object.keys(PRECIOS_OFICIALES)) expect(MAPA_DE_MODELOS[id], id).toBe(id)
  })
  it('todo id al que lleva el mapa tiene con qué calcular su costo: precio oficial o una familia conocida (nada se cobra a ciegas)', () => {
    for (const id of new Set(Object.values(MAPA_DE_MODELOS))) {
      expect(id in PRECIOS_OFICIALES || /^claude-(haiku|sonnet|opus)-4-[56]/.test(id), id).toBe(true)
    }
  })
})

describe('🔴 un nombre desconocido se avisa, no se reemplaza en silencio', () => {
  it.each(['claude-opus-9', 'gpt-5.5', 'claude-sonet-4-6', 'Claude-Opus-5-5'])('«%s» → corre en Sonnet 4.6 pero marcado como desconocido', (fila) => {
    expect(modeloDeLaFila(fila)).toEqual({ id: MODELO_POR_OMISION, conocido: false })
    expect(MODELO_POR_OMISION).toBe('claude-sonnet-4-6')
  })
  const fuente = readFileSync(join(__dirname, '..', 'agent-sdk-runner.ts'), 'utf8')
  it('el corredor resuelve con `modeloDeLaFila` (no queda un mapa propio con el reemplazo silencioso)', () => {
    expect(fuente).toContain('const deLaFila = modeloDeLaFila(agentCfg.model)')
    expect(fuente).toContain('const modelId = input.modelOverride ?? deLaFila.id')
    expect(fuente).not.toMatch(/MODEL_MAP\[/)
  })
  it('el aviso va al registro de errores y al libro (`metadata.modelo_desconocido`), y no salta cuando el pedido trae su propio modelo', () => {
    expect(fuente).toContain('const modeloDesconocido = !input.modelOverride && !deLaFila.conocido ? String(agentCfg.model) : null')
    expect(fuente).toMatch(/if \(modeloDesconocido\) console\.error\(`\[modelo\] /)
    expect(fuente).toContain('...(args.modeloDesconocido ? { modelo_desconocido: args.modeloDesconocido } : {}),')
    expect(fuente).toMatch(/libroDeCostos: \{ base: costoDeLaCorrida\.base[^\n]*\n\s*modeloDesconocido,/)
  })
})

describe('Fable 5.2 (el director creativo, con esfuerzo máximo)', () => {
  it('precio oficial: entrada 8 · salida 40 · lectura de caché 0,20 · escritura 5 min 10 · 1 h 16 (US$ por millón)', () => {
    casi(_costFor('claude-fable-5-2', M, 0), 8)
    casi(_costFor('claude-fable-5-2', 0, M), 40)
    casi(_costFor('claude-fable-5-2', 0, 0, M), 0.2)
    casi(_costFor('claude-fable-5-2', 0, 0, 0, M), 10)
    casi(_costFor('claude-fable-5-2', 0, 0, 0, 0, M), 16)
  })
  it('entra SOLO por la fila: la lista de `model_override` (y su copia de la ruta) no cambia', () => {
    expect(MODELOS_SOLO_POR_FILA).toContain('claude-fable-5-2')
    expect(MODELOS_POR_CORRIDA as readonly string[]).not.toContain('claude-fable-5-2')
  })
  it('el razonamiento: «maximo» → effort max; «disabled» no lo apaga (Fable no deja) y baja a low', () => {
    expect(opcionDeRazonamiento('maximo', 'claude-fable-5-2')).toEqual({ effort: 'max' })
    expect(opcionDeRazonamiento('max', 'claude-fable-5-2')).toEqual({ effort: 'max' })
    expect(opcionDeRazonamiento('disabled', 'claude-fable-5-2')).toEqual({ effort: 'low' })
  })
})
