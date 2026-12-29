/**
 * 29-dic · ORDEN de Emilio (07:20) «hay que conectar Gemini para el alcance del sonido» · diseño 🟢 de CC6 (06:52Z) · CC3.
 * Diseño: `zr-vault/raw/evidencia/2026-12-29-gemini-escucha/DISENO-ESCUCHA-GEMINI-CC3.md` (v2).
 * UN MODELO ESCUCHA LA PIEZA TERMINADA: el agente que mira el video recibe cuadros quietos y no oye nada. Aquí, entre `cuadros_video` y `mirar_video`,
 * un modelo que recibe el video ENTERO (imagen y sonido juntos: Gemini, por un puerto) dice lo que oyó, segundo a segundo.
 * Lo que oye es DATO (D9/D10): no aprueba, no frena, no trae gravedad. Lo leen la mirada (sección propia), la mesa o el editor si la pieza vuelve,
 * y, si no vuelve, la jefatura y una ficha de SUGERENCIA. JUZGA EL MODELO, NO EL CÓDIGO: aquí no hay listas de defectos; el código arma el pedido y lee la respuesta.
 * APAGADO: se enciende solo con `limites.video.escucha === true` (y la plantilla con el paso, `conEscucha`). Puro: sin red, sin base, sin ffmpeg.
 */
import type { Paso, Plantilla } from '../tipos'
import type { Plano } from './guion'
import { medidasLegibles, type MedidasDelVideo } from './medidas'

export const ESQUEMA_ESCUCHA = 'escucha_video.v1'
/** el paso de la plantilla que escucha (y su función de código; una sola clave: la conocen el orquestador y la plantilla) */
export const PASO_ESCUCHAR_VIDEO = 'escuchar_video'
/** el artefacto que deja */
export const ARTEFACTO_DE_LA_ESCUCHA = 'escucha_video'
/** lo más que se manda dentro del pedido (el video va adentro, sin subirlo aparte). Un reel de 8–15 s en 720p pesa muy por debajo */
export const MAX_BYTES_DEL_VIDEO = 20 * 1024 * 1024
/** cuántas observaciones como mucho se guardan (nunca una lista sin fin) */
export const MAX_OBSERVACIONES = 30

/** se enciende por dato (`limites.video.escucha: true`, exacto); cualquier otra cosa (ausente, 'true', 1) = apagado */
export const escuchaEncendida = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { escucha?: unknown }).escucha === true

/**
 * el paso que escucha: va justo después de `cuadros_video`. Tope 0: APAGADO, la cuenta del motor es la de hoy.
 * Encenderlo es otra decisión de Emilio, con su costo: esa migración pone `limites.video.escucha: true` y el tope del paso.
 */
export function pasoDeLaEscucha(): Paso {
  return { clave: PASO_ESCUCHAR_VIDEO, tipo: 'codigo', quien: 'sala', funcion: PASO_ESCUCHAR_VIDEO, condicion: { tipo: 'si_artefacto', artefacto: 'cuadros_video', campo: 'hay_cuadros', igual: true }, entrada: ['video', 'guion', 'cuadros_video'], salida_artefacto: ARTEFACTO_DE_LA_ESCUCHA, tope_usd: 0 }
}

/** la plantilla con el paso de la escucha justo después de `cuadros_video` (sin él, o si ya lo tiene, igual). El margen baja en 1: el freno del motor queda IGUAL */
export function conEscucha(pl: Plantilla): Plantilla {
  if (!pl.pasos.some((p) => p.clave === 'cuadros_video') || pl.pasos.some((p) => p.clave === PASO_ESCUCHAR_VIDEO)) return pl
  return { ...pl, pasos: pl.pasos.flatMap((p) => (p.clave === 'cuadros_video' ? [p, pasoDeLaEscucha()] : [p])), limites: { ...pl.limites, margen: pl.limites.margen - 1 } }
}

// ───────────────────────── el costo (DATO · estimado el 29-dic con guías de terceros de dic-2026; se re-mira en ai.google.dev/gemini-api/docs/pricing ANTES de encender)
/** fichas por segundo de video con su sonido (≈258 de imagen a 1 cuadro/s + ≈32 de audio) */
export const FICHAS_POR_SEGUNDO = 290
/** fichas de la respuesta, en el peor caso que se acepta */
export const FICHAS_DE_RESPUESTA_MAX = 4000
/** precio por millón de fichas (US$): entrada y salida. El adaptador guarda el costo REAL con lo que devuelve el proveedor */
export const PRECIO_POR_MILLON = { entrada: 1.5, salida: 7.5 } as const
/**
 * lo que costaría escuchar una pieza de `segundos` en el peor caso (para no llamar si no cabe en el tope). Usa el precio de 2027 (el doble del de dic-2026), a propósito:
 * es una cota, no el cobro.
 */
export const costoEstimadoDeLaEscucha = (segundos: number): number =>
  +((Math.max(0, segundos) * FICHAS_POR_SEGUNDO * PRECIO_POR_MILLON.entrada + FICHAS_DE_RESPUESTA_MAX * PRECIO_POR_MILLON.salida) / 1_000_000).toFixed(4)

// ───────────────────────── el pedido
const tiempo = (s: number) => `${Math.round(s * 10) / 10} s`

