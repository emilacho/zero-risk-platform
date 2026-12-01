/**
 * PARÁMETROS APROBADOS DEL BRAZO DE VIDEO (Emilio, 31-oct 11:55Z, «aprobado todo» · adenda 1 del encargo):
 * Seedance 2.5 · 8–15 s para reel/tiktok/short (17-nov · T1: la duración ya no es fija aquí; ver FICHAS_POR_OMISION) · 1080p (adenda 4: por omisión 720p hasta medir el descuento real) · audio generado · fotos propias del cliente como referencia
 * siempre que existan · tope US$ 5 por video · cantidad = la que pida el calendario.
 * 17-nov · DECISIÓN de Emilio («un sistema agnóstico tiene que tener la libertad de trabajar como tal»): SIN reglas fijas de voz, diálogo, locución, rostros ni personajes
 * generados — los decide la mesa de creativos por pieza. Solo queda lo que es ley o términos del proveedor: la cara o la voz de una persona real identificable solo con su
 * permiso registrado, y nada de marcas de terceros.
 * Son DATOS (se cambian aquí o por el pedido, dentro de lo permitido): el código solo impide salirse de lo aprobado y de lo que la API admite.
 */

import { PROPORCION_POR_FORMATO } from '../cadena/proporciones'

export const MODELO_APROBADO = 'bytedance/seedance-2.5'

/**
 * 17-nov · Sprint 3 · T1 «abrir el pedido» (GO Lenovo, Emilio firmó 11:54): los modelos y sus límites son DATO, una FICHA por modelo.
 * Antes: dos modelos fijos en el código, 8–15 s por video y 9 fotos para todos. Ahora cada modelo trae sus límites (los del proveedor)
 * y la configuración del brazo (`cadena_config.brazo_de_video.modelos`) puede corregir una ficha o sumar un modelo sin tocar el código.
 * La duración de UNA pieza (cuánto dura este reel) no vive aquí: es dato de la plantilla y del brief, dentro de lo que admite el modelo.
 */
export interface FichaDeModelo {
  /** duración de un clip que admite el proveedor (segundos enteros) */
  segundos_min: number
  segundos_max: number
  /** cuántas imágenes de referencia admite un pedido */
  referencias_max: number
  /** si genera el audio junto al clip (`generate_audio`) */
  audio: boolean
  /** precio de lista por segundo, si se conoce («desde»); la cifra que se cobra la da siempre la cotización del proveedor */
  precio_usd_s: number | null
  /** de dónde salen estos límites (doc leída y fecha) */
  fuente: string
  /** 01-dic · M16 · cuántos VIDEOS de referencia admite un plano (`video_urls` de `reference-to-video`) y cuántos segundos suman como mucho · sin dato = el modelo no admite videos */
  videos_max?: number
  videos_segundos_max?: number
}
export const FICHAS_POR_OMISION: Readonly<Record<string, FichaDeModelo>> = {
  'bytedance/seedance-2.5': { segundos_min: 4, segundos_max: 30, referencias_max: 30, audio: true, precio_usd_s: 0.118, fuente: 'docs.higgsfield.ai/docs/models/seedance-2-5/{text,image,reference}-to-video.md, leídas el 17-nov (4–30 s en las tres rutas, hasta 30 imágenes); precio «desde» de la investigación de CC5 del 17-nov; videos de referencia (1–10, hasta 30 s en total) de reference-to-video.md, leída por CC3 el 29-nov (M16)', videos_max: 10, videos_segundos_max: 30 },
  'bytedance/seedance-2.0': { segundos_min: 4, segundos_max: 15, referencias_max: 9, audio: true, precio_usd_s: null, fuente: 'la página del proveedor no está (404 el 17-nov): se conservan los límites que ya usaba el código (hasta 15 s, 9 imágenes)' },
}
export interface CatalogoDeModelos { fichas: Readonly<Record<string, FichaDeModelo>>; por_omision: string }
export const CATALOGO_POR_OMISION: CatalogoDeModelos = { fichas: FICHAS_POR_OMISION, por_omision: MODELO_APROBADO }
/** la ficha del modelo por omisión del catálogo (la que usa quien no elige modelo) */
export const fichaPorOmision = (c: CatalogoDeModelos = CATALOGO_POR_OMISION): FichaDeModelo => c.fichas[c.por_omision] ?? FICHAS_POR_OMISION[MODELO_APROBADO]

