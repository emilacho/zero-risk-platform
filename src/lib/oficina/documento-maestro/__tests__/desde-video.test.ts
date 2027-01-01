/**
 * Fila 29 · el documento maestro desde lo que ya hace `video_mesa` (`desde-video.ts`) · CC1 · 1-ene-2027. Puro, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { validarDocumento } from '../validar'
import {
  animaticDesdeElSonido,
  documentoDesdeElVideo,
  fichaDesdeElEncargo,
  guionDesdeLaMesa,
  inventarioDesdeLasFotos,
  storyboardDesdeLasImagenes,
  vozYMusicaDesdeElSonido,
} from '../desde-video'

const encargo = {
  brief: { red: 'Instagram' },
  proporcion: '9:16',
  formato_video: 'reel',
  F: {
    fotos: [
      { id: 'f1', que_muestra: 'el producto sobre la mesa', origen: 'propia' },
      { id: 'f2', que_muestra: 'la vitrina de otro negocio', origen: 'competencia' },
      { id: 'f3', que_muestra: 'una referencia de luz', origen: 'referencia' },
      { id: 'f1', que_muestra: 'repetida', origen: 'propia' },
      { id: 'f4' },
    ],
  },
}
const guion = {
  segundos: 10,
  planos: [
    { n: 2, desde: 4, hasta: 10, se_ve: 'el cierre con el logo', locucion: 'Ven hoy.' },
    { n: 1, desde: 0, hasta: 4, se_ve: 'la mano toma el producto', locucion: 'Hecho a mano.' },
  ],
}
const imagenes = { planos: [{ n: 1, url: 'https://x/1.png' }] }
const sonido = { id: 'P1', planos: [{ n: 2, desde: 3.8, hasta: 10 }, { n: 1, desde: 0, hasta: 3.8 }], mezcla: { voz: [{ url: 'https://x/voz.mp3' }], musica: null } }
const animatic = { url: 'https://x/animatic.mp4' }

describe('fila 29 · el documento desde video_mesa', () => {
  it('0 · la ficha sale del encargo, del tope y del guion; la de video_mesa es generada', () => {
    expect(fichaDesdeElEncargo(encargo, 'video_mesa', 47.25, guion)).toEqual({
      tipo_de_pieza: 'reel', grabada_o_generada: 'generada', red: 'Instagram', formato: '9:16', duracion_s: 10, idioma: 'es', tope_usd: 47.25,
    })
    expect(fichaDesdeElEncargo(encargo, 'video_grabado', 10, null)?.grabada_o_generada).toBe('grabada')
    expect(fichaDesdeElEncargo(encargo, 'video_grabado', 10, null)?.duracion_s).toBeNull()
  })

  it('0 · sin red, sin proporción o sin tope válido no hay ficha (no se inventa)', () => {
    expect(fichaDesdeElEncargo({ ...encargo, brief: { red: '' } }, 'video_mesa', 1)).toBeNull()
    expect(fichaDesdeElEncargo({ ...encargo, proporcion: undefined }, 'video_mesa', 1)).toBeNull()
    expect(fichaDesdeElEncargo(encargo, 'video_mesa', -1)).toBeNull()
    expect(fichaDesdeElEncargo(encargo, 'video_mesa', '5')).toBeNull()
    expect(fichaDesdeElEncargo(null, 'video_mesa', 1)).toBeNull()
  })

  it('1 · el inventario lleva solo las fotos propias, sin repetir, y nunca las de la competencia ni las de referencia', () => {
    const inv = inventarioDesdeLasFotos(encargo.F.fotos)
    expect(inv.materiales.map((m) => m.id)).toEqual(['f1', 'f4'])
    expect(inv.materiales[0]).toEqual({ id: 'f1', tipo: 'foto', descripcion: 'el producto sobre la mesa', fuente: 'las fotos del cliente' })
    expect(inv.materiales[1].descripcion).toBe('foto del cliente sin descripción')
    expect(inv.faltantes).toBeUndefined()
    expect(inventarioDesdeLasFotos(undefined)).toEqual({ materiales: [] })
  })

  it('3 · el guion va en orden de plano, con su duración y lo que dice la voz', () => {
    expect(guionDesdeLaMesa(guion)).toEqual({
      planos: [
        { numero: 1, que_pasa: 'la mano toma el producto', duracion_s: 4, se_dice: 'Hecho a mano.' },
        { numero: 2, que_pasa: 'el cierre con el logo', duracion_s: 6, se_dice: 'Ven hoy.' },
      ],
    })
    expect(guionDesdeLaMesa({ planos: [] })).toBeNull()
    expect(guionDesdeLaMesa({ planos: [{ n: 1, desde: 0, hasta: 2 }] })!.planos[0]).toEqual({ numero: 1, que_pasa: 'plano 1', duracion_s: 2 })
  })

  it('5 · el storyboard tiene un cuadro por plano del guion; el que no tiene imagen queda en null', () => {
    expect(storyboardDesdeLasImagenes(imagenes, guionDesdeLaMesa(guion))).toEqual({ cuadros: [{ plano: 1, imagen: 'https://x/1.png' }, { plano: 2, imagen: null }] })
    expect(storyboardDesdeLasImagenes(null, null)).toBeNull()
  })

  it('6 · la voz sale de lo que dicen los planos; sin texto no lleva voz; la música solo si la mezcla la trae', () => {
    const vm = vozYMusicaDesdeElSonido(guionDesdeLaMesa(guion), sonido)
    expect(vm.locucion).toMatchObject({ texto: 'Hecho a mano. Ven hoy.', servicio: 'voz_fija', de_marca: true, archivo: 'https://x/voz.mp3' })
    expect(vm.musica).toBeNull()
    expect(vozYMusicaDesdeElSonido(guionDesdeLaMesa({ planos: [{ n: 1, desde: 0, hasta: 2 }] }), null)).toEqual({ locucion: null, musica: null })
    expect(vozYMusicaDesdeElSonido(null, { mezcla: { musica: { url: 'https://x/m.mp3' } } }).musica).toMatchObject({ archivo: 'https://x/m.mp3', origen: 'biblioteca' })
  })

  it('7 · el animatic toma los tiempos de la voz (el corte bloqueado) y su video', () => {
    expect(animaticDesdeElSonido(sonido, animatic)).toEqual({ duraciones: [{ plano: 1, duracion_s: 3.8 }, { plano: 2, duracion_s: 6.2 }], voz: 'https://x/voz.mp3', video: 'https://x/animatic.mp4' })
    expect(animaticDesdeElSonido({ planos: [] }, animatic)).toBeNull()
    expect(animaticDesdeElSonido(null, null)).toBeNull()
  })

  it('el documento entero: abre con las secciones del código y pasa la validación (sin exigir las del director)', () => {
    const r = documentoDesdeElVideo({ familia: 'video_mesa', tope_usd: 47.25, encargo, guion, imagenes, sonido, animatic })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(Object.keys(r.documento.secciones).sort()).toEqual(['animatic', 'ficha', 'guion', 'inventario', 'storyboard', 'voz_y_musica'])
    const v = validarDocumento(r.documento)
    expect(v.problemas).toEqual([])
    expect(v.ok).toBe(true)
  })

  it('sin ficha o sin guion no hay documento, con el motivo', () => {
    expect(documentoDesdeElVideo({ familia: 'video_mesa', tope_usd: 1, encargo: null, guion })).toEqual({ ok: false, motivo: expect.stringContaining('la red, la proporción') })
    expect(documentoDesdeElVideo({ familia: 'video_mesa', tope_usd: 1, encargo, guion: { planos: [] } })).toEqual({ ok: false, motivo: expect.stringContaining('no trae planos') })
  })

  it('sin imágenes ni sonido el documento abre igual, sin storyboard ni animatic', () => {
    const r = documentoDesdeElVideo({ familia: 'video_mesa', tope_usd: 1, encargo, guion })
    expect(r.ok && Object.keys(r.documento.secciones).sort()).toEqual(['ficha', 'guion', 'inventario', 'voz_y_musica'])
  })
})
