/**
 * SPRINT 4 · PLANTILLA `video_grabado` · el reel armado con el MATERIAL GRABADO del cliente · BORRADOR · CC1 · 13-dic.
 * Es DATO y NO se siembra: no hay migración, nada la enciende. Sirve para que cada CC enchufe su paso sobre la misma forma:
 *   leer_material (CC1) → transcripciones (CC3) → descripciones (CC2) → montar (CC1, agente) → verificar_cortes (CC1) → cortar_y_componer (CC4)
 *   → lo de siempre del video: subtítulos (E2), cuadros, la mirada, chequeos, jefatura, entrega.
 * Las funciones nuevas (`FUNCIONES_NUEVAS_DEL_GRABADO`) todavía no están registradas: la validación de plantillas las nombra y eso es lo esperado
 * hasta que cada CC publique la suya. Topes provisorios: el del montajista se mide en seco antes del «¿le doy?» de Emilio.
 * Agnóstica: ningún texto nombra a un cliente, un producto ni una ciudad. Plan: raw/tasks/2026-12-13-PLAN-CC1-sprint4-el-montajista.md.
 */
import type { Condicion, Plantilla } from '../tipos'
import { AGENTE_MONTAJISTA, ESQUEMA_MONTAJE, PASO_MONTAR } from '../video/montajista'
import { INDICACION_DEL_SUBTITULADO, pasosDelSubtitulado } from '../video/subtitulado'
import { AGENTE_QUE_MIRA_EL_VIDEO } from './video-mesa'

const siempre: Condicion = { tipo: 'siempre' }
const listaSinVerificar: Condicion = { tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: false }
const listaVerificada: Condicion = { tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: true }

/** los artefactos que se pasan los pasos nuevos (los nombres son el acuerdo entre CC1, CC2, CC3 y CC4) */
export const ARTEFACTOS_DEL_GRABADO = {
  material: 'material_grabado',
  transcripciones: 'transcripciones',
  descripciones: 'descripciones',
  lista: 'lista_de_cortes',
} as const

/** las funciones de código que cada CC agrega (hasta entonces, la validación las nombra) */
export const FUNCIONES_NUEVAS_DEL_GRABADO = ['leer_material_grabado', 'leer_transcripciones', 'describir_clips', 'verificar_cortes', 'cortar_y_componer'] as const

