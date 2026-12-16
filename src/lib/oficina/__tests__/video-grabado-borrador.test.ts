/**
 * SPRINT 4 · la plantilla `video_grabado` en BORRADOR (CC1 · 13-dic): la forma acordada para que cada CC enchufe su paso.
 * Lo que la validación reclama hoy es EXACTAMENTE lo que falta construir; cuando cada CC publique lo suyo, su línea sale de `FALTA`.
 */
import { describe, expect, it } from 'vitest'
import { ARTEFACTOS_DEL_GRABADO, FUNCIONES_NUEVAS_DEL_GRABADO, VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { pasosDelSubtitulado } from '../video/subtitulado'
import { validarPlantilla } from '../plantilla'

// 16-dic · CC4 registró `cortar_y_componer` (#1364) · 16-dic · CC2 registró `describir_clips` (#1360) · 16-dic · CC1 puso las indicaciones de los 3 agentes · 13-dic · CC1 ya registró `leer_material_grabado`, `verificar_cortes` y el esquema `lista_de_cortes.v1` (salen de la lista)
const FALTA = [
  'paso «transcripciones»: función «leer_transcripciones» no registrada', // CC3
// 16-dic · CC3 registró `leer_transcripciones` (S4) · 16-dic · CC2 registró `describir_clips` (#1360) · 16-dic · CC1 puso las indicaciones de los 3 agentes · 13-dic · CC1 ya registró `leer_material_grabado`, `verificar_cortes` y el esquema `lista_de_cortes.v1` (salen de la lista)
const FALTA = [
  'paso «cortar_y_componer»: función «cortar_y_componer» no registrada', // CC4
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
    const yaRegistradas = ['leer_material_grabado', 'verificar_cortes', 'describir_clips', 'cortar_y_componer'] // CC1 · CC2 (#1360) · CC4 (#1364)
    const yaRegistradas = ['leer_material_grabado', 'verificar_cortes', 'describir_clips', 'leer_transcripciones'] // CC1 · CC2 (#1360) · CC3 (S4)
    for (const f of FUNCIONES_NUEVAS_DEL_GRABADO) expect(FALTA.some((x) => x.includes(`«${f}»`))).toBe(!yaRegistradas.includes(f))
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
    // 16-dic · v3 de CC5 en #1362: los topes son dinero (aunque el borrador no se siembre)
    expect(paso('montar').tope_usd).toBe(0.5)
    expect(paso('mirar_video').tope_usd).toBe(0.5)
    expect(pl.limites.tope_encargo_usd).toBe(5)
    expect(pl.limites.imagenes_generadas_max).toBe(0)
  })
})
