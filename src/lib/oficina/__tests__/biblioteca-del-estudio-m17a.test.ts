/**
 * SPRINT 3 · M17a · la forma única de las fichas de la biblioteca del estudio (GO Lenovo 30-nov · Emilio 17:26Z + corrección 17:30Z: la ficha describe,
 * no ordena; solo ⛔ dato real / no inventar). Puro.
 */
import { describe, expect, it } from 'vitest'
import { CLASES_DE_FICHA, FICHAS_DEL_ESTUDIO, bibliotecaDelEstudio, fichaLegible, fichaLegiblePorId, indiceDeLaBiblioteca, lineaDelIndice, problemasDeLaBiblioteca, problemasDeLaFicha, type FichaDelEstudio } from '../biblioteca-del-estudio'

const BASE: FichaDelEstudio = {
  id: 'dato_sobre_la_accion', nombre: 'Dato sobre la acción', clase: 'recurso',
  que_es: 'Una cifra real aparece sobre el plano justo cuando ocurre lo que mide.',
  que_logra: ['la emoción se vuelve medible', 'el número se recuerda'],
  como_se_ve: ['número grande y limpio que entra con el momento clave'],
  pide: { duro: ['la cifra real, del material del cliente'], ayuda: ['una acción filmada donde el número tenga sentido'] },
  riesgos: ['redondear «para que suene»'],
  ejemplos: ['el tiempo de respuesta en un simulacro'],
  fuente: 'carpeta de marketing, «The watch doesn\'t lie»',
}