const entero = (x: unknown): number | null => typeof x === 'number' && Number.isInteger(x) && x > 0 ? x : null
/** una ficha leída de la configuración, sobre la de por omisión del mismo modelo (si existe) · inválida ⇒ null (nunca lanza) · pura */
export function fichaDeModelo(valor: unknown, base?: FichaDeModelo): FichaDeModelo | null {
  const v = valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null
  if (!v) return null
  const smin = entero(v.segundos_min) ?? base?.segundos_min ?? null
  const smax = entero(v.segundos_max) ?? base?.segundos_max ?? null
  const refs = typeof v.referencias_max === 'number' && Number.isInteger(v.referencias_max) && v.referencias_max >= 0 ? v.referencias_max : base?.referencias_max ?? null
  if (smin === null || smax === null || refs === null || smax < smin) return null
  return {
    segundos_min: smin, segundos_max: smax, referencias_max: refs,
    audio: typeof v.audio === 'boolean' ? v.audio : base?.audio ?? false,
    precio_usd_s: typeof v.precio_usd_s === 'number' && Number.isFinite(v.precio_usd_s) && v.precio_usd_s > 0 ? v.precio_usd_s : base?.precio_usd_s ?? null,
    fuente: typeof v.fuente === 'string' && v.fuente.trim() ? v.fuente.trim() : base?.fuente ?? 'configuración del brazo',
    ...videosDeLaFicha(v, base),
  }
}
/** M16 · los topes de videos de referencia: los de la configuración si son enteros válidos, si no los de la ficha base; si falta alguno, el modelo no admite videos */
function videosDeLaFicha(v: Record<string, unknown>, base?: FichaDeModelo): Pick<FichaDeModelo, 'videos_max' | 'videos_segundos_max'> {
  const max = entero(v.videos_max) ?? base?.videos_max ?? null
  const seg = entero(v.videos_segundos_max) ?? base?.videos_segundos_max ?? null
  return max !== null && seg !== null ? { videos_max: max, videos_segundos_max: seg } : {}
}
/**
 * el catálogo con lo que traiga la configuración: `modelos` = { id: ficha } (corrige la ficha de por omisión o suma un modelo con sus límites completos;
 * `null` lo quita) y `modelo_por_omision`. Lo inválido se ignora y queda lo de por omisión; nunca queda vacío · pura.
 */
export function catalogoDeModelos(valor: unknown): CatalogoDeModelos {
  const v = valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : {}
  const m = v.modelos && typeof v.modelos === 'object' && !Array.isArray(v.modelos) ? (v.modelos as Record<string, unknown>) : {}
  const fichas: Record<string, FichaDeModelo> = { ...FICHAS_POR_OMISION }
  for (const [id, f] of Object.entries(m)) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(id)) continue
    if (f === null) { delete fichas[id]; continue }
    const ficha = fichaDeModelo(f, FICHAS_POR_OMISION[id])
    if (ficha) fichas[id] = ficha
  }
  if (!Object.keys(fichas).length) return CATALOGO_POR_OMISION
  const pedido = typeof v.modelo_por_omision === 'string' ? v.modelo_por_omision : ''
  const por_omision = fichas[pedido] ? pedido : fichas[MODELO_APROBADO] ? MODELO_APROBADO : Object.keys(fichas)[0]
  return { fichas, por_omision }
}
/** adenda 4 (Emilio, 31-oct 12:30Z, opción B): la prueba va a 720p y queda como valor por omisión; 1080p sigue admitida para después, cuando se mida el descuento real */
export const RESOLUCION_APROBADA = '720p'
export const RESOLUCIONES_PERMITIDAS: ReadonlySet<string> = new Set(['480p', '720p', '1080p'])
/** el tope por video POR OMISIÓN (lo aprobado por Emilio el 31-oct); el vigente sale de la configuración (`configDelBrazo`) */
// 18-nov · Emilio: topes = 3 × lo medido (GO Lenovo 16:17Z): el video real más caro costó 7,82 (Higgsfield, 1080p) → 23,47. Solo vale sin la clave `brazo_de_video` (la viva trae 60)
export const TOPE_POR_VIDEO_USD = 23.47

