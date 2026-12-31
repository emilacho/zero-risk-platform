/**
 * VIDEO COMPUESTO CON LA MARCA · la plantilla HTML de #1068 llevada al video (Sprint 2 · S2-5 · CC2 · GO Lenovo 17-nov 02:47).
 *
 * El modelo de video ya NO escribe letras (se quitó «texto literal en pantalla» del pedido): el texto de cada plano y el cierre
 * con la marca se dibujan aquí, por código, encima del video unido. Lo graba el servicio de render (hyperframes) cuadro a cuadro.
 *
 * Mismas reglas que el anuncio fijo:
 *  · el texto llega del guion (`texto_en_pantalla` de cada plano) y del autor del cierre, y se ESCAPA (nunca se interpreta);
 *  · colores y tipografías del diseño (`disenoDeAnuncio`), fuentes EMPAQUETADAS en el documento;
 *  · el documento no pide nada a la red: el video va como archivo de la carpeta del render (nombre simple) y el logo como data:image.
 * Formato de hyperframes: raíz con `data-composition-id`, cada capa con `data-start`/`data-duration`/`data-track-index`,
 * y `data-no-timeline` (no hay animación con guion: las capas aparecen y desaparecen en sus segundos).
 */
import type { FontEntry } from './fonts'
import { tamanoDeTitular, type DisenoDeAnuncio, type TextoDeAnuncio } from './anuncio'
import { caraDeFuentes, color, escaparHtml, familia, imagenEmbebida, limpio } from './anuncio-html'
import { cuantasPiezas, htmlEnPiezas, idDePieza, piezasConCifra, type ModoDePiezas } from './texto-en-piezas'
import { fondoIlustradoValido, lienzoDelFondo, scriptDelFondo, type FondoIlustrado } from './fondo-ilustrado'
import { animacionesValidas, scriptDeLaLinea, type AnimacionDeCapa } from './linea-de-animacion'
import { efectosEncimaValidos, htmlDeLosEfectos, type EfectoEncima } from './efectos-encima'

/** el texto de un plano, en sus segundos del video unido */
export interface TextoDelPlano { desde: number; hasta: number; texto: string }
/** el cierre con la marca: el mismo bloque del anuncio fijo (etiqueta · titular · bajada · botón) + logo o firma */
export interface CierreDelVideo extends TextoDeAnuncio { desde: number }
export interface PedidoDeVideoCompuesto {
  ancho: number
  alto: number
  segundos: number
  /** el video unido, por su nombre en la carpeta del render (el servicio lo baja con ese nombre) · '' = sin video: solo con `fondo_ilustrado` (parte 3) */
  video: string
  logo: string | null
  firma: string | null
  diseno: DisenoDeAnuncio
  textos: TextoDelPlano[]
  /** null = sin cierre */
  cierre: CierreDelVideo | null
  /** el video trae sonido (música o ambiente): se conserva; false = se declara mudo. Por omisión, con sonido */
  con_audio?: boolean
  /** Sprint 3 · T5 (CC4) · los subtítulos palabra por palabra (grupos de `agruparPalabras`); sin ellos, el video sale como siempre */
  subtitulos?: GrupoDeSubtitulo[]
  /** 10-dic · la familia de los subtítulos (`familiaDeSubtitulos`: la del titular si es legible, si no una sans gruesa) · sin ella, la del titular */
  fuente_subtitulos?: string
  /**
   * 31-dic · S4-03 (g) · formato «explicador» (Emilio 22-dic: «palabra actual resaltada»; Lenovo 31-dic 00:12Z (b)) · «en caja»: la palabra que suena va en una caja
   * del color de acento (letra en contraste), las ya dichas quedan blancas y las que todavía no suenan, apagadas. Sin él, el subtítulo de siempre
   */
  estilo_de_subtitulo?: 'en_caja'
  /**
   * 1-dic · «súmale todo» parte 1 (CC4) · la línea de animación: cambios por capa (`camara` = el video, `texto-N`, `sub-N`, `cierre`).
   * Sin ellas (o si ninguna cuadra), la composición sale idéntica a la de siempre.
   */
  animaciones?: AnimacionDeCapa[]
  /**
   * 1-dic · «súmale todo» parte 3 (CC4 · opción A de LENOVO: solo el motor) · el fondo ilustrado de una pieza SIN video (`video: ''`).
   * Con video se ignora. Nada de la oficina lo pide todavía (espera la firma de Emilio).
   */
  fondo_ilustrado?: FondoIlustrado
  /**
   * 1-dic · «súmale todo» parte 4 (CC4 · solo el motor) · el fondo PINTADO aparte por el servicio (`pintura.png`, ver services/render-html/src/pintura.ts)
   * para una pieza SIN video. `color` = el color de fondo de la marca (el mismo que la reserva del servicio). Una pieza lleva un solo fondo.
   */
  fondo_pintado?: { color: string }
  /**
   * 21-dic · M4 (1) (CC4) · los efectos con nombre que van ENCIMA del video (`efectos-encima.ts`). Solo los pide la composición con el
   * interruptor `limites.video.efectos_encima`; sin ellos (o si ninguno cuadra), la composición sale idéntica a la de siempre.
   */
  efectos_encima?: EfectoEncima[]
}

