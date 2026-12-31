/**
 * DEL GUION AL PEDIDO DEL BRAZO · puro. Lo que el brazo (`POST /api/video/generate`) acepta: `prompt`, `formato` (reel · short · tiktok · video), `segundos`, `resolucion`,
 * `fotos` (direcciones https de fotos PROPIAS del cliente, ≤ 9) y `clave` (idempotencia: `<encargo>:<brief>:v<versión del guion>`). Nada aquí llama a la red.
 */
import { FORMATOS_DEL_BRAZO, RESOLUCION_APROBADA, armarPedido, fichaPorOmision, type CatalogoDeModelos } from '../../video/parametros'
import type { BriefLeido } from '../brief'
import type { FotoEtiquetada } from '../fotos'
import { resolverIdDeFoto } from '../id-de-foto'
import { promptDelGuion, type TraduccionDeGuion } from './guion'

/** ¿este brief es de video? (reel · short · video · tiktok); un carrusel, un kit o una imagen no lo son aunque nombren «video» de paso */
export const esVideo = (b: Pick<BriefLeido, 'formato' | 'que_es'>): boolean => /\b(reel|short|video|tiktok)\b/i.test(b.formato) && !/carrusel|carousel|kit|imagen fija/i.test(b.formato)

/** el formato que entiende el brazo (`FORMATOS_DEL_BRAZO`): reel · short · tiktok · video */
export function formatoDeVideo(b: Pick<BriefLeido, 'formato' | 'red'>): (typeof FORMATOS_DEL_BRAZO)[number] {
  const f = b.formato.toLowerCase()
  if (/reel/.test(f)) return 'reel'
  if (/short/.test(f)) return 'short'
  if (/tiktok/.test(f) || /tiktok/i.test(b.red)) return 'tiktok'
  return 'video'
}

/** el formato de la tabla de entrega (`oficina_entrega_formatos`): el de tiktok se llama «video» ahí */
export const formatoDeEntrega = (formato: string): string => (formato === 'tiktok' ? 'video' : formato)

export interface PedidoDeVideoDeLaOficina {
  prompt: string
  formato: string
  segundos: number
  resolucion: string
  relacion: string
  audio: true
  /** direcciones https de las fotos propias de referencia (en el orden de los planos) */
  fotos: string[]
  /** ids de fotos que el guion nombró y no existen entre las propias del cliente: se declaran, no se inventan */
  fotos_no_halladas: string[]
  clave: string
  prompt_recortado: boolean
  /** 17-nov · T1b · el modelo del catálogo con que se abrió el encargo (la ruta usa ESE, no el por omisión vigente al enviar) */
  modelo?: string
  /** 17-nov · S2-4 tramo 3 · la huella del contenido de un clip (camino B): el brazo la anota en el libro para que un clip pagado se reutilice */
  huella?: string
  /** 17-nov · Sprint 3 · T2 · solo en un plano: la ficha de sus personajes (el brazo lo manda por `reference-to-video`) */
  referencias?: string[]
  /** 01-dic · M16 · solo en un plano: su ensayo 3D gris como video de referencia (el brazo lo manda por `reference-to-video`, `video_urls`) */
  videos?: Array<{ url: string; segundos: number }>
}

/**
 * 11-nov · GO Lenovo 16:34 (decisión de Emilio) · el guion nombra las fotos por su NOMBRE CORTO (los primeros caracteres del id): una foto se encuentra si su id es igual
 * o si es la ÚNICA propia cuyo id empieza con esos caracteres. Si empiezan así varias, es ambigua: no se adivina. Corrige un dato; no es una verificación nueva. Puro.
 */
export function buscarFotoPropia(id: string, propias: ReadonlyArray<{ id: string; url: string }>): { url: string } | { ambigua: number } | null {
  // 26-nov · la regla vive ahora en `id-de-foto.ts` y la usa toda la oficina (antes solo el video)
  const r = resolverIdDeFoto(id, propias.map((f) => f.id))
  if (r.ok) return { url: propias.find((f) => f.id === r.id)!.url }
  return r.motivo === 'ambigua' ? { ambigua: r.cuantas } : null
}

/** las fotos PROPIAS con dirección https: las únicas que pueden viajar al modelo */
export const fotosPropiasConDireccion = (fotos: FotoEtiquetada[]): Array<FotoEtiquetada & { url: string }> =>
  fotos.filter((f) => (f.origen ?? 'propia') === 'propia' && !!f.url && /^https:\/\/\S+$/.test(f.url)) as Array<FotoEtiquetada & { url: string }>