export const VIDEO_GRABADO_BORRADOR: Plantilla = {
  tipo: 'video_grabado',
  familia: 'video_grabado',
  clase: 'video',
  limites: {
    margen: 6,
    tope_encargo_usd: 5,
    max_rondas: 2,
    imagenes_generadas_max: 0,
    reuso_dias: 14,
    plataforma: 'instagram-reel',
    pie_de_foto_max: 2200,
    hashtags_max: 30,
    limites_verificados: false,
    formato_por_omision: '9:16',
    video: { segundos_min: 30, segundos_max: 45, relacion: '9:16', resolucion: '720p', subtitulado: true, componer: true },
  },
  pasos: [
    { clave: 'abrir', tipo: 'codigo', quien: 'sala', funcion: 'abrir_video', condicion: siempre, entrada: [], salida_artefacto: 'encargo', tope_usd: 0 },
    // CC1 · la lista de clips del encargo (del `portero` o, antes de la Fase B, de copias locales): video_id → url, duración, si tiene audio
    { clave: 'leer_material', tipo: 'codigo', quien: 'sala', funcion: 'leer_material_grabado', condicion: siempre, entrada: ['encargo'], salida_artefacto: ARTEFACTOS_DEL_GRABADO.material, tope_usd: 0 },
    // CC3 · las transcripciones vigentes (transcripcion.v1), sacadas FUERA del encargo, una vez por clip
    { clave: 'transcripciones', tipo: 'codigo', quien: 'sala', funcion: 'leer_transcripciones', condicion: siempre, entrada: [ARTEFACTOS_DEL_GRABADO.material], salida_artefacto: ARTEFACTOS_DEL_GRABADO.transcripciones, tope_usd: 0 },
    // CC2 · las descripciones vigentes (descripcion.v1), sacadas FUERA del encargo, una vez por clip; nombra los clips sin describir
    { clave: 'descripciones', tipo: 'codigo', quien: 'sala', funcion: 'describir_clips', condicion: siempre, entrada: [ARTEFACTOS_DEL_GRABADO.material], salida_artefacto: ARTEFACTOS_DEL_GRABADO.descripciones, tope_usd: 0 },
    // CC1 · el montajista: juzga el agente (qué frase, qué toma, qué orden, qué gancho)
    {
      clave: PASO_MONTAR, tipo: 'agente', quien: AGENTE_MONTAJISTA, condicion: siempre,
      entrada: ['encargo', ARTEFACTOS_DEL_GRABADO.material, ARTEFACTOS_DEL_GRABADO.transcripciones, ARTEFACTOS_DEL_GRABADO.descripciones],
      salida_artefacto: ARTEFACTOS_DEL_GRABADO.lista, tope_usd: 0.5, salida: { esquema: ESQUEMA_MONTAJE, reintento_formato: 1 },
    },
    // CC1 · lo exacto (con `componerCortes` de CC4 + el rango del brief): lo que no pasa vuelve al montajista UNA vez, con el motivo
    {
      clave: 'verificar_cortes', tipo: 'codigo', quien: 'sala', funcion: 'verificar_cortes', condicion: siempre,
      entrada: [ARTEFACTOS_DEL_GRABADO.lista, ARTEFACTOS_DEL_GRABADO.material, ARTEFACTOS_DEL_GRABADO.transcripciones], salida_artefacto: ARTEFACTOS_DEL_GRABADO.lista, tope_usd: 0,
      vuelve_a: { paso: PASO_MONTAR, max: 1, si: listaSinVerificar },
    },
    // CC4 · la lista al unidor, con subtítulos ubicados lejos de las caras, gancho, placa y sonido
    {
      clave: 'cortar_y_componer', tipo: 'codigo', quien: 'sala', funcion: 'cortar_y_componer', condicion: listaVerificada,
      entrada: [ARTEFACTOS_DEL_GRABADO.lista, ARTEFACTOS_DEL_GRABADO.material, ARTEFACTOS_DEL_GRABADO.transcripciones, ARTEFACTOS_DEL_GRABADO.descripciones], salida_artefacto: 'video', tope_usd: 0,
    },
    // E2 · los subtítulos, los MISMOS dos pasos de `video_mesa` (pedido de CC4: sin copiarlos a mano, de `pasosDelSubtitulado`)
    ...pasosDelSubtitulado(),
    { clave: 'cuadros_video', tipo: 'codigo', quien: 'sala', funcion: 'cuadros_video', condicion: listaVerificada, entrada: ['video', ARTEFACTOS_DEL_GRABADO.lista], salida_artefacto: 'cuadros_video', tope_usd: 0 },
    {
      // la mirada solo con cuadros (como en `video_mesa`); si no coincide, vuelve al MONTAJISTA (aquí no hay mesa)
      clave: 'mirar_video', tipo: 'agente', quien: 'marketing_video_optimization_specialist', condicion: { tipo: 'si_artefacto', artefacto: 'cuadros_video', campo: 'hay_cuadros', igual: true },
      entrada: ['cuadros_video', ARTEFACTOS_DEL_GRABADO.lista], salida_artefacto: 'mirada_video', tope_usd: 0.5,
      salida: { esquema: 'mirada_video.v1', reintento_formato: 1 },
      vuelve_a: { paso: PASO_MONTAR, max: 1, si: { tipo: 'si_artefacto', artefacto: 'mirada_video', campo: 'vuelve_a_la_mesa', igual: true } },
    },
    { clave: 'chequeos', tipo: 'codigo', quien: 'sala', funcion: 'chequeos_video', condicion: siempre, entrada: ['video'], salida_artefacto: 'chequeos', tope_usd: 0 },
    { clave: 'entrega', tipo: 'codigo', quien: 'sala', funcion: 'empaquetar_entrega_video', condicion: siempre, entrada: ['video', 'chequeos'], salida_artefacto: 'entrega', tope_usd: 0 },
    { clave: 'cierre', tipo: 'codigo', quien: 'sala', funcion: 'cierre', condicion: siempre, entrada: ['entrega'], salida_artefacto: 'cierre', tope_usd: 0 },
  ],
  // 16-dic · las indicaciones van SOLO con el pedido de cada agente (como en `video_mesa`); el texto de su identidad no cambia
  // 16-dic · el que monta y el que subtitula son el MISMO agente (`video-editor`): sus reglas van juntas en UNA llave (dos llaves iguales se pisarían)
  indicaciones: {
    [AGENTE_MONTAJISTA]: [
      { regla: 'Cuando montas, juzgas tú qué frase, qué toma, qué orden, qué gancho y qué efectos: usa solo lo que está en el material, no partas palabras y, si algo que pide el brief no está, nómbralo en faltantes.', aplica: 'guia' },
      { regla: 'Tu lista cumple el contrato lista_de_cortes.v1: cada tramo existe en su clip y la duración cae en el rango del reel; si no cumple, el código te la devuelve UNA vez con el motivo exacto y, si sigue sin cumplir, el reel no se corta.', aplica: 'jefe' },
      ...structuredClone(INDICACION_DEL_SUBTITULADO),
    ],
    [AGENTE_QUE_MIRA_EL_VIDEO]: [
      { regla: 'Cuando miras el reel montado, juzgas tú si cuenta lo que pide el brief: describe lo que de verdad se ve y se oye en cada cuadro, sin suponer lo que no se ve, y di qué falta o qué corte sobra para que la historia se entienda.', aplica: 'guia' },
    ],
  },
}
