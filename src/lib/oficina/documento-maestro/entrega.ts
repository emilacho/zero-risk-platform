/**
 * EL DOCUMENTO MAESTRO · secciones 11 (revisión de calidad) y 12 (entrega) · cómo nacen (21-dic · encargo de Lenovo · US$ 0 · apagado).
 * Fuente: raw/refs/GUIA-LENOVO-primer-paso-de-produccion-para-documento-maestro-2026-12-16.md, AMPLIACIÓN 21-dic.
 * v2 (21-dic · SPRINT IMPLEMENTAR): decisión de Emilio (paso 3, punto 12, 20:31Z), literal: «máster + derivados por red (9:16 Reels/TikTok, 4:5 o 1:1 feed),
 * portada y zonas libres (~14 % arriba, ~20 % abajo en Reels). Las redes de cada pieza las elige Emilio en la propuesta, igual que la calidad.»
 * Y (20:47Z): «¿Declarar IA?: ❌ NO».
 *
 * Puro: sin red, sin base, sin modelo. Agnóstico: no nombra clientes. Nada de la oficina lo llama mientras `documentoMaestroEncendido` sea falso.
 * Lo que la decisión no da (zonas de TikTok y del feed, duración máxima y peso máximo por red) NO se inventa: queda sin llenar.
 */
import { MEDIDA_POR_RELACION, MIRADAS_DE_CALIDAD, type EspecificacionDeEntrega, type Entrega, type FichaDelEncargo, type Pie, type RevisionDeCalidad } from './contrato'

/** la revisión recién abierta: las tres miradas, pendientes, contra el tratamiento */
export const revisionNueva = (): RevisionDeCalidad => ({
  contra: 'tratamiento',
  miradas: MIRADAS_DE_CALIDAD.map((m) => ({ mirada: m.clave, resultado: 'pendiente' as const, observaciones: [] })),
})

type EspecDeRed = Omit<EspecificacionDeEntrega, 'destino' | 'subtitulos'>
const VIDEO = { formato: 'mp4', codec_video: 'H.264', codec_audio: 'AAC', fps: 30 } as const
const VERTICAL: EspecDeRed = { ...VIDEO, medida: '1080x1920', relacion: '9:16' }

/**
 * Lo que dan la investigación y la decisión de Emilio, por red. La medida sale de la relación a 1080 de ancho (9:16 → 1080x1920, 4:5 → 1080x1350, 1:1 → 1080x1080).
 * Solo Reels trae zonas libres (las de la decisión). Una red que no está aquí sale del máster con su nombre y se marca para completar: no se adivina.
 */
const POR_RED: Readonly<Record<string, EspecDeRed>> = {
  instagram: { ...VERTICAL, zona_segura: { arriba_pct: 14, abajo_pct: 20 } },
  reels: { ...VERTICAL, zona_segura: { arriba_pct: 14, abajo_pct: 20 } },
  tiktok: VERTICAL,
  feed: { ...VIDEO, medida: '1080x1350', relacion: '4:5' },
  feed_1_1: { ...VIDEO, medida: '1080x1080', relacion: '1:1' },
}

/**
 * 21-dic · Lenovo 22:55Z (alineado al boceto que Emilio aprobó a las 20:52Z): en la propuesta se eligen FORMATOS, no redes fijas:
 * 9:16 (Reels · TikTok · Shorts) = `reels`, feed 4:5 = `feed` y feed 1:1 = `feed_1_1`; combinables y, por omisión, 9:16. Son los tres botones.
 * La lista de redes donde se publica es aparte: una red sin medida dada por Emilio (LinkedIn, YouTube largo) sale sin medida y con aviso.
 */
export const FORMATOS_DE_ENTREGA = ['reels', 'feed', 'feed_1_1'] as const
export const FORMATO_POR_OMISION: (typeof FORMATOS_DE_ENTREGA)[number] = 'reels'

export const redConEspecificacion = (red: string): boolean => Object.prototype.hasOwnProperty.call(POR_RED, red.trim().toLowerCase())

/** el máster: la mejor versión, sin recortes de ninguna red · su medida sale de la relación de la ficha (🟡 de CC7: no de la red, que podía decir otra) */
function master(ficha: FichaDelEncargo): EspecificacionDeEntrega {
  const base = POR_RED[ficha.red.trim().toLowerCase()]
  return {
    destino: 'máster',
    formato: base?.formato ?? VIDEO.formato,
    codec_video: base?.codec_video ?? VIDEO.codec_video,
    codec_audio: base?.codec_audio ?? VIDEO.codec_audio,
    medida: MEDIDA_POR_RELACION[ficha.formato.trim()] ?? '',
    relacion: ficha.formato,
    fps: base?.fps ?? VIDEO.fps,
    ...(ficha.duracion_s ? { duracion_s_max: ficha.duracion_s } : {}),
    subtitulos: 'archivo_aparte',
  }
}

/**
 * La entrega recién abierta: el máster y un derivado por cada formato (o red) que eligió Emilio en la propuesta (`redes`; si todavía no eligió, 9:16, Lenovo 22:55Z).
 * El pie de la mesa va adentro («pie y hashtags»). No se declara que es IA (decisión de Emilio).
 */
export function entregaDesdeLaFicha(ficha: FichaDelEncargo, redes: readonly string[] = [FORMATO_POR_OMISION], donde_queda = '', pie?: Pie): Entrega {
  const m = master(ficha)
  const derivados = [...new Set(redes.map((r) => r.trim()).filter(Boolean))].map((red): EspecificacionDeEntrega => {
    const base = POR_RED[red.toLowerCase()]
    return base
      ? { destino: red, ...base, ...(ficha.duracion_s ? { duracion_s_max: ficha.duracion_s } : {}), subtitulos: 'quemados' }
      // 21-dic · 🟡 de CC6 y CC7 (#1386): una red sin especificación NO hereda la medida ni la zona del máster (eso era adivinar): sale sin medida y `validar` avisa
      : { destino: red, formato: m.formato, codec_video: m.codec_video, codec_audio: m.codec_audio, medida: '', relacion: m.relacion, fps: m.fps, ...(ficha.duracion_s ? { duracion_s_max: ficha.duracion_s } : {}), subtitulos: 'quemados' }
  })
  return { master: m, derivados, archivos_aparte: ['subtitulos', 'audio'], revisado_en_celular: false, donde_queda, ...(pie ? { pie } : {}), se_declara_que_es_ia: false }
}
