/**
 * SPRINT 4 · EL MONTAJISTA · arma un reel con el MATERIAL GRABADO del cliente (GO Lenovo 13-dic, «préndelo» de Emilio 09:23Z; plan aprobado el 30-nov) · CC1.
 * Un agente lee el brief, la transcripción con tiempos de cada clip (CC3 · `transcripcion.v1`) y lo que se ve en cada clip (CC2), y entrega la LISTA DE CORTES:
 * la línea (qué tramo de qué clip, en orden, con su sonido) y las tomas de apoyo que van ENCIMA (solo imagen, la voz sigue debajo).
 * JUZGA EL AGENTE, NO EL CÓDIGO: qué frase, qué toma, qué orden, qué gancho. El código solo verifica lo EXACTO (el clip existe, los tiempos caen dentro del clip,
 * la duración está en el rango del brief, la toma de apoyo cae dentro de la línea) y AVISA si un corte parte una palabra. Lo que no pasa vuelve al agente UNA vez,
 * con el motivo; nunca se arregla por código. Puro: sin red, sin base, sin ffmpeg. Genérico: cualquier cliente, cualquier rubro.
 * Plan y contratos: raw/tasks/2026-12-13-PLAN-CC1-sprint4-el-montajista.md.
 */

import { lineaDeSonidoDeLaHoja } from './sonido'
import { seccionDeLaGuiaDeCorte } from './guia-de-corte'
import { seccionDeLaLimpieza, type TomasDeLaLimpieza } from './eleccion-de-limpieza'

export const ESQUEMA_MONTAJE = 'lista_de_cortes.v1'
/** el paso de la plantilla que monta */
export const PASO_MONTAR = 'montar'
/**
 * quién monta: el editor de video, el mismo que subtitula. 16-dic · orden de Emilio «siempre anular redundancia»: el agente propio «montajista»
 * repetía el oficio del `video-editor` y se fusionó en él (su criterio pasó a la identidad del editor · migración 202612160800).
 */
export const AGENTE_MONTAJISTA = 'video-editor'
/** cuánto puede salirse un tiempo del borde del clip o de la línea por redondeo (s) */
export const TOLERANCIA_S = 0.05
/** un corte a menos de esto del borde de una palabra no la parte (s) */
const MARGEN_DE_PALABRA_S = 0.03

export const CONTRATO_MONTAJE =
  '{"duracion_s": 38.5, "linea": [{"orden": 1, "video_id": "…", "desde": 12.4, "hasta": 15.1, "para_que": "…", "dice": "…", "sonido": "whoosh.short en 0.2 s · entra la comida", "plano": 1}], "encima": [{"video_id": "…", "desde": 2.0, "hasta": 4.2, "en_s": 6.8, "para_que": "…"}], "gancho": {"en_s": 0, "texto": "…"}, "cierre": {"texto": "…"}, "notas": ["…"], "faltantes": ["…"]}' +
  '  (linea = la base del reel, EN ORDEN, cada tramo con su imagen y su propio sonido; encima = tomas de apoyo SOLO IMAGEN que tapan la línea desde el segundo en_s de la línea final, la voz sigue debajo; desde y hasta en segundos DEL CLIP; dice = lo que se oye en ese tramo, copiado de la transcripción; sonido = los efectos de ESE tramo (opcional: sin él, el tramo va sin efectos); plano = el número del plano del guion que cumple ese tramo (si hay guion); gancho y cierre = el texto que va en pantalla o en la placa (null si no hay); faltantes = lo que el brief pide y el material no tiene: no se inventa)'

