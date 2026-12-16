/**
 * SPRINT 4 · la plantilla `video_grabado` en BORRADOR (CC1 · 13-dic): la forma acordada para que cada CC enchufe su paso.
 * Lo que la validación reclama hoy es EXACTAMENTE lo que falta construir; cuando cada CC publique lo suyo, su línea sale de `FALTA`.
 */
import { describe, expect, it } from 'vitest'
import { ARTEFACTOS_DEL_GRABADO, FUNCIONES_NUEVAS_DEL_GRABADO, TOPE_DEL_GRABADO_CON_MESA_USD, VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { pasosDelSubtitulado } from '../video/subtitulado'
import { validarPlantilla } from '../plantilla'

// 16-dic · CC3 registró `leer_transcripciones` (S4) · 16-dic · CC4 registró `cortar_y_componer` (#1364) · 16-dic · CC2 registró `describir_clips` (#1360) · 16-dic · CC1 puso las indicaciones de los 3 agentes · 13-dic · CC1 ya registró `leer_material_grabado`, `verificar_cortes` y el esquema `lista_de_cortes.v1` (salen de la lista)
/** ya no falta nada por registrar. 16-dic · DECISIÓN de Emilio: el paso `mesa` lo intercepta el orquestador (`orquestador.ts`, `funcion === 'mesa'`) y la lista de
 *  funciones registradas no lo nombra; `video_mesa` da el MISMO aviso (el cargador de la base no usa esta lista) */
const AVISO_DE_LA_MESA = 'paso «mesa»: función «mesa» no registrada'
const FALTA: string[] = [AVISO_DE_LA_MESA]
const pl = VIDEO_GRABADO_BORRADOR
const paso = (clave: string) => pl.pasos.find((p) => p.clave === clave)!

describe('S4 · video_grabado (borrador)', () => {
  it('🔴 el orden acordado: material → oído → ojo → MESA → editor → verificación → cortes → subtítulos → mirada → entrega', () => {
    expect(pl.pasos.map((p) => p.clave)).toEqual(['abrir', 'leer_material', 'transcripciones', 'descripciones', 'mesa', 'montar', 'verificar_cortes', 'cortar_y_componer', 'subtitular', 'componer_subtitulos', 'cuadros_video', 'mirar_video', 'chequeos', 'entrega', 'cierre'])
    expect(new Set(pl.pasos.map((p) => p.clave)).size).toBe(pl.pasos.length)
  })
  it('🔴 la validación reclama SOLO lo que falta construir (y el aviso de la mesa es el mismo que da `video_mesa`)', () => {
    expect(validarPlantilla(pl)).toEqual(FALTA)
    expect(validarPlantilla(VIDEO_MESA)).toContain(AVISO_DE_LA_MESA)
    const yaRegistradas = ['leer_material_grabado', 'verificar_cortes', 'describir_clips', 'cortar_y_componer', 'leer_transcripciones'] // CC1 · CC2 (#1360) · CC4 (#1364) · CC3 (S4)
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
    // 16-dic · GO Lenovo 09:20Z: monta el editor de video (Opus) → 0,8 (≈ 0,40 por consulta + una vuelta de formato)
    expect(paso('montar').tope_usd).toBe(0.8)
    expect(paso('mirar_video').tope_usd).toBe(0.5)
    // 16-dic · DECISIÓN de Emilio · con la mesa, el techo del encargo es 12 (la mesa de video real costó hasta 8,25; ver la plantilla). La mesa no tiene tope propio: frena contra el del encargo
    expect(paso('mesa').tope_usd).toBe(0)
    expect(pl.limites.tope_encargo_usd).toBe(TOPE_DEL_GRABADO_CON_MESA_USD)
    expect(TOPE_DEL_GRABADO_CON_MESA_USD).toBe(12)
    expect(pl.limites.imagenes_generadas_max).toBe(0)
  })
})
