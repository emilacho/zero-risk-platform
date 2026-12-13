/**
 * SPRINT 4 · la plantilla `video_grabado` en BORRADOR (CC1 · 13-dic): la forma acordada para que cada CC enchufe su paso.
 * Lo que la validación reclama hoy es EXACTAMENTE lo que falta construir; cuando cada CC publique lo suyo, su línea sale de `FALTA`.
 */
import { describe, expect, it } from 'vitest'
import { ARTEFACTOS_DEL_GRABADO, FUNCIONES_NUEVAS_DEL_GRABADO, VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { pasosDelSubtitulado } from '../video/subtitulado'
import { validarPlantilla } from '../plantilla'

const FALTA = [
  'paso «leer_material»: función «leer_material_grabado» no registrada', // CC1
  'paso «transcripciones»: función «leer_transcripciones» no registrada', // CC3
  'paso «descripciones»: función «describir_clips» no registrada', // CC2
  'paso «montar»: esquema «lista_de_cortes.v1» no registrado', // CC1
  'paso «verificar_cortes»: función «verificar_cortes» no registrada', // CC1
  'paso «cortar_y_componer»: función «cortar_y_componer» no registrada', // CC4
  'el agente «montajista» no tiene indicación', // CC1, con su identidad
  'el agente «video-editor» no tiene indicación',
  'el agente «marketing_video_optimization_specialist» no tiene indicación',
]
const pl = VIDEO_GRABADO_BORRADOR
const paso = (clave: string) => pl.pasos.find((p) => p.clave === clave)!

describe('S4 · video_grabado (borrador)', () => {
  it('🔴 el orden acordado: material → oído → ojo → montajista → verificación → cortes → subtítulos → mirada → entrega', () => {
    expect(pl.pasos.map((p) => p.clave)).toEqual(['abrir', 'leer_material', 'transcripciones', 'descripciones', 'montar', 'verificar_cortes', 'cortar_y_componer', 'subtitular', 'componer_subtitulos', 'cuadros_video', 'mirar_video', 'chequeos', 'entrega', 'cierre'])
    expect(new Set(pl.pasos.map((p) => p.clave)).size).toBe(pl.pasos.length)
  })
  it('🔴 la validación reclama SOLO lo que falta construir', () => {
    expect(validarPlantilla(pl)).toEqual(FALTA)
    for (const f of FUNCIONES_NUEVAS_DEL_GRABADO) expect(FALTA.some((x) => x.includes(`«${f}»`))).toBe(true)
  })
  it('🔴 los artefactos acordados entre CC1, CC2, CC3 y CC4', () => {
    expect(ARTEFACTOS_DEL_GRABADO).toEqual({ material: 'material_grabado', transcripciones: 'transcripciones', descripciones: 'descripciones', lista: 'lista_de_cortes' })
    expect(paso('leer_material').salida_artefacto).toBe('material_grabado')
    expect(paso('montar').salida_artefacto).toBe('lista_de_cortes')
    expect(paso('cortar_y_componer').salida_artefacto).toBe('video')
  })
  it('🔴 la verificación devuelve al montajista UNA vez; cortes solo con la lista verificada; la mirada vuelve al montajista, no a una mesa', () => {
    expect(paso('verificar_cortes').vuelve_a).toEqual({ paso: 'montar', max: 1, si: { tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: false } })
    expect(paso('cortar_y_componer').condicion).toEqual({ tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: true })
    expect(paso('mirar_video').vuelve_a?.paso).toBe('montar')
  })
  it('🔴 los subtítulos son los mismos pasos de `video_mesa` (de `pasosDelSubtitulado`, no copiados a mano)', () => {
    const [a, b] = pasosDelSubtitulado()
    expect(paso('subtitular')).toEqual(a)
    expect(paso('componer_subtitulos')).toEqual(b)
  })
  it('🔴 sin gasto fuera del montajista, los subtítulos y la mirada; sin imágenes generadas', () => {
    const conGasto = pl.pasos.filter((p) => p.tope_usd > 0).map((p) => p.clave)
    expect(conGasto).toEqual(['montar', 'subtitular', 'mirar_video'])
    expect(pl.limites.imagenes_generadas_max).toBe(0)
  })
})