export interface TramoConTiempo { desde: number; hasta: number; texto: string }
/** lo que el montajista sabe de cada clip (de CC3, CC2 y ffprobe) */
export interface MaterialDelClip {
  video_id: string
  nombre: string
  duracion_s: number
  tiene_audio: boolean
  /** por frase (CC3 · transcripcion.v1); vacío = el clip no tiene voz */
  transcripcion: TramoConTiempo[]
  /** por palabra (CC3): sirve para avisar si un corte parte una palabra */
  palabras?: TramoConTiempo[]
  /** la segunda escucha, sin tiempos (CC3): QUÉ se dijo, la referencia */
  texto_oido?: string
  /** lo que se ve, por tramo (CC2 · descripcion.v1); un solo tramo 0–duración también sirve */
  descripcion: TramoConTiempo[]
  /** una línea: qué es el clip (CC2) */
  resumen?: string
  /** para buscar «la toma de lo que se nombra» (CC2; las decide su agente, sin lista fija) */
  etiquetas?: string[]
  /** tramos movidos, desenfocados, quemados… (CC2): dato para elegir la toma usable, no veredicto */
  calidad?: Array<{ desde: number; hasta: number; nota: string }>
}
/** `sonido` (16-dic · lo pidió CC4, lo decidió CC1): los efectos del tramo con el formato de la línea «Sonido» de la hoja (`lineaDeSonidoDeLaHoja`); N = segundo DENTRO del tramo. Lo verifica `efectosDelPlano` al componer */
/** `plano` (opcional, 16-dic · CC4): el número del plano del guion que cumple el tramo; con él, los cuadros de la mirada salen del tiempo real del corte */
/** `conserva` (21-dic · M12, CC5 · Lenovo 22:30Z resp. 3): las muletillas que el editor deja a propósito, cada una con el segundo DEL CLIP y por qué */
export interface CorteDeLinea { orden: number; video_id: string; desde: number; hasta: number; para_que: string; dice?: string; sonido?: string; plano?: number; conserva?: Array<{ en_s: number; motivo: string }> }
export interface TomaEncima { video_id: string; desde: number; hasta: number; en_s: number; para_que: string }
export interface ListaDeCortes {
  duracion_s: number | null
  linea: CorteDeLinea[]
  encima: TomaEncima[]
  gancho: { en_s: number; texto: string } | null
  cierre: { texto: string } | null
  notas: string[]
  faltantes: string[]
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
/** el plano del guion: entero desde 1 (también «2» en texto, como los demás números de la lista); lo demás no es un plano */
const numeroDePlano = (v: unknown): number | null => { const n = num(v); return n !== null && Number.isInteger(n) && n >= 1 ? n : null }
const objetos = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : [])
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.map(txt).filter(Boolean) : [])
const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * lo que el agente devolvió → la lista que guarda la sala. Nada se inventa ni se corrige: un tramo sin clip o sin tiempos se DESCARTA aquí y la verificación
 * lo nota (la línea queda más corta o vacía). La línea se ordena por `orden` (estable): el orden lo decide el agente.
 */
export function leerListaDeCortes(v: Record<string, unknown>): ListaDeCortes {
  const linea = objetos(v.linea)
    .map((x, i) => ({ orden: num(x.orden) ?? i + 1, video_id: txt(x.video_id), desde: num(x.desde), hasta: num(x.hasta), para_que: txt(x.para_que), dice: txt(x.dice), sonido: txt(x.sonido), plano: numeroDePlano(x.plano), conserva: objetos(x.conserva).map((k) => ({ en_s: num(k.en_s), motivo: txt(k.motivo) })).filter((k): k is { en_s: number; motivo: string } => k.en_s !== null && !!k.motivo), i }))
    .filter((x): x is typeof x & { desde: number; hasta: number } => !!x.video_id && x.desde !== null && x.hasta !== null)
    .sort((a, b) => a.orden - b.orden || a.i - b.i)
    .map(({ i: _i, dice, sonido, plano, conserva, ...x }) => ({ ...x, ...(dice ? { dice } : {}), ...(sonido ? { sonido } : {}), ...(plano !== null ? { plano } : {}), ...(conserva.length ? { conserva } : {}) }))
  const encima = objetos(v.encima)
    .map((x) => ({ video_id: txt(x.video_id), desde: num(x.desde), hasta: num(x.hasta), en_s: num(x.en_s), para_que: txt(x.para_que) }))
    .filter((x): x is TomaEncima => !!x.video_id && x.desde !== null && x.hasta !== null && x.en_s !== null)
  const g = v.gancho && typeof v.gancho === 'object' ? (v.gancho as Record<string, unknown>) : null
  const c = v.cierre && typeof v.cierre === 'object' ? (v.cierre as Record<string, unknown>) : null
  return {
    duracion_s: num(v.duracion_s),
    linea,
    encima,
    gancho: g && txt(g.texto) ? { en_s: num(g.en_s) ?? 0, texto: txt(g.texto) } : null,
    cierre: c && txt(c.texto) ? { texto: txt(c.texto) } : null,
    notas: textos(v.notas),
    faltantes: textos(v.faltantes),
  }
}

