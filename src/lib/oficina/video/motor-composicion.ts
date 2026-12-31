/**
 * EL VIDEO COMPUESTO · la máquina de fases · Sprint 3 · T5 tramo 3 (CC4 · US$ 0 · el servicio de render es nuestro).
 *
 * Después de unir los clips (camino B, solo el video principal), si la plantilla lo pide (`limites.video.componer: true`), el video unido
 * pasa por el servicio de render. Cada fase es un TRABAJO en fila que se pide una vez y se consulta en las vueltas del vigía; lo hecho se
 * guarda en el envío (`composicion`), así que una vuelta nunca repite lo que otra ya pidió:
 *  · `analizando` (solo si la mesa pidió subtítulos) → la voz del video unido se transcribe; si falla o vence, sin subtítulos (y se avisa);
 *  · `rindiendo` → el documento `htmlDeVideo` (textos de cada plano + cierre de marca + subtítulos) se rinde sobre el video unido;
 *    máximo `PEDIDOS_DE_RENDER_MAX` pedidos; el plazo cuenta desde la hora GUARDADA del último pedido;
 *  · listo → se baja el mp4, se guarda en el almacén de la oficina y ESE es el video del encargo.
 * Nada se pierde: cualquier fallo entrega el video UNIDO con el aviso de por qué (y una alarma, una sola vez: la vuelta que cierra).
 * No suma nada al libro (el costo del video sigue siendo el de los clips).
 */
import type { Puertos } from '../puertos'
import type { DisenoDeAnuncio } from '../../../../packages/carousel-engine/src/anuncio'
import type { CierreDelVideo, GrupoDeSubtitulo, PalabraConTiempo, TextoDelPlano } from '../../../../packages/carousel-engine/src/video-html'
// el armado se carga solo al rendir: la plantilla del video arrastra el motor de dibujo (satori), que no debe cargarse con el orquestador
import type { PlanoParaComponer } from './composicion-del-video'
import { agruparPalabras, leerPalabras, type EnergiaDeSubtitulos } from './subtitulos'
import type { OidoDeLaPieza } from './subtitulado'
import { avisoDeEfectosQueNoSalen } from './avisos-de-efectos'

export const MINUTOS_PARA_ANALIZAR = 10
export const MINUTOS_PARA_RENDIR = 20
export const PEDIDOS_DE_RENDER_MAX = 2
/** el nombre con que el servicio baja el video unido a su carpeta (lo cita el documento) */
export const NOMBRE_DEL_UNIDO = 'video-unido.mp4'

/** lo que el paso `video` entrega cuando salió bien (la forma de `ResultadoDelBrazo` ok) */
export interface VideoUnido {
  ok: true; status: 'completed'; video_url: string; url_proveedor: string | null; costo_usd: number; expires_at: string | null
  copia: 'bucket' | 'solo_proveedor'; aviso: string | null; planos?: Array<{ n: number; request_id: string; costo_usd: number; video_url: string }>
  /** 21-dic · M6 (CC3) · la medida del sonido que devolvió el unidor (solo con `limites.video.efectos_medidos`) */
  medida_del_sonido?: import('./mezcla').MedidaDelSonido
}

/**
 * Sprint 3 · M11a (CC4 · OK de Emilio al boceto 29-nov 14:07Z) · LA LÍNEA DE LA PIEZA: lo que se compuso, en el orden y con los segundos con que se dibujó.
 * Es lo que la línea de tiempo editable muestra y lo que «Rearmar» vuelve a componer sin pagar clips nuevos:
 *  · `clips`: cada clip PAGADO, con su dirección (la copia en nuestro almacén) y su corte · null si el unidor no dejó la del plano;
 *  · `textos`, `cierre` y `subtitulos`: tal cual los dibujó el render (los segundos ya son de la pieza).
 */
export interface LineaDeLaPieza {
  version: 1
  relacion: string
  resolucion: string
  clips: Array<{ n: number; url: string | null; cortar_a_s: number }>
  textos: TextoDelPlano[]
  cierre: CierreDelVideo | null
  subtitulos: GrupoDeSubtitulo[] | null
}