/** el pedido al modelo que escucha: lo que la pieza TENÍA que sonar y decir, y las medidas de ESTA pieza como dato. El modelo decide qué importa */
export function tareaDeLaEscucha(o: {
  planos: Plano[]; segundos: number; red: string; formato: string; contrato: string
  /** el texto de la locución de la pieza (null = sin voz en off) */
  locucion?: string | null
  /** el audio que pide la hoja (música, ambiente, efectos) */
  audio_de_la_hoja?: string | null
  /** lo que midió el código en ESTA pieza (`cuadros_video.senales.medidas`) */
  medidas?: MedidasDelVideo | null
}): string {
  const planos = o.planos.map((p) => `- Plano ${p.n} (${tiempo(Number(p.desde))}–${tiempo(Number(p.hasta))}): ${p.se_ve}${p.dice ? ` · tenía que decir: «${p.dice}»` : ''}${p.texto_en_pantalla ? ` · texto en pantalla: «${p.texto_en_pantalla}»` : ''}`).join('\n')
  const medidas = medidasLegibles(o.medidas)
  return [
    `## La pieza\nUn video de ${o.segundos} s para ${o.red} (${o.formato}), ya terminado: con su voz, su música, sus efectos y sus subtítulos. Lo recibes entero, imagen y sonido juntos.`,
    `## Lo que la pieza tenía que decir y mostrar (los planos del guion, en orden)\n${planos || '- (sin planos)'}`,
    ...(o.locucion ? [`## La voz en off aprobada\n${o.locucion}`] : ['## La voz en off\nLa pieza no tiene voz en off.']),
    ...(o.audio_de_la_hoja ? [`## El audio que pide la hoja\n${o.audio_de_la_hoja}`] : []),
    ...(medidas ? [`## Lo que midió el código en esta pieza\nEs DATO, no un veredicto: un silencio puede ser una pausa buscada.\n${medidas}`] : []),
    `## Tu trabajo\nEscucha y mira el video completo como lo haría quien lo va a publicar. Di, con el SEGUNDO en que pasa, lo que se oye o se ve mal en el sonido o en su relación con la imagen. Repasa como mínimo: ¿se entiende la voz? ¿cada subtítulo sale con su frase? ¿la música tapa la voz? ¿hay cortes de sonido, golpes o silencios raros? ¿el sonido acompaña lo que se ve? ¿lo que se dice es lo del guion? ¿algún efecto suena fuera de su momento? Si un problema toca un campo de la hoja (Dice, Audio, Texto en pantalla…), dilo en «campo». No apruebes ni pongas gravedad: eso lo decide el director. Si todo suena bien, dilo y no inventes defectos.`,
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
}

/** el contrato en texto que va al final del pedido */
export const CONTRATO_DE_LA_ESCUCHA = '{ "observaciones": [ { "segundo": 4.0, "plano": 2, "que_pasa": "qué se oye o se ve mal, concreto", "campo": "Texto en pantalla" } ], "se_entiende_la_voz": true, "resumen": "en una o dos frases" }'

// ───────────────────────── la respuesta
export interface ObservacionDeLaEscucha { segundo: number | null; plano: number | null; que_pasa: string; campo?: string }
export interface EscuchaDelVideo { observaciones: ObservacionDeLaEscucha[]; se_entiende_la_voz: boolean | null; resumen: string }

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const num = (v: unknown): number | null => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v))

/** lo que el modelo devolvió → lo que guarda la sala; nada se inventa: lo que no cumple se descarta, lo que falta queda vacío. Nunca lanza */
export function leerEscucha(v: unknown): { ok: true; escucha: EscuchaDelVideo } | { ok: false; motivo: string } {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, motivo: 'la respuesta no es un objeto JSON' }
  const o = v as Record<string, unknown>
  if (!Array.isArray(o.observaciones)) return { ok: false, motivo: 'la respuesta no trae la lista «observaciones»' }
  const observaciones = o.observaciones
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
    .map((x) => ({ segundo: num(x.segundo), plano: num(x.plano), que_pasa: txt(x.que_pasa), ...(txt(x.campo) ? { campo: txt(x.campo) } : {}) }))
    .filter((x) => x.que_pasa)
    .slice(0, MAX_OBSERVACIONES)
  return { ok: true, escucha: { observaciones, se_entiende_la_voz: typeof o.se_entiende_la_voz === 'boolean' ? o.se_entiende_la_voz : null, resumen: txt(o.resumen) } }
}

/** una observación, legible: «segundo 4 · plano 2 · Texto en pantalla: …» */
export const lineaDeLaEscucha = (x: ObservacionDeLaEscucha): string =>
  `- ${[x.segundo !== null ? `segundo ${x.segundo}` : null, x.plano !== null ? `plano ${x.plano}` : null].filter(Boolean).join(' · ')}${x.segundo !== null || x.plano !== null ? ' · ' : ''}${x.campo ? `${x.campo}: ` : ''}${x.que_pasa}`

/** lo que oyó el modelo, legible (para la mirada, la mesa o el editor, y la jefatura). Vacío si no hay escucha */
export function escuchaLegible(m: EscuchaDelVideo | null | undefined): string {
  if (!m) return ''
  return [
    `Un modelo escuchó y miró el video entero (imagen y sonido juntos). Es DATO: no aprueba ni frena; quien decide es el director.${m.se_entiende_la_voz === false ? ' Dice que la voz NO se entiende.' : m.se_entiende_la_voz === true ? ' Dice que la voz se entiende.' : ''}`,
    ...(m.observaciones.length ? ['Lo que oyó, con su segundo:', ...m.observaciones.map(lineaDeLaEscucha)] : ['No oyó nada que corregir.']),
    ...(m.resumen ? [`Resumen: ${m.resumen}`] : []),
  ].join('\n')
}

/** la escucha guardada en el artefacto, si la hubo (nunca la de una pasada anterior: el artefacto se reemplaza en cada pasada) */
export function escuchaDelArtefacto(a: Record<string, unknown> | undefined | null): EscuchaDelVideo | null {
  if (!a || a.hay_escucha !== true) return null
  const l = leerEscucha(a.escucha)
  return l.ok ? l.escucha : null
}