/** cuánto dura la línea final: la suma de sus tramos (lo de encima no suma: tapa la imagen, no alarga) */
export const duracionDeLaLinea = (l: Pick<ListaDeCortes, 'linea'>): number => r2(l.linea.reduce((s, c) => s + Math.max(0, c.hasta - c.desde), 0))

export interface RevisionDeLaLista {
  /** lo que no puede ejecutarse: vuelve al agente */
  errores: string[]
  /** lo que se ejecuta igual, pero el agente (y quien revise) debe saber */
  avisos: string[]
}

/** la palabra que un instante parte por la mitad (si la hay) */
function palabraPartida(palabras: TramoConTiempo[] | undefined, t: number): TramoConTiempo | null {
  for (const p of palabras ?? []) if (t > p.desde + MARGEN_DE_PALABRA_S && t < p.hasta - MARGEN_DE_PALABRA_S) return p
  return null
}

/**
 * VERIFICA LO EXACTO, nada de gusto. Errores: línea vacía, clip que no existe, tiempos fuera del clip o al revés, toma de apoyo fuera de la línea,
 * duración fuera del rango del brief. Avisos: un corte que parte una palabra, un tramo de la línea sin audio (ahí no hay voz), la duración que el agente
 * declara y no coincide con la suma.
 */
export function verificarLista(l: ListaDeCortes, material: MaterialDelClip[], rango: { min: number; max: number }): RevisionDeLaLista {
  const errores: string[] = []
  const avisos: string[] = []
  const clip = new Map(material.map((m) => [m.video_id, m]))
  if (!l.linea.length) errores.push('la línea está vacía: no hay ningún tramo con clip, desde y hasta')
  const dentroDelClip = (que: string, m: MaterialDelClip | undefined, video_id: string, desde: number, hasta: number) => {
    if (!m) { errores.push(`${que}: el clip «${video_id}» no está en el material`); return false }
    if (desde < -TOLERANCIA_S || hasta > m.duracion_s + TOLERANCIA_S) errores.push(`${que}: ${desde}–${hasta} s se sale del clip «${m.nombre}», que dura ${m.duracion_s} s`)
    if (hasta - desde <= 0) errores.push(`${que}: «hasta» (${hasta}) tiene que ser mayor que «desde» (${desde})`)
    return true
  }
  for (const c of l.linea) {
    const que = `tramo ${c.orden} de la línea`
    const m = clip.get(c.video_id)
    if (!dentroDelClip(que, m, c.video_id, c.desde, c.hasta) || !m) continue
    if (!m.tiene_audio) avisos.push(`${que}: el clip «${m.nombre}» no tiene audio; en ese tramo no se oye nada`)
    for (const [borde, t] of [['empieza', c.desde], ['termina', c.hasta]] as const) {
      const p = palabraPartida(m.palabras, t)
      if (p) avisos.push(`${que}: ${borde} en ${t} s, en medio de la palabra «${p.texto}» (${p.desde}–${p.hasta} s)`)
    }
  }
  const total = duracionDeLaLinea(l)
  for (const [i, e] of l.encima.entries()) {
    const que = `toma de apoyo ${i + 1}`
    if (!dentroDelClip(que, clip.get(e.video_id), e.video_id, e.desde, e.hasta)) continue
    const fin = r2(e.en_s + (e.hasta - e.desde))
    if (e.en_s < -TOLERANCIA_S || fin > total + TOLERANCIA_S) errores.push(`${que}: va del segundo ${e.en_s} al ${fin} de la línea, que dura ${total} s`)
  }
  if (l.linea.length && (total < rango.min - TOLERANCIA_S || total > rango.max + TOLERANCIA_S)) errores.push(`la línea dura ${total} s y el brief pide entre ${rango.min} y ${rango.max} s`)
  if (l.duracion_s !== null && Math.abs(l.duracion_s - total) > 0.5) avisos.push(`declaraste ${l.duracion_s} s y la suma de los tramos da ${total} s`)
  return { errores, avisos }
}