/** Sprint 3 · T5 · una palabra dicha, con sus segundos en el video unido */
export interface PalabraConTiempo { texto: string; desde: number; hasta: number }
/** Sprint 3 · T5 · un subtítulo: un grupo corto de palabras que se muestra entero, con la palabra que suena resaltada */
export interface GrupoDeSubtitulo {
  desde: number
  hasta: number
  palabras: PalabraConTiempo[]
  /** 13-dic · Sprint 4 (CC4) · en vertical, a qué altura va este grupo para no tapar una cara (sin ella, al centro: CENTRO_DE_SUBTITULO_VERTICAL) */
  zona?: ZonaDeSubtitulo
}
export type ZonaDeSubtitulo = 'arriba' | 'centro' | 'abajo'
/** 13-dic · el centro del bloque cuando un grupo se corre para no tapar una cara (fracción del alto, en vertical) · «centro» es CENTRO_DE_SUBTITULO_VERTICAL */
export const ALTURA_DE_SUBTITULO_POR_ZONA: Record<Exclude<ZonaDeSubtitulo, 'centro'>, number> = { arriba: 0.2, abajo: 0.76 }

/** parte 4 · el nombre fijo con que el servicio deja la pintura, y el color de fondo que se acepta */
export const ARCHIVO_DE_LA_PINTURA = 'pintura.png'
const COLOR_DE_PINTURA = /^#[0-9a-f]{6}$/i
/** el nombre del video: simple, sin rutas (igual que acepta el servicio) */
export const NOMBRE_DE_VIDEO = /^[a-z0-9][a-z0-9_-]{0,79}\.(mp4|mov|webm)$/i
/** segundos del cierre si el autor no dice desde cuándo */
export const SEGUNDOS_DE_CIERRE = 2.5
/** un texto que queda más corto que esto (al recortarlo contra el cierre o el final) no se muestra: no alcanza a leerse */
export const SEGUNDOS_MINIMOS_DE_TEXTO = 0.5

const s = (n: number): string => String(Math.round(n * 1000) / 1000)

export type CapaDeTexto = { desde: number; hasta: number; texto: string }

/** M4a · 29-nov · limpia línea por línea y conserva los saltos (el texto de un plano o la bajada del cierre pueden traer varias líneas) */
export const conLineas = (s: string | null | undefined): string => String(s ?? '').split(/\n+/).map((l) => limpio(l)).filter(Boolean).join('\n')
/** el texto escapado, con sus saltos como <br> (nunca se interpreta) */
const htmlConLineas = (s: string): string => s.split('\n').map(escaparHtml).join('<br>')
/** la línea más larga (la que manda el tamaño de la letra) */
const lineaMasLarga = (s: string): string => s.split('\n').reduce((a, b) => (b.length > a.length ? b : a), '')

/**
 * las capas de texto que se dibujan: limpias, dentro del video, recortadas para no pisar el cierre, en orden y sin solaparse
 * (si dos planos se pisan, el siguiente empieza donde termina el anterior). Lo que queda muy corto se descarta.
 */