/** lo que el artefacto `video` cuenta de la composición (lo lee la tarjeta y la auditoría) */
export type InfoDelCompuesto =
  | { compuesto: true; de: string; textos: number; con_cierre: boolean; subtitulos: number | null; segundos_de_render: number | null; pedidos_de_render: number; avisos: string[]; /** M11a */ linea?: LineaDeLaPieza }
  | { compuesto: false; motivo: string; pedidos_de_render: number; avisos: string[] }

/** lo que se guarda en el envío entre vueltas */
export interface ComposicionGuardada {
  fase: 'analizando' | 'rindiendo'
  /** cuándo empezó la composición */
  iniciado_en: string
  /** desde cuándo corre el plazo de la fase (el último pedido) */
  desde: string
  unido: VideoUnido
  clips: Array<{ n: number; cortar_a_s: number }>
  analisis_id: string | null
  render_id: string | null
  /** los grupos de subtítulos ya leídos (null = no van) */
  subtitulos: GrupoDeSubtitulo[] | null
  pedidos_de_render: number
  textos: number
  con_cierre: boolean
  avisos: string[]
  /** 10-dic · botón «Subtítulos» · el dueño pidió subtítulos y no texto animado: se dibujan SOLO los subtítulos (sin textos ni cierre) y, si no hay subtítulos, no se compone */
  solo_subtitulos?: true
  /** 10-dic · E2 · subtitulado encendido: al oír la voz NO se rinde; el paso termina con el borrador del oído para el agente (`por_subtitular`) */
  para_el_agente?: true
  /** M11a · lo que se pidió dibujar (textos y cierre del último pedido de render) */
  dibujado?: { textos: TextoDelPlano[]; cierre: CierreDelVideo | null }
  /** M11a · «Rearmar»: los textos y el cierre que dejó el dueño (van tal cual; el guion no se vuelve a leer) */
  editado?: { textos: TextoDelPlano[]; cierre: CierreDelVideo | null }
}

export interface MarcaDelVideo { logo: string | null; firma: string | null; diseno: DisenoDeAnuncio | null; avisos: string[] }
export interface ContextoDeComposicion {
  planos: PlanoParaComponer[]
  relacion: string
  resolucion: string
  /** la energía de los subtítulos si la mesa los pidió; null = no van */
  subtitulos: EnergiaDeSubtitulos | null
  idioma: string
  /** el idioma no vino del guion (se transcribe en el de por omisión): queda en los avisos de la pieza */
  aviso_idioma?: string
  /** 10-dic · E2 · las palabras de la marca: van al oído como `--prompt` */
  vocabulario?: string[]
  /** la marca se lee solo al pedir el render (baja el logo) */
  marca(): Promise<MarcaDelVideo>
  /** 16-dic · interruptor de la plantilla (`limites.video.entrada_del_texto`): cada texto de plano ENTRA. Se lee solo al pedir el render; sin él, apagado */
  entradaDelTexto?(): Promise<boolean>
  /** 21-dic · M4 (1) · interruptor de la plantilla (`limites.video.efectos_encima`): los efectos encima se dibujan. Se lee solo al pedir el render; sin él, apagado */
  efectosEncima?(): Promise<boolean>
  /** 31-dic · S4-03 (g) · el subtítulo «en caja» del formato explicador: lo pidió la mesa Y la plantilla lo enciende (`limites.video.formato_explicador`). Se lee al pedir el render; sin él, apagado */
  subtituloEnCaja?(): Promise<boolean>
}

/** 10-dic · E2 · el paso que une termina con el borrador del oído: lo corrige el agente (`subtitular`) y lo rinde `componer_subtitulos` */
export interface PorSubtitular { por_subtitular: true; oido: OidoDeLaPieza; subtitulado_pendiente: ComposicionGuardada }

export type PasoDeComposicion =
  | { sigue: ComposicionGuardada }
  | { fin: VideoUnido & { compuesto: InfoDelCompuesto }; alarma: string | null }
  | { fin: VideoUnido & PorSubtitular & { compuesto?: undefined }; alarma: null }

type PuertosDeComposicion = Pick<Puertos, 'componerVideo' | 'guardarArchivos'>