/** lo que vuelve al agente cuando la lista no pasa (una sola vez): los errores, tal cual, y los avisos para que los mire */
export function devolucionDeLaRevision(r: RevisionDeLaLista): string {
  return [
    '## Tu lista no se puede ejecutar todavía',
    'Corrige esto y devuelve la lista entera otra vez. Lo demás lo decides tú como antes.',
    ...r.errores.map((e) => `- ${e}`),
    ...(r.avisos.length ? ['', 'Además, revisa estos avisos (no impiden ejecutar):', ...r.avisos.map((a) => `- ${a}`)] : []),
  ].join('\n')
}

const tramos = (t: TramoConTiempo[]) => t.map((x) => `  - ${x.desde}–${x.hasta} s: ${x.texto}`).join('\n')

/** un clip, legible para el agente: duración, si tiene audio, qué se dice (con tiempos) y qué se ve · M12 (CC5): con `marcas`, también las palabras con tiempo y lo medido */
export function clipLegible(m: MaterialDelClip, marcas?: (m: MaterialDelClip) => string): string {
  const medido = marcas ? marcas(m) : ''
  return [
    `### ${m.video_id} · «${m.nombre}» · ${m.duracion_s} s · ${m.tiene_audio ? 'con audio' : 'SIN audio (solo sirve como imagen)'}`,
    ...(m.resumen ? [`- Qué es: ${m.resumen}`] : []),
    ...(m.etiquetas?.length ? [`- Etiquetas: ${m.etiquetas.join(', ')}`] : []),
    m.transcripcion.length ? `- Se dice (por frase):\n${tramos(m.transcripcion)}` : '- No se dice nada.',
    ...(m.texto_oido ? [`- Lo que se oye, entero (referencia sin tiempos): «${m.texto_oido}»`] : []),
    ...(medido ? [medido] : []),
    m.descripcion.length ? `- Se ve:\n${tramos(m.descripcion)}` : '- (sin descripción de lo que se ve)',
    ...(m.calidad?.length ? [`- Ojo con la calidad:\n${m.calidad.map((x) => `  - ${x.desde}–${x.hasta} s: ${x.nota}`).join('\n')}`] : []),
  ].join('\n')
}

/**
 * el pedido al montajista: el brief, el rango de duración, la red y TODO el material, clip por clip. Las reglas del oficio viven en su identidad;
 * aquí solo va lo de esta pieza y el formato de la respuesta.
 */
