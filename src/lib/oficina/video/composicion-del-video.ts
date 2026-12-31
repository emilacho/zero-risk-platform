/**
 * EL VIDEO COMPUESTO CON LA MARCA · lo PURO · Sprint 3 · T5 tramo 3 (CC4 · RESPUESTA-LENOVO 17-nov: «A, lo cableas tú» · US$ 0).
 *
 * Después de unir los clips, el video unido pasa por el servicio de render con la plantilla `htmlDeVideo` (S2-5 · CC2), que le dibuja
 * por código: el texto de cada plano, el cierre con la marca y, si la mesa los pidió, los subtítulos palabra por palabra. Aquí solo se arma
 * el pedido (sin red, sin base):
 *  · los segundos de cada texto salen de los CORTES REALES (la suma de `cortar_a_s` en el orden del guion), no de lo que pedía el guion;
 *  · el cierre lleva el logo (o la firma) y el diseño de la marca; su texto es el del último plano si ese plano es el llamado o la conclusión
 *    (entonces ese texto no se repite encima del plano: va una sola vez, en el cierre). Sin logo ni firma no hay cierre, y se avisa;
 *  · los subtítulos van solo si la mesa los pidió (sin rejas) y solo si la transcripción no falló (nunca se inventan).
 * Agnóstico: no sabe de rubros ni de clientes.
 */
import { capasDeTexto, NOMBRE_DE_VIDEO, SEGUNDOS_DE_CIERRE, type CierreDelVideo, type GrupoDeSubtitulo, type PedidoDeVideoCompuesto, type TextoDelPlano } from '../../../../packages/carousel-engine/src/video-html'
import type { DisenoDeAnuncio, TextoDeAnuncio } from '../../../../packages/carousel-engine/src/anuncio'
import { avisoDeDiseno, leerTextoEnPantalla } from './texto-en-pantalla'
import type { EfectoDelPlano } from './efectos'
import type { MovimientoDelSujeto } from './pistas'
import { avisoDeEfectosQueNoSalen, entradasDeLosTextos, movimientosDeLaPieza } from './recetas-de-movimiento'
import { efectosEncimaDeLaPieza } from './efectos-encima-de-la-pieza'

/** el lado corto del video según su resolución (el mismo que usa el unidor) */
export const LADO_CORTO: Record<string, number> = { '480p': 480, /** 30-dic · S4-14 (9) · la vista previa del cambio */ '540p': 540, '720p': 720, '1080p': 1080 }

/** ancho × alto del video unido a partir de la proporción («9:16», «1:1», «16:9»…) y la resolución · pares (los códecs lo piden) */
export function medidasDelVideo(relacion: string, resolucion: string): { ancho: number; alto: number } {
  const corto = LADO_CORTO[resolucion.toLowerCase()] ?? 720
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(relacion.trim())
  const [a, b] = m ? [Number(m[1]), Number(m[2])] : [9, 16]
  const par = (x: number) => Math.round(x / 2) * 2
  if (!a || !b || a === b) return { ancho: corto, alto: corto }
  return a < b ? { ancho: corto, alto: par((corto * b) / a) } : { ancho: par((corto * a) / b), alto: corto }
}

/** los roles del plano que son el remate: su texto va en el cierre con la marca */
const ROLES_DEL_CIERRE = new Set(['llamado', 'conclusion'])

export interface PlanoParaComponer {
  n: number; texto_en_pantalla?: string; rol?: string
  /** M4a · los segundos del plano en la pieza SEGÚN EL GUION (para leer «entra en s7» contado desde la pieza) */
  desde?: number; hasta?: number
  /** M4a · cuándo entra y sale el texto, en segundos desde el inicio del plano (ya leídos por el traductor del guion) */
  texto_entra_s?: number; texto_sale_s?: number
  /** S4-01 · rediseño #1405 · el movimiento del sujeto del plano (el guion solo lo trae con `limites.video.pistas_del_plano`) */
  sujeto?: MovimientoDelSujeto
  /** «súmale todo» parte 2a · los efectos con nombre del plano (del guion guardado); las recetas de cámara se dibujan con la línea de animación */
  efectos?: EfectoDelPlano[]
}
export interface ClipParaComponer { n: number; cortar_a_s: number }

