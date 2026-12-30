/**
 * 22-dic · SPRINT IMPLEMENTAR · CC4 b) · M16 (A) · decisión de Emilio 21-dic (raw/refs/RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO-2026-12-21-LENOVO.md):
 * «figuras simples de color por personaje + lámina + prompt que enlaza figura→referencia ("la figura azul es la imagen 2")».
 * Sobre M1 (4) de CC1 («In Video 1, the blue figure is …»): la figura que es un personaje del plano lleva su nombre y el número de su lámina en el
 * MISMO pedido («the blue figure is «Mesero» (Image 2)»). La que no lo es sale con lo que escribió la mesa, y la hoja lo avisa.
 * Todo detrás de `limites.video.pedido_como_el_video` (apagado): apagado, el pedido del clip es el de siempre. US$ 0: puro.
 * Agnóstico: un restaurante (mesero y clienta) y un taller (mecánica).
 */
import { describe, expect, it } from 'vitest'
import { personajeDeLaFigura, traducirGuion } from '../video/guion'
import { fichasDeLaPieza, referenciasDelPlano, type FichaDePersonaje } from '../video/ficha'
import { pedidosPorPlano } from '../video/planos'
import { textoDelVideoDeReferencia } from '../video/video-de-referencia'
import { REFERENCIA_DEL_ENSAYO } from '../video/ensayo-del-plano'
import type { EscenaDelPlano } from '../video/ensayo-3d'

const URL = (x: string) => `https://img.test/${x}.png`
const ficha = (id: string, nombre: string, imagenes: string[], origen: FichaDePersonaje['origen'] = 'kit'): FichaDePersonaje => ({ id, nombre, imagenes, origen, fotos_no_halladas: [] })

describe('M16 (A) · qué personaje del plano es cada figura', () => {
  it('🔴 la misma clave que «Personajes:», con o sin artículo; solo entre los personajes DEL plano', () => {
    expect(personajeDeLaFigura('el mesero', ['mesero', 'clienta'])).toBe('mesero')
    expect(personajeDeLaFigura('Mesero', ['mesero'])).toBe('mesero')
    expect(personajeDeLaFigura('La Clienta', ['mesero', 'clienta'])).toBe('clienta')
    expect(personajeDeLaFigura('  mecánica ', ['mecanica'])).toBe('mecanica')
    // otro personaje de la hoja que no sale en ESTE plano: no se le asigna
    expect(personajeDeLaFigura('la clienta', ['mesero'])).toBeNull()
    expect(personajeDeLaFigura('un vecino', ['mesero'])).toBeNull()
    expect(personajeDeLaFigura('', ['mesero'])).toBeNull()
  })
  it('🔴 también con artículo indefinido (g1 de CC6): «una clienta» es la clienta', () => {
    expect(personajeDeLaFigura('una clienta', ['clienta'])).toBe('clienta')
    expect(personajeDeLaFigura('Un mesero', ['mesero', 'clienta'])).toBe('mesero')
  })
  it('🔴 solo la clave entera, nunca un pedazo (g2 de CC6): Luis no lleva la lámina de Luisa', () => {
    expect(personajeDeLaFigura('luis', ['luisa'])).toBeNull()
    expect(personajeDeLaFigura('ana', ['ana-maria'])).toBeNull()
    expect(personajeDeLaFigura('ana-maria', ['ana'])).toBeNull()
  })
  it('🔴 si dos personajes del plano calzan, no se adivina', () => {
    expect(personajeDeLaFigura('el mesero', ['el-mesero', 'mesero'])).toBeNull()
  })
})

describe('M16 (A) · el número de imagen de cada personaje en el pedido del clip (la misma cuenta que el texto)', () => {
  const MESERO = ficha('mesero', 'Mesero', [URL('kit-mesero')])
  const CLIENTA = ficha('clienta', 'Clienta', [URL('kit-clienta')])
  it('🔴 con primer cuadro: la imagen 1 es el cuadro y las láminas siguen en el orden del plano', () => {
    const r = referenciasDelPlano({ n: 1, personajes: ['mesero', 'clienta'] }, [MESERO, CLIENTA], URL('ic1'))
    expect(r.imagenes_de).toEqual({ mesero: [2], clienta: [3] })
    expect(r.texto).toContain('Image 2 is the reference sheet of the character «Mesero»')
    expect(r.texto).toContain('Image 3 is the reference sheet of the character «Clienta»')
  })
  it('🔴 sin primer cuadro, la primera lámina es la imagen 1; el orden lo da el plano', () => {
    const r = referenciasDelPlano({ n: 2, personajes: ['clienta', 'mesero'] }, [MESERO, CLIENTA], null)
    expect(r.imagenes_de).toEqual({ clienta: [1], mesero: [2] })
    expect(r.texto).toContain('Image 1 is the reference sheet of the character «Clienta»')
  })
  it('🔴 fotos propias que corren la cuenta; el que va sin imagen no tiene número', () => {
    const conFotos = ficha('mesero', 'Mesero', [URL('f1'), URL('f2')], 'fotos_propias')
    const sinImagen = ficha('vecino', 'Vecino', [], 'solo_descripcion')
    const r = referenciasDelPlano({ n: 1, personajes: ['mesero', 'vecino', 'clienta'] }, [conFotos, sinImagen, CLIENTA], URL('ic1'))
    expect(r.imagenes_de).toEqual({ mesero: [2, 3], clienta: [4] })
    expect(r.texto).toContain('Images 2-3 are the character reference of «Mesero»')
    expect(r.texto).toContain('Image 4 is the reference sheet of the character «Clienta»')
    expect(r.sin_imagen).toEqual(['Vecino'])
  })
  it('🔴 una imagen que ya es el primer cuadro no se cuenta dos veces; sin personajes, nada', () => {
    const r = referenciasDelPlano({ n: 1, personajes: ['mesero', 'clienta'] }, [ficha('mesero', 'Mesero', [URL('ic1'), URL('f2')], 'fotos_propias'), CLIENTA], URL('ic1'))
    expect(r.imagenes_de).toEqual({ mesero: [2], clienta: [3] })
    expect(referenciasDelPlano({ n: 1 }, [MESERO], URL('ic1')).imagenes_de).toEqual({})
  })
})