/**
 * 11-nov · GO Lenovo 03:55Z · regla #18 del barrido: el descuento y el tope del proveedor NO viven en el código (el descuento del 31-oct quedó escrito con su fecha y venció el 7-nov).
 * Son CONFIGURACIÓN: `cadena_config` clave `brazo_de_video` = `{ tope_por_video_usd?, descuento?: { pct, hasta, modelos } }`. La pone quien decide (Lenovo/Emilio), no este código.
 * Sin la clave, ilegible o con valores raros: el tope aprobado (US$ 5) y SIN descuento (del lado seguro: se reserva la lista, que es lo que más cuesta).
 */
export const CLAVE_DE_CONFIG_DEL_BRAZO = 'brazo_de_video'
export interface DescuentoDelProveedor { pct: number; hasta: string; modelos: readonly string[] }
export interface ConfigDelBrazo { tope_por_video_usd: number; descuento: DescuentoDelProveedor | null; /** 17-nov · T7a · tope por SEGUNDO de cada llamada (opcional, dato): una llamada no pasa de `tope_por_segundo_usd × sus segundos` */ tope_por_segundo_usd?: number; /** 17-nov · T1: los modelos y sus fichas */ catalogo: CatalogoDeModelos }
export const CONFIG_DEL_BRAZO_POR_OMISION: ConfigDelBrazo = { tope_por_video_usd: TOPE_POR_VIDEO_USD, descuento: null, catalogo: CATALOGO_POR_OMISION }

/** normaliza el valor guardado · cada parte inválida vuelve a su valor por omisión (nunca lanza) · pura */
export function configDelBrazo(valor: unknown): ConfigDelBrazo {
  const v = valor && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : {}
  const tope = typeof v.tope_por_video_usd === 'number' && Number.isFinite(v.tope_por_video_usd) && v.tope_por_video_usd > 0 ? v.tope_por_video_usd : TOPE_POR_VIDEO_USD
  const d = v.descuento && typeof v.descuento === 'object' && !Array.isArray(v.descuento) ? (v.descuento as Record<string, unknown>) : null
  const descuento = d && typeof d.pct === 'number' && d.pct > 0 && d.pct < 1 && typeof d.hasta === 'string' && Number.isFinite(Date.parse(d.hasta)) && Array.isArray(d.modelos)
    ? { pct: d.pct, hasta: d.hasta, modelos: d.modelos.map(String) }
    : null
  const porSegundo = typeof v.tope_por_segundo_usd === 'number' && Number.isFinite(v.tope_por_segundo_usd) && v.tope_por_segundo_usd > 0 ? v.tope_por_segundo_usd : null
  return { tope_por_video_usd: tope, descuento, ...(porSegundo !== null ? { tope_por_segundo_usd: porSegundo } : {}), catalogo: catalogoDeModelos(v) }
}

/** 17-nov · T7a · el tope de UNA llamada al brazo: la cifra por segundo × los segundos de ESA llamada (en plano por plano, cada plano es una llamada:
 *  un plano de 4 s no puede gastar lo de uno de 15). Lo que mande el llamador solo puede bajarlo · pura
 *  19-nov · G5 (GO Lenovo 03:26Z: «el brazo también tiene que salir del triple de lo medido por segundo»): con cifra por segundo, el tope por video NO corta,
 *  crece con la llamada; sin cifra por segundo (o con segundos inválidos) manda el tope por video, que queda de respaldo. El techo de la pieza entera lo pone
 *  el paso `video` (que también crece por segundo) y llega como `pedido`. */
export function topeDeLaLlamada(cfg: ConfigDelBrazo, segundos: number, pedido?: unknown): number {
  const porSegundo = typeof cfg.tope_por_segundo_usd === 'number' && Number.isFinite(segundos) && segundos > 0 ? Math.round(cfg.tope_por_segundo_usd * segundos * 10000) / 10000 : null
  const delBrazo = porSegundo ?? cfg.tope_por_video_usd
  return typeof pedido === 'number' && Number.isFinite(pedido) && pedido > 0 ? Math.min(pedido, delBrazo) : delBrazo
}

/** lee la configuración del brazo con el lector de la cadena (`almacen.leerConfig`: el único que nombra sus tablas) · sin valor o cualquier error ⇒ la de por omisión (tope aprobado, sin descuento) */
export async function leerConfigDelBrazo(leer: (clave: string) => PromiseLike<unknown>): Promise<ConfigDelBrazo> {
  try {
    const v = await leer(CLAVE_DE_CONFIG_DEL_BRAZO)
    return v == null ? CONFIG_DEL_BRAZO_POR_OMISION : configDelBrazo(v)
  } catch { return CONFIG_DEL_BRAZO_POR_OMISION }
}

