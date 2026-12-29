/**
 * M12 · EDITAR MATERIAL REAL CON REGLAS QUE TIENEN NÚMERO · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5.
 * Decisión de Emilio (21:35Z, `RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO` :15): «se mantiene un solo agente (`video-editor`) pero revisando segmento por segmento
 * como director; reglas con número medidas con código (pausas > 0,8 s, lista de muletillas «este», «o sea»…)».
 * Hasta hoy «Sin pausas» era criterio del editor, sin número, y el editor no veía los tiempos por palabra (solo frases). Aquí el CÓDIGO MIDE lo exacto con las
 * palabras y sus tiempos (las del oído, CC3): las pausas de más de 0,8 s entre dos palabras y cada aparición de una muletilla, con su segundo.
 *  · Al editor le llegan como DATO, clip por clip (y las palabras con sus tiempos, para cortar justo).
 *  · `verificar_cortes` mide lo que quedó DENTRO de cada tramo de la línea: la primera vez vuelve al editor (la vuelta que ya existe); si sigue, queda un aviso.
 * Qué es muletilla lo decide el agente: «este» también es «este producto». El código solo encuentra la palabra y dice dónde está (pregunta 3 a Lenovo, 22:24Z).
 * Puro: sin red, sin base. Genérico: cualquier cliente, cualquier rubro. APAGADO por plantilla (`limites.video.reglas_del_editor`).
 */
import type { Plantilla } from '../tipos'
import type { CorteDeLinea, MaterialDelClip, TramoConTiempo } from './montajista'

export const reglasDelEditorEncendidas = (pl: Pick<Plantilla, 'limites'> | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { reglas_del_editor?: unknown }).reglas_del_editor === true

/** Emilio 21:35Z: «pausas > 0,8 s» (estrictamente más) */
export const PAUSA_LARGA_S = 0.8
/** Emilio 21:35Z, literal: «este», «o sea». Las demás («…») las nombra Emilio: no se inventan aquí */
export const MULETILLAS: readonly string[] = ['este', 'o sea']

export interface Pausa { desde: number; hasta: number; dura: number }
export interface Muletilla { texto: string; desde: number; hasta: number }
export interface MarcasDelClip { pausas: Pausa[]; muletillas: Muletilla[] }

const r2 = (x: number) => Math.round(x * 100) / 100
/** la palabra sin mayúsculas, tildes ni signos: «¡Este,» → «este» */
const limpia = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]+/gu, '')

/** 29-dic · LA medida de una pausa larga, la misma para las reglas del editor y la guía de corte: el hueco redondeado a centésimas, de MÁS de 0,8 s
 *  (redondear primero: 3,7 − 2,9 da 0,8000000000000003 y no es «más de 0,8») */
export const esPausaLarga = (segundos: number): boolean => r2(segundos) > PAUSA_LARGA_S

/** lo que mide el código en un clip, con sus palabras en orden: los silencios de más de 0,8 s entre dos palabras y cada muletilla (de una o varias palabras) */
export function medirElHabla(palabras: TramoConTiempo[] | undefined): MarcasDelClip {
  const ps = [...(palabras ?? [])].filter((p) => Number.isFinite(p.desde) && Number.isFinite(p.hasta)).sort((a, b) => a.desde - b.desde)
  const pausas: Pausa[] = []
  for (let i = 1; i < ps.length; i++) {
    const dura = r2(ps[i].desde - ps[i - 1].hasta)
    if (esPausaLarga(dura)) pausas.push({ desde: ps[i - 1].hasta, hasta: ps[i].desde, dura })
  }
  const limpias = ps.map((p) => limpia(p.texto))
  const muletillas: Muletilla[] = []
  for (const m of MULETILLAS) {
    const partes = m.split(/\s+/).map(limpia).filter(Boolean)
    for (let i = 0; i + partes.length <= ps.length; i++) {
      if (partes.every((x, k) => limpias[i + k] === x)) muletillas.push({ texto: m, desde: ps[i].desde, hasta: ps[i + partes.length - 1].hasta })
    }
  }
  muletillas.sort((a, b) => a.desde - b.desde)
  return { pausas, muletillas }
}