/** M4a · «9:16», «4:5»… (más alto que ancho) · sin cargar el armado (arrastra el motor de dibujo) */
export const esVertical = (relacion: string): boolean => { const m = /^(\d{1,2}):(\d{1,2})$/.exec(relacion.trim()); return m ? Number(m[1]) < Number(m[2]) : true }
const juntar = (...xs: Array<string | null | undefined>) => xs.filter((x): x is string => !!x && !!x.trim()).join(' · ') || null
const sinRepetir = (xs: string[]) => [...new Set(xs)]

/** M11a · la línea de la pieza que acaba de componerse (cada clip con la dirección que dejó el unidor por plano) */
export function lineaDeLaPieza(c: Pick<ComposicionGuardada, 'clips' | 'unido' | 'subtitulos' | 'dibujado'>, ctx: Pick<ContextoDeComposicion, 'relacion' | 'resolucion'>): LineaDeLaPieza {
  const porPlano = new Map((c.unido.planos ?? []).map((p) => [p.n, p.video_url]))
  return {
    version: 1, relacion: ctx.relacion, resolucion: ctx.resolucion,
    clips: c.clips.map((x) => ({ n: x.n, url: porPlano.get(x.n) ?? null, cortar_a_s: x.cortar_a_s })),
    textos: c.dibujado?.textos ?? [], cierre: c.dibujado?.cierre ?? null, subtitulos: c.subtitulos,
  }
}

/** la composición arranca: la primera fase según lo que pidió la mesa */
export function empezarComposicion(unido: VideoUnido, clips: Array<{ n: number; cortar_a_s: number }>, pideSubtitulos: boolean, ahora: Date): ComposicionGuardada {
  const iso = ahora.toISOString()
  return {
    fase: pideSubtitulos ? 'analizando' : 'rindiendo', iniciado_en: iso, desde: iso, unido,
    clips: clips.map((c) => ({ n: c.n, cortar_a_s: c.cortar_a_s })),
    analisis_id: null, render_id: null, subtitulos: null, pedidos_de_render: 0, textos: 0, con_cierre: false, avisos: [],
  }
}

/**
 * M11a · «Rearmar»: la composición arranca desde la línea que revisó `revisarLineaEditada` (clips en SU orden y corte, textos y cierre del dueño).
 * Si la línea conserva los subtítulos (los clips no cambiaron), se dibujan esos y no se vuelve a transcribir; si no y la pieza los pide, se sacan de nuevo de la voz.
 */
export function empezarRearmado(unido: VideoUnido, linea: LineaDeLaPieza, pideSubtitulos: boolean, ahora: Date): ComposicionGuardada {
  const c = empezarComposicion(unido, linea.clips, pideSubtitulos && !linea.subtitulos, ahora)
  return { ...c, subtitulos: linea.subtitulos, editado: { textos: linea.textos, cierre: linea.cierre } }
}

/**
 * 10-dic · E2 · `componer_subtitulos`: la composición que dejó el paso que une, ahora con las palabras corregidas (las del agente si cumplen; si no, las del oído).
 * Los clips ya se pagaron en el paso que une: aquí el video cuesta US$ 0 (nunca se cuentan dos veces en el libro).
 */
export function componerConPalabras(pendiente: ComposicionGuardada, palabras: PalabraConTiempo[], avisos: string[], o: { energia: EnergiaDeSubtitulos | null; relacion: string }, ahora: Date): ComposicionGuardada {
  const iso = ahora.toISOString()
  const grupos = palabras.length ? agruparPalabras(palabras, o.energia ?? 'conversacion', { vertical: esVertical(o.relacion) }) : []
  const unido: VideoUnido = { ...pendiente.unido, costo_usd: 0, ...(pendiente.unido.planos ? { planos: pendiente.unido.planos.map((x) => ({ ...x, costo_usd: 0 })) } : {}) }
  const sinPalabras = grupos.length ? [] : ['el video sale sin subtítulos: no quedaron palabras que subtitular']
  return { ...pendiente, fase: 'rindiendo', iniciado_en: iso, desde: iso, unido, render_id: null, pedidos_de_render: 0, subtitulos: grupos.length ? grupos : null, avisos: sinRepetir([...pendiente.avisos, ...avisos, ...sinPalabras]) }
}

