/**
 * HISTORIA · la plantilla `video_grabado` como la SEMBRÓ 202612161000 (APAGADA · #1370 · GO Lenovo 16-dic 09:20Z, punto 1 (a)): sin mesa, el editor juzgaba el concepto
 * y el gancho solo con el material. Desde la DECISIÓN de Emilio 16-dic 18:06Z la plantilla viva es `VIDEO_GRABADO_BORRADOR` (con la mesa creativa antes de montar).
 * Se conserva EXACTA para que la prueba de la siembra siga midiendo lo que esa migración escribe. No se usa en ningún camino de la oficina.
 */
import type { Condicion, Plantilla } from '../tipos'
import { AGENTE_MONTAJISTA, ESQUEMA_MONTAJE, PASO_MONTAR } from '../video/montajista'
import { INDICACION_DEL_SUBTITULADO, pasosDelSubtitulado } from '../video/subtitulado'
import { AGENTE_QUE_MIRA_EL_VIDEO } from './video-mesa'
import { ARTEFACTOS_DEL_GRABADO } from './video-grabado'

const siempre: Condicion = { tipo: 'siempre' }
const listaSinVerificar: Condicion = { tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: false }
const listaVerificada: Condicion = { tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: true }

export const VIDEO_GRABADO_SIEMBRA_1000: Plantilla = {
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
    { clave: 'leer_material', tipo: 'codigo', quien: 'sala', funcion: 'leer_material_grabado', condicion: siempre, entrada: ['encargo'], salida_artefacto: ARTEFACTOS_DEL_GRABADO.material, tope_usd: 0 },
    { clave: 'transcripciones', tipo: 'codigo', quien: 'sala', funcion: 'leer_transcripciones', condicion: siempre, entrada: [ARTEFACTOS_DEL_GRABADO.material], salida_artefacto: ARTEFACTOS_DEL_GRABADO.transcripciones, tope_usd: 0 },
    { clave: 'descripciones', tipo: 'codigo', quien: 'sala', funcion: 'describir_clips', condicion: siempre, entrada: [ARTEFACTOS_DEL_GRABADO.material], salida_artefacto: ARTEFACTOS_DEL_GRABADO.descripciones, tope_usd: 0 },
    {
      clave: PASO_MONTAR, tipo: 'agente', quien: AGENTE_MONTAJISTA, condicion: siempre,
      entrada: ['encargo', ARTEFACTOS_DEL_GRABADO.material, ARTEFACTOS_DEL_GRABADO.transcripciones, ARTEFACTOS_DEL_GRABADO.descripciones],
      salida_artefacto: ARTEFACTOS_DEL_GRABADO.lista, tope_usd: 0.8, salida: { esquema: ESQUEMA_MONTAJE, reintento_formato: 1 },
    },
    {
      clave: 'verificar_cortes', tipo: 'codigo', quien: 'sala', funcion: 'verificar_cortes', condicion: siempre,
      entrada: [ARTEFACTOS_DEL_GRABADO.lista, ARTEFACTOS_DEL_GRABADO.material, ARTEFACTOS_DEL_GRABADO.transcripciones], salida_artefacto: ARTEFACTOS_DEL_GRABADO.lista, tope_usd: 0,
      vuelve_a: { paso: PASO_MONTAR, max: 1, si: listaSinVerificar },
    },
    {
      clave: 'cortar_y_componer', tipo: 'codigo', quien: 'sala', funcion: 'cortar_y_componer', condicion: listaVerificada,
      entrada: [ARTEFACTOS_DEL_GRABADO.lista, ARTEFACTOS_DEL_GRABADO.material, ARTEFACTOS_DEL_GRABADO.transcripciones, ARTEFACTOS_DEL_GRABADO.descripciones], salida_artefacto: 'video', tope_usd: 0,
    },
    ...pasosDelSubtitulado(),
    { clave: 'cuadros_video', tipo: 'codigo', quien: 'sala', funcion: 'cuadros_video', condicion: listaVerificada, entrada: ['video', ARTEFACTOS_DEL_GRABADO.lista], salida_artefacto: 'cuadros_video', tope_usd: 0 },
    {
      clave: 'mirar_video', tipo: 'agente', quien: 'marketing_video_optimization_specialist', condicion: { tipo: 'si_artefacto', artefacto: 'cuadros_video', campo: 'hay_cuadros', igual: true },
      entrada: ['cuadros_video', ARTEFACTOS_DEL_GRABADO.lista], salida_artefacto: 'mirada_video', tope_usd: 0.5,
      salida: { esquema: 'mirada_video.v1', reintento_formato: 1 },
      vuelve_a: { paso: PASO_MONTAR, max: 1, si: { tipo: 'si_artefacto', artefacto: 'mirada_video', campo: 'vuelve_a_la_mesa', igual: true } },
    },
    { clave: 'chequeos', tipo: 'codigo', quien: 'sala', funcion: 'chequeos_video', condicion: siempre, entrada: ['video'], salida_artefacto: 'chequeos', tope_usd: 0 },
    { clave: 'entrega', tipo: 'codigo', quien: 'sala', funcion: 'empaquetar_entrega_video', condicion: siempre, entrada: ['video', 'chequeos'], salida_artefacto: 'entrega', tope_usd: 0 },
    { clave: 'cierre', tipo: 'codigo', quien: 'sala', funcion: 'cierre', condicion: siempre, entrada: ['entrega'], salida_artefacto: 'cierre', tope_usd: 0 },
  ],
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
