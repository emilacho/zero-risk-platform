/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · tramo 1: la hoja de planos pide la LOCUCIÓN (las palabras exactas de la voz en off) y el traductor la lee.
 * «Dice» sigue siendo la información nueva del plano: NO se lee en voz alta. Se enciende por la plantilla (`limites.video.locucion: true`);
 * apagado, la hoja es la de siempre, letra por letra. Nada consume la locución todavía (el paso que la convierte en audio llega en otra entrega). US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { locucionDelPlano, traducirGuion } from '../video/guion'
import { parametrosDelVideo } from '../video/propuestas'

const hoja = (...lineasDelPlano1: string[]) => ['## Plano 1 · 0–4 s', 'Se ve: el bowl en macro', ...lineasDelPlano1, '## Plano 2 · 4–8 s', 'Se ve: la terraza frente al mar'].join('\n')

describe('la hoja pide la locución solo si la plantilla lo enciende', () => {
  it('apagada (por omisión): la hoja no menciona la locución', () => {
    expect(convencionDelGuion()).not.toMatch(/Locución/)
    expect(convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas: 3 })).not.toMatch(/Locución/)
  })
  it('encendida: cada plano pide sus palabras exactas, en el guion único y en las propuestas, justo después de «Dice»', () => {
    for (const v of [{ ...VIDEO_POR_OMISION, locucion: true }, { ...VIDEO_POR_OMISION, propuestas: 3, locucion: true }]) {
      const c = convencionDelGuion(v)
      expect(c).toMatch(/^Locución: «…» \(las palabras EXACTAS que dice la voz en off/m)
      expect(c.indexOf('\nLocución:')).toBeGreaterThan(c.indexOf('\nDice:'))
      expect(c.indexOf('\nLocución:')).toBeLessThan(c.indexOf('\nIntención:'))
    }
  })
  it('la plantilla la enciende solo con `true` de verdad', () => {
    const con = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Parameters<typeof parametrosDelVideo>[0]
    expect(parametrosDelVideo(con({ locucion: true })).locucion).toBe(true)
    for (const x of [false, 'true', 1, null, undefined]) expect(parametrosDelVideo(con({ locucion: x })).locucion).toBeUndefined()
    expect(parametrosDelVideo(con({ componer: true, locucion: true }))).toMatchObject({ componer: true, locucion: true })
  })
})