/** el video unido sale tal cual, con el motivo; `alarma` = el texto para #alertas (null = solo aviso en la pieza) */
function sinComponer(c: ComposicionGuardada, motivo: string, alarma: boolean): PasoDeComposicion {
  const texto = `el video sale sin textos ni cierre de marca: ${motivo}`
  return {
    fin: { ...c.unido, aviso: juntar(c.unido.aviso, ...c.avisos, texto), compuesto: { compuesto: false, motivo, pedidos_de_render: c.pedidos_de_render, avisos: c.avisos } },
    alarma: alarma ? texto : null,
  }
}

/** UNA vuelta de la composición: pide lo que falta, lee lo pedido, y sigue o termina. Nunca lanza */
export async function pasoDeComposicion(P: PuertosDeComposicion, enc: { id: string; client_id: string }, c: ComposicionGuardada, ctx: ContextoDeComposicion, ahora: Date): Promise<PasoDeComposicion> {
  return conLosEfectosQueNoSalen(await pasoQueNoLanza(P, enc, c, ctx, ahora), ctx.planos)
}

async function pasoQueNoLanza(P: PuertosDeComposicion, enc: { id: string; client_id: string }, c: ComposicionGuardada, ctx: ContextoDeComposicion, ahora: Date): Promise<PasoDeComposicion> {
  try {
    return await paso(P, enc, c, ctx, ahora)
  } catch (e) {
    return sinComponer(c, `error inesperado al componer (${e instanceof Error ? e.message : String(e)})`.slice(0, 300), true)
  }
}

/**
 * 21-dic · M4 (2) · 🟡 de CC6/CC7 en #1388 · si la vuelta termina SIN componer (el render no aceptó, falló, no contestó, no terminó, no se bajó o no se
 * guardó, error inesperado, sin subtítulos…), los efectos pedidos tampoco salen: se suma el aviso por pieza (nada en silencio), una sola vez.
 */
function conLosEfectosQueNoSalen(r: PasoDeComposicion, planos: ContextoDeComposicion['planos']): PasoDeComposicion {
  if (!('fin' in r) || r.fin.compuesto?.compuesto !== false) return r
  const a = avisoDeEfectosQueNoSalen(planos, 'la pieza no se compone')
  if (!a || (r.fin.aviso ?? '').includes(a)) return r
  return { ...r, fin: { ...r.fin, aviso: juntar(r.fin.aviso, a), compuesto: { ...r.fin.compuesto, avisos: sinRepetir([...r.fin.compuesto.avisos, a]) } } }
}