export function capasDeTexto(p: Pick<PedidoDeVideoCompuesto, 'segundos' | 'textos' | 'cierre'>): CapaDeTexto[] {
  const fin = p.cierre ? Math.min(p.segundos, Math.max(0, p.cierre.desde)) : p.segundos
  const capas: CapaDeTexto[] = []
  const ordenados = [...p.textos].filter((t) => Number.isFinite(t.desde) && Number.isFinite(t.hasta)).sort((a, b) => a.desde - b.desde)
  let ultimo = 0
  for (const t of ordenados) {
    // M4a · 29-nov · el texto puede traer varias líneas (saltos de línea): cada una se limpia por su lado y se conservan
    const texto = conLineas(t.texto)
    if (!texto) continue
    const desde = Math.max(0, t.desde, ultimo)
    const hasta = Math.min(fin, t.hasta)
    if (hasta - desde < SEGUNDOS_MINIMOS_DE_TEXTO) continue
    capas.push({ desde, hasta, texto })
    ultimo = hasta
  }
  return capas
}

/** Sprint 3 · T5 · un tramo del subtítulo: el grupo entero con UNA palabra resaltada (la que suena), en sus segundos */
export interface TramoDeSubtitulo { desde: number; hasta: number; grupo: number; palabras: string[]; resaltada: number; zona?: Exclude<ZonaDeSubtitulo, 'centro'> }

/** 10-dic · el tamaño de la letra de los subtítulos: el del hito del reel 2 (74 px a 1080 de ancho), proporcional al lado corto */
export const PROPORCION_DE_SUBTITULO = 74 / 1080
/** 10-dic · en vertical, dónde va el CENTRO del bloque de subtítulos: el del hito del reel 2 (y = 878 de 1920, ≈ 46 % desde arriba) */
export const CENTRO_DE_SUBTITULO_VERTICAL = 878 / 1920
/** el borde de cada lado (9 px con letra de 74, como el hito); el trazo CSS es el doble porque la mitad queda bajo la letra */
export const BORDE_DE_SUBTITULO = 9 / 74

/** luminancia relativa (WCAG) de un #hex de 3 o 6 cifras · null si no es un color */
export function luminancia(c: string): number | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)
  if (!m) return null
  const h = m[1].length === 3 ? m[1].replace(/./g, (x) => x + x) : m[1]
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.substring(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return Math.round((0.2126 * r + 0.7152 * g + 0.0722 * b) * 10000) / 10000
}

/**
 * 10-dic · los colores de los subtítulos, de la marca:
 *  · ACENTO (la palabra que suena): el primer color de la marca que se ve sobre el borde oscuro y no se confunde con el blanco de las demás
 *    (luminancia entre 0,2 y 0,85), en este orden: botón, etiqueta, franja (fondo y luego texto). Si ninguno sirve, blanco.
 *  · BORDE: el color más oscuro de la marca si es casi negro (luminancia ≤ 0,05); si no, casi negro.
 */
/** 31-dic · S4-03 (g) · cuánto se borran las palabras que todavía no suenan, en «en caja» (fracción del tamaño de la letra; DATO: lo afina Emilio con el boceto) */
export const BORROSO_DE_LAS_QUE_FALTAN = 0.03
/** la letra sobre la caja: oscura si el acento es claro, blanca si es oscuro */
export const letraSobreLaCaja = (acento: string): string => ((luminancia(acento) ?? 0) > 0.5 ? '#111111' : '#ffffff')

export function coloresDeSubtitulo(d: DisenoDeAnuncio): { acento: string; borde: string } {
  const candidatos = [d.boton.fondo, d.etiqueta.fondo, d.franja.fondo, d.boton.texto, d.etiqueta.texto, d.franja.texto]
  const conLuz = candidatos.map((c) => ({ c, l: luminancia(c) })).filter((x): x is { c: string; l: number } => x.l !== null)
  const acento = conLuz.find((x) => x.l >= 0.2 && x.l <= 0.85)?.c ?? '#ffffff'
  const oscuro = [...conLuz].sort((a, b) => a.l - b.l)[0]
  return { acento, borde: oscuro && oscuro.l <= 0.05 ? oscuro.c : '#111111' }
}
/** un tramo más corto que esto no se dibuja (no llega a un cuadro a 24 fps) */
export const SEGUNDOS_MINIMOS_DE_TRAMO = 0.04

/**
 * los tramos de los subtítulos: cada grupo se parte en un tramo por palabra (del inicio de esa palabra al de la siguiente; el primero desde que abre el
 * grupo y el último hasta que cierra), dentro del video y ANTES del cierre (el cierre con la marca no lleva subtítulos encima). Un grupo nunca pisa al
 * anterior. Sin capas con guion: cada tramo aparece y desaparece en sus segundos, como los textos de los planos.
 */
