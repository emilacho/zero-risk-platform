/**
 * SPRINT 3 · M17c · las 21 fórmulas de gancho como fichas (dale de Emilio 30-nov 21:25Z vía Lenovo): paleta para el gancho único, sin puntajes. Puro.
 */
import { describe, expect, it } from 'vitest'
import { COMO_SE_USA_LA_BIBLIOTECA, FICHAS_DE_GANCHO, bibliotecaDelEstudio, fichasCitadas, indiceDeLaBiblioteca, problemasDeLaBiblioteca } from '../biblioteca-del-estudio'

/** los 21 de `raw/evidencia/2026-11-30-ganchos-21-formulas/hooks.json`, en su orden */
const LOS_21 = [
  'la_cifra', 'el_resultado_de_otro', 'el_error', 'contra_la_corriente', 'lo_que_vas_a_ver', 'el_mas', 'el_reloj', 'lo_probe', 'la_pregunta', 'antes_y_despues',
  'desarmado', 'la_combinacion', 'la_advertencia', 'la_lista', 'el_comprobante', 'desde_adentro', 'lo_imposible', 'la_comparacion', 'el_origen', 'la_fecha', 'te_hablo_a_ti',
].map((x) => `gancho_${x}`)

describe('M17c · las 21 fórmulas de gancho', () => {
  it('🔴 están las 21, en su orden, todas de la clase «gancho», con la fuente y su licencia', () => {
    expect(FICHAS_DE_GANCHO.map((f) => f.id)).toEqual(LOS_21)
    for (const f of FICHAS_DE_GANCHO) {
      expect(f.clase, f.id).toBe('gancho')
      expect(f.fuente, f.id).toBe('fórmulas de gancho del repositorio youtube-agent-skill (MIT, Jake Schincariol), adaptadas al video corto')
    }
  })
  it('🔴 entran a la biblioteca sin problemas y el índice las agrupa bajo «### Gancho», después de las estructuras', () => {
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
    const ids = bibliotecaDelEstudio().map((f) => f.id)
    for (const id of LOS_21) expect(ids).toContain(id)
    const t = indiceDeLaBiblioteca()
    expect(t).toContain('### Gancho\n- `gancho_la_cifra` · La cifra (gancho): ')
    expect(t.indexOf('### Estructura')).toBeLessThan(t.indexOf('### Gancho'))
    expect(t.indexOf('### Gancho')).toBeLessThan(t.indexOf('### Recurso'))
  })
  it('🔴 cada una lleva el riesgo común de las reglas del archivo (una sola idea) al final de sus riesgos', () => {
    for (const f of FICHAS_DE_GANCHO) {
      expect(f.riesgos.at(-1), f.id).toBe('dos promesas en el mismo gancho: no se cumple ninguna')
      expect(f.riesgos.length, f.id).toBeGreaterThan(1)
    }
  })
  it('🔴 «cuándo falla» quedó como ⛔ de dato real en las que dependen de un dato (la cifra, la fecha, el comprobante, el reloj)', () => {
    const duro = (id: string) => FICHAS_DE_GANCHO.find((f) => f.id === id)!.pide.duro.join(' ')
    expect(duro('gancho_la_cifra')).toMatch(/cifra real y con fuente/)
    expect(duro('gancho_la_fecha')).toMatch(/fecha real/)
    expect(duro('gancho_el_comprobante')).toMatch(/prueba real/)
    expect(duro('gancho_el_reloj')).toMatch(/tiempo sea verdad/)
    // el único sin ⛔: nombrar al público no pide material real
    expect(FICHAS_DE_GANCHO.filter((f) => !f.pide.duro.length).map((f) => f.id)).toEqual(['gancho_te_hablo_a_ti'])
  })
  it('🔴 sin puntajes ni clasificador: nada de «hookscore», «puntaje» ni «score»; en español y agnósticas', () => {
    const todo = JSON.stringify(FICHAS_DE_GANCHO).toLowerCase()
    for (const x of ['hookscore', 'puntaje', 'score', 'youtube studio', 'subscribe', 'náufrago', 'naufrago', 'pérez']) expect(todo, x).not.toContain(x)
  })
  it('🔴 la paleta dice que los ganchos son para el gancho único y que se pueden mezclar o inventar; el director los lee citados', () => {
    expect(COMO_SE_USA_LA_BIBLIOTECA).toContain('Los ganchos son fórmulas para el gancho único de la pieza: tómalos, mézclalos o inventa otro.')
    expect(fichasCitadas('Por qué: abre con gancho_la_cifra y sigue con micro_trama')).toEqual(['gancho_la_cifra', 'micro_trama'])
  })
})