async function paso(P: PuertosDeComposicion, enc: { id: string; client_id: string }, c: ComposicionGuardada, ctx: ContextoDeComposicion, ahora: Date): Promise<PasoDeComposicion> {
  const S = P.componerVideo
  if (!S) return sinComponer(c, 'el servicio de render no está configurado', false)
  const iso = ahora.toISOString()
  const vencida = (min: number) => new Date(c.desde).getTime() <= ahora.getTime() - min * 60_000

  if (c.fase === 'analizando') {
    // sin subtítulos: se sigue a rendir en la MISMA vuelta, con el aviso (nunca se inventan)
    // 10-dic · solo subtítulos: sin ellos no hay nada que dibujar, el video unido sale tal cual (sin gastar un render)
    const sinSubtitulos = (motivo: string): Promise<PasoDeComposicion> => c.solo_subtitulos
      ? Promise.resolve({ fin: { ...c.unido, aviso: juntar(c.unido.aviso, ...c.avisos, `el video sale sin subtítulos: ${motivo}`), compuesto: { compuesto: false, motivo: `sin subtítulos: ${motivo}`, pedidos_de_render: c.pedidos_de_render, avisos: c.avisos } }, alarma: null })
      : paso(P, enc, { ...c, fase: 'rindiendo', desde: iso, subtitulos: null, avisos: [...c.avisos, `el video sale sin subtítulos: ${motivo}`] }, ctx, ahora)
    if (!c.analisis_id) {
      const a = await S.analizar({ voz: { nombre: NOMBRE_DEL_UNIDO, url: c.unido.video_url }, musica: null, idioma: ctx.idioma, ...(ctx.vocabulario?.length ? { vocabulario: ctx.vocabulario } : {}) })
      if (a.ok) return { sigue: { ...c, analisis_id: a.id, desde: iso, avisos: ctx.aviso_idioma ? [...c.avisos, ctx.aviso_idioma] : c.avisos } }
      if (a.reintentar && !vencida(MINUTOS_PARA_ANALIZAR)) return { sigue: c }
      return sinSubtitulos(`no se pudo pedir la transcripción (${a.error})`)
    }
    const a = await S.analisis(c.analisis_id)
    if (!a.ok) return a.reintentar && !vencida(MINUTOS_PARA_ANALIZAR) ? { sigue: c } : sinSubtitulos(`no se pudo leer la transcripción (${a.error})`)
    if (a.estado === 'en_fila' || a.estado === 'rindiendo') return vencida(MINUTOS_PARA_ANALIZAR) ? sinSubtitulos(`la transcripción no terminó en ${MINUTOS_PARA_ANALIZAR} min`) : { sigue: c }
    if (a.estado === 'fallido') return sinSubtitulos(`la transcripción falló (${a.error ?? 'sin detalle'})`)
    const segundos = c.clips.reduce((s, x) => s + x.cortar_a_s, 0)
    const l = leerPalabras(a.resultado?.palabras ?? null, { segundos })
    if (!l.ok) return sinSubtitulos(l.motivo)
    const descarte = l.descartadas ? [`la transcripción traía ${l.descartadas} palabra${l.descartadas === 1 ? '' : 's'} sin tiempo válido: no se muestran`] : []
    // 10-dic · E2 · el subtitulado encendido: el borrador va al agente y la composición sigue en `componer_subtitulos` (que rinde con lo que él corrija)
    if (c.para_el_agente) {
      const { para_el_agente: _pa, ...resto } = c
      void _pa
      const oido: OidoDeLaPieza = { palabras: l.palabras.map((p) => ({ texto: p.texto, desde: p.desde, hasta: p.hasta })), texto_oido: a.resultado?.texto_oido ?? null, inicio_de_voz: a.resultado?.inicio_de_voz ?? null }
      return { fin: { ...c.unido, por_subtitular: true, oido, subtitulado_pendiente: { ...resto, fase: 'rindiendo', analisis_id: c.analisis_id, subtitulos: null, avisos: [...c.avisos, ...descarte] } }, alarma: null }
    }
    const grupos = agruparPalabras(l.palabras, ctx.subtitulos ?? 'conversacion', { vertical: esVertical(ctx.relacion) })
    if (!grupos.length) return sinSubtitulos('la transcripción no trajo palabras')
    return paso(P, enc, { ...c, fase: 'rindiendo', desde: iso, subtitulos: grupos, avisos: [...c.avisos, ...descarte] }, ctx, ahora)
  }

  // ── rindiendo
  if (!c.render_id) {
    if (c.pedidos_de_render >= PEDIDOS_DE_RENDER_MAX) return sinComponer(c, `el render falló ${c.pedidos_de_render} veces`, true)
    const m = await ctx.marca()
    const entrada = ctx.entradaDelTexto ? await ctx.entradaDelTexto().catch(() => false) : false
    const encima = ctx.efectosEncima ? await ctx.efectosEncima().catch(() => false) : false
    const caja = ctx.subtituloEnCaja ? await ctx.subtituloEnCaja().catch(() => false) : false
    const { armarVideoCompuesto } = await import('./composicion-del-video')
    const arm = armarVideoCompuesto({ planos: ctx.planos, clips: c.clips, relacion: ctx.relacion, resolucion: ctx.resolucion, nombre_del_video: NOMBRE_DEL_UNIDO, logo: m.logo, firma: m.firma, diseno: m.diseno, subtitulos: c.subtitulos, ...(c.editado ? { editado: c.editado } : {}), ...(c.solo_subtitulos ? { solo_subtitulos: true } : {}), ...(caja ? { estilo_de_subtitulo: 'en_caja' as const } : {}), ...(entrada ? { entrada_del_texto: true } : {}), ...(encima ? { efectos_encima: true } : {}) })
    if (!arm.ok) return sinComponer({ ...c, avisos: sinRepetir([...c.avisos, ...m.avisos, ...(arm.avisos ?? [])]) }, arm.motivo, false)
    const r = await S.rendir({ pedido: arm.pedido, archivos: [{ nombre: NOMBRE_DEL_UNIDO, url: c.unido.video_url }] })
    const pedidos = c.pedidos_de_render + 1
    const avisos = sinRepetir([...c.avisos, ...m.avisos, ...arm.avisos, ...(r.ok && r.fonts_faltantes.length ? [`tipografías del manual que no se pudieron cargar (se dibujó con la de reserva): ${r.fonts_faltantes.join(', ')}`] : []), ...(r.ok && r.aviso_fuente ? [r.aviso_fuente] : [])])
    const conPedido: ComposicionGuardada = { ...c, pedidos_de_render: pedidos, desde: iso, textos: arm.textos, con_cierre: arm.con_cierre, avisos, dibujado: { textos: arm.pedido.textos, cierre: arm.pedido.cierre } }
    if (r.ok) return { sigue: { ...conPedido, render_id: r.id } }
    // el pedido no entró: cuenta como pedido; si quedan y es pasajero, se pide otra vez en la vuelta siguiente
    if (r.reintentar && pedidos < PEDIDOS_DE_RENDER_MAX) return { sigue: { ...conPedido, avisos: [...avisos, `el servicio de render no aceptó el pedido ${pedidos} (${r.error}): se pide otra vez`] } }
    return sinComponer(conPedido, `el servicio de render no aceptó el video (${r.error})`, true)
  }
  // el render pedido falló o se perdió: otro pedido si quedan (en esta misma vuelta), si no, el unido
  const otraVez = (motivo: string) => (c.pedidos_de_render < PEDIDOS_DE_RENDER_MAX
    ? paso(P, enc, { ...c, render_id: null, avisos: [...c.avisos, `el render ${c.pedidos_de_render} falló (${motivo}): se pide otra vez`] }, ctx, ahora)
    : Promise.resolve(sinComponer(c, `el render falló (${motivo})`, true)))
  const st = await S.render(c.render_id)
  if (!st.ok) {
    if (st.reintentar && !vencida(MINUTOS_PARA_RENDIR)) return { sigue: c }
    return st.reintentar ? sinComponer(c, `el servicio de render no contestó en ${MINUTOS_PARA_RENDIR} min (${st.error})`, true) : otraVez(st.error)
  }
  if (st.estado === 'en_fila' || st.estado === 'rindiendo') return vencida(MINUTOS_PARA_RENDIR) ? sinComponer(c, `el render no terminó en ${MINUTOS_PARA_RENDIR} min`, true) : { sigue: c }
  if (st.estado === 'fallido') return otraVez(st.error ?? 'sin detalle')
  const b = await S.bajar(c.render_id)
  if (!b.ok) return b.reintentar && !vencida(MINUTOS_PARA_RENDIR) ? { sigue: c } : sinComponer(c, `no se pudo bajar el video compuesto (${b.error})`, true)
  const nombre = `video-compuesto-${ahora.getTime()}.mp4`
  const g = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}`, [{ nombre, bytes: b.mp4, tipo: 'video/mp4' }])
  if (!g.ok || !g.urls[nombre]) return sinComponer(c, `no se pudo guardar el video compuesto (${g.ok ? 'sin dirección' : g.error})`, true)
  return {
    fin: {
      ...c.unido, video_url: g.urls[nombre], aviso: juntar(c.unido.aviso, ...c.avisos),
      compuesto: { compuesto: true, de: c.unido.video_url, textos: c.textos, con_cierre: c.con_cierre, subtitulos: c.subtitulos?.length ?? null, segundos_de_render: st.segundos_de_render, pedidos_de_render: c.pedidos_de_render, avisos: c.avisos, linea: lineaDeLaPieza(c, ctx) },
    },
    alarma: null,
  }
}
