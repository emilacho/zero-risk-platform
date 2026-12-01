/**
 * M16 paso 2 (CC3 · DALE de Emilio 01-dic 07:50Z) · el ensayo 3D gris de un plano: el agente describe la escena con DATOS, el código la verifica
 * y arma la composición WebGL que dibuja `render-html` (three.js y GSAP los trae el servicio). Puro, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import {
  ALCANCE_M, ALTO_DE_FIGURA_M, anguloVertical, COLORES_DE_FIGURA, composicionDelEnsayo, estadoDelInstante, FIGURAS_MAX, FUENTE_DEL_INSTANTE, jsonEnScript, LENTE_POR_OMISION_MM, NOMBRE_MAX, OBJETOS_MAX, revisarEscena,
  type DatosDelEnsayo, type EscenaDelPlano,
} from '../video/ensayo-3d'

/** la escena del ensayo de Blender del paso 1 (`raw/evidencia/2026-11-29-m16-ensayo-3d/previs.py`), escrita como datos */
const escena = (o: Record<string, unknown> = {}) => ({
  plano: 1,
  pared_y: 6,
  objetos: [{ es: 'la mesa', forma: 'caja', en: { x: 0, y: 1.5 }, ancho_m: 1.6, fondo_m: 0.8, alto_m: 0.8 }],
  figuras: [
    { es: 'el cliente', color: 'azul', alto_m: 1.75, desde: { x: -2.5, y: -1 }, hasta: { x: -0.8, y: 0.9 } },
    { es: 'la mesera', color: 'amarillo', desde: { x: 2, y: 0.2 }, hasta: { x: 0.9, y: 0.9 }, giro_grados: 120 },
  ],
  camara: { desde: { x: 0, y: -7, z: 1.7 }, hasta: { x: 0.6, y: -3.2, z: 1.5 }, mira: { x: 0, y: 1.2, z: 0.9 }, lente_mm: 35 },
  ...o,
})
const HOJA = [1, 2, 3]
const errores = (e: unknown) => { const r = revisarEscena(e, HOJA); return r.ok ? [] : r.errores }
const conFigura = (f: Record<string, unknown>) => escena({ figuras: [{ es: 'x', color: 'azul', desde: { x: 0, y: 0 }, ...f }] })
const conObjeto = (b: Record<string, unknown>) => escena({ objetos: [{ es: 'x', forma: 'caja', en: { x: 0, y: 0 }, ancho_m: 1, fondo_m: 1, alto_m: 1, ...b }] })
const conCamara = (c: Record<string, unknown>) => escena({ camara: { desde: { x: 0, y: -5, z: 1.6 }, mira: { x: 0, y: 0, z: 1 }, ...c } })

