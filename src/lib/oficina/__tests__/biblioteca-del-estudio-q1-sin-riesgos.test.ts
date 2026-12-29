/**
 * SPRINT DE CONEXIÓN · Q1 · el campo «riesgos» sale de las fichas (Emilio 23-dic 07:40, cruce de Lenovo 12:03Z · CC2, con las 20 fichas de efectos de CC4).
 * La ficha describe: qué es, qué logra, cómo se ve, qué pide y ejemplos. Esta prueba mira los dos caminos por donde una ficha llega a un agente:
 *  · el director recibe la ficha ENTERA de cada efecto que la mesa puso en un plano (`efectosDeLosPlanos`, con el lector por omisión);
 *  · la mesa lee la ficha entera al usar `pedir_estudio` (`respuestaDelEstudio`).
 * Puro: sin red, sin base, sin modelo. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { bibliotecaDelEstudio, fichaLegible, respuestaDelEstudio } from '../biblioteca-del-estudio'
import { efectosDeLosPlanos } from '../video/director'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'

const RIESGOS = /riesgos si se usa mal|\*\*riesgos/i

describe('Q1 · ninguna ficha lleva «riesgos»', () => {
  it('🔴 ninguna ficha de la biblioteca (con las de efectos y las de otros catálogos) trae el campo, y ninguna lo muestra al leerse', () => {
    const todas = bibliotecaDelEstudio()
    expect(todas.length).toBeGreaterThan(100)
    expect(todas.filter((f) => 'riesgos' in f).map((f) => f.id)).toEqual([])
    expect(todas.filter((f) => RIESGOS.test(fichaLegible(f))).map((f) => f.id)).toEqual([])
    // las 20 de efectos de CC4 entran a la biblioteca: la prueba de arriba las cubre
    expect(FICHAS_DE_EFECTOS.every((e) => todas.some((f) => f.id === e.id))).toBe(true)
  })

  it('🔴 de punta a punta en seco: el director recibe la ficha entera de cada efecto del plano, sin «Riesgos»', () => {
    const planos = FICHAS_DE_EFECTOS.slice(0, 6).map((e, i) => ({ n: i + 1, efectos: [{ id: e.id }] }))
    const { propuestos } = efectosDeLosPlanos(planos)
    expect(propuestos).toHaveLength(6)
    const texto = JSON.stringify(propuestos)
    // es la ficha entera de la biblioteca (no la receta corta): trae «Qué logra» y «Ejemplos»
    expect(texto).toContain('**Qué logra:**')
    expect(texto).toContain('**Ejemplos (inspiración, no condiciones):**')
    expect(texto).not.toMatch(RIESGOS)
  })

  it('🔴 la mesa lee la ficha entera con pedir_estudio, sin «Riesgos»', () => {
    const ids = bibliotecaDelEstudio().slice(0, 12).map((f) => f.id)
    const r = respuestaDelEstudio({ ids })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.texto.match(/\*\*FICHA · /g)).toHaveLength(12)
    expect(r.texto).not.toMatch(RIESGOS)
  })
})
