/**
 * EL DOCUMENTO MAESTRO · secciones 11 (revisión de calidad) y 12 (entrega) · cómo nacen (21-dic · encargo de Lenovo · US$ 0 · apagado).
 * Fuente: raw/refs/GUIA-LENOVO-primer-paso-de-produccion-para-documento-maestro-2026-12-16.md, AMPLIACIÓN 21-dic.
 *
 * Puro: sin red, sin base, sin modelo. Agnóstico: no nombra clientes. Nada de la oficina lo llama mientras `documentoMaestroEncendido` sea falso.
 * Lo que la investigación no da (duración máxima y peso máximo por red) NO se inventa: queda sin llenar.
 */
import { MIRADAS_DE_CALIDAD, type EspecificacionDeEntrega, type Entrega, type FichaDelEncargo, type RevisionDeCalidad } from './contrato'

/** la revisión recién abierta: las tres miradas, pendientes, contra el tratamiento */
export const revisionNueva = (): RevisionDeCalidad => ({
  contra: 'tratamiento',
  miradas: MIRADAS_DE_CALIDAD.map((m) => ({ mirada: m.clave, resultado: 'pendiente' as const, observaciones: [] })),
})

/**
 * Lo que la investigación da por red (hoy solo Reels: 1080×1920, 9:16, MP4 H.264 + AAC, 30 fps, libre ~14 % arriba y ~20 % abajo).
 * Una red que no está aquí sale del máster con su nombre y se marca para completar: no se adivina.
 */
const POR_RED: Readonly<Record<string, Omit<EspecificacionDeEntrega, 'destino' | 'subtitulos'>>> = {
  instagram: { formato: 'mp4', codec_video: 'H.264', codec_audio: 'AAC', medida: '1080x1920', relacion: '9:16', fps: 30, zona_segura: { arriba_pct: 14, abajo_pct: 20 } },
}

export const redConEspecificacion = (red: string): boolean => Object.prototype.hasOwnProperty.call(POR_RED, red.trim().toLowerCase())

/** el máster: la mejor versión, sin recortes de ninguna red · toma la medida de la ficha si es la de una red conocida */
function master(ficha: FichaDelEncargo): EspecificacionDeEntrega {
  const base = POR_RED[ficha.red.trim().toLowerCase()]
  return {
    destino: 'máster',
    formato: base?.formato ?? 'mp4',
    codec_video: base?.codec_video ?? 'H.264',
    codec_audio: base?.codec_audio ?? 'AAC',
    medida: base?.medida ?? '',
    relacion: ficha.formato,
    fps: base?.fps ?? 30,
    ...(ficha.duracion_s ? { duracion_s_max: ficha.duracion_s } : {}),
    subtitulos: 'archivo_aparte',
  }
}

/**
 * La entrega recién abierta desde la ficha: el máster y un derivado por la red del encargo (o por cada red de `redes`).
 * `se_declara_que_es_ia` queda en null: es una pregunta abierta para Emilio y nadie la decide aquí.
 */
export function entregaDesdeLaFicha(ficha: FichaDelEncargo, redes: readonly string[] = [ficha.red], donde_queda = ''): Entrega {
  const m = master(ficha)
  const derivados = [...new Set(redes.map((r) => r.trim()).filter(Boolean))].map((red): EspecificacionDeEntrega => {
    const base = POR_RED[red.toLowerCase()]
    return base
      ? { destino: red, ...base, ...(ficha.duracion_s ? { duracion_s_max: ficha.duracion_s } : {}), subtitulos: 'quemados' }
      : { ...m, destino: red, subtitulos: 'quemados' }
  })
  return { master: m, derivados, archivos_aparte: ['subtitulos', 'audio'], revisado_en_celular: false, donde_queda, se_declara_que_es_ia: null }
}