/** el costo con el descuento de la configuración, si rige para ese modelo y esa hora; sin descuento, la lista */
export function conDescuento(costoListaUsd: number, modelo: string, ahoraMs: number, descuento: DescuentoDelProveedor | null): { usd: number; pct: number } {
  const d = descuento
  const rige = !!d && d.pct > 0 && d.modelos.includes(modelo) && ahoraMs < Date.parse(d.hasta)
  if (!rige) return { usd: costoListaUsd, pct: 0 }
  return { usd: +(costoListaUsd * (1 - d.pct)).toFixed(4), pct: d.pct }
}
/**
 * los formatos que acepta el brazo y su relación POR OMISIÓN · 11-nov regla #17: la relación real la manda quien pide (la oficina la lee del brief,
 * que la tomó de `cadena_formatos_por_red.proporcion`); sin ella, la MISMA de por omisión que usa la hoja (`cadena/proporciones.ts`). Antes el brazo tenía la suya (video = 16:9).
 */
export const FORMATOS_DEL_BRAZO = ['reel', 'short', 'tiktok', 'video', 'historia', 'estado'] as const
export const RELACION_POR_FORMATO: Readonly<Record<string, string>> = Object.fromEntries(FORMATOS_DEL_BRAZO.map((f) => [f, PROPORCION_POR_FORMATO[f] ?? '9:16']))
export const RELACIONES_PERMITIDAS: ReadonlySet<string> = new Set(['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'])

/** lo que viaja SIEMPRE en el pedido al modelo (texto del guion + estas líneas): solo ley/términos del proveedor y lo que el código compone después (texto y marca) · 17-nov: nada de voz ni de rostros, eso lo decide la mesa */
export const REGLAS_DEL_PEDIDO: readonly string[] = [
  'Ni la cara ni la voz de una persona real identificable, salvo que el cliente tenga registrado su permiso; las personas, voces y locuciones generadas sí, si el guion las pide.',
  // S2-5 · el texto y la marca se componen después, por código, con la plantilla de marca: el modelo no escribe letras
  'Sin texto, letras, subtítulos ni letreros en pantalla: el texto y el logo se agregan después en edición; sin logotipos ni marcas que no sean las del cliente.',
]

export interface PedidoDeVideo {
  prompt: string
  formato: string
  segundos: number
  resolucion: string
  relacion: string
  modelo: string
  audio: boolean
  fotos: string[]
  /** 17-nov · Sprint 3 · T2 · solo en un PLANO: las imágenes de la ficha de sus personajes (van después de su foto; con ellas el plano va por `reference-to-video`) */
  referencias?: string[]
  /** 01-dic · M16 · solo en un PLANO: los videos de referencia (el ensayo 3D gris), con su duración · con ellos el plano va por `reference-to-video` (`video_urls`) */
  videos?: VideoDelPedido[]
}
export interface VideoDelPedido { url: string; segundos: number }

export interface Entrada { prompt?: unknown; formato?: unknown; segundos?: unknown; resolucion?: unknown; relacion?: unknown; modelo?: unknown; audio?: unknown; fotos?: unknown; referencias?: unknown; videos?: unknown }

/**
 * valida y completa un pedido; devuelve la lista de errores (vacía = válido).
 * 17-nov · T1: el modelo sale del catálogo (dato) y la duración y las fotos, de SU ficha: sin `segundos`, la mínima del modelo.
 */