const seg = (x: number) => String(r2(x)).replace('.', ',')

/** para el editor, debajo de su clip: las palabras con su tiempo (para cortar justo) y lo que midió el código. Vacío si el clip no tiene palabras */
export function marcasLegibles(m: MaterialDelClip): string {
  if (!m.palabras?.length) return ''
  const k = medirElHabla(m.palabras)
  return [
    `- Palabras con su tiempo: ${m.palabras.map((p) => `${p.texto} (${seg(p.desde)}–${seg(p.hasta)})`).join(' ')}`,
    k.pausas.length ? `- Pausas de más de ${seg(PAUSA_LARGA_S)} s (medidas): ${k.pausas.map((p) => `${seg(p.desde)}–${seg(p.hasta)} s (${seg(p.dura)} s)`).join(' · ')}` : `- Pausas de más de ${seg(PAUSA_LARGA_S)} s: ninguna`,
    k.muletillas.length ? `- Posibles muletillas (medidas; decide tú si lo son): ${k.muletillas.map((x) => `«${x.texto}» en ${seg(x.desde)} s`).join(' · ')}` : '- Posibles muletillas: ninguna',
  ].join('\n')
}

/** la sección del pedido: revisar segmento por segmento, como director, con las reglas con número */
export const SECCION_DE_LAS_REGLAS = [
  '## Revisa segmento por segmento (reglas con número)',
  `Revisa cada tramo de tu línea EN ORDEN, como un director: termina uno antes de pasar al siguiente. Dentro de un tramo no deben quedar pausas de más de ${seg(PAUSA_LARGA_S)} s ni muletillas (${MULETILLAS.map((x) => `«${x}»`).join(', ')}…): córtalas con los tiempos por palabra, o parte el tramo en dos. El código mide lo que quede y te lo devuelve una vez.`,
  'Una palabra de la lista que NO es muletilla («este producto») se queda: decláralo en el tramo con `"conserva": [{"en_s": 5.1, "motivo": "…"}]` (el segundo DEL CLIP que te marqué y por qué). Lo que conservas con motivo no vuelve.',
].join('\n')

/** lo que quedó dentro de un tramo de la línea (completo adentro: un silencio en el borde se corta con el tramo) */
/** el segundo que el editor declara en `conserva` reconoce a la muletilla que empieza a menos de esto (s) */
export const TOLERANCIA_DE_CONSERVA_S = 0.15
export function marcasDentroDelTramo(c: Pick<CorteDeLinea, 'desde' | 'hasta' | 'conserva'>, m: MaterialDelClip | undefined): MarcasDelClip {
  const k = medirElHabla(m?.palabras)
  const dentro = (x: { desde: number; hasta: number }) => x.desde >= c.desde && x.hasta <= c.hasta
  // la muletilla que el editor conserva con motivo ya está decidida (juzga él); las pausas no se conservan: la regla de Emilio es el número
  const conservada = (x: Muletilla) => (c.conserva ?? []).some((k2) => !!k2.motivo && Math.abs(k2.en_s - x.desde) <= TOLERANCIA_DE_CONSERVA_S)
  return { pausas: k.pausas.filter(dentro), muletillas: k.muletillas.filter((x) => dentro(x) && !conservada(x)) }
}

/** los tramos de la línea que todavía conservan una pausa larga o una muletilla, en una línea cada uno */
export function reglasQueNoSeCumplen(linea: CorteDeLinea[], material: MaterialDelClip[]): string[] {
  const clip = new Map(material.map((m) => [m.video_id, m]))
  const sale: string[] = []
  for (const c of linea) {
    const k = marcasDentroDelTramo(c, clip.get(c.video_id))
    const partes = [
      ...k.pausas.map((p) => `una pausa de ${seg(p.dura)} s (${seg(p.desde)}–${seg(p.hasta)} s del clip)`),
      ...k.muletillas.map((x) => `«${x.texto}» en ${seg(x.desde)} s del clip`),
    ]
    if (partes.length) sale.push(`tramo ${c.orden} de la línea: conserva ${partes.join(', ')}`)
  }
  return sale
}