describe('revisarEscena · lo que escribe el agente se verifica, no se corrige', () => {
  it('la escena del ensayo del paso 1 pasa tal cual', () => {
    const r = revisarEscena(escena(), HOJA)
    expect(r).toMatchObject({ ok: true, escena: { plano: 1, figuras: [{ color: 'azul' }, { color: 'amarillo' }] } })
  })
  it('lo mínimo: un plano de la hoja, sin figuras ni objetos, y una cámara fija', () => {
    expect(errores({ plano: 2, figuras: [], camara: { desde: { x: 0, y: -4, z: 1.5 }, mira: { x: 0, y: 0, z: 1 } } })).toEqual([])
  })
  it('el plano tiene que estar en la hoja', () => {
    expect(errores(escena({ plano: 9 }))).toEqual(['el plano 9 no está en la hoja'])
    expect(errores(escena({ plano: 1.5 }))).toEqual(['el plano 1.5 no está en la hoja'])
    expect(errores(escena({ plano: '1' }))).toEqual(['el plano 1 no está en la hoja'])
  })
  it('no es un objeto: se dice qué se esperaba', () => {
    for (const x of [null, 'escena', [], 3]) expect(errores(x)[0]).toMatch(/la escena es un objeto/)
  })
  it(`figuras: una lista de hasta ${FIGURAS_MAX}, cada una con qué es, un color de la lista y dónde empieza`, () => {
    expect(errores(escena({ figuras: 'dos' }))).toContain('«figuras» es una lista (puede ir vacía)')
    const colores = Object.keys(COLORES_DE_FIGURA)
    const muchas = Array.from({ length: FIGURAS_MAX + 1 }, (_, i) => ({ es: `f${i}`, color: colores[i % colores.length], desde: { x: i, y: 0 } }))
    expect(errores(escena({ figuras: muchas }))).toContain(`más de ${FIGURAS_MAX} figuras`)
    expect(errores(escena({ figuras: muchas.slice(0, FIGURAS_MAX) }))).toEqual([])
    expect(errores(conFigura({ es: ' ' }))).toEqual(['figura 1: falta qué es'])
    expect(errores(conFigura({ es: 'x'.repeat(NOMBRE_MAX + 1) }))).toEqual([`figura 1: «es» pasa de ${NOMBRE_MAX} letras`])
    expect(errores(conFigura({ es: 'x'.repeat(NOMBRE_MAX) }))).toEqual([])
    expect(errores(conFigura({ color: 'gris' }))[0]).toMatch(/^figura 1: el color es uno de azul, amarillo/)
    expect(errores(conFigura({ color: 'toString' }))[0]).toMatch(/el color es uno de/)
    expect(errores(conFigura({ desde: undefined }))).toEqual(['figura 1 (desde): falta el punto (x, y en metros)'])
  })
  it('dos figuras del mismo color no se pueden distinguir en el pedido del clip', () => {
    const f = { es: 'a', color: 'rojo', desde: { x: 0, y: 0 } }
    expect(errores(escena({ figuras: [f, { ...f, es: 'b' }] }))).toEqual(['dos figuras con el mismo color: el pedido del clip no sabría cuál es cuál'])
  })
  it('altura, giro y hacia dónde mira, dentro de su rango', () => {
    expect(errores(conFigura({ alto_m: 0.29 }))).toEqual(['figura 1: la altura va de 0.3 a 3 m'])
    expect(errores(conFigura({ alto_m: 3.01 }))).toHaveLength(1)
    expect(errores(conFigura({ alto_m: 0.3 }))).toEqual([])
    expect(errores(conFigura({ alto_m: 3 }))).toEqual([])
    expect(errores(conFigura({ giro_grados: 721 }))).toEqual(['figura 1: el giro va de -720 a 720 grados'])
    expect(errores(conFigura({ giro_grados: -720 }))).toEqual([])
    expect(errores(conFigura({ mira_grados: 361 }))).toEqual(['figura 1: hacia dónde mira va de -360 a 360 grados'])
    expect(errores(conFigura({ mira_grados: -360 }))).toEqual([])
    expect(errores(conFigura({ giro_grados: '90' }))).toHaveLength(1)
  })
  it(`ningún punto pasa de ${ALCANCE_M} m del centro; la cámara no va bajo el piso`, () => {
    expect(errores(conFigura({ desde: { x: ALCANCE_M + 0.1, y: 0 } }))).toEqual([`figura 1 (desde): «x» = ${ALCANCE_M + 0.1} m pasa de ${ALCANCE_M} m`])
    expect(errores(conFigura({ desde: { x: -ALCANCE_M, y: ALCANCE_M } }))).toEqual([])
    expect(errores(conFigura({ hasta: { x: 0, y: -31 } }))).toEqual([`figura 1 (hasta): «y» = -31 m pasa de ${ALCANCE_M} m`])
    expect(errores(conFigura({ desde: { x: 0, y: Number.NaN } }))).toEqual(['figura 1 (desde): «y» debe ser un número en metros'])
    expect(errores(conCamara({ desde: { x: 0, y: -5, z: -0.1 } }))).toEqual(['cámara (desde): «z» = -0.1 m queda bajo el piso'])
    expect(errores(conCamara({ mira: { x: 0, y: 0 } }))).toEqual(['cámara (mira): «z» debe ser un número en metros'])
  })
  it(`objetos: hasta ${OBJETOS_MAX}, con forma de la lista y medidas razonables`, () => {
    const muchos = Array.from({ length: OBJETOS_MAX + 1 }, (_, i) => ({ es: `o${i}`, forma: 'caja', en: { x: i, y: 2 }, ancho_m: 1, fondo_m: 1, alto_m: 1 }))
    expect(errores(escena({ objetos: muchos }))).toEqual([`más de ${OBJETOS_MAX} objetos`])
    expect(errores(escena({ objetos: 'mesa' }))).toEqual(['«objetos» es una lista'])
    expect(errores(conObjeto({ forma: 'cono' }))).toEqual(['objeto 1: la forma es caja, cilindro, esfera'])
    expect(errores(conObjeto({ alto_m: 0.04 }))).toEqual(['objeto 1: «alto_m» va de 0.05 a 20 m'])
    expect(errores(conObjeto({ ancho_m: 20.1 }))).toEqual(['objeto 1: «ancho_m» va de 0.05 a 20 m'])
    expect(errores(conObjeto({ fondo_m: undefined }))).toEqual(['objeto 1: «fondo_m» va de 0.05 a 20 m'])
    expect(errores(conObjeto({ forma: 'esfera', ancho_m: 0.05, alto_m: 20 }))).toEqual([])
    expect(errores(escena({ objetos: undefined }))).toEqual([])
  })
  it('la pared va al fondo, más allá de 0', () => {
    for (const p of [0, -2, ALCANCE_M + 1, '6']) expect(errores(escena({ pared_y: p })), String(p)).toEqual([`la pared va al fondo, entre 0 y ${ALCANCE_M} m`])
    expect(errores(escena({ pared_y: undefined }))).toEqual([])
  })
  it('cámara: hace falta, con lente en rango, y no puede mirar un punto pegado a ella', () => {
    expect(errores(escena({ camara: undefined }))).toEqual(['falta la cámara { desde, hasta, mira, mira_hasta, lente_mm }'])
    expect(errores(conCamara({ lente_mm: 11 }))).toEqual(['cámara: el lente va de 12 a 200 mm'])
    expect(errores(conCamara({ lente_mm: 200 }))).toEqual([])
    expect(errores(conCamara({ lente_mm: 12 }))).toEqual([])
    expect(errores(conCamara({ lente_mm: 201 }))).toEqual(['cámara: el lente va de 12 a 200 mm'])
    // un «mira_hasta» inválido se nombra (si no, la distancia da NaN y nada lo frena)
    expect(errores(conCamara({ mira_hasta: { x: 'a', y: 0, z: 1 } }))).toEqual(['cámara (mira_hasta): «x» debe ser un número en metros'])
    expect(errores(conCamara({ mira_hasta: 'arriba' }))).toEqual(['cámara (mira_hasta): falta el punto (x, y, z en metros)'])
    // fija (sin «hasta»): si al empezar mira un punto pegado a ella, al terminar también
    expect(errores(conCamara({ mira: { x: 0, y: -5, z: 1.65 } }))).toEqual(['cámara: al empezar mira un punto pegado a ella', 'cámara: al terminar mira un punto pegado a ella'])
    expect(errores(conCamara({ mira: { x: 0, y: -5, z: 1.65 }, hasta: { x: 0, y: -8, z: 1.6 } }))).toEqual(['cámara: al empezar mira un punto pegado a ella'])
    expect(errores(conCamara({ hasta: { x: 0, y: 0, z: 1 } }))).toEqual(['cámara: al terminar mira un punto pegado a ella'])
    expect(errores(conCamara({ hasta: { x: 0, y: -1, z: 1 }, mira_hasta: { x: 0, y: -1, z: 1.05 } }))).toEqual(['cámara: al terminar mira un punto pegado a ella'])
  })
  it('junta TODOS los errores, cada uno con su lugar', () => {
    const e = errores({ plano: 7, figuras: [{ es: '', color: 'gris', desde: { x: 0, y: 99 } }], camara: { desde: { x: 0, y: 0, z: 1 }, mira: { x: 0, y: 0, z: 1 } } })
    expect(e).toEqual([
      'el plano 7 no está en la hoja',
      'figura 1: falta qué es',
      expect.stringMatching(/^figura 1: el color es uno de/),
      `figura 1 (desde): «y» = 99 m pasa de ${ALCANCE_M} m`,
      'cámara: al empezar mira un punto pegado a ella',
      'cámara: al terminar mira un punto pegado a ella',
    ])
  })
})

