/**
 * 2-dic · «súmale todo» parte 4 · el fondo PINTADO en la composición (CC4 · opción A de LENOVO: solo el motor).
 * El servicio de render pinta `pintura.png` aparte (services/render-html/src/pintura.ts · sus pruebas viven allá); aquí, que el documento
 * lo cite bien: solo sin video, con el color de la marca detrás (lo que se ve si la imagen tarda), un solo fondo por pieza.
 */
import { describe, expect, it } from 'vitest'
import { disenoDeAnuncio } from '../composicion'
import { ARCHIVO_DE_LA_PINTURA, htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { ARCHIVO_DE_LA_PINTURA as DEL_SERVICIO } from '../../../../services/render-html/src/pintura'
import type { FontEntry } from '../../../../packages/carousel-engine/src'

const FUENTES: FontEntry[] = [{ name: 'Inter', data: new Uint8Array([1, 2, 3]).buffer, weight: 400, style: 'normal' }]
const DISENO = disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: 'marca' }, 'semilla-1')
const pedido = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
  ancho: 108, alto: 192, segundos: 6, video: 'unido.mp4', logo: null, firma: 'marca', diseno: DISENO,
  textos: [{ desde: 0, hasta: 4, texto: 'Hoy abrimos' }], cierre: null, ...o,
})

describe('«súmale todo» 4 · el fondo pintado en el documento', () => {
  it('🔴 el documento cita el MISMO nombre de archivo que deja el servicio', () => {
    expect(ARCHIVO_DE_LA_PINTURA).toBe(DEL_SERVICIO)
  })
  it('🔴 sin video: la imagen pintada va donde iría el video, con el color de la marca detrás; sin video ni audio', () => {
    const h = htmlDeVideo(pedido({ video: '', fondo_pintado: { color: '#F6EFE2' } }), FUENTES)
    expect(h).toContain('<img id="fondo" class="base" src="pintura.png" alt="" style="background:#F6EFE2">')
    expect(h).not.toContain('<video')
    expect(h).not.toContain('data-has-audio')
    expect(h).toContain('Hoy abrimos')
  })
  it('🔴 con video, el fondo pintado se ignora: el documento sale idéntico al de siempre', () => {
    expect(htmlDeVideo(pedido({ fondo_pintado: { color: '#f6efe2' } }), FUENTES)).toBe(htmlDeVideo(pedido(), FUENTES))
  })
  it('🔴 un color que no es #rrggbb no arma la pieza (nada entra al estilo sin revisar)', () => {
    for (const color of ['#fff', 'red', '#f6efe2;x', '#f6efe2"><script>', undefined as unknown as string])
      expect(() => htmlDeVideo(pedido({ video: '', fondo_pintado: { color } }), FUENTES), String(color)).toThrow(/nombre de video no válido/)
  })
  it('🔴 una pieza lleva un solo fondo: ilustrado y pintado a la vez no se arma', () => {
    const fondo_ilustrado = { estilo: 'plano_con_grano' as const, colores: { fondo: '#f6efe2', a: '#c8553d', b: '#f2a541', c: '#3b2f2f' }, semilla: 7 }
    expect(() => htmlDeVideo(pedido({ video: '', fondo_ilustrado, fondo_pintado: { color: '#f6efe2' } }), FUENTES)).toThrow(/un solo fondo/)
    expect(htmlDeVideo(pedido({ video: '', fondo_ilustrado }), FUENTES)).toContain('<canvas id="fondo"')
  })
  it('🔴 con una animación de cámara, la imagen pintada queda dentro del marco que se mueve', () => {
    const h = htmlDeVideo(pedido({ video: '', fondo_pintado: { color: '#f6efe2' }, animaciones: [{ capa: 'camara', propiedad: 'escala', desde: 0, hasta: 6, de: 1, a: 1.045, curva: 'lineal' }] }), FUENTES)
    expect(h).toContain('<div id="camara" class="base"><img id="fondo" class="base" src="pintura.png"')
  })
})