describe('M16 (A) · la frase del video de referencia', () => {
  it('🔴 cada figura con sus imágenes («Image 2», «Images 3 and 4»); sin imágenes, solo el nombre', () => {
    const t = textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, figuras: [{ color: 'blue', es: '«Mesero»', imagenes: [2] }, { color: 'yellow', es: '«Clienta»', imagenes: [3, 4] }, { color: 'red', es: 'un vecino' }] })
    expect(t).toEqual({ ok: true, texto: expect.stringContaining('In Video 1, the blue figure is «Mesero» (Image 2), the yellow figure is «Clienta» (Images 3 and 4) and the red figure is un vecino.') })
  })
  it('🔴 un número de imagen que no es un entero desde 1 no sale', () => {
    for (const malo of [0, -1, 1.5, Number.NaN]) {
      expect(textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, figuras: [{ color: 'blue', es: 'x', imagenes: [malo] }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('entero desde 1')] })
    }
  })
})

const ESCENA: EscenaDelPlano = {
  plano: 1,
  figuras: [
    { es: 'el mesero', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } },
    { es: 'la clienta', color: 'amarillo', desde: { x: -1, y: 4 } },
    { es: 'un vecino', color: 'rojo', desde: { x: 2, y: 5 } },
  ],
  camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } },
}

const HOJA = [
  '## Personajes', '- Mesero: delantal negro, 30 años', '- Clienta: abrigo rojo, pelo corto',
  '## Plano 1 · 0–5 s', 'Rol: situar', 'Se ve: el mesero lleva el plato a la mesa de la clienta', 'Movimiento: fija', 'Foto: ninguna', 'Personajes: Mesero, Clienta',
  `Ensayo 3D: ${JSON.stringify({ ...ESCENA, plano: undefined })}`,
  '## Plano 2 · 5–9 s', 'Rol: producto', 'Se ve: el plato de cerca', 'Movimiento: fija', 'Foto: ninguna',
  '## Audio', 'cubiertos y conversación',
].join('\n')