describe('anguloVertical · el lente como en Blender (sensor de 36 mm sobre el lado más largo)', () => {
  it('vertical: el sensor va sobre el alto', () => {
    expect(anguloVertical(35, 1080, 1920)).toBeCloseTo(54.43, 2)
    expect(anguloVertical(35, 480, 854)).toBeCloseTo(54.43, 2)
  })
  it('horizontal: el sensor va sobre el ancho y el ángulo vertical sale menor', () => {
    expect(anguloVertical(35, 1920, 1080)).toBeCloseTo(32.27, 2)
  })
  it('cuadrado: igual en los dos lados', () => {
    expect(anguloVertical(50, 1080, 1080)).toBeCloseTo(39.6, 1)
  })
})

describe('estadoDelInstante · dónde está cada cosa en cada segundo del plano', () => {
  const d: DatosDelEnsayo = {
    segundos: 4, ancho: 480, alto: 854, fov: 54, pared_y: null, objetos: [],
    figuras: [{ color: 1, alto: 1.7, desde: { x: 0, y: 0 }, hasta: { x: 4, y: -8 }, giro: 120, mira: 90 }],
    camara: { desde: { x: 0, y: -6, z: 2 }, hasta: { x: 2, y: -2, z: 1 }, mira: { x: 0, y: 0, z: 1 }, mira_hasta: { x: 4, y: 4, z: 3 } },
  }
  it('empieza en «desde» y termina en «hasta»; antes y después de la duración se queda en el borde', () => {
    for (const s of [-1, 0]) expect(estadoDelInstante(d, s)).toEqual({ figuras: [{ en: { x: 0, y: 0 }, grados: 90 }], camara: { x: 0, y: -6, z: 2 }, mira: { x: 0, y: 0, z: 1 } })
    for (const s of [4, 10]) expect(estadoDelInstante(d, s)).toEqual({ figuras: [{ en: { x: 4, y: -8 }, grados: 210 }], camara: { x: 2, y: -2, z: 1 }, mira: { x: 4, y: 4, z: 3 } })
  })
  it('con curva suave: a la mitad va a la mitad, pero al cuarto del tiempo solo hizo el 15,6 % del camino (arranca despacio)', () => {
    const mitad = estadoDelInstante(d, 2)
    expect(mitad.figuras[0]).toEqual({ en: { x: 2, y: -4 }, grados: 150 })
    const cuarto = estadoDelInstante(d, 1)
    expect(cuarto.figuras[0].en.x).toBeCloseTo(4 * 0.15625, 10)
    expect(cuarto.figuras[0].grados).toBeCloseTo(90 + 120 * 0.15625, 10)
    expect(cuarto.camara.z).toBeCloseTo(2 - 0.15625, 10)
    expect(cuarto.mira.y).toBeCloseTo(4 * 0.15625, 10)
    expect(estadoDelInstante(d, 3).figuras[0].en.x).toBeCloseTo(4 * 0.84375, 10)
  })
})

