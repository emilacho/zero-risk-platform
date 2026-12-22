/**
 * 22-dic · S4-06 (b) · la tabla intención → curva (GO Lenovo 21:25Z: guía de datos que lee el agente, no regla).
 * Fija la tabla con sus valores, que cada curva existe en el motor y que la FORMA de cada una dice lo que la intención promete
 * (medida con la misma función `curva` que corre en la página, sacada del motor). US$ 0, sin red.
 */
import { describe, expect, it } from 'vitest'
import { CURVAS_DE_ANIMACION, MOTOR_DE_LA_LINEA } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import { CURVAS_POR_INTENCION, guiaDeCurvasEnTexto } from '../video/curvas-por-intencion'

/** la función `curva(c, x)` del motor, tal cual corre en la página */
const fuente = /function curva\(c,x\)\{[^\n]*\}/.exec(MOTOR_DE_LA_LINEA)?.[0] ?? ''
const curva = new Function(`${fuente}; return curva`)() as (c: string, x: number) => number
const de = (intencion: string) => CURVAS_POR_INTENCION.find((c) => c.intencion === intencion)!

describe('S4-06 (b) · la tabla', () => {
  it('🔴 cada intención con su curva (valores fijos: un cambio en la tabla se ve aquí)', () => {
    expect(CURVAS_POR_INTENCION.map((c) => [c.intencion, c.curva, c.en_gsap])).toEqual([
      ['llega a cuadro o aparece', 'sale', 'power3.out'],
      ['se va de cuadro', 'entra', 'power3.in'],
      ['cambia de lugar dentro del cuadro', 'suave', 'power3.inOut'],
      ['aterriza con peso', 'rebota', 'back.out(1.70158)'],
      ['toma impulso antes de salir', 'anticipa', 'back.in(1.70158)'],
      ['respira o flota', 'suave', 'power3.inOut'],
      ['avanza parejo (barra, contador)', 'lineal', 'none'],
    ])
  })
  it('🔴 toda curva de la tabla existe en el motor y ninguna intención se repite', () => {
    for (const c of CURVAS_POR_INTENCION) expect(CURVAS_DE_ANIMACION).toContain(c.curva)
    expect(new Set(CURVAS_POR_INTENCION.map((c) => c.intencion)).size).toBe(CURVAS_POR_INTENCION.length)
  })
})

describe('S4-06 (b) · la forma de cada curva cumple lo que la intención promete (función del motor)', () => {
  it('🔴 la del motor es la que se mide (no una copia)', () => {
    expect(fuente).toContain("if(c==='rebota')")
    expect(curva('lineal', 0.25)).toBe(0.25)
  })
  it('🔴 «llega»: a mitad de camino ya hizo más de la mitad (frena al final); «se va»: menos de la mitad (acelera al final)', () => {
    expect(curva(de('llega a cuadro o aparece').curva, 0.5)).toBeGreaterThan(0.8)
    expect(curva(de('se va de cuadro').curva, 0.5)).toBeLessThan(0.2)
  })
  it('🔴 «aterriza con peso» se pasa de 1 antes de llegar; «toma impulso» baja de 0 al arrancar', () => {
    expect(curva(de('aterriza con peso').curva, 0.75)).toBeGreaterThan(1)
    expect(curva(de('toma impulso antes de salir').curva, 0.25)).toBeLessThan(0)
  })
  it('🔴 «cambia de lugar» y «respira»: simétricas (despacio en las dos puntas); «avanza parejo»: recta', () => {
    for (const i of ['cambia de lugar dentro del cuadro', 'respira o flota']) {
      const c = de(i).curva
      expect(curva(c, 0.5)).toBeCloseTo(0.5, 10)
      expect(curva(c, 0.1)).toBeLessThan(0.1)
      expect(curva(c, 0.9)).toBeGreaterThan(0.9)
    }
    expect(curva(de('avanza parejo (barra, contador)').curva, 0.3)).toBeCloseTo(0.3, 10)
  })
})

describe('S4-06 (b) · el texto para el agente', () => {
  it('🔴 dice que es guía (no regla), y trae cada intención con su curva y cómo se ve', () => {
    const t = guiaDeCurvasEnTexto()
    expect(t.split('\n')[0]).toBe('### Curvas de movimiento según la intención (guía, no regla)')
    expect(t).toContain('si otra cuenta mejor lo que pide el guion, nómbrala y di por qué')
    for (const c of CURVAS_POR_INTENCION) expect(t).toContain(`- **${c.intencion}** · curva \`${c.curva}\`: ${c.como_se_ve}.`)
    expect(t.split('\n')).toHaveLength(2 + CURVAS_POR_INTENCION.length)
  })
})