export function tramosDeSubtitulos(p: Pick<PedidoDeVideoCompuesto, 'segundos' | 'subtitulos' | 'cierre'>): TramoDeSubtitulo[] {
  const c = p.cierre && Number.isFinite(p.cierre.desde) ? Math.max(0, p.cierre.desde) : p.segundos
  const fin = Math.min(p.segundos, c)
  const tramos: TramoDeSubtitulo[] = []
  let ultimo = 0
  ;(p.subtitulos ?? []).forEach((g, gi) => {
    const ps = (g.palabras ?? []).map((w) => ({ ...w, texto: limpio(w.texto) })).filter((w) => w.texto && Number.isFinite(w.desde))
    if (!ps.length || !Number.isFinite(g.desde) || !Number.isFinite(g.hasta)) return
    const abre = Math.max(0, g.desde, ultimo)
    const cierra = Math.min(fin, g.hasta)
    if (cierra - abre < SEGUNDOS_MINIMOS_DE_TRAMO) return
    const textos = ps.map((w) => w.texto)
    ps.forEach((w, i) => {
      const desde = Math.max(abre, i === 0 ? abre : w.desde)
      const hasta = Math.min(cierra, i === ps.length - 1 ? cierra : ps[i + 1].desde)
      if (hasta - desde < SEGUNDOS_MINIMOS_DE_TRAMO) return
      tramos.push(g.zona === 'arriba' || g.zona === 'abajo' ? { desde, hasta, grupo: gi, palabras: textos, resaltada: i, zona: g.zona } : { desde, hasta, grupo: gi, palabras: textos, resaltada: i })
    })
    ultimo = cierra
  })
  return tramos
}

/** el cierre efectivo: desde cuándo, recortado al video; sin ningún texto ni marca que mostrar, no hay cierre */
export function cierreEfectivo(p: Pick<PedidoDeVideoCompuesto, 'segundos' | 'cierre' | 'logo' | 'firma'>): (CierreDelVideo & { hasta: number }) | null {
  if (!p.cierre) return null
  const c = p.cierre
  const hayTexto = [c.etiqueta, c.titular, c.bajada, c.boton].some((x) => limpio(x))
  if (!hayTexto && !imagenEmbebida(p.logo) && !limpio(p.firma)) return null
  const desde = Number.isFinite(c.desde) ? Math.min(Math.max(0, c.desde), p.segundos) : Math.max(0, p.segundos - SEGUNDOS_DE_CIERRE)
  if (p.segundos - desde < SEGUNDOS_MINIMOS_DE_TEXTO) return null
  return { ...c, desde, hasta: p.segundos }
}