export function tareaDelMontajista(o: {
  brief_texto: string; red: string; formato: string; segundos: { min: number; max: number }; material: MaterialDelClip[]; contrato: string
  guion_texto?: string; devolucion?: string; errorDeFormato?: string
  /** 21-dic · M12 (CC5) · con `limites.video.reglas_del_editor`: las marcas de cada clip y la sección «segmento por segmento» (ausente = el pedido de siempre) */
  reglas?: { marcas: (m: MaterialDelClip) => string; seccion: string }
  /** 22-dic · S4-14 (3) · la guía de corte (solo con `limites.video.guia_de_corte`) · ausente = el pedido de siempre */
  guia_de_corte?: boolean
  /** 22-dic · S4-14 (2) · la medida de DeepFilterNet por toma (CC3): el editor elige nada/suave/limpia con su razón · ausente = el pedido de siempre */
  limpieza?: TomasDeLaLimpieza | null
}): string {
  return [
    `## La pieza\nUn ${o.formato} para ${o.red}, de ${o.segundos.min} a ${o.segundos.max} s, armado SOLO con el material grabado del cliente que sigue. No se genera ni se inventa nada.`,
    `## El brief (lo que la pieza tiene que contar)\n${o.brief_texto.trim() || '(sin texto)'}`,
    ...(o.guion_texto?.trim() ? [`## El guion de la mesa creativa (monta según esto)\n${o.guion_texto.trim()}`] : []),
    `## El material (${o.material.length} clips)\n${o.material.map((m) => clipLegible(m, o.reglas?.marcas)).join('\n\n') || '(ninguno)'}`,
    ...(o.guia_de_corte ? [seccionDeLaGuiaDeCorte(o.material)] : []),
    // 16-dic · DECISIÓN de Emilio 18:06Z · con guion, el editor no inventa el concepto: monta cada plano con el material que lo cumple y nombra lo que falta
    o.guion_texto?.trim()
      ? '## Tu trabajo\nMonta el guion de la mesa, plano por plano, en su orden: para cada plano elige del material la frase y la toma que lo cumplen (su línea «Material:» es la guía), córtalas sin partir palabras y pon encima las tomas de apoyo justo cuando se nombra lo que muestran. No cambies el concepto, el gancho ni el cierre del guion. Si para un plano no hay material que lo cumpla, no lo inventes: dilo en «faltantes», con el número del plano.'
      : '## Tu trabajo\nArma el montaje: elige las mejores frases entre las tomas, córtalas sin partir palabras, ordénalas para que la historia se entienda y enganche, y pon encima las tomas de apoyo justo cuando se nombra lo que muestran. Si algo que pide el brief no está en el material, dilo en «faltantes».',
    `## Los efectos de sonido (opcional, por tramo de la línea)\nSi un tramo gana con un efecto, escríbelo en su campo «sonido» con este formato: ${lineaDeSonidoDeLaHoja().replace(/^Sonido: /, '')}. Aquí el «plano» es el tramo. Las tomas ya traen su voz: un efecto nunca la tapa; si no suma, no pongas ninguno.`,
    ...(o.reglas ? [o.reglas.seccion] : []),
    ...(seccionDeLaLimpieza(o.limpieza) ? [seccionDeLaLimpieza(o.limpieza) as string] : []),
    ...(o.devolucion ? [o.devolucion] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
}

// ───────────────────────── el material del encargo y lo que se sabe de cada clip (los artefactos de `leer_material`, `transcripciones` y `descripciones`)
/** un clip grabado del encargo (artefacto `material_grabado`, CC1): de dónde se lee y su huella, que ata cada derivado a ESA versión del clip */
export interface ClipGrabado { video_id: string; nombre: string; url: string; duracion_s: number; tiene_audio: boolean; huella_del_original: string }
export interface MaterialGrabado { clips: ClipGrabado[]; faltantes: string[] }

/** lo que leyó el puerto → el artefacto: un clip sin id, sin dirección o sin duración no entra (se nombra en `faltantes`; no se adivina) */
export function leerMaterialGrabado(crudo: unknown[]): MaterialGrabado {
  const clips: ClipGrabado[] = []
  const faltantes: string[] = []
  for (const [i, x] of crudo.entries()) {
    const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {}
    const video_id = txt(o.video_id), url = txt(o.url), d = num(o.duracion_s)
    if (!video_id || !url || d === null || d <= 0) { faltantes.push(`el clip ${video_id || `n.º ${i + 1}`} no trae ${!video_id ? 'id' : !url ? 'dirección' : 'duración'}: no entra al montaje`); continue }
    clips.push({ video_id, nombre: txt(o.nombre) || video_id, url, duracion_s: d, tiene_audio: o.tiene_audio === true, huella_del_original: txt(o.huella_del_original) })
  }
  return { clips, faltantes }
}

const tramosDe = (v: unknown): TramoConTiempo[] =>
  objetos(v).map((t) => ({ desde: num(t.desde), hasta: num(t.hasta), texto: txt(t.texto) })).filter((t): t is TramoConTiempo => t.desde !== null && t.hasta !== null && !!t.texto)

/**
 * lo que el montajista ve de cada clip: el material + su transcripción (`transcripcion.v1`, CC3) + su descripción (`descripcion.v1`, CC2), por `video_id`.
 * Lo que falta queda vacío (el pedido dice «no se dice nada» o «sin descripción»): nunca se inventa.
 */
export function materialParaElMontajista(m: MaterialGrabado, transcripciones: Record<string, unknown> | undefined, descripciones: Record<string, unknown> | undefined): MaterialDelClip[] {
  return m.clips.map((c) => {
    const t = (transcripciones?.[c.video_id] ?? {}) as Record<string, unknown>
    const d = (descripciones?.[c.video_id] ?? {}) as Record<string, unknown>
    const calidad = objetos(d.calidad).map((q) => ({ desde: num(q.desde), hasta: num(q.hasta), nota: txt(q.nota) })).filter((q): q is { desde: number; hasta: number; nota: string } => q.desde !== null && q.hasta !== null && !!q.nota)
    return {
      video_id: c.video_id, nombre: c.nombre, duracion_s: c.duracion_s, tiene_audio: c.tiene_audio,
      transcripcion: tramosDe(t.transcripcion),
      ...(tramosDe(t.palabras).length ? { palabras: tramosDe(t.palabras) } : {}),
      ...(txt(t.texto_oido) ? { texto_oido: txt(t.texto_oido) } : {}),
      descripcion: tramosDe(d.descripcion),
      ...(txt(d.resumen) ? { resumen: txt(d.resumen) } : {}),
      ...(textos(d.etiquetas).length ? { etiquetas: textos(d.etiquetas) } : {}),
      ...(calidad.length ? { calidad } : {}),
    }
  })
}

// ───────────────────────── «Pedir cambios» con el montajista (16-dic · acordado con CC4 · SOLO la forma: nada se construye antes del sí de Emilio al boceto)
/** los 3 caminos: lo hace él en el montaje, encarga algo puntual (cotizado antes de gastar) o pide una mesa (cotizada) */
export type CaminoDelCambio = 'montaje' | 'encargo' | 'mesa'
/**
 * lo que ESCRIBE el montajista (contrato `cambio_montaje.v1`, validado por código): él juzga el camino y qué hace; nunca pone números ni referencias.
 * montaje → `lista` (la `lista_de_cortes.v1` nueva entera, verificada como la primera) · encargo → `encargo` · mesa → `motivo`
 */
export interface CambioDelMontajista {
  camino: CaminoDelCambio
  que_hace: string[]
  lista?: ListaDeCortes
  encargo?: { que: string; para_que: string }
  motivo?: string
}
/**
 * lo que LEE el tablero (`cambio.v1`): lo del montajista + lo que pone la SALA (nunca el agente).
 * `costo_usd` medido de la consulta · `cotizado_usd` (encargo: cotización del brazo; mesa: el tope de la plantilla) · `especialista` (la sala, de una lista cerrada)
 * `que_cambio` sale de comparar la lista vieja con la nueva EN CÓDIGO · `falla` lleva `error` visible y no gasta más
 */
export interface CambioParaElTablero {
  pedido: string
  estado: 'leyendo' | 'listo' | 'falla'
  camino?: CaminoDelCambio
  que_hace?: string[]
  motivo?: string
  encargo?: { que: string; para_que: string }
  costo_usd: number
  cotizado_usd?: number
  especialista?: string
  version_nueva?: string
  que_cambio?: string[]
  error?: string
}