/** los datos que la composición lleva adentro (`const D = …`) */
const datosDe = (html: string) => JSON.parse(/const D = (.*)\n/.exec(html)![1]) as Record<string, any>

describe('composicionDelEnsayo · lo que dibuja render-html', () => {
  const r = revisarEscena(escena(), HOJA)
  if (!r.ok) throw new Error(r.errores.join(' | '))
  const c = composicionDelEnsayo(r.escena, 5, 480, 854)
  it('pide las librerías del servicio y las cita como archivos de su carpeta, sin ir a la red', () => {
    expect(c.librerias).toEqual(['three', 'gsap'])
    expect(c.html).toContain('<script src="gsap.min.js"></script>')
    expect(c.html).toContain('<script src="three.min.js"></script>')
    expect(c.html).not.toMatch(/https?:\/\//)
    expect(c.html).not.toMatch(/Math\.random|Date\.now|performance\.now/)
  })
  it('una llave de más que escribió el agente en un punto NO entra al documento (aunque lleve </script>)', () => {
    const malo = '</script><script>alert(1)</script>'
    const e = escena({
      figuras: [{ es: 'x', color: 'azul', desde: { x: 0, y: 0, nota: malo }, hasta: { x: 1, y: 0, nota: malo } }],
      objetos: [{ es: 'mesa', forma: 'caja', en: { x: 1, y: 1, nota: malo }, ancho_m: 1, fondo_m: 1, alto_m: 1 }],
      camara: { desde: { x: 0, y: -5, z: 1.6, nota: malo }, hasta: { x: 0, y: -4, z: 1.6, nota: malo }, mira: { x: 0, y: 0, z: 1, nota: malo }, mira_hasta: { x: 0, y: 1, z: 1, nota: malo } },
    })
    const rr = revisarEscena(e, HOJA)
    if (!rr.ok) throw new Error(rr.errores.join(' | '))
    const h = composicionDelEnsayo(rr.escena, 5, 480, 854).html
    expect(h).not.toContain('nota')
    expect(h).not.toContain('alert')
    // las mismas etiquetas que sin la llave de más: 4 scripts (datos, gsap, three, el dibujo) que abren y cierran
    expect(h.match(/<script/g)?.length).toBe(c.html.match(/<script/g)?.length)
    expect(h.match(/<\/script>/g)?.length).toBe(c.html.match(/<\/script>/g)?.length)
    const d = datosDe(h)
    expect(d.figuras[0].desde).toEqual({ x: 0, y: 0 })
    expect(d.objetos[0].en).toEqual({ x: 1, y: 1 })
    expect(Object.keys(d.camara.mira_hasta)).toEqual(['x', 'y', 'z'])
  })
  it('el JSON dentro del <script> no lleva ningún «<»: no puede cerrar la etiqueta ni abrir un comentario, y se lee igual', () => {
    const x = { a: '</script><!-- <b>' }
    const s = jsonEnScript(x)
    expect(s).not.toContain('<')
    expect(JSON.parse(s)).toEqual(x)
  })
  it('la línea de tiempo dura lo del plano y queda registrada para que el motor la mueva cuadro por cuadro', () => {
    expect(c.segundos).toBe(5)
    expect(c.html).toContain('data-composition-id="root" data-width="480" data-height="854" data-start="0" data-duration="5"')
    expect(c.html).toContain("gsap.timeline({ paused: true })")
    expect(c.html).toContain("window.__timelines['root'] = tl")
  })
  it('lleva la escena como datos: colores, alturas, recorridos, cámara y el ángulo del lente', () => {
    const d = datosDe(c.html)
    expect(d).toMatchObject({ segundos: 5, ancho: 480, alto: 854, pared_y: 6 })
    expect(d.fov).toBeCloseTo(anguloVertical(35, 480, 854), 6)
    expect(d.figuras).toEqual([
      { color: COLORES_DE_FIGURA.azul, alto: 1.75, desde: { x: -2.5, y: -1 }, hasta: { x: -0.8, y: 0.9 }, giro: 0, mira: 0 },
      { color: COLORES_DE_FIGURA.amarillo, alto: ALTO_DE_FIGURA_M, desde: { x: 2, y: 0.2 }, hasta: { x: 0.9, y: 0.9 }, giro: 120, mira: 0 },
    ])
    expect(d.objetos).toEqual([{ forma: 'caja', en: { x: 0, y: 1.5 }, ancho: 1.6, fondo: 0.8, alto: 0.8 }])
    expect(d.camara).toEqual({ desde: { x: 0, y: -7, z: 1.7 }, hasta: { x: 0.6, y: -3.2, z: 1.5 }, mira: { x: 0, y: 1.2, z: 0.9 }, mira_hasta: { x: 0, y: 1.2, z: 0.9 } })
  })
  it('lo que no se dice queda quieto: figura sin «hasta», cámara sin «hasta» ni «mira_hasta», lente por omisión, sin pared', () => {
    const e: EscenaDelPlano = { plano: 2, figuras: [{ es: 'a', color: 'verde', desde: { x: 1, y: 2 }, mira_grados: 90 }], camara: { desde: { x: 0, y: -4, z: 1.5 }, mira: { x: 0, y: 0, z: 1 } } }
    const d = datosDe(composicionDelEnsayo(e, 3, 1080, 1920).html)
    expect(d.figuras[0]).toMatchObject({ desde: { x: 1, y: 2 }, hasta: { x: 1, y: 2 }, giro: 0, mira: 90 })
    expect(d.camara.hasta).toEqual(d.camara.desde)
    expect(d.camara.mira_hasta).toEqual(d.camara.mira)
    expect(d.fov).toBeCloseTo(anguloVertical(LENTE_POR_OMISION_MM, 1080, 1920), 6)
    expect(d.pared_y).toBeNull()
    expect(d.objetos).toEqual([])
  })
  it('el navegador corre la MISMA función del instante que se prueba aquí, y funciona sola (sin nada de afuera)', () => {
    const m = /const estadoDelInstante = \(([\s\S]*?)\)\nconst estado = /.exec(c.html)
    expect(m).not.toBeNull()
    expect(m![1]).toBe(FUENTE_DEL_INSTANTE)
    const enElNavegador = new Function(`return (${m![1]})`)() as typeof estadoDelInstante
    const d = datosDe(c.html) as DatosDelEnsayo
    for (const s of [0, 0.7, 1.25, 2.5, 4.1, 5, 9]) expect(enElNavegador(d, s), `s=${s}`).toEqual(estadoDelInstante(d, s))
  })
  it('lo que el agente escribió como nombre («es») no entra al documento: solo números y formas', () => {
    const e = { ...r.escena, figuras: [{ ...r.escena.figuras[0], es: '</script><script>alert(1)</script>' }], objetos: [{ ...r.escena.objetos![0], es: '<img src=x onerror=1>' }] }
    const h = composicionDelEnsayo(e, 5, 480, 854).html
    expect(h).not.toContain('alert(1)')
    expect(h).not.toContain('onerror')
    expect((h.match(/<\/script>/g) ?? []).length).toBe(3)
  })
})
