/**
 * 31-dic · S4-03 (g) · CC2 · formato «explicador», primera pieza: el subtítulo «en caja».
 * Decisión de Emilio (22-dic, S4-03): «palabra actual resaltada». Lenovo 31-dic 00:12Z eligió (b): primero el subtítulo «en caja», apagado; la lista que se tilda espera.
 * En caja: la palabra que suena va en una caja del color de acento (letra en contraste), las ya dichas quedan blancas y las que todavía no suenan, apagadas y borrosas.
 * Va APAGADO: solo se dibuja si la mesa lo pide en «## Subtítulos» («Estilo: en caja») Y la plantilla trae `limites.video.formato_explicador: true`
 * (ese cruce lo prueba el camino completo en `t5-tramo-3-componiendo`). Sin las dos cosas, el subtítulo de siempre, idéntico.
 */
import { describe, expect, it } from 'vitest'
import { leerSubtitulos } from '../video/guion'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { disenoDeAnuncio } from '../composicion'
import { convencionDelGuion, ESTILO_EN_CAJA_DE_LOS_SUBTITULOS } from '../mesa/pedidos'
import { parametrosDelVideo } from '../video/propuestas'
import { formatoExplicadorEncendido } from '../orquestador-video'
import { coloresDeSubtitulo, htmlDeVideo, letraSobreLaCaja, BORROSO_DE_LAS_QUE_FALTAN, type GrupoDeSubtitulo } from '../../../../packages/carousel-engine/src/video-html'
import type { Plantilla } from '../tipos'

const diseno = disenoDeAnuncio({ colors: { primary: '#1a0828', accent: '#ffcf3a' }, fonts: { family: 'Inter' } }, 'semilla')
const GRUPOS: GrupoDeSubtitulo[] = [
  { desde: 0.2, hasta: 1.6, palabras: [{ texto: 'Primero', desde: 0.2, hasta: 0.6 }, { texto: 'van', desde: 0.7, hasta: 0.9 }, { texto: 'los', desde: 0.95, hasta: 1.1 }, { texto: 'hechos', desde: 1.2, hasta: 1.6 }] },
]
const base = (o: Partial<EntradaDelVideoCompuesto> = {}): EntradaDelVideoCompuesto => ({
  planos: [{ n: 1, texto_en_pantalla: 'ninguno', rol: 'captar', desde: 0, hasta: 4 }],
  clips: [{ n: 1, cortar_a_s: 4 }],
  relacion: '9:16', resolucion: '720p', nombre_del_video: 'video-unido.mp4',
  logo: null, firma: '@marca', diseno, subtitulos: GRUPOS,
  ...o,
})
const armado = (o: Partial<EntradaDelVideoCompuesto> = {}) => {
  const a = armarVideoCompuesto(base(o))
  if (!a.ok) throw new Error(a.motivo)
  return a.pedido
}
const cuerpo = (html: string) => html.slice(html.indexOf('</style>'))
/** las clases de las palabras del tramo `sub-N` */
const clasesDelTramo = (html: string, n: number): string[] => {
  const i = html.indexOf(`id="sub-${n}"`)
  const fin = html.indexOf('</div>', i)
  return [...html.slice(i, fin).matchAll(/<span class="([^"]+)">/g)].map((m) => m[1])
}

describe('S4-03 (g) · la mesa pide el estilo en «## Subtítulos»', () => {
  it('«Estilo: en caja» (con o sin tildes y mayúsculas) → estilo en_caja; la energía y el idioma siguen leyéndose', () => {
    expect(leerSubtitulos(['sí · Energía: alta · Idioma: es · Estilo: en caja'])).toEqual({ energia: 'alta', idioma: 'es', estilo: 'en_caja' })
    expect(leerSubtitulos(['Si · energia: calma · ESTILO EN CAJA'])).toEqual({ energia: 'calma', estilo: 'en_caja' })
  })
  it('sin «Estilo», u otro estilo → el de siempre (sin campo)', () => {
    expect(leerSubtitulos(['sí · Energía: alta'])).toEqual({ energia: 'alta' })
    expect(leerSubtitulos(['sí · Estilo: grande'])).toEqual({ energia: 'conversacion' })
    expect(leerSubtitulos(['no · Estilo: en caja'])).toBeUndefined()
  })
})

describe('S4-03 (g) · la hoja ofrece el estilo solo con la llave de la plantilla', () => {
  const pl = (video: Record<string, unknown>) => ({ limites: { video } }) as unknown as Plantilla
  it('la llave solo enciende con `true`', () => {
    expect(formatoExplicadorEncendido(pl({ formato_explicador: true }))).toBe(true)
    for (const v of [undefined, 'true', 1, false, null]) expect(formatoExplicadorEncendido(pl({ formato_explicador: v }))).toBe(false)
    expect(parametrosDelVideo(pl({ formato_explicador: true })).formato_explicador).toBe(true)
    expect('formato_explicador' in parametrosDelVideo(pl({ formato_explicador: 'true' }))).toBe(false)
  })
  it('con la llave y la pieza que se compone: la línea del estilo, debajo de la de los subtítulos, con lo que hace', () => {
    const hoja = convencionDelGuion({ ...parametrosDelVideo(pl({ componer: true, formato_explicador: true })) })
    expect(hoja).toContain(ESTILO_EN_CAJA_DE_LOS_SUBTITULOS)
    expect(hoja.indexOf(ESTILO_EN_CAJA_DE_LOS_SUBTITULOS)).toBeGreaterThan(hoja.indexOf('## Subtítulos'))
    expect(ESTILO_EN_CAJA_DE_LOS_SUBTITULOS).toMatch(/Estilo: en caja/)
    expect(ESTILO_EN_CAJA_DE_LOS_SUBTITULOS).toMatch(/caja del color de la marca/)
    expect(ESTILO_EN_CAJA_DE_LOS_SUBTITULOS).toMatch(/apagadas y borrosas/)
  })
  it('sin la llave, o si la pieza no se compone: la hoja de siempre', () => {
    expect(convencionDelGuion(parametrosDelVideo(pl({ componer: true })))).not.toContain('Estilo: en caja')
    expect(convencionDelGuion(parametrosDelVideo(pl({ formato_explicador: true })))).not.toContain('Estilo: en caja')
  })
})