describe('M17a · la forma de la ficha', () => {
  it('🔴 una ficha completa entra; cada campo que falta se dice', () => {
    expect(problemasDeLaFicha(BASE)).toEqual([])
    expect(problemasDeLaFicha({ ...BASE, id: 'Dato Sobre' })).toEqual(['«Dato sobre la acción»: el id va en minúsculas con guion bajo'])
    expect(problemasDeLaFicha({ ...BASE, nombre: ' ' })).toEqual(['«dato_sobre_la_accion»: falta el nombre'])
    expect(problemasDeLaFicha({ ...BASE, clase: 'menu' as never })).toEqual(['«Dato sobre la acción»: la clase «menu» no existe'])
    expect(problemasDeLaFicha({ ...BASE, que_es: '' })).toEqual(['«Dato sobre la acción»: falta qué es'])
    expect(problemasDeLaFicha({ ...BASE, que_logra: [' '] })).toEqual(['«Dato sobre la acción»: falta qué logra'])
    expect(problemasDeLaFicha({ ...BASE, como_se_ve: [] })).toEqual(['«Dato sobre la acción»: falta cómo se ve'])
    expect(problemasDeLaFicha({ ...BASE, riesgos: [] })).toEqual(['«Dato sobre la acción»: falta riesgos'])
    expect(problemasDeLaFicha({ ...BASE, ejemplos: [] })).toEqual(['«Dato sobre la acción»: falta ejemplos'])
    expect(problemasDeLaFicha({ ...BASE, pide: undefined as never })).toEqual(['«Dato sobre la acción»: «qué pide» va con duro y ayuda (pueden ir vacíos)'])
    expect(problemasDeLaFicha({ ...BASE, fuente: '' })).toEqual(['«Dato sobre la acción»: falta la fuente'])
    // 🟡 de CC6 (i1, i2): el id va en minúsculas y con guion bajo simple, nunca al borde
    const idMalo = '«Dato sobre la acción»: el id va en minúsculas con guion bajo'
    for (const id of ['Motion_de_producto', 'motion__producto', '_motion', 'motion_']) expect(problemasDeLaFicha({ ...BASE, id }), id).toEqual([idMalo])
    expect(problemasDeLaFicha({ ...BASE, id: 'motion_de_producto_2' })).toEqual([])
    // 🟡 de CC6 (c5): «qué pide» sin una de sus dos listas no entra
    const pideMalo = '«Dato sobre la acción»: «qué pide» va con duro y ayuda (pueden ir vacíos)'
    expect(problemasDeLaFicha({ ...BASE, pide: { duro: [] } as unknown as FichaDelEstudio['pide'] })).toEqual([pideMalo])
    expect(problemasDeLaFicha({ ...BASE, pide: { ayuda: [] } as unknown as FichaDelEstudio['pide'] })).toEqual([pideMalo])
    // «qué pide» puede ir vacío: una ficha sin límites duros también entra
    expect(problemasDeLaFicha({ ...BASE, pide: { duro: [], ayuda: [] } })).toEqual([])
  })
  it('🔴 la ficha describe, no ordena: «cuándo sí / cuándo no», «solo se usa», «se usa cuando» y «obligatorio» no entran', () => {
    const reglamento = '«Dato sobre la acción»: habla como reglamento («cuándo sí / cuándo no», «solo se usa», «obligatorio»); la ficha describe, no ordena'
    expect(problemasDeLaFicha({ ...BASE, que_logra: ['Cuándo sí: clientes con producto'] })).toEqual([reglamento])
    expect(problemasDeLaFicha({ ...BASE, riesgos: ['cuando no hay cifra'] })).toEqual([])
    expect(problemasDeLaFicha({ ...BASE, riesgos: ['cuándo no: servicios'] })).toEqual([reglamento])
    expect(problemasDeLaFicha({ ...BASE, como_se_ve: ['solo se usa en lanzamientos'] })).toEqual([reglamento])
    expect(problemasDeLaFicha({ ...BASE, ejemplos: ['se usa cuando hay cifra'] })).toEqual([reglamento])
    expect(problemasDeLaFicha({ ...BASE, pide: { duro: [], ayuda: ['es obligatoria una foto'] } })).toEqual([reglamento])
    expect(problemasDeLaFicha({ ...BASE, ritmo: 'cuando sí / cuando no hay música' })).toEqual([reglamento])
    // 🟡 de CC6 (r4): la palabra entera; «obligatoriamente» no es el rótulo «obligatorio»
    expect(problemasDeLaFicha({ ...BASE, riesgos: ['se recomienda, no obligatoriamente'] })).toEqual([])
    expect(problemasDeLaFicha({ ...BASE, riesgos: ['son obligatorios'] })).toEqual([reglamento])
  })
  it('🔴 la biblioteca: ids repetidos y parientes que no existen se dicen', () => {
    expect(problemasDeLaBiblioteca([BASE, { ...BASE, nombre: 'Otra' }])).toEqual(['el id «dato_sobre_la_accion» está repetido'])
    expect(problemasDeLaBiblioteca([{ ...BASE, parientes: ['billete'] }])).toEqual(['«Dato sobre la acción»: el pariente «billete» no está en la biblioteca'])
    expect(problemasDeLaBiblioteca([{ ...BASE, id: 'ficha_de_prueba', parientes: ['motion_de_producto'] }, ...FICHAS_DEL_ESTUDIO])).toEqual([])
  })
})