describe('el traductor lee la locución tal cual', () => {
  it('las palabras sin las comillas de alrededor; «Dice» queda aparte y el plano sin campo no lleva voz', () => {
    const g = traducirGuion(hoja('Dice: el plato estrella', 'Locución: «En Olón, el encebollado se come frente al mar.»'))
    expect(g.ok).toBe(true)
    expect(g.planos[0].locucion).toBe('En Olón, el encebollado se come frente al mar.')
    expect(g.planos[0].dice).toBe('el plato estrella')
    expect(g.planos[1].locucion).toBeUndefined()
  })
  it('acepta otros nombres del campo y comillas rectas o tipográficas', () => {
    for (const l of ['Voz en off: "Ven a conocernos."', 'Narración: “Ven a conocernos.”', 'Texto de la voz: Ven a conocernos.', 'Lo que dice la voz: Ven a conocernos.', '**Locución:** Ven a conocernos.', '- Locucion: \'Ven a conocernos.\'']) {
      expect(traducirGuion(hoja(l)).planos[0].locucion, l).toBe('Ven a conocernos.')
    }
  })
  it('«ninguna», «sin voz», «—» o vacío: el plano no lleva voz y no hay aviso', () => {
    for (const l of ['Locución: ninguna', 'Locución: Sin voz.', 'Locución: —', 'Locución: (ninguna)', 'Locución:', 'Locución: «»', 'Locución: N/A', 'Locución: No.', 'Locución: Silencio.', 'Locución: nada', 'Locución: sin locución', 'Locución: vacío', 'Locución: -', 'Locución: ---']) {
      const g = traducirGuion(hoja(l))
      expect(g.planos[0].locucion, l).toBeUndefined()
      expect(g.avisos.join(' | '), l).not.toMatch(/locución/)
    }
  })
  it('una frase que empieza con «No» sí se lee (solo el «no» suelto es «sin voz»)', () => {
    expect(traducirGuion(hoja('Locución: No te lo pierdas.')).planos[0].locucion).toBe('No te lo pierdas.')
    // g17 de CC5 · la que TERMINA en una palabra de «sin voz» también se lee
    for (const l of ['Di que no', 'Esto no es nada', 'Llena tu plato vacío']) expect(traducirGuion(hoja(`Locución: ${l}`)).planos[0].locucion, l).toBe(l)
  })
  it('una nota en cursiva del director se quita, se avisa y no se lee', () => {
    const g = traducirGuion(hoja('Locución: «Ven a conocernos.» *(si el cliente aprueba el horario)*'))
    expect(g.planos[0].locucion).toBe('Ven a conocernos.')
    expect(g.avisos.join(' | ')).toMatch(/plano 1: la locución traía la nota «\*\(si el cliente aprueba el horario\)\*» del director y no se lee/)
  })
  it('un campo que es entero una nota del director (variantes, una tabla) no se lee y se avisa', () => {
    for (const l of ['Locución: Variante A: «Ven ya» · Variante B: «Te esperamos»', 'Locución: | voz | texto |']) {
      const g = traducirGuion(hoja(l))
      expect(g.planos[0].locucion, l).toBeUndefined()
      expect(g.avisos.join(' | '), l).toMatch(/plano 1: la locución traía una nota del director y no se lee en voz alta/)
    }
  })
  it('🟡 CC6 · las comillas se quitan solo si son pareja y no hay otra adentro', () => {
    const casos: Array<[string, string]> = [
      ['«Ven» y «prueba»', '«Ven» y «prueba»'],
      ['"Hola", dijo Ana', '"Hola", dijo Ana'],
      ['Dijo "hola"', 'Dijo "hola"'],
      ['«Ven a conocernos.»', 'Ven a conocernos.'],
      ['“Ven.”', 'Ven.'],
      ['«Ven."', '«Ven."'],
      ['"Dijo \'hola\' y se fue."', 'Dijo \'hola\' y se fue.'],
    ]
    for (const [entra, sale] of casos) expect(locucionDelPlano(entra).texto, entra).toBe(sale)
  })
  it('🟡 CC6 · la cursiva sin paréntesis es del director: se quita y se avisa, nunca se dice', () => {
    const g = traducirGuion(hoja('Locución: «Ven a conocernos.» *tono cálido, pausa*'))
    expect(g.planos[0].locucion).toBe('Ven a conocernos.')
    expect(g.avisos.join(' | ')).toMatch(/plano 1: la locución traía la nota «\*tono cálido, pausa\*» del director y no se lee/)
    expect(locucionDelPlano('_más lento_ Te esperamos.')).toEqual({ texto: 'Te esperamos.', nota: false, notas: ['_más lento_'] })
    const sola = traducirGuion(hoja('Locución: «*tono cálido, pausa*»'))
    expect(sola.planos[0].locucion).toBeUndefined()
    expect(sola.avisos.join(' | ')).toMatch(/la nota «\*tono cálido, pausa\*» del director/)
    // un guion bajo dentro de una palabra no es cursiva
    expect(locucionDelPlano('Escribe a hola_mundo hoy.').texto).toBe('Escribe a hola_mundo hoy.')
    expect(locucionDelPlano('Escríbenos a ventas_ec_.').texto).toBe('Escríbenos a ventas_ec_.')
  })
  it('🟡 CC6 · «Opción A / Opción B» son variantes: la mesa no decidió y no se lee ninguna', () => {
    for (const l of ['Opción A: Ven / Opción B: Llega', 'Versión 1: «Ven» · Versión 2: «Llega»', 'Alternativa B) Llega hoy']) {
      expect(locucionDelPlano(l), l).toMatchObject({ texto: null, nota: true })
    }
    expect(locucionDelPlano('Tienes una opción: venir hoy.').texto).toBe('Tienes una opción: venir hoy.')
    // g27 de CC5 · sin el separador después de la letra o el número, no es una variante
    for (const l of ['Tienes una opción a elegir.', 'Prueba la versión 2 del combo.']) expect(locucionDelPlano(l).texto, l).toBe(l)
  })
  it('una locución en varias líneas se junta en una', () => {
    expect(traducirGuion(hoja('Locución: Ven a conocernos,', 'te esperamos.')).planos[0].locucion).toBe('Ven a conocernos, te esperamos.')
  })
})

describe('locucionDelPlano', () => {
  it('sin campo → sin voz', () => expect(locucionDelPlano(undefined)).toEqual({ texto: null, nota: false, notas: [] }))
})
