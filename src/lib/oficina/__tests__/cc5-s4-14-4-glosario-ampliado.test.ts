/**
 * 22-dic · Sprint 4 · S4-14 glosario de nombres de la marca al transcribir · la parte que faltaba (CC5).
 * Lo de siempre (nombre, cuenta, productos) va primero; encendido, se suman el vocabulario del brief y los nombres propios de la Locución. Apagado = hoy.
 */
import { describe, expect, it } from 'vitest'
import { glosarioAmpliadoEncendido, glosarioParaElOido, nombresPropios } from '../video/glosario'
import { VOCABULARIO_MAX, vocabularioDeLaMarca } from '../video/subtitulado'

const F = { cliente_nombre: 'El Náufrago', marca: { brand_handle: '@elnaufrago' }, vocabulario_de_productos: ['encebollado', 'ceviche'] }

describe('S4-14 glosario · el interruptor', () => {
  it('🔴 solo con `true` exacto; sin plantilla, apagado', () => {
    expect(glosarioAmpliadoEncendido({ limites: { video: { glosario_ampliado: true } } } as never)).toBe(true)
    expect(glosarioAmpliadoEncendido({ limites: { video: { glosario_ampliado: 1 } } } as never)).toBe(false)
    expect(glosarioAmpliadoEncendido({ limites: { video: { glosario_ampliado: 'true' } } } as never)).toBe(false)
    expect(glosarioAmpliadoEncendido({ limites: {} } as never)).toBe(false)
    expect(glosarioAmpliadoEncendido({} as never)).toBe(false)
    expect(glosarioAmpliadoEncendido(null)).toBe(false)
    expect(glosarioAmpliadoEncendido(undefined)).toBe(false)
  })
})

describe('S4-14 glosario · los nombres propios de la Locución', () => {
  it('🔴 mayúscula que no abre frase; la primera de cada frase no cuenta (tras . ! ? … : y comillas o paréntesis de cierre)', () => {
    expect(nombresPropios('Pasa, Karol. Mañana en Olón te esperamos.')).toEqual(['Karol', 'Olón'])
    expect(nombresPropios('¿Vienes? Hoy con Ana! Luego Pedro… Ya con Luis: Todos en Quito.')).toEqual(['Ana', 'Pedro', 'Luis', 'Quito'])
    expect(nombresPropios('Dijo «hola.» Entonces Marta llegó. «Ven» dijo Juan.)')).toEqual(['Marta', 'Juan'])
    expect(nombresPropios('Fin.) Después Rosa')).toEqual(['Rosa'])
  })
  it('🔴 sin signos al borde; los guiones sueltos no abren ni cierran frase; minúsculas y números no son nombres', () => {
    expect(nombresPropios('Ven a «Olón», con (Karol) — Mira')).toEqual(['Olón', 'Karol', 'Mira'])
    expect(nombresPropios('Hola. — Ana viene')).toEqual([])
    expect(nombresPropios('desde las 7 en guayaquil')).toEqual([])
    expect(nombresPropios('  Hola   a   Ana  ')).toEqual(['Ana'])
    // los saltos de línea y tabuladores separan palabras como el espacio
    expect(nombresPropios('Pasa,\nKarol\tcon Ana')).toEqual(['Karol', 'Ana'])
    // el punto DENTRO de una palabra no cierra la frase («naufrago.ec»): solo cuenta al final
    expect(nombresPropios('Visita naufrago.ec Karol')).toEqual(['Karol'])
  })
  it('🔴 sin Locución: ninguno', () => {
    expect(nombresPropios(null)).toEqual([])
    expect(nombresPropios(undefined)).toEqual([])
    expect(nombresPropios('')).toEqual([])
  })
})

describe('S4-14 glosario · lo que va al oído', () => {
  it('🔴 apagado: exactamente lo de hoy (aunque haya brief y Locución)', () => {
    expect(glosarioParaElOido({ F, ampliado: false, vocabulario_del_brief: ['hecho a mano'], locucion: 'Pasa, Karol.' })).toEqual(vocabularioDeLaMarca(F))
  })
  it('🔴 encendido: lo de hoy primero, luego el brief y luego los nombres; sin repetidos (sin mayúsculas) ni vacíos; espacios juntados', () => {
    expect(glosarioParaElOido({ F, ampliado: true, vocabulario_del_brief: ['hecho  a mano ', 'CEVICHE', '  ', 3 as never], locucion: 'Pasa, Karol con el Náufrago y Karol.' })).toEqual([
      'El Náufrago', 'elnaufrago', 'encebollado', 'ceviche', 'hecho a mano', 'Karol', 'Náufrago',
    ])
  })
  it('🔴 sin brief ni Locución: lo de hoy · sin nada: vacío', () => {
    expect(glosarioParaElOido({ F, ampliado: true })).toEqual(vocabularioDeLaMarca(F))
    expect(glosarioParaElOido({ F: null, ampliado: true, vocabulario_del_brief: null, locucion: null })).toEqual([])
  })
  it('🔴 el tope de siempre: lo de hoy nunca se desplaza; lo nuevo entra hasta VOCABULARIO_MAX', () => {
    const productos = Array.from({ length: VOCABULARIO_MAX - 3 }, (_, i) => `producto${i}`)
    const g = glosarioParaElOido({ F: { cliente_nombre: 'Casa', vocabulario_de_productos: productos }, ampliado: true, vocabulario_del_brief: ['uno', 'dos', 'tres', 'cuatro'] })
    expect(g).toHaveLength(VOCABULARIO_MAX)
    expect(g.slice(0, VOCABULARIO_MAX - 2)).toEqual(['Casa', ...productos])
    expect(g.slice(-2)).toEqual(['uno', 'dos'])
  })
})