export function armarPedido(e: Entrada, catalogo: CatalogoDeModelos = CATALOGO_POR_OMISION): { ok: true; pedido: PedidoDeVideo } | { ok: false; errores: string[] } {
  const errores: string[] = []
  if (e.videos !== undefined) errores.push('`videos` (videos de referencia) va solo en el pedido de un plano')
  const prompt = typeof e.prompt === 'string' ? e.prompt.trim() : ''
  if (prompt.length < 10 || prompt.length > 4000) errores.push('`prompt` es un texto de 10 a 4000 caracteres')
  const formato = typeof e.formato === 'string' ? e.formato.trim().toLowerCase() : ''
  if (!formato || !(formato in RELACION_POR_FORMATO)) errores.push(`\`formato\` es uno de: ${Object.keys(RELACION_POR_FORMATO).join(', ')}`)
  const modelo = e.modelo === undefined ? catalogo.por_omision : String(e.modelo)
  const ficha = catalogo.fichas[modelo]
  if (!ficha) errores.push(`\`modelo\` es uno de: ${Object.keys(catalogo.fichas).join(', ')}`)
  const segundos = e.segundos === undefined ? (ficha ?? fichaPorOmision(catalogo)).segundos_min : Number(e.segundos)
  if (ficha && (!Number.isInteger(segundos) || segundos < ficha.segundos_min || segundos > ficha.segundos_max)) errores.push(`\`segundos\` es un entero de ${ficha.segundos_min} a ${ficha.segundos_max} (lo que admite ${modelo})`)
  const resolucion = e.resolucion === undefined ? RESOLUCION_APROBADA : String(e.resolucion).toLowerCase()
  if (!RESOLUCIONES_PERMITIDAS.has(resolucion)) errores.push('`resolucion` es 480p, 720p o 1080p')
  const relacion = e.relacion === undefined ? (RELACION_POR_FORMATO[formato] ?? '9:16') : String(e.relacion)
  if (!RELACIONES_PERMITIDAS.has(relacion)) errores.push('`relacion` es 16:9, 4:3, 1:1, 3:4, 9:16 o 21:9')
  if (e.audio !== undefined && typeof e.audio !== 'boolean') errores.push('`audio` es verdadero o falso')
  let fotos: string[] = []
  if (e.fotos !== undefined) {
    if (!Array.isArray(e.fotos) || e.fotos.some((u) => typeof u !== 'string' || !/^https:\/\/\S+$/.test(u))) errores.push('`fotos` es una lista de direcciones https públicas')
    else fotos = [...new Set(e.fotos as string[])].slice(0, (ficha ?? fichaPorOmision(catalogo)).referencias_max)
  }
  if (errores.length) return { ok: false, errores }
  return { ok: true, pedido: { prompt, formato, segundos, resolucion, relacion, modelo, audio: e.audio === undefined ? ficha!.audio : (e.audio as boolean), fotos } }
}

/**
 * 11-nov · GO Lenovo 16:43 (decisión de Emilio 16:41, camino B): un video de varios planos se genera PLANO POR PLANO, cada uno desde su foto propia
 * (imagen a video) o, sin foto, desde su texto, y después se unen. «Los límites técnicos, al máximo»: 17-nov · T1, los del plano son los de la FICHA del modelo.
 */

/** un pedido de UN plano: misma validación que `armarPedido`, con la duración que admite el modelo para un clip y como mucho UNA foto (la de ese plano) */
export function armarPedidoDePlano(e: Entrada, catalogo: CatalogoDeModelos = CATALOGO_POR_OMISION): { ok: true; pedido: PedidoDeVideo } | { ok: false; errores: string[] } {
  const errores: string[] = []
  if (e.fotos !== undefined && Array.isArray(e.fotos) && e.fotos.length > 1) errores.push('un plano lleva como mucho una foto (la de ese plano)')
  // la validación de siempre (prompt, formato, resolución, relación, modelo, audio, fotos y la duración contra la ficha del modelo)
  const v = armarPedido({ ...e, videos: undefined }, catalogo)
  if (!v.ok) errores.push(...v.errores.map((x) => x.startsWith('`segundos`') ? x.replace('`segundos`', '`segundos` de un plano') : x))
  // Sprint 3 · T2 · la ficha de sus personajes: direcciones https, sin repetir, y con la foto del plano no más de lo que admite el modelo (su ficha del catálogo)
  let referencias: string[] = []
  if (e.referencias !== undefined) {
    if (!Array.isArray(e.referencias) || e.referencias.some((u) => typeof u !== 'string' || !/^https:\/\/\S+$/.test(u))) errores.push('`referencias` es una lista de direcciones https públicas')
    else if (v.ok) {
      referencias = [...new Set(e.referencias as string[])]
      const max = (catalogo.fichas[v.pedido.modelo] ?? fichaPorOmision(catalogo)).referencias_max
      const conFoto = referencias.length + (v.pedido.fotos.length ? 1 : 0)
      if (conFoto > max) errores.push(`un plano lleva como mucho ${max} imágenes de referencia contando su foto, lo que admite ${v.pedido.modelo} (pidió ${conFoto})`)
    }
  }
  // 01-dic · M16 · los videos de referencia (el ensayo 3D gris): https, sin repetir, con su duración, y dentro de lo que admite el modelo (su ficha)
  let videos: VideoDelPedido[] = []
  if (e.videos !== undefined) {
    const lista = Array.isArray(e.videos) ? (e.videos as unknown[]) : null
    const bien = (x: unknown): x is VideoDelPedido => !!x && typeof x === 'object' && typeof (x as VideoDelPedido).url === 'string' && /^https:\/\/\S+$/.test((x as VideoDelPedido).url)
      && typeof (x as VideoDelPedido).segundos === 'number' && Number.isFinite((x as VideoDelPedido).segundos) && (x as VideoDelPedido).segundos > 0
    if (!lista || !lista.every(bien)) errores.push('`videos` es una lista de { url: dirección https pública, segundos: mayor que 0 }')
    else if (v.ok) {
      videos = lista.filter((x, i) => lista.findIndex((y) => y.url === x.url) === i).map((x) => ({ url: x.url, segundos: x.segundos }))
      const f = catalogo.fichas[v.pedido.modelo] ?? fichaPorOmision(catalogo)
      const suma = videos.reduce((s, x) => s + x.segundos, 0)
      if (!f.videos_max || !f.videos_segundos_max) { if (videos.length) errores.push(`${v.pedido.modelo} no admite videos de referencia`) }
      else {
        if (videos.length > f.videos_max) errores.push(`un plano lleva como mucho ${f.videos_max} videos de referencia, lo que admite ${v.pedido.modelo} (pidió ${videos.length})`)
        if (suma > f.videos_segundos_max) errores.push(`los videos de referencia de un plano suman como mucho ${f.videos_segundos_max} s, lo que admite ${v.pedido.modelo} (suman ${suma} s)`)
      }
    }
  }
  if (errores.length || !v.ok) return { ok: false, errores }
  return { ok: true, pedido: { ...v.pedido, ...(referencias.length ? { referencias } : {}), ...(videos.length ? { videos } : {}) } }
}

