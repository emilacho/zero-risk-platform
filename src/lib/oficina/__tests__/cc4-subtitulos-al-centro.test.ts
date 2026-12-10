/**
 * 10-dic · la ALTURA de los subtítulos (firma de Emilio, respuesta de Lenovo 18:32Z, punto 3): en vertical, por omisión, en el CENTRO
 * como el hito del reel 2 (el centro del bloque en y = 878 de 1920), no al 34 % del alto desde abajo. En horizontal no cambia (8 % desde abajo).
 * El bloque se centra con la propiedad `translate` (no `transform`): la línea de animación escribe `style.transform` en las capas `sub-N`
 * y las dos propiedades se suman sin pisarse, así un subtítulo animado sigue centrado.
 */
import { describe, expect, it } from 'vitest'
import { CENTRO_DE_SUBTITULO_VERTICAL, htmlDeVideo, type PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { MOTOR_DE_LA_LINEA } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import type { DisenoDeAnuncio } from '../../../../packages/carousel-engine/src/anuncio'

const diseno: DisenoDeAnuncio = {
  variante: 'abajo_centro',
  etiqueta: { fondo: '#3D2466', texto: '#ffffff' },
  boton: { fondo: '#51d4b4', texto: '#1a0828' },
  franja: { fondo: '#2d1135', texto: '#ffffff' },
  tipografia: { cuerpo: 'Inter', titular: 'Poppins' },
}
const grupos = [{ desde: 1.8, hasta: 2.7, palabras: [{ texto: 'Oye,', desde: 1.8, hasta: 2.3 }, { texto: '¿y', desde: 2.3, hasta: 2.7 }] }]
const ped = (o: Partial<PedidoDeVideoCompuesto> = {}): PedidoDeVideoCompuesto => ({
  ancho: 1080, alto: 1920, segundos: 24, video: 'base.mp4', logo: null, firma: null, diseno, textos: [], cierre: null, subtitulos: grupos, ...o,
})
const reglaSub = (h: string) => /\.sub\{[^}]*\}/.exec(h)?.[0] ?? ''

describe('10-dic · altura de los subtítulos', () => {
  it('🔴 vertical 1080×1920: el centro del bloque en y = 878 (top 878 + translate −50 %), sin anclar abajo', () => {
    expect(Math.round(1920 * CENTRO_DE_SUBTITULO_VERTICAL)).toBe(878)
    const r = reglaSub(htmlDeVideo(ped(), []))
    expect(r).toContain('top:878px;translate:0 -50%;text-align:center')
    expect(r).not.toContain('bottom:')
    expect(r).not.toContain('transform')
  })
  it('🔴 proporcional al alto: 720×1280 → centro en 585', () => {
    expect(reglaSub(htmlDeVideo(ped({ ancho: 720, alto: 1280 }), []))).toContain(`top:${Math.round(1280 * 878 / 1920)}px;translate:0 -50%`)
  })
  it('🔴 horizontal no cambia: 8 % del alto desde abajo, sin translate', () => {
    const r = reglaSub(htmlDeVideo(ped({ ancho: 1920, alto: 1080 }), []))
    expect(r).toContain(`bottom:${Math.round(1080 * 0.08)}px;text-align:center`)
    expect(r).not.toContain('top:')
    expect(r).not.toContain('translate')
  })
  it('🔴 un video cuadrado (no vertical) va como el horizontal', () => {
    expect(reglaSub(htmlDeVideo(ped({ ancho: 1080, alto: 1080 }), []))).toContain(`bottom:${Math.round(1080 * 0.08)}px`)
  })
  it('🔴 la animación de un subtítulo escribe `transform`, no `translate`: el centrado no se pisa', () => {
    expect(MOTOR_DE_LA_LINEA).toContain('el.style.transform=')
    expect(MOTOR_DE_LA_LINEA).not.toMatch(/style\.translate/)
    const h = htmlDeVideo(ped({ animaciones: [{ capa: 'sub-1', propiedad: 'escala', desde: 1.8, hasta: 2.2, de: 0.8, a: 1, curva: 'sale' }] }), [])
    expect(h).toContain('"id":"sub-1"')
    expect(reglaSub(h)).toContain('top:878px;translate:0 -50%')
  })
  it('sin subtítulos no hay regla .sub', () => {
    expect(reglaSub(htmlDeVideo(ped({ subtitulos: [] }), []))).toBe('')
  })
})