export interface EntradaDelVideoCompuesto {
  /** 16-dic · OBSERVACIÓN de Emilio (muestra 06) · interruptor: cada texto de plano ENTRA (sube y aparece). Apagado = como siempre */
  entrada_del_texto?: boolean
  /** 21-dic · M4 (1) · interruptor de la plantilla (`limites.video.efectos_encima`): los efectos encima se dibujan. Apagado = como siempre */
  efectos_encima?: boolean
  planos: PlanoParaComponer[]
  /** los clips TAL COMO SE UNIERON (en ese orden, con su corte) */
  clips: ClipParaComponer[]
  relacion: string
  resolucion: string
  /** el nombre del video unido en la carpeta del render */
  nombre_del_video: string
  /** el logo como data URI, o null */
  logo: string | null
  /** el nombre o el usuario de la marca (va solo si no hay logo) */
  firma: string | null
  diseno: DisenoDeAnuncio | null
  /** los grupos de subtítulos (ya agrupados) · null = no van */
  subtitulos: GrupoDeSubtitulo[] | null
  con_audio?: boolean
  /**
   * Sprint 3 · M11a · la línea que corrigió el dueño («Rearmar»): los textos y el cierre van TAL CUAL (ya revisados contra la pieza por `revisarLineaEditada`)
   * y el guion no se vuelve a leer. Sin marca en el manual, el cierre no va (igual que siempre) y se avisa.
   */
  editado?: { textos: TextoDelPlano[]; cierre: CierreDelVideo | null }
  /** 10-dic · botón «Subtítulos» · el dueño pidió subtítulos sin texto animado: solo los subtítulos (sin textos, sin cierre ni logo) */
  solo_subtitulos?: boolean
  /** 31-dic · S4-03 (g) · el subtítulo «en caja» del formato explicador (ya cruzado con la llave de la plantilla); sin él, el de siempre */
  estilo_de_subtitulo?: 'en_caja'
}

export type VideoCompuestoArmado =
  | { ok: true; pedido: PedidoDeVideoCompuesto; textos: number; con_cierre: boolean; avisos: string[] }
  /** 21-dic · M4 (2) · `avisos`: los efectos pedidos que por eso no salen (nada en silencio) */
  | { ok: false; motivo: string; avisos?: string[] }

const redondo = (x: number) => Math.round(x * 1000) / 1000

/**
 * «súmale todo» parte 2a · los movimientos de cámara del pedido: cada plano en sus segundos REALES (los cortes, en el orden de la unión) con los efectos que
 * pidió el guion. Solo si alguno se dibuja se suma `animaciones` al pedido (sin ninguno, el pedido queda igual que siempre). Los avisos van a la pieza.
 * 16-dic · OBSERVACIÓN de Emilio (muestra 06): con el interruptor `entrada_del_texto`, además cada texto de plano ENTRA (`entradasDeLosTextos`), salvo el
 * que ya entra por su receta. Apagado, el pedido sigue igual que siempre.
 */
function conMovimientos(pedido: PedidoDeVideoCompuesto, x: EntradaDelVideoCompuesto, clips: ClipParaComponer[], avisos: string[]): PedidoDeVideoCompuesto {
  const efectos = new Map(x.planos.map((p) => [p.n, p.efectos ?? []]))
  const sujetos = new Map(x.planos.flatMap((p) => (p.sujeto ? [[p.n, p.sujeto] as const] : [])))
  let t = 0
  const planos = clips.map((c) => { const desde = redondo(t); t += c.cortar_a_s; const sujeto = sujetos.get(c.n); return { n: c.n, desde, hasta: redondo(t), efectos: efectos.get(c.n) ?? [], ...(sujeto ? { sujeto } : {}) } })
  const capas = capasDeTexto(pedido)
  // M4 (1) · con el interruptor, los efectos encima (los del boceto del 30-nov); apagado, ni se calculan (el pedido queda como siempre)
  const enc = x.efectos_encima === true ? efectosEncimaDeLaPieza(planos, pedido.segundos, pedido.video !== '') : null
  const m = movimientosDeLaPieza(planos, capas, enc?.atendidos)
  avisos.push(...(enc?.avisos ?? []), ...m.avisos)
  const animaciones = [...m.animaciones, ...(x.entrada_del_texto === true ? entradasDeLosTextos(planos, capas, m.dibujados) : [])]
  const conEfectos = enc?.efectos.length ? { ...pedido, efectos_encima: enc.efectos } : pedido
  return animaciones.length ? { ...conEfectos, animaciones } : conEfectos
}