/** la ruta del modelo según haya fotos propias (referencia) o no (texto) · un PLANO con foto va por imagen a video · doc: /docs/models/seedance-2-5.md */
export const rutaDelModelo = (p: Pick<PedidoDeVideo, 'modelo' | 'fotos' | 'referencias' | 'videos'> & { plano?: boolean }) =>
  // 17-nov · Sprint 3 · T2 · un plano con la ficha de sus personajes va por referencias (su foto, si la tiene, es la primera) · 01-dic · M16 · y uno con video de referencia, también
  `${p.modelo}/${p.plano && (p.referencias?.length || p.videos?.length) ? 'reference-to-video' : p.fotos.length ? (p.plano ? 'image-to-video' : 'reference-to-video') : 'text-to-video'}`

/**
 * el cuerpo exacto que se manda a Higgsfield (sirve igual para `/estimate/{ruta}` y para `/{ruta}`).
 * Un PLANO con foto va por imagen a video: la foto como `image_url` (imagen de partida) y SIN `aspect_ratio` — esa ruta no lo admite (`additionalProperties:false`)
 * y el encuadre sale de la foto, por eso la foto ya tiene que venir encuadrada a la proporción de la red.
 */
export function cuerpoParaHiggsfield(p: PedidoDeVideo & { plano?: boolean }): Record<string, unknown> {
  const cuerpo: Record<string, unknown> = { prompt: `${p.prompt}\n\n${REGLAS_DEL_PEDIDO.join(' ')}`, duration: p.segundos, resolution: p.resolucion, aspect_ratio: p.relacion, generate_audio: p.audio }
  // 17-nov · Sprint 3 · T2 · un plano con ficha: `reference-to-video` admite la proporción; primero su foto (el primer cuadro) y después la ficha (el tope del modelo ya lo validó `armarPedidoDePlano`)
  if (p.plano && (p.referencias?.length || p.videos?.length)) {
    // 01-dic · M16 · por `reference-to-video`: las imágenes (su foto primero, después la ficha) si las hay, y los videos de referencia por `video_urls`
    // la foto del plano (un plano lleva como mucho una: lo valida `armarPedidoDePlano`) y después la ficha
    const imagenes = [...p.fotos, ...(p.referencias ?? [])]
    if (imagenes.length) cuerpo.image_urls = imagenes
    if (p.videos?.length) cuerpo.video_urls = p.videos.map((x) => x.url)
  } else if (p.fotos.length && p.plano) { delete cuerpo.aspect_ratio; cuerpo.image_url = p.fotos[0] }
  else if (p.fotos.length) cuerpo.image_urls = p.fotos
  return cuerpo
}