export function armarPedidoDeLaOficina(o: { /** 17-nov · T1 · el catálogo que leyó el encargo al abrir (el que valida la ruta); sin él, el del código */ catalogo?: CatalogoDeModelos; guion: TraduccionDeGuion; brief: Pick<BriefLeido, 'formato' | 'red'>; fotos: FotoEtiquetada[]; clave: string; resolucion?: string; /** 11-nov · regla #17: la proporción que trae el brief (dato de la tabla de formatos); sin ella, la de por omisión */ relacion?: string; /** 30-nov · M6 · la pieza trae música propia: el clip pide solo el sonido de la escena */ musica_propia?: boolean; /** 31-dic · piezas de más de 30 s (Lenovo 04:48Z) · la pieza se filma PLANO POR PLANO: cada plano (o corrida) se valida contra el máximo por clip en `pedidosPorPlano`, y la pieza entera, contra este tope (el de la plantilla, dentro del techo de 120 s) · sin él, como hoy: la pieza es un clip */ tope_de_la_pieza_s?: number }): { ok: true; pedido: PedidoDeVideoDeLaOficina; /** los nombres cortos del guion que coinciden con VARIAS fotos propias (también están en `fotos_no_halladas`) */ ambiguas: string[] } | { ok: false; errores: string[] } {
  const formato = formatoDeVideo(o.brief)
  const propias = fotosPropiasConDireccion(o.fotos)
  const urls: string[] = []
  const noHalladas: string[] = []
  const ambiguas: string[] = []
  for (const id of o.guion.fotos_ids) {
    const h = buscarFotoPropia(id, propias)
    if (h && 'url' in h) { if (!urls.includes(h.url)) urls.push(h.url) } else { noHalladas.push(id); if (h) ambiguas.push(id) }
  }
  const { prompt, recortado } = promptDelGuion(o.guion, undefined, o.musica_propia === true)
  // 31-dic · plano por plano, la pieza entera se mide contra el tope de la plantilla; al validador del clip le llega una duración que admite (los demás campos se validan igual)
  const porPlanos = typeof o.tope_de_la_pieza_s === 'number'
  const fp = fichaPorOmision(o.catalogo)
  const s = o.guion.segundos
  const dePieza = porPlanos && (!Number.isInteger(s) || s < fp.segundos_min || s > o.tope_de_la_pieza_s!) ? [`la pieza dura ${s} s y se filma plano por plano: entera es un entero de ${fp.segundos_min} a ${o.tope_de_la_pieza_s} s (el tope de la plantilla)`] : []
  const entrada = { prompt, formato, segundos: porPlanos && !dePieza.length ? Math.min(s, fp.segundos_max) : s, resolucion: o.resolucion ?? RESOLUCION_APROBADA, ...(o.relacion ? { relacion: o.relacion } : {}), audio: true, fotos: urls } // el tope de fotos lo aplica `armarPedido` con la ficha del catálogo
  const v = armarPedido(entrada, o.catalogo)
  const errores = [...dePieza, ...(v.ok ? [] : porPlanos ? v.errores.filter((x) => !x.startsWith('`segundos`')) : v.errores)]
  if (!v.ok || errores.length) return { ok: false, errores }
  return { ok: true, pedido: { prompt: v.pedido.prompt, formato: v.pedido.formato, segundos: porPlanos ? s : v.pedido.segundos, resolucion: v.pedido.resolucion, relacion: v.pedido.relacion, audio: true, fotos: v.pedido.fotos, fotos_no_halladas: noHalladas, clave: o.clave, prompt_recortado: recortado, modelo: v.pedido.modelo }, ambiguas }
}

/** 11-nov · el texto de los pedidos de COTIZACIÓN: nunca se filma (la cotización usa `dry_run` del brazo, que solo estima) */
export const PROMPT_DE_COTIZACION = 'Cotización previa de la sala de video: con este texto no se filma nada.'

/**
 * 11-nov · GO Lenovo 02:52Z · «cotizar primero»: antes de llamar a la mesa, los pedidos que se cotizan GRATIS, uno por cada ruta que el guion puede usar:
 * solo texto siempre; y con foto propia si el cliente tiene alguna (el guion las nombra en «Foto:» y el pedido va por la ruta de referencia).
 * La duración es la MÍNIMA que admite el modelo (su ficha): si ni el video más corto cabe en el tope, ninguno cabrá; uno más largo lo vuelve a medir el brazo al enviar. Puro.
 */
export function pedidosParaCotizar(o: { /** 17-nov · T1 · el mismo catálogo que valida la ruta */ catalogo?: CatalogoDeModelos; brief: Pick<BriefLeido, 'formato' | 'red'>; fotos: FotoEtiquetada[]; clave: string; resolucion?: string; /** regla #17: la misma proporción que llevará el pedido (cambia el costo) */ relacion?: string }): { ok: true; pedidos: Array<{ ruta: 'texto' | 'foto'; pedido: PedidoDeVideoDeLaOficina }> } | { ok: false; errores: string[] } {
  const formato = formatoDeVideo(o.brief)
  const foto = o.fotos.find((f) => (f.origen ?? 'propia') === 'propia' && f.url && /^https:\/\/\S+$/.test(f.url))?.url
  const rutas: Array<{ ruta: 'texto' | 'foto'; fotos: string[] }> = [{ ruta: 'texto', fotos: [] }, ...(foto ? [{ ruta: 'foto' as const, fotos: [foto] }] : [])]
  const pedidos: Array<{ ruta: 'texto' | 'foto'; pedido: PedidoDeVideoDeLaOficina }> = []
  for (const r of rutas) {
    const v = armarPedido({ prompt: PROMPT_DE_COTIZACION, formato, segundos: fichaPorOmision(o.catalogo).segundos_min, resolucion: o.resolucion ?? RESOLUCION_APROBADA, ...(o.relacion ? { relacion: o.relacion } : {}), audio: true, fotos: r.fotos }, o.catalogo)
    if (!v.ok) return { ok: false, errores: v.errores }
    pedidos.push({ ruta: r.ruta, pedido: { prompt: v.pedido.prompt, formato: v.pedido.formato, segundos: v.pedido.segundos, resolucion: v.pedido.resolucion, relacion: v.pedido.relacion, audio: true, fotos: v.pedido.fotos, fotos_no_halladas: [], clave: `${o.clave}:cotizar:${r.ruta}`, prompt_recortado: false, modelo: v.pedido.modelo } })
  }
  return { ok: true, pedidos }
}