/** arma el pedido de `htmlDeVideo` · sin diseño de marca no se compone (el video unido sale como está) */
/** M11a · el pedido con los textos y el cierre del dueño (nada se recalcula desde el guion) */
function armarLoEditado(x: EntradaDelVideoCompuesto, ed: NonNullable<EntradaDelVideoCompuesto['editado']>, segundos: number, avisos: string[], clips: ClipParaComponer[]): VideoCompuestoArmado {
  const marca = !!(x.logo || (x.firma ?? '').trim())
  const textos = ed.textos.map((t) => ({ desde: t.desde, hasta: t.hasta, texto: t.texto }))
  let cierre: CierreDelVideo | null = null
  if (ed.cierre && marca) cierre = { ...ed.cierre }
  else if (ed.cierre) avisos.push('el manual no trae logo ni nombre de la marca: el video sale sin cierre de marca')
  const subtitulos = x.subtitulos?.length ? x.subtitulos : null
  const { ancho, alto } = medidasDelVideo(x.relacion, x.resolucion)
  const pedido: PedidoDeVideoCompuesto = {
    ancho, alto, segundos, video: x.nombre_del_video,
    logo: x.logo, firma: x.logo ? null : (x.firma ?? '').trim() || null,
    diseno: x.diseno!, textos, cierre,
    ...(x.con_audio === false ? { con_audio: false } : {}),
    ...(subtitulos ? { subtitulos } : {}),
  }
  return { ok: true, pedido: conMovimientos(pedido, x, clips, avisos), textos: textos.length, con_cierre: !!cierre, avisos }
}

/** 21-dic · M4 (2) · 🟡 de CC6/CC7 en #1388 · si la pieza no se compone, los efectos pedidos no salen: se avisa (nada en silencio) */
export function armarVideoCompuesto(x: EntradaDelVideoCompuesto): VideoCompuestoArmado {
  const r = armar(x)
  // 31-dic · S4-03 (g) · el estilo «en caja» solo cuando el pedido lleva subtítulos (los 3 caminos: guion, lo editado y solo subtítulos)
  if (r.ok) return x.estilo_de_subtitulo === 'en_caja' && r.pedido.subtitulos?.length ? { ...r, pedido: { ...r.pedido, estilo_de_subtitulo: 'en_caja' } } : r
  const a = avisoDeEfectosQueNoSalen(x.planos, 'la pieza no se compone')
  return a ? { ...r, avisos: [a] } : r
}

