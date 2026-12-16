/**
 * 30-nov · Sprint 3 · M6 «sonido» (CC3) · tramo M6a: la hoja de planos pide los EFECTOS de cada plano (un papel del kit sonoro y su segundo) y el
 * traductor los lee y los VERIFICA. Se enciende por la plantilla (`limites.video.sonido: true`); apagado, la hoja es la de siempre.
 * Nada consume los efectos todavía (el kit llega en M6b y la mezcla en M6c). US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { traducirGuion } from '../video/guion'
import { parametrosDelVideo } from '../video/propuestas'
import { CRITERIO_DEL_SONIDO, efectosDelPlano, MAX_EFECTOS_POR_PLANO, PAPELES_DEL_KIT, papelDelKit, SEPARACION_MINIMA_S } from '../video/sonido'

const hoja = (...lineasDelPlano1: string[]) => ['## Plano 1 · 0–4 s', 'Se ve: el bowl en macro', ...lineasDelPlano1, '## Plano 2 · 4–8 s', 'Se ve: la terraza frente al mar'].join('\n')

describe('la hoja pide el sonido solo si la plantilla lo enciende', () => {
  it('apagado (por omisión): la hoja no menciona el sonido de los planos', () => {
    expect(convencionDelGuion()).not.toMatch(/^Sonido:/m)
    expect(convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas: 3 })).not.toMatch(/^Sonido:/m)
  })
  it('encendido: cada plano pide sus efectos con la lista cerrada de papeles, en el guion único y en las propuestas', () => {
    for (const v of [{ ...VIDEO_POR_OMISION, sonido: true }, { ...VIDEO_POR_OMISION, propuestas: 3, sonido: true }]) {
      const c = convencionDelGuion(v)
      expect(c).toMatch(/^Sonido: ninguno \| <papel> en <N> s · <para qué>/m)
      for (const papel of Object.keys(PAPELES_DEL_KIT)) expect(c).toContain(`${papel} (`)
      expect(c).not.toMatch(/^Locución:/m)
    }
  })
  it('13-dic · criterio de Emilio: la línea del sonido dice que se decide plano por plano y que los efectos van SOLO donde suman', () => {
    const linea = convencionDelGuion({ ...VIDEO_POR_OMISION, sonido: true }).split('\n').find((l) => l.startsWith('Sonido:')) ?? ''
    expect(linea).toContain(CRITERIO_DEL_SONIDO)
    expect(CRITERIO_DEL_SONIDO).toMatch(/plano por plano/)
    expect(CRITERIO_DEL_SONIDO).toMatch(/solo donde suma/)
    expect(CRITERIO_DEL_SONIDO).toMatch(/la mayoría de los planos no lleva ninguno/)
    // «ninguno» es una respuesta válida del campo, y el traductor la lee como plano sin efectos y sin aviso
    expect(linea).toMatch(/^Sonido: ninguno \|/)
    expect(efectosDelPlano('ninguno', 3, 1)).toEqual({ efectos: [], avisos: [] })
  })
  it('con locución y sonido encendidos, van las dos líneas', () => {
    const c = convencionDelGuion({ ...VIDEO_POR_OMISION, locucion: true, sonido: true })
    expect(c).toMatch(/^Locución:/m)
    expect(c).toMatch(/^Sonido:/m)
  })
  it('la plantilla lo enciende solo con `true` de verdad', () => {
    const con = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Parameters<typeof parametrosDelVideo>[0]
    expect(parametrosDelVideo(con({ sonido: true })).sonido).toBe(true)
    for (const x of [false, 'true', 1, null, undefined]) expect(parametrosDelVideo(con({ sonido: x })).sonido).toBeUndefined()
    expect(parametrosDelVideo(con({ locucion: true, sonido: true }))).toMatchObject({ locucion: true, sonido: true })
  })
})

describe('los papeles del kit', () => {
  it('se reconocen con punto, espacio o guion bajo y sin mayúsculas; lo demás no es un papel', () => {
    expect(papelDelKit('whoosh.short')).toBe('whoosh.short')
    expect(papelDelKit('Whoosh Short')).toBe('whoosh.short')
    expect(papelDelKit('click_confirm')).toBe('click.confirm')
    expect(papelDelKit('logo')).toBe('logo')
    for (const x of ['whoosh', 'explosion', 'suck', 'toString', 'constructor', '']) expect(papelDelKit(x), x).toBeNull()
  })
})

describe('el traductor lee y verifica los efectos', () => {
  it('papel, segundo dentro del plano y para qué; el plano sin campo no lleva efectos', () => {
    const g = traducirGuion(hoja('Sonido: whoosh.short en 0,2 s · entra el bowl; pop en 2 s · aparece el precio'))
    expect(g.ok).toBe(true)
    expect(g.planos[0].sonido).toEqual([{ papel: 'whoosh.short', en_s: 0.2, para: 'entra el bowl' }, { papel: 'pop', en_s: 2, para: 'aparece el precio' }])
    expect(g.planos[1].sonido).toBeUndefined()
    expect(g.avisos.join(' | ')).not.toMatch(/sonido/)
  })
  it('acepta otros nombres del campo, varios renglones y momentos en palabras', () => {
    const g = traducirGuion(hoja('**Sonidos:** hit al corte', 'logo al final — cierre de marca'))
    expect(g.planos[0].sonido).toEqual([{ papel: 'hit', en_s: 0 }, { papel: 'logo', en_s: 4, para: 'cierre de marca' }])
    expect(traducirGuion(hoja('SFX: riser a los 1 s')).planos[0].sonido).toEqual([{ papel: 'riser', en_s: 1 }])
    expect(traducirGuion(hoja('Efecto de sonido: bell')).planos[0].sonido).toEqual([{ papel: 'bell', en_s: 0 }])
  })
  it('«Efecto:» a secas es el efecto con nombre de M4c, no un sonido', () => {
    for (const l of ['Efecto: hit al corte', 'Efectos: hit al corte', 'Efecto con nombre: hit al corte']) {
      const g = traducirGuion(hoja(l))
      expect(g.planos[0].sonido, l).toBeUndefined()
      expect(g.avisos.join(' | '), l).not.toMatch(/sonido/)
    }
  })
  it('«ninguno», «—», «sin efectos» o vacío: sin efectos y sin aviso', () => {
    for (const l of ['Sonido: ninguno', 'Sonido: —', 'Sonido: Sin efectos.', 'Sonido:', 'Sonido: no', 'Sonido: nada', 'Sonido: N/A', 'Sonido: -']) {
      const g = traducirGuion(hoja(l))
      expect(g.planos[0].sonido, l).toBeUndefined()
      expect(g.avisos.join(' | '), l).not.toMatch(/sonido/)
    }
  })
  it('un papel que no está en el kit se avisa y no se usa (no se adivina otro)', () => {
    const g = traducirGuion(hoja('Sonido: explosión grande en 1 s; pop en 2 s'))
    expect(g.planos[0].sonido).toEqual([{ papel: 'pop', en_s: 2 }])
    expect(g.avisos.join(' | ')).toMatch(/plano 1: el sonido «explosión grande en 1 s» no nombra un papel del kit y no se usa/)
  })
  it('un momento fuera del plano se avisa y no se usa; el borde sí entra', () => {
    const g = traducirGuion(hoja('Sonido: hit en 5 s; pop en 4 s'))
    expect(g.planos[0].sonido).toEqual([{ papel: 'pop', en_s: 4 }])
    expect(g.avisos.join(' | ')).toMatch(/plano 1: el sonido «hit en 5 s» cae en 5 s, fuera del plano \(dura 4 s\), y no se usa/)
  })
  it('se verifica contra la duración FINAL del plano (los tiempos se reparten después de leer)', () => {
    // sin tiempos, los planos se reparten el mínimo aprobado: «al final» cae en la duración repartida y un segundo más allá no entra
    const g = traducirGuion(['## Plano 1', 'Se ve: el bowl', 'Sonido: pop al final; hit en 30 s', '## Plano 2', 'Se ve: la terraza'].join('\n'))
    const dura = g.planos[0].hasta - g.planos[0].desde
    expect(g.planos[0].sonido).toEqual([{ papel: 'pop', en_s: dura }])
    expect(g.avisos.join(' | ')).toContain(`el sonido «hit en 30 s» cae en 30 s, fuera del plano (dura ${dura} s)`)
    // con tiempos que se ESCALAN (el guion dura más que lo aprobado), el plano se acorta y lo que cabía en el título deja de caber
    const largo = traducirGuion(['## Plano 1 · 0–40 s', 'Se ve: el bowl', 'Sonido: pop en 35 s', '## Plano 2 · 40–80 s', 'Se ve: la terraza'].join('\n'))
    expect(largo.planos[0].hasta - largo.planos[0].desde).toBeLessThan(35)
    expect(largo.planos[0].sonido).toBeUndefined()
  })
  it('el segundo es DENTRO del plano: en un plano que no empieza en 0 se mide contra lo que dura, no contra el reloj del video', () => {
    // plano 2 va de 3 a 8 s (dura 5): «pop en 6 s» cae fuera; «hit en 4 s» entra (sería el segundo 7 del video)
    const g = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el bowl', '## Plano 2 · 3–8 s', 'Se ve: la terraza', 'Sonido: pop en 6 s; hit en 4 s'].join('\n'))
    expect([g.planos[1].desde, g.planos[1].hasta]).toEqual([3, 8])
    expect(g.planos[1].sonido).toEqual([{ papel: 'hit', en_s: 4 }])
    expect(g.avisos.join(' | ')).toContain('plano 2: el sonido «pop en 6 s» cae en 6 s, fuera del plano (dura 5 s), y no se usa')
  })
  it('el momento se lee solo del papel; un número en el «para» no lo mueve', () => {
    expect(efectosDelPlano('pop · aparece a los 2 s el precio', 4, 1).efectos).toEqual([{ papel: 'pop', en_s: 0, para: 'aparece a los 2 s el precio' }])
    expect(traducirGuion(hoja('Sonido: pop — sale en 3 s el logo')).planos[0].sonido).toEqual([{ papel: 'pop', en_s: 0, para: 'sale en 3 s el logo' }])
  })
  it('la separación mínima es 0,25 s: a 0,2 s el segundo no entra; a 0,25 s justos entran los dos', () => {
    expect(SEPARACION_MINIMA_S).toBe(0.25)
    expect(efectosDelPlano('hit en 1 s; pop en 1,2 s', 4, 1).efectos.map((e) => e.papel)).toEqual(['hit'])
    expect(efectosDelPlano('hit en 1 s; pop en 1,25 s', 4, 1).efectos.map((e) => [e.papel, e.en_s])).toEqual([['hit', 1], ['pop', 1.25]])
  })
  it('la función sola también parte por renglón, no solo por «;»', () => {
    const r = efectosDelPlano('hit en 0 s\npop en 2 s', 4, 1)
    expect(r.efectos.map((e) => e.papel)).toEqual(['hit', 'pop'])
    expect(r.avisos).toEqual([])
  })
  it('dos efectos encimados: el segundo no entra y se avisa', () => {
    const r = efectosDelPlano(`hit en 1 s; pop en ${1 + SEPARACION_MINIMA_S / 2} s; tick en ${1 + SEPARACION_MINIMA_S} s`, 4, 1)
    expect(r.efectos.map((e) => e.papel)).toEqual(['hit', 'tick'])
    expect(r.avisos.join(' | ')).toMatch(/se encima con «hit»/)
  })
  it(`más de ${MAX_EFECTOS_POR_PLANO} efectos en un plano: los de más no entran y se avisa`, () => {
    const r = efectosDelPlano('tick en 0 s; tock en 1 s; pop en 2 s; bell en 3 s', 4, 2)
    expect(r.efectos.map((e) => e.papel)).toEqual(['tick', 'tock', 'pop'])
    expect(r.avisos.join(' | ')).toMatch(/plano 2: más de 3 efectos; «bell en 3 s» no se usa/)
  })
  it('quedan ordenados por momento', () => {
    expect(efectosDelPlano('pop en 3 s; hit en 1 s', 4, 1).efectos.map((e) => e.en_s)).toEqual([1, 3])
  })
  it('una nota del director en el campo no se usa y se avisa', () => {
    const g = traducirGuion(hoja('Sonido: | papel | momento |'))
    expect(g.planos[0].sonido).toBeUndefined()
    expect(g.avisos.join(' | ')).toMatch(/plano 1: el sonido traía una nota del director y no se usa/)
  })
})
