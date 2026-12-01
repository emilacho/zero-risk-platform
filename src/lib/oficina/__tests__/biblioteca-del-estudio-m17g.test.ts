/**
 * SPRINT 3 · M17g · transiciones (techniques.md §4c, 9) y cierres («Menu penutup», 14) de Bang Motion (Lenovo 01-dic 08:20Z). Puro.
 */
import { describe, expect, it } from 'vitest'
import {
  FICHAS_DE_TRANSICION_Y_CIERRE, bibliotecaDelEstudio, problemasDeLaBiblioteca, respuestaDelEstudio, seccionDeLaBibliotecaDelEstudio,
} from '../biblioteca-del-estudio'

const TRANSICIONES = FICHAS_DE_TRANSICION_Y_CIERRE.filter((f) => f.fuente === 'Bang Motion (MIT, bangtutorial), menú de transiciones')
const CIERRES = FICHAS_DE_TRANSICION_Y_CIERRE.filter((f) => f.fuente === 'Bang Motion (MIT, bangtutorial), menú de cierres')
const ficha = (id: string) => FICHAS_DE_TRANSICION_Y_CIERRE.find((f) => f.id === id)!
const LOGO = 'el logo real del cliente: no se inventa ni se redibuja'

describe('M17g · lo que trae la fuente', () => {
  it('🔴 9 transiciones (clase transición) y 14 cierres (clase estructura), con la fuente citada', () => {
    expect(TRANSICIONES).toHaveLength(9)
    expect(CIERRES).toHaveLength(14)
    expect(FICHAS_DE_TRANSICION_Y_CIERRE).toHaveLength(23)
    for (const f of TRANSICIONES) expect([f.clase, f.id.startsWith('transicion_')], f.id).toEqual(['transicion', true])
    for (const f of CIERRES) expect([f.clase, f.id.startsWith('cierre_')], f.id).toEqual(['estructura', true])
  })
  it('🔴 lo que la fuente rechaza queda como riesgo: el bloque plano que barre y la misma transición en todos los cortes', () => {
    for (const f of TRANSICIONES) expect(f.riesgos.at(-1), f.id).toBe('repetir la misma transición en todos los cortes: la pieza se vuelve predecible')
    expect(ficha('transicion_objeto_por_el_lente').riesgos).toContain('un bloque plano de color que barre el cuadro se ve raro y barato')
    expect(ficha('transicion_barrido_de_luz').como_se_ve[0]).toMatch(/40 y el 60 %/)
  })
  it('🔴 el momento firma lo dice: la forma de la marca tiene que ser fuerte y no se copia el ejemplo', () => {
    const f = ficha('cierre_letras_como_escenario')
    expect(f.que_es).toMatch(/momento firma/)
    expect(f.riesgos.join(' ')).toMatch(/forma de la marca es fuerte/)
    expect(f.riesgos.join(' ')).toMatch(/cliché/)
  })
})

describe('M17g · ⛔ solo donde toca el material real del cliente', () => {
  it('🔴 el mapa exacto de ⛔: logo real, producto real, pantalla real, dirección y nombre reales', () => {
    const conDuro = Object.fromEntries(FICHAS_DE_TRANSICION_Y_CIERRE.filter((f) => f.pide.duro.length).map((f) => [f.id, f.pide.duro]))
    expect(conDuro).toEqual({
      transicion_mascara_de_marca: [LOGO],
      cierre_logo_nace_del_objeto: [LOGO],
      cierre_camara_se_aleja_y_es_el_logo: [LOGO],
      cierre_logo_reemplaza_la_palabra: [LOGO],
      cierre_la_entrega: ['el producto y su etiqueta, los reales del cliente'],
      cierre_eco_de_la_apertura: [LOGO],
      cierre_direccion_y_nombre: ['la dirección web y el nombre, los reales del cliente'],
      cierre_dispositivo_en_pedestal: ['la pantalla real del producto del cliente: no se inventa una interfaz ni funciones que no tiene'],
      cierre_letras_como_escenario: [LOGO, 'si son personas del cliente, sus fotos reales'],
      cierre_portal_al_logo: [LOGO],
      cierre_objeto_al_podio: ['el producto real del cliente'],
      cierre_nombre_que_se_enfoca: ['el nombre y el lema, los reales del cliente'],
    })
  })
})

describe('M17g · en la biblioteca y en el turno', () => {
  it('🔴 entran sin problemas, con parientes que existen (también los de M17d)', () => {
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
    expect(ficha('cierre_la_entrega').parientes).toEqual(['relevo_de_objetos'])
    expect(ficha('cierre_letras_como_escenario').parientes).toEqual(['logo_como_escenario'])
    expect(ficha('transicion_cambio_de_fondo').parientes).toEqual(['transicion_empuje_3d', 'transicion_objeto_por_el_lente', 'transicion_barrido_de_luz', 'transicion_mascara_de_marca'])
  })
  it('🔴 los parientes dentro de las transiciones se devuelven', () => {
    const ids = new Set(TRANSICIONES.map((f) => f.id))
    for (const f of TRANSICIONES) for (const q of f.parientes ?? []) if (ids.has(q)) expect(ficha(q).parientes ?? [], `${q} → ${f.id}`).toContain(f.id)
  })
  it('🔴 los cierres van en el índice de siempre (son estructuras); las transiciones, a pedido', () => {
    const s = seccionDeLaBibliotecaDelEstudio()
    for (const f of CIERRES) expect(s, f.id).toContain(`- \`${f.id}\` · ${f.nombre} (estructura): `)
    expect(s).toContain('- `transicion` · transición: 9 fichas')
    expect(s).not.toContain('`transicion_latigazo`')
    const r = respuestaDelEstudio({ clases: ['transicion'] })
    expect(r.ok && r.texto.split('\n').filter((l) => l.includes('(transición)'))).toHaveLength(9)
  })
  it('🔴 agnósticas: ningún cliente por su nombre', () => {
    const todo = JSON.stringify(FICHAS_DE_TRANSICION_Y_CIERRE).toLowerCase()
    for (const x of ['náufrago', 'naufrago', 'pérez', 'extintor', 'encebollado']) expect(todo, x).not.toContain(x)
  })
})