function armar(x: EntradaDelVideoCompuesto): VideoCompuestoArmado {
  if (!x.diseno) return { ok: false, motivo: 'el cliente no tiene identidad visual legible en el manual: el video sale sin textos ni cierre de la marca' }
  if (!NOMBRE_DE_VIDEO.test(x.nombre_del_video)) return { ok: false, motivo: `nombre de video no válido para el render: «${x.nombre_del_video.slice(0, 90)}»` }
  const clips = x.clips.filter((c) => Number.isFinite(c.cortar_a_s) && c.cortar_a_s > 0)
  if (!clips.length) return { ok: false, motivo: 'no hay clips con segundos para componer' }
  const segundos = redondo(clips.reduce((s, c) => s + c.cortar_a_s, 0))
  const avisos: string[] = []
  if (x.editado) return armarLoEditado(x, x.editado, segundos, avisos, clips)
  if (x.solo_subtitulos) {
    const subtitulos = x.subtitulos?.length ? x.subtitulos : null
    if (!subtitulos) return { ok: false, motivo: 'no hay subtítulos que dibujar' }
    const { ancho, alto } = medidasDelVideo(x.relacion, x.resolucion)
    const pedido: PedidoDeVideoCompuesto = { ancho, alto, segundos, video: x.nombre_del_video, logo: null, firma: null, diseno: x.diseno, textos: [], cierre: null, ...(x.con_audio === false ? { con_audio: false } : {}), subtitulos }
    const a = avisoDeEfectosQueNoSalen(x.planos, 'el dueño pidió solo subtítulos')
    return { ok: true, pedido, textos: 0, con_cierre: false, avisos: a ? [a] : avisos }
  }
  // M4a · 29-nov · se dibujan SOLO las palabras: las notas de diseño del director se descartan con su aviso (lo limpio no cambia: idempotente)
  const leidos = new Map(x.planos.map((p) => {
    const g = Number.isFinite(p.desde) && Number.isFinite(p.hasta) && (p.desde as number) >= 0 ? { desde: p.desde as number, hasta: p.hasta as number } : null
    const l = leerTextoEnPantalla(p.texto_en_pantalla, g)
    const a = avisoDeDiseno(p.n, l)
    if (a) avisos.push(a)
    return [p.n, { rol: p.rol, texto: l.texto ?? '', entra: p.texto_entra_s ?? l.entra_s, sale: p.texto_sale_s ?? l.sale_s }] as const
  }))
  const ultimo = leidos.get(clips[clips.length - 1].n)
  const textoDelUltimo = ultimo?.texto ?? ''
  const remateEnElCierre = !!textoDelUltimo && ROLES_DEL_CIERRE.has((ultimo?.rol ?? '').trim().toLowerCase())
  const marca = !!(x.logo || (x.firma ?? '').trim())
  const textos: TextoDelPlano[] = []
  let t = 0
  for (const [i, c] of clips.entries()) {
    const desde = redondo(t)
    t += c.cortar_a_s
    const p = leidos.get(c.n)
    const texto = p?.texto ?? ''
    // el remate va una sola vez: en el cierre (si hay cierre)
    if (!texto || (marca && remateEnElCierre && i === clips.length - 1)) continue
    // M4a · «entra en / sale en» dentro del plano, recortado al corte REAL del clip
    const entra = Math.min(Math.max(0, p?.entra ?? 0), c.cortar_a_s)
    const sale = p?.sale != null && p.sale > entra ? Math.min(p.sale, c.cortar_a_s) : c.cortar_a_s
    textos.push({ desde: redondo(desde + entra), hasta: redondo(desde + sale), texto })
  }
  let cierre: CierreDelVideo | null = null
  if (marca) {
    // M4a · un remate de varias líneas: la primera es el titular y las demás la bajada
    const [titular, ...resto] = textoDelUltimo.split('\n')
    const texto: TextoDeAnuncio = remateEnElCierre ? { titular, ...(resto.length ? { bajada: resto.join('\n') } : {}) } : {}
    cierre = { ...texto, desde: redondo(Math.max(0, segundos - SEGUNDOS_DE_CIERRE)) }
  } else avisos.push('el manual no trae logo ni nombre de la marca: el video sale sin cierre de marca')
  const subtitulos = x.subtitulos?.length ? x.subtitulos : null
  const { ancho, alto } = medidasDelVideo(x.relacion, x.resolucion)
  const pedido: PedidoDeVideoCompuesto = {
    ancho, alto, segundos, video: x.nombre_del_video,
    logo: x.logo, firma: x.logo ? null : (x.firma ?? '').trim() || null,
    diseno: x.diseno, textos, cierre,
    ...(x.con_audio === false ? { con_audio: false } : {}),
    ...(subtitulos ? { subtitulos } : {}),
  }
  return { ok: true, pedido: conMovimientos(pedido, x, clips, avisos), textos: textos.length, con_cierre: !!cierre, avisos }
}