/** el documento de la composición (puro: mismo pedido + mismas fuentes ⇒ mismo documento) */
export function htmlDeVideo(p: PedidoDeVideoCompuesto, fonts: FontEntry[]): string {
  // «súmale todo» parte 3 · una pieza SIN video con un fondo ilustrado válido; con video, el fondo se ignora
  const fondo = p.video === '' ? fondoIlustradoValido(p.fondo_ilustrado) : null
  // parte 4 · el fondo pintado aparte (el documento cita el archivo que deja el servicio)
  const pintado = p.video === '' && typeof p.fondo_pintado?.color === 'string' && COLOR_DE_PINTURA.test(p.fondo_pintado.color) ? p.fondo_pintado.color : null
  if (fondo && pintado) throw new Error('una pieza lleva un solo fondo: ilustrado o pintado, no los dos')
  if (!fondo && !pintado) {
    if (!NOMBRE_DE_VIDEO.test(p.video)) throw new Error(`nombre de video no válido: «${p.video.slice(0, 90)}»`)
  }
  if (!(p.segundos > 0)) throw new Error('el video no tiene duración')
  const { ancho: W, alto: H, diseno: d } = p
  const m = Math.round(W * 0.065)
  const util = W - 2 * m
  // zona segura de las redes verticales: arriba la cabecera de la app, abajo los botones y el pie (≈ 20 % del alto)
  const abajo = Math.round(H * 0.2)
  const fCuerpo = familia(d.tipografia.cuerpo)
  const fTitular = familia(d.tipografia.titular)
  const centro = d.variante === 'abajo_centro'
  const alinear = centro ? 'center' : 'left'
  const capas = capasDeTexto(p)
  const c = cierreEfectivo(p)
  const logo = imagenEmbebida(p.logo)
  const firma = limpio(p.firma)
  // legibilidad (shotcraft): el texto de un plano mide al menos el 5 % del alto del video
  const tamTexto = (t: string) => Math.max(Math.round(H * 0.05), tamanoDeTitular(t, util))
  // Sprint 3 · T5 · subtítulos: en horizontal, bajo el texto del plano (≈ 8 % del alto desde abajo).
  // 10-dic (firma de Emilio, Lenovo 18:32Z) · en vertical, CENTRADOS como el hito del reel 2 (CENTRO_DE_SUBTITULO_VERTICAL), con una
  // o dos líneas. Se centra con `translate` y no con `transform`: la línea de animación escribe `transform` en las capas `sub-N` y
  // los dos se suman sin pisarse.
  // los subtítulos terminan donde empieza el cierre EFECTIVO (un cierre vacío no corta nada)
  const tramos = tramosDeSubtitulos({ segundos: p.segundos, subtitulos: p.subtitulos, cierre: c })
  const vertical = H > W
  const abajoSub = Math.round(H * 0.08)
  const centroSub = Math.round(H * CENTRO_DE_SUBTITULO_VERTICAL)
  const lugarSub = vertical ? `top:${centroSub}px;translate:0 -50%` : `bottom:${abajoSub}px`
  // 10-dic · legibles como el hito del reel 2: letra gruesa de tamaño FIJO (74 px a 1080 de ancho, proporcional), con borde oscuro;
  // un bloque que no entra en una línea pasa a dos, nunca se achica
  const tamSub = Math.round(Math.min(W, H) * PROPORCION_DE_SUBTITULO)
  const bordeSub = Math.max(2, Math.round(tamSub * BORDE_DE_SUBTITULO))
  const cs = coloresDeSubtitulo(d)
  const fSub = familia(p.fuente_subtitulos || d.tipografia.titular)

  const css = `
${caraDeFuentes(fonts)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#000000}
body{font-family:'${fCuerpo}',sans-serif;-webkit-font-smoothing:antialiased}
#raiz{position:relative;width:${W}px;height:${H}px;overflow:hidden}
.base{position:absolute;top:0;left:0;width:${W}px;height:${H}px;object-fit:cover}
.texto{position:absolute;left:${m}px;width:${util}px;bottom:${abajo}px;font-family:'${fTitular}',sans-serif;font-weight:700;line-height:1.08;color:#ffffff;text-align:${alinear};text-shadow:0 2px 14px rgba(0,0,0,0.7);overflow-wrap:anywhere}
.cierre{position:absolute;top:0;left:0;width:${W}px;height:${H}px}
.velo{position:absolute;left:0;bottom:0;width:${W}px;height:${Math.round(H * 0.65)}px;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,0.78) 100%)}
.bloque{position:absolute;left:${m}px;width:${util}px;bottom:${abajo}px;display:flex;flex-direction:column;align-items:${centro ? 'center' : 'flex-start'}}
.logo{width:${Math.round(W * 0.24)}px;height:${Math.round(W * 0.24)}px;object-fit:contain;margin-bottom:${Math.round(W * 0.04)}px}
.firma{font-family:'${fTitular}',sans-serif;font-size:${Math.round(W * 0.05)}px;font-weight:700;color:#ffffff;text-shadow:0 2px 10px rgba(0,0,0,0.6);margin-bottom:${Math.round(W * 0.03)}px}
.etiqueta{padding:${Math.round(W * 0.01)}px ${Math.round(W * 0.025)}px;border-radius:999px;background:${color(d.etiqueta.fondo, '#111111')};color:${color(d.etiqueta.texto, '#ffffff')};font-size:${Math.round(W * 0.03)}px;font-weight:700;letter-spacing:2px;text-transform:uppercase;margin-bottom:${Math.round(W * 0.02)}px}
.titular{font-family:'${fTitular}',sans-serif;font-weight:700;line-height:1.05;color:#ffffff;text-align:${alinear};text-shadow:0 2px 12px rgba(0,0,0,0.55);margin-bottom:${Math.round(W * 0.018)}px;overflow-wrap:anywhere}
.bajada{font-size:${Math.round(util * 0.042)}px;line-height:1.3;color:#ffffff;text-align:${alinear};text-shadow:0 2px 12px rgba(0,0,0,0.55);margin-bottom:${Math.round(W * 0.03)}px}${tramos.length ? `
.sub{position:absolute;left:${m}px;width:${util}px;${lugarSub};text-align:center;font-family:'${fSub}',sans-serif;font-weight:700;font-size:${tamSub}px;line-height:1.15;color:#ffffff;-webkit-text-stroke:${2 * bordeSub}px ${cs.borde};paint-order:stroke fill;text-shadow:0 2px 10px rgba(0,0,0,0.45);overflow:visible;overflow-wrap:normal}
.sub .ya{color:${cs.acento}}${p.estilo_de_subtitulo === 'en_caja' ? `
.sub.caja .p{display:inline-block;padding:0 ${Math.round(tamSub * 0.12)}px;border-radius:${Math.round(tamSub * 0.12)}px}
.sub.caja .ya{background:${cs.acento};color:${letraSobreLaCaja(cs.acento)};-webkit-text-stroke:0}
.sub.caja .falta{color:rgba(255,255,255,0.55);background:rgba(120,120,120,0.35);-webkit-text-stroke:0;filter:blur(${Math.max(1, Math.round(tamSub * BORROSO_DE_LAS_QUE_FALTAN))}px)}` : ''}` : ''}
.boton{padding:${Math.round(W * 0.018)}px ${Math.round(W * 0.04)}px;border-radius:999px;background:${color(d.boton.fondo, '#111111')};color:${color(d.boton.texto, '#ffffff')};font-size:${Math.round(W * 0.036)}px;font-weight:700}`

  const capa = (id: string, clase: string, desde: number, hasta: number, pista: number, dentro: string, estilo = '') =>
    `<div id="${id}" class="clip ${clase}" data-start="${s(desde)}" data-duration="${s(hasta - desde)}" data-track-index="${pista}"${estilo ? ` style="${estilo}"` : ''}>${dentro}</div>`
  // 13-dic · un grupo que se corre para no tapar una cara (solo en vertical): su centro a otra altura; el `translate` de `.sub` lo sigue centrando
  const lugarDelGrupo = (t: TramoDeSubtitulo): string => (vertical && t.zona ? `top:${Math.round(H * ALTURA_DE_SUBTITULO_POR_ZONA[t.zona])}px` : '')
  // 31-dic · S4-03 (g) · «en caja»: además de la que suena (`ya`), las que todavía no suenan llevan `falta` (las ya dichas, como siempre)
  const enCaja = p.estilo_de_subtitulo === 'en_caja'
  const subs = tramos.map((t, i) => capa(`sub-${i + 1}`, enCaja ? 'sub caja' : 'sub', t.desde, t.hasta, 3,
    t.palabras.map((w, k) => `<span class="p${k === t.resaltada ? ' ya' : enCaja && k > t.resaltada ? ' falta' : ''}">${escaparHtml(w)}</span>`).join(' '), lugarDelGrupo(t))).join('')
  let cierre = ''
  if (c) {
    const titular = limpio(c.titular)
    const piezas = [
      logo ? `<img class="logo" src="${logo}" alt="">` : firma ? `<div class="firma">${escaparHtml(firma)}</div>` : '',
      limpio(c.etiqueta) ? `<div class="etiqueta">${escaparHtml(limpio(c.etiqueta))}</div>` : '',
      titular ? `<div class="titular" style="font-size:${tamanoDeTitular(titular, util)}px">${escaparHtml(titular)}</div>` : '',
      conLineas(c.bajada) ? `<div class="bajada">${htmlConLineas(conLineas(c.bajada))}</div>` : '',
      limpio(c.boton) ? `<div class="boton">${escaparHtml(limpio(c.boton))}</div>` : '',
    ].join('')
    cierre = capa('cierre', 'cierre', c.desde, c.hasta, 2, `<div class="velo"></div><div class="bloque">${piezas}</div>`)
  }
  // «súmale todo» parte 1 · la línea de animación: solo si alguna animación cuadra con una capa que existe
  // 2b · un texto se parte en piezas (letras o palabras) solo si alguna animación válida mueve una de sus piezas; las letras ganan a las palabras
  const pedidas = (Array.isArray(p.animaciones) ? p.animaciones : []).map((a) => (a && typeof a === 'object' && typeof (a as { capa?: unknown }).capa === 'string' ? (a as { capa: string }).capa : ''))
  const modoPedido = (id: string): ModoDePiezas | null => (pedidas.some((x) => x.startsWith(`${id}-l-`)) ? 'letras' : pedidas.some((x) => x.startsWith(`${id}-p-`)) ? 'palabras' : null)
  const candidatos = capas.map((t, i) => modoPedido(`texto-${i + 1}`))
  const piezas = capas.flatMap((t, i) => { const m = candidatos[i]; return m ? Array.from({ length: cuantasPiezas(t.texto, m) }, (_, k) => idDePieza(`texto-${i + 1}`, m, k + 1)) : [] })
  const conCifra = new Set(capas.flatMap((t, i) => (candidatos[i] === 'palabras' ? piezasConCifra(`texto-${i + 1}`, t.texto) : [])))
  const ids = new Set(['camara', ...capas.map((_, i) => `texto-${i + 1}`), ...tramos.map((_, i) => `sub-${i + 1}`), ...(c ? ['cierre'] : []), ...piezas])
  // la cifra solo la escribe una palabra con cifra (el contador): en cualquier otra capa no cuadra
  const sinCifraAjena = Array.isArray(p.animaciones) ? p.animaciones.filter((a) => !(a && typeof a === 'object' && (a as { propiedad?: unknown }).propiedad === 'cifra' && !conCifra.has(String((a as { capa?: unknown }).capa)))) : p.animaciones
  const animaciones = animacionesValidas(sinCifraAjena, ids, p.segundos)
  const modos = capas.map((_, i) => { const m = candidatos[i]; return m && animaciones.some((a) => a.capa.startsWith(`texto-${i + 1}-${m === 'letras' ? 'l' : 'p'}-`)) ? m : null })
  const textos = capas.map((t, i) => { const m = modos[i]; return capa(`texto-${i + 1}`, 'texto', t.desde, t.hasta, 1, m ? htmlEnPiezas(`texto-${i + 1}`, t.texto, m) : htmlConLineas(t.texto), `font-size:${tamTexto(lineaMasLarga(t.texto))}px`) }).join('')
  const cssPiezas = modos.some(Boolean) ? '.pz{display:inline-block}.grupo{display:inline-block;white-space:nowrap}' : ''
  const video = fondo ? lienzoDelFondo(W, H) : pintado ? `<img id="fondo" class="base" src="${ARCHIVO_DE_LA_PINTURA}" alt="" style="background:${pintado}">` : `<video id="base" class="clip base" src="${p.video}" data-start="0" data-duration="${s(p.segundos)}" data-track-index="0"${p.con_audio === false ? ' muted' : ' data-has-audio="true"'} playsinline></video>`
  // la cámara mueve un marco con el video adentro (el render cambia el <video> por sus cuadros como <img> hermana: el marco mueve a las dos)
  const base = animaciones.some((a) => a.capa === 'camara') ? `<div id="camara" class="base">${video}</div>` : video
  // M4 (1) · los efectos encima: las mitades del corte van justo sobre el video; lo demás, sobre los textos y bajo subtítulos y cierre.
  // Su reloj va antes de la línea (la línea lo llama en cada seek): con efectos, la línea va siempre
  const efectos = efectosEncimaValidos(p.efectos_encima, p.segundos, !fondo && !pintado)
  const ef = efectos.length ? htmlDeLosEfectos(efectos, { ancho: W, alto: H, segundos: p.segundos, video: p.video, titular: fTitular, cuerpo: familia(d.tipografia.cuerpo), color: color(d.boton.fondo, '#111111') }) : null
  // el fondo pinta en cada seek de la línea: con fondo, la línea va siempre (aunque no haya animaciones)
  const linea = animaciones.length || fondo || ef ? `${fondo ? scriptDelFondo(fondo, W, H) : ''}${ef ? ef.script : ''}${scriptDeLaLinea(animaciones, p.segundos, W, H)}` : ''
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>${css}${cssPiezas}${ef ? ef.css : ''}</style></head><body><div id="raiz" data-composition-id="main" data-start="0" data-duration="${s(p.segundos)}" data-width="${W}" data-height="${H}"${linea ? '' : ' data-no-timeline'}>${base}${ef ? ef.bajo : ''}${textos}${ef ? ef.encima : ''}${subs}${cierre}</div>${linea}</body></html>`
}