describe('M17a · cómo se lee', () => {
  it('🔴 la ficha entera, con ⛔ en lo duro, «ayuda» en lo demás, ritmo y parientes solo si los hay', () => {
    const t = fichaLegible({ ...BASE, ritmo: 'golpe de 1 a 2 s', parientes: ['billete'] })
    expect(t.split('\n')).toEqual([
      '**FICHA · Dato sobre la acción** · recurso (`dato_sobre_la_accion`)',
      '- **Qué es:** Una cifra real aparece sobre el plano justo cuando ocurre lo que mide.',
      '- **Qué logra:**', '  - la emoción se vuelve medible', '  - el número se recuerda',
      '- **Ritmo:** golpe de 1 a 2 s',
      '- **Cómo se ve:**', '  - número grande y limpio que entra con el momento clave',
      '- **Qué pide:**', '  - ⛔ la cifra real, del material del cliente', '  - ayuda: una acción filmada donde el número tenga sentido',
      '- **Riesgos si se usa mal:**', '  - redondear «para que suene»',
      '- **Ejemplos (inspiración, no condiciones):**', '  - el tiempo de respuesta en un simulacro',
      '- **Fuente:** carpeta de marketing, «The watch doesn\'t lie»',
      '- **Parientes:** `billete`',
    ])
    const sin = fichaLegible({ ...BASE, pide: { duro: [], ayuda: [] } })
    expect(sin).toContain('- **Qué pide:**\n  - nada en particular')
    expect(sin).not.toContain('Ritmo')
    expect(sin).not.toContain('Parientes')
  })
  it('🔴 por id (para el director, pedido de CC1): la ficha entera del id citado; null si no está en la biblioteca', () => {
    const motion = FICHAS_DEL_ESTUDIO.find((f) => f.id === 'motion_de_producto')!
    expect(fichaLegiblePorId('motion_de_producto')).toBe(fichaLegible(motion))
    expect(fichaLegiblePorId(' motion_de_producto ')).toBe(fichaLegible(motion))
    expect(fichaLegiblePorId('ficha_de_prueba', [{ ...BASE, id: 'ficha_de_prueba' }])).toBe(fichaLegible({ ...BASE, id: 'ficha_de_prueba' }))
    expect(fichaLegiblePorId('no_esta_en_la_biblioteca')).toBeNull()
    expect(fichaLegiblePorId('')).toBeNull()
  })
  it('🔴 una línea del índice: id, nombre, clase, lo primero que logra y los ⛔', () => {
    expect(lineaDelIndice(BASE)).toBe('- `dato_sobre_la_accion` · Dato sobre la acción (recurso): la emoción se vuelve medible · ⛔ la cifra real, del material del cliente')
    expect(lineaDelIndice({ ...BASE, pide: { duro: [], ayuda: [] } })).toBe('- `dato_sobre_la_accion` · Dato sobre la acción (recurso): la emoción se vuelve medible')
  })
  it('🔴 el índice agrupa por clase, en el orden de las clases; sin fichas, vacío', () => {
    const efecto: FichaDelEstudio = { ...BASE, id: 'efecto_de_prueba', nombre: 'Efecto de prueba', clase: 'efecto' }
    const MOTION = FICHAS_DEL_ESTUDIO.find((f) => f.id === 'motion_de_producto')!
    const t = indiceDeLaBiblioteca([efecto, BASE, MOTION])
    expect(t.split('\n\n')[0]).toBe('### Tipo de pieza\n' + lineaDelIndice(MOTION))
    expect(t.indexOf('### Recurso')).toBeLessThan(t.indexOf('### Efecto'))
    expect(indiceDeLaBiblioteca([])).toBe('')
    // la biblioteca ordena por clase aunque las fichas lleguen mezcladas (el efecto primero, otra pieza al final)
    const otraPieza: FichaDelEstudio = { ...BASE, id: 'pieza_de_prueba', nombre: 'Pieza de prueba', clase: 'tipo_de_pieza' }
    const orden = bibliotecaDelEstudio([efecto, otraPieza])
    expect(orden.map((f) => f.id).filter((id) => ['motion_de_producto', 'pieza_de_prueba', 'efecto_de_prueba'].includes(id))).toEqual(['motion_de_producto', 'pieza_de_prueba', 'efecto_de_prueba'])
    const rangos = orden.map((f) => CLASES_DE_FICHA.indexOf(f.clase))
    expect(rangos).toEqual([...rangos].sort((a, b) => a - b))
  })
})

describe('M17a · las fichas del estudio', () => {
  it('🔴 todas entran, sin ids repetidos, y en clases conocidas', () => {
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
    for (const f of FICHAS_DEL_ESTUDIO) expect(CLASES_DE_FICHA).toContain(f.clase)
  })
  it('🔴 «Motion de producto» (el tono que aprobó Emilio): sus dos ⛔ son producto real y partes reales', () => {
    const m = FICHAS_DEL_ESTUDIO.find((f) => f.id === 'motion_de_producto')!
    expect(m.clase).toBe('tipo_de_pieza')
    expect(m.pide.duro).toEqual([expect.stringMatching(/^el producto real/), expect.stringMatching(/^partes reales/)])
    expect(m.fuente).toContain('DgV5sj1jqow')
  })
})