describe('S4-03 (g) · el pedido de dibujo lleva el estilo solo si hay subtítulos', () => {
  it('con estilo y subtítulos → el pedido lo lleva', () => {
    expect(armado({ estilo_de_subtitulo: 'en_caja' }).estilo_de_subtitulo).toBe('en_caja')
  })
  it('sin estilo → el pedido de siempre (sin campo)', () => {
    expect('estilo_de_subtitulo' in armado()).toBe(false)
  })
  it('con estilo pero sin subtítulos → no se pide (nada que poner en caja)', () => {
    expect('estilo_de_subtitulo' in armado({ estilo_de_subtitulo: 'en_caja', subtitulos: null })).toBe(false)
  })
  it('también en lo que corrigió el dueño y en «solo subtítulos»', () => {
    expect(armado({ estilo_de_subtitulo: 'en_caja', editado: { textos: [], cierre: null } }).estilo_de_subtitulo).toBe('en_caja')
    expect(armado({ estilo_de_subtitulo: 'en_caja', solo_subtitulos: true }).estilo_de_subtitulo).toBe('en_caja')
  })
})

describe('S4-03 (g) · el dibujo «en caja»', () => {
  it('la que suena en caja, las ya dichas sin marca (blancas), las que faltan apagadas', () => {
    const html = htmlDeVideo(armado({ estilo_de_subtitulo: 'en_caja' }), [])
    expect(cuerpo(html)).toContain('class="clip sub caja"')
    // un tramo por palabra: en el primero suena «Primero» (las otras 3 faltan); en el tercero suena «los»
    expect(clasesDelTramo(html, 1)).toEqual(['p ya', 'p falta', 'p falta', 'p falta'])
    expect(clasesDelTramo(html, 3)).toEqual(['p', 'p', 'p ya', 'p falta'])
    expect(clasesDelTramo(html, 4)).toEqual(['p', 'p', 'p', 'p ya'])
  })
  it('la caja es del acento de la marca, la letra en contraste, y las que faltan van borrosas', () => {
    const p = armado({ estilo_de_subtitulo: 'en_caja' })
    const html = htmlDeVideo(p, [])
    const estilo = html.slice(0, html.indexOf('</style>'))
    expect(estilo).toMatch(/\.sub\.caja \.ya\{background:#[0-9a-f]{6};color:#(111111|ffffff)/i)
    expect(estilo).toMatch(/\.sub\.caja \.falta\{[^}]*filter:blur\(\d+px\)/)
    const tam = Math.round(Math.min(p.ancho, p.alto) * (74 / 1080))
    expect(estilo).toContain(`filter:blur(${Math.max(1, Math.round(tam * BORROSO_DE_LAS_QUE_FALTAN))}px)`)
  })
  // 🟡 de CC5 (01:06Z, k10) · con dos marcas de acento distinto, cada caja lleva el acento de SU marca (no un color fijo que pase por casualidad)
  it('la caja lleva el acento de la marca: dos marcas, dos cajas distintas', () => {
    const marcas = [
      disenoDeAnuncio({ colors: { primary: '#1a0828', accent: '#ffcf3a' }, fonts: { family: 'Inter' } }, 'semilla'),
      disenoDeAnuncio({ colors: { primary: '#0b2a1a', accent: '#3aa0ff' }, fonts: { family: 'Inter' } }, 'semilla'),
    ]
    const acentos = marcas.map((d) => coloresDeSubtitulo(d).acento)
    expect(acentos[0]).not.toBe(acentos[1])
    marcas.forEach((d, k) => {
      const html = htmlDeVideo(armado({ diseno: d, estilo_de_subtitulo: 'en_caja' }), [])
      const caja = /\.sub\.caja \.ya\{background:([^;]+);/.exec(html)?.[1]
      expect(caja).toBe(acentos[k])
    })
  })
  it('la letra sobre la caja: oscura sobre acento claro, blanca sobre acento oscuro', () => {
    expect(letraSobreLaCaja('#ffcf3a')).toBe('#111111')
    expect(letraSobreLaCaja('#1a0828')).toBe('#ffffff')
  })
  it('sin el estilo, el subtítulo de siempre: ni caja, ni «falta», ni sus reglas', () => {
    const html = htmlDeVideo(armado(), [])
    expect(html).not.toContain('sub caja')
    expect(html).not.toContain('falta')
    expect(html).not.toContain('.sub.caja')
    expect(clasesDelTramo(html, 1)).toEqual(['p ya', 'p', 'p', 'p'])
  })
})