describe('M16 (A) · el pedido del clip, con el interruptor', () => {
  const ensayos = [{ n: 1, url: 'https://almacen.example/ensayos/p1.mp4', segundos: 5, referencia: REFERENCIA_DEL_ENSAYO }]
  const kits = [{ id: 'mesero', url: URL('kit-mesero') }, { id: 'clienta', url: URL('kit-clienta') }]
  const g = traducirGuion(HOJA)
  it('la hoja de prueba trae el ensayo y los personajes del plano', () => {
    expect(g.planos[0].ensayo?.figuras.map((f) => f.es)).toEqual(['el mesero', 'la clienta', 'un vecino'])
    expect(g.planos[0].personajes).toEqual(['mesero', 'clienta'])
  })
  const arma = (como?: boolean, imagenesClave = [{ n: 1, url: URL('ic1') }]) => {
    const r = pedidosPorPlano({ guion: g, brief: { formato: 'reel', red: 'Instagram' }, fotos: [], clave: 'k', relacion: '9:16', ensayos, kits, imagenesClave, ...(como === undefined ? {} : { pedido_como_el_video: como }) })
    if (!r.ok) throw new Error(r.errores.join('; '))
    return r.pedidos
  }
  it('🔴 encendido: «the blue figure is «Mesero» (Image 2)», el mismo número que su lámina en el pedido; el que no es personaje, sin número', () => {
    const [p1] = arma(true)
    expect(p1.prompt).toContain('In Video 1, the blue figure is «Mesero» (Image 2), the yellow figure is «Clienta» (Image 3) and the red figure is un vecino.')
    expect(p1.prompt).toContain('Image 2 is the reference sheet of the character «Mesero»')
    expect(p1.prompt).toContain('Image 3 is the reference sheet of the character «Clienta»')
    // lo que va al modelo: imagen 1 = el primer cuadro, después las láminas en ese orden
    expect([...p1.fotos, ...(p1.referencias ?? [])]).toEqual([URL('ic1'), URL('kit-mesero'), URL('kit-clienta')])
  })
  it('🔴 encendido y sin primer cuadro: los números corren (la lámina del mesero es la imagen 1)', () => {
    const [p1] = arma(true, [])
    expect(p1.prompt).toContain('the blue figure is «Mesero» (Image 1), the yellow figure is «Clienta» (Image 2)')
    expect([...p1.fotos, ...(p1.referencias ?? [])]).toEqual([URL('kit-mesero'), URL('kit-clienta')])
  })
  it('🔴 una figura que es personaje de la HOJA pero no de este plano no toma su nombre ni su lámina', () => {
    const soloMesero = traducirGuion(HOJA.replace('Personajes: Mesero, Clienta', 'Personajes: Mesero'))
    const r = pedidosPorPlano({ guion: soloMesero, brief: { formato: 'reel', red: 'Instagram' }, fotos: [], clave: 'k', relacion: '9:16', ensayos, kits, imagenesClave: [{ n: 1, url: URL('ic1') }], pedido_como_el_video: true })
    if (!r.ok) throw new Error(r.errores.join('; '))
    expect(r.pedidos[0].prompt).toContain('the blue figure is «Mesero» (Image 2), the yellow figure is la clienta and the red figure is un vecino.')
  })
  it('🔴 apagado (o sin dato): el pedido es idéntico al de hoy, sin figuras ni números', () => {
    const hoy = arma(), apagado = arma(false)
    expect(apagado).toEqual(hoy)
    expect(hoy[0].prompt).not.toMatch(/figure is/)
  })
})

describe('M16 (A) · la hoja avisa la figura que no es un personaje del plano (nada en silencio)', () => {
  const opciones = { maxPreguntas: 0 }
  const avisosDeFigura = (a: string[]) => a.filter((x) => x.includes('del ensayo'))
  it('🔴 encendido: una figura que no es personaje del plano se avisa con su color y su nombre; las que sí, no', () => {
    const g = traducirGuion(HOJA, { ...opciones, pedidoComoElVideo: true })
    expect(avisosDeFigura(g.avisos)).toEqual(['plano 1: la figura de color rojo del ensayo («un vecino») no es ningún personaje del plano: el pedido del clip la nombra sin su lámina'])
  })
  it('🔴 apagado: no se avisa (el pedido no cambia)', () => {
    expect(avisosDeFigura(traducirGuion(HOJA, opciones).avisos)).toEqual([])
    expect(avisosDeFigura(traducirGuion(HOJA, { ...opciones, pedidoComoElVideo: false }).avisos)).toEqual([])
  })
  it('🔴 (g6 de CC7) la figura que es personaje de OTRO plano se avisa en este: se mira el plano, no la hoja entera', () => {
    const clientaEnElDos = HOJA
      .replace('Personajes: Mesero, Clienta', 'Personajes: Mesero')
      .replace('Se ve: el plato de cerca\nMovimiento: fija\nFoto: ninguna\n', 'Se ve: el plato de cerca\nMovimiento: fija\nFoto: ninguna\nPersonajes: Clienta\n')
    const g = traducirGuion(clientaEnElDos, { ...opciones, pedidoComoElVideo: true })
    expect(g.planos.map((p) => p.personajes)).toEqual([['mesero'], ['clienta']])
    expect(avisosDeFigura(g.avisos)).toEqual([
      'plano 1: la figura de color amarillo del ensayo («la clienta») no es ningún personaje del plano: el pedido del clip la nombra sin su lámina',
      'plano 1: la figura de color rojo del ensayo («un vecino») no es ningún personaje del plano: el pedido del clip la nombra sin su lámina',
    ])
  })
  it('🔴 un plano sin «Personajes:» con figuras en el ensayo: cada figura se avisa', () => {
    const sinPersonajes = HOJA.replace('Personajes: Mesero, Clienta\n', '')
    expect(avisosDeFigura(traducirGuion(sinPersonajes, { ...opciones, pedidoComoElVideo: true }).avisos)).toHaveLength(3)
  })
  it('las fichas de la hoja de prueba vienen del kit (la lámina es la única imagen del personaje)', () => {
    const g = traducirGuion(HOJA)
    const fichas = fichasDeLaPieza({ personajes: g.personajes, planos: g.planos, buscarFoto: () => null, kits: [{ id: 'mesero', url: URL('kit-mesero') }] })
    expect(fichas.find((f) => f.id === 'mesero')).toMatchObject({ origen: 'kit', imagenes: [URL('kit-mesero')] })
  })
})
