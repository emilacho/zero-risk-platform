/**
 * LAS PROPUESTAS DEL VIDEO · 16-nov · Sprint 2 · S2-1 (CC1) · decisión de Emilio 21:29 + adendas 21:35 y 21:42: el dueño aprueba PROPUESTAS antes de producir, no piezas ya hechas.
 * La mesa presenta UNA sola vez N propuestas completas (concepto, duración, red, objetivo y su hoja de planos), con su storyboard en borrador; el dueño elige una
 * o deja observaciones (la mesa corrige y vuelve a presentar). Con la elección, la elegida pasa a ser el `guion` y todo lo que sigue corre solo.
 *  · N, la duración y la parada son DATO de la plantilla (`limites.video`): sin `propuestas` (o con 1) la mesa escribe un solo guion, como hasta hoy.
 *  · El traductor sigue tolerante: menos propuestas de las pedidas se AVISA y se presentan las que hay; una propuesta que no se entiende se descarta con aviso.
 * Puro: sin base, sin red, sin modelo.
 */
import { referenciasDeEstiloEncendidas } from './referencias-de-estilo'
import type { Estado, Plantilla } from '../tipos'
import { VIDEO_POR_OMISION, type ParametrosDelVideo } from '../mesa/pedidos'
import { limpiarTexto, separarTitulosPegados, traeCamposDeLaPieza } from '../mesa/traductor'
import { traducirGuion, type TraduccionDeGuion } from './guion'
import { TECHO_DE_LA_PIEZA_S } from './techo-de-la-pieza'
import { catalogoDeEstilos } from './estilos'
import { modelo3dDeLaPropuesta, type Modelo3dDeLaPropuesta } from './modelo-3d-del-plano'
import type { ModeloDe3D } from '../../estudio/catalogo'

export interface PropuestaDeVideo {
  /** «P1», «P2»…: el orden en que la mesa las escribió (la tarjeta del dueño las nombra así) */
  id: string
  nombre: string
  concepto: string
  /** la duración que declaró la propuesta (la del guion manda si no coinciden: se avisa) */
  segundos: number
  red: string
  objetivo: string
  por_que: string
  guion: TraduccionDeGuion
  /** el texto de ESTA propuesta tal como lo escribió la mesa (título, cabecera y hoja): al aprobarse pasa a ser el texto del guion */
  texto: string
  /** 01-dic · M16 C2 · los planos que la mesa propone ensayar en 3D y lo que cuesta llevarlos al clip (la tarjeta lo muestra junto a «Ensayo 3D») · sin planos ensayados, no está */
  ensayo?: EnsayoDeLaPropuesta
  /** 22-dic · «3D desde foto» · los objetos que van en 3D desde la foto real y su costo de lista (la tarjeta lo muestra) · solo con `limites.video.modelo_3d` y si la hoja pide alguno */
  modelo_3d?: Modelo3dDeLaPropuesta
}

/**
 * 01-dic · M16 C2 · lo que el dueño necesita para elegir «ensayo 3D»: qué planos, cuántos segundos van por la ruta con video de referencia y CUÁNTO MÁS cuesta eso.
 * 10-dic · #12 (RESPUESTA de Lenovo 19:58Z, opción 2): la cifra es el EXTRA por llevar el video de referencia, con la tarifa con video del proveedor (la de `costoDelPedido`):
 * antes decía la tarifa del clip normal y el texto se contradecía con su número.
 */
export interface EnsayoDeLaPropuesta {
  planos: number[]
  segundos: number
  /** lo que el proveedor cobra DE MÁS por segundo con video de referencia (tarifa de lista, leída al abrir el encargo), o null si no se pudo leer */
  extra_usd_s: number | null
  /** ese extra por los segundos con ensayo (lista), o null; la cifra que se cobra la da la cotización del proveedor antes de pedir los clips */
  costo_de_lista_usd: number | null
  aviso: string
}

/** US$ con coma decimal, como lo lee el dueño */
const usd = (x: number) => `US$ ${x.toFixed(2).replace('.', ',')}`

/** los planos con ensayo de un guion y su aviso de costo · null si ninguno */
export function ensayoDeLaPropuesta(g: Pick<TraduccionDeGuion, 'planos'>, extra_usd_s: number | null | undefined): EnsayoDeLaPropuesta | null {
  const planos = (g.planos ?? []).filter((p) => p.ensayo)
  if (!planos.length) return null
  const segundos = +planos.reduce((s, p) => s + Math.max(0, p.hasta - p.desde), 0).toFixed(2)
  const extra = typeof extra_usd_s === 'number' && Number.isFinite(extra_usd_s) && extra_usd_s > 0 ? extra_usd_s : null
  const costo = extra === null ? null : +(segundos * extra).toFixed(2)
  const cuales = planos.length === 1 ? `el plano ${planos[0].n}` : `los planos ${planos.map((p) => p.n).join(', ')}`
  const cuanto = costo === null ? 'que cuesta más que el clip normal' : `que cuesta unos ${usd(costo)} más por la pieza (tarifa de lista)`
  return { planos: planos.map((p) => p.n), segundos, extra_usd_s: extra, costo_de_lista_usd: costo, aviso: `Con ensayo 3D, ${cuales} (${segundos} s) ${planos.length === 1 ? 'va' : 'van'} al modelo con el video gris de referencia, ${cuanto}; la cifra exacta la da la cotización del proveedor antes de pedir los clips` }
}

export interface PropuestasDelVideo {
  /** 1 = la primera presentación; sube con cada vuelta por observaciones del dueño */
  ronda: number
  propuestas: PropuestaDeVideo[]
  /** las citas de la integración (`# Citas`), comunes a todas */
  citas: string
  avisos: string[]
}

const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** la duración y las propuestas que dice la plantilla (`limites.video.segundos_min/max/propuestas`); lo que falte o no tenga sentido, lo de siempre */
export function parametrosDelVideo(pl: Pick<Plantilla, 'limites'>): ParametrosDelVideo {
  const v = (pl.limites?.video ?? {}) as Record<string, unknown>
  const ent = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : null)
  // 19-nov · G5b · 🟡 de CC6 (#1201): el mínimo tampoco pasa del techo (si no, el máximo quedaba por debajo del mínimo)
  const min = Math.min(TECHO_DE_LA_PIEZA_S, ent(v.segundos_min) ?? VIDEO_POR_OMISION.segundos_min)
  // 19-nov · G5 · nunca más que el techo de la pieza (lo que aguanta la cadena), aunque la base diga otra cosa
  const max = Math.min(TECHO_DE_LA_PIEZA_S, Math.max(min, ent(v.segundos_max) ?? VIDEO_POR_OMISION.segundos_max))
  return { segundos_min: min, segundos_max: max, propuestas: ent(v.propuestas) ?? VIDEO_POR_OMISION.propuestas, ...(v.componer === true ? { componer: true } : {}), ...(v.locucion === true ? { locucion: true } : {}), ...(v.sonido === true ? { sonido: true } : {}), ...(v.ensayo_3d === true ? { ensayo_3d: true } : {}), ...(v.modelo_3d === true ? { modelo_3d: true } : {}), ...(v.voces_en_la_biblioteca === true ? { voces_en_la_biblioteca: true } : {}), ...(v.material_grabado === true ? { material_grabado: true } : {}), ...(v.pedido_como_el_video === true ? { pedido_como_el_video: true } : {}), ...(v.ultimo_cuadro_continua === true ? { ultimo_cuadro_continua: true } : {}), ...(v.corrida_unica === true ? { corrida_unica: true } : {}),...(Array.isArray(v.estilos) ? { estilos: catalogoDeEstilos(pl.limites as unknown as Record<string, unknown>) } : {}), ...(v.serie_por_etapas === true ? { serie_por_etapas: true } : {}), ...(v.escalera_de_la_historia === true ? { escalera_de_la_historia: true } : {}), ...(v.formato_explicador === true ? { formato_explicador: true } : {}), ...(referenciasDeEstiloEncendidas(pl.limites) ? { referencias_de_estilo: true } : {}), ...(v.pistas_del_plano === true ? { pistas_del_plano: true } : {}), ...(v.golpe_en_los_cortes === true && v.sonido === true ? { golpe_en_los_cortes: true } : {}) }
}

const esTituloDePropuesta = (l: string) => /^\s{0,3}#{1,3}\s*(propuesta|opci[oó]n|camino)\s*\d*\b/i.test(l)
const esTituloDeCitas = (l: string) => /^\s{0,3}#{1,3}\s*citas\b/i.test(l)

/** «Concepto: …», «Duración: 12 s · Red: instagram · Objetivo: …» (en una línea o en varias) */
export function cabecera(lineas: string[]): Record<'concepto' | 'duracion' | 'red' | 'objetivo' | 'por_que', string> {
  const r = { concepto: '', duracion: '', red: '', objetivo: '', por_que: '' }
  const claves: Array<[RegExp, keyof typeof r]> = [[/^(concepto|idea)$/, 'concepto'], [/^(duracion|dura)$/, 'duracion'], [/^(red|plataforma)$/, 'red'], [/^objetivo$/, 'objetivo'], [/^(por que|porque|razon)$/, 'por_que']]
  for (const raw of lineas) {
    if (/^\s{0,3}#/.test(raw)) break // el primer plano: se acabó la cabecera
    for (const trozo of raw.replace(/^\s*[-*•]\s+/, '').split(/\s+·\s+/)) {
      const m = /^\*{0,2}([^:*\n]{2,20}?)\*{0,2}\s*:\s*(.+)$/.exec(trozo.trim())
      const k = m ? claves.find(([re]) => re.test(sinTildes(m[1]).trim()))?.[1] : undefined
      if (m && k && !r[k]) r[k] = limpiarTexto(m[2])
    }
  }
  return r
}

/**
 * La integración de la mesa → las propuestas. `objetivo` = cuántas pidió la plantilla. Si la dirección no escribió títulos de propuesta, el texto entero es UNA
 * propuesta (con aviso si se pedían más). Una propuesta cuyo guion no se entiende se descarta con su motivo; si ninguna se entiende, `ok: false`.
 */
/** un bloque de la integración: el título de la propuesta y sus líneas */
export interface BloqueDePropuesta { titulo: string; lineas: string[] }

/**
 * 17-nov · el corte por propuesta, UNO para video y para imagen (propuestas también en imagen · contrato CC5 v1): parte la integración de la mesa en bloques
 * «# Propuesta N · …» (títulos pegados cortados con el molde de CC3), aparta las citas y AVISA lo que no puede presentar (texto con estructura antes del primer título;
 * sin títulos separados → el texto entero es UNA propuesta, con aviso si se pedían más). Puro.
 */
export function partirEnPropuestas(md: string, objetivo: number): { bloques: BloqueDePropuesta[]; citas: string; avisos: string[] } {
  // 17-nov · REAPERTURA del reel 2ed549cc (arreglo (b) de CC6): un título pegado a mitad de línea («…con sus citas.# Propuesta 1 · …») se corta a su propia línea con el
  // MISMO molde del traductor del kit (CC3 · #1120), sin otra copia; antes la Propuesta 1 entera se tiraba en silencio
  const lineas = separarTitulosPegados(String(md ?? '')).split('\n')
  const avisos: string[] = []
  const bloques: BloqueDePropuesta[] = []
  const citas: string[] = []
  let cur: BloqueDePropuesta | null = null
  let enCitas = false
  for (const l of lineas) {
    if (esTituloDePropuesta(l)) { cur = { titulo: l.replace(/^\s*#+\s*/, '').trim(), lineas: [] }; bloques.push(cur); enCitas = false; continue }
    if (esTituloDeCitas(l) && (bloques.length > 1 || /^\s{0,3}#\s/.test(l))) { enCitas = true; continue }
    if (enCitas) citas.push(l)
    else if (cur) cur.lineas.push(l)
  }
  // (c) lo que hay ANTES del primer título de propuesta no tiene propuesta: si trae estructura de la pieza (un título o campos), se avisa con cuántas líneas; la narración del agente no
  const primera = lineas.findIndex(esTituloDePropuesta)
  if (primera > 0) {
    const antes = lineas.slice(0, primera).join('\n').trim()
    if (antes && (/^\s{0,3}#{1,4}\s+\S/m.test(antes) || traeCamposDeLaPieza(antes))) avisos.push(`texto antes de la primera propuesta: ${antes.split('\n').filter((l) => l.trim()).length} línea(s) con estructura de la pieza y sin título de propuesta, no se presentan («${limpiarTexto(antes).slice(0, 80)}…»)`)
  }
  if (!bloques.length) {
    bloques.push({ titulo: 'Propuesta 1', lineas })
    if (objetivo > 1) avisos.push(`la mesa no escribió propuestas separadas («# Propuesta 1 · …»): se presenta el texto entero como una sola propuesta (se pedían ${objetivo})`)
  }
  return { bloques, citas: citas.join('\n').trim(), avisos }
}

/** (c) «quedan N» dice CUÁLES faltan y por qué (descartadas por su contenido, con su título, y/o la mesa escribió menos títulos); y si sobran, que se presentan todas. Puro */
export function avisosDeCuantasQuedan(objetivo: number, bloques: number, quedan: number, descartadas: string[], porQue: string): string[] {
  const avisos: string[] = []
  if (bloques > 1 && quedan < objetivo) {
    const por = [
      ...(descartadas.length ? [`se descartó ${descartadas.map((x) => `«${x}»`).join(', ')} ${porQue}`] : []),
      ...(bloques < objetivo ? [`la mesa escribió ${bloques} título(s) de propuesta`] : []),
    ]
    avisos.push(`se pidieron ${objetivo} propuestas y quedan ${quedan}${por.length ? ` (${por.join('; ')})` : ''}: se presentan las que hay`)
  }
  if (quedan > objetivo) avisos.push(`la mesa escribió ${quedan} propuestas (se pidieron ${objetivo}): se presentan todas`)
  return avisos
}

/** el nombre de la propuesta: su título sin «Propuesta N ·» */
export const nombreDeLaPropuesta = (titulo: string, id: string): string => limpiarTexto(titulo.replace(/^(propuesta|opci[oó]n|camino)\s*\d*\s*[·:–—-]?\s*/i, '')) || id

/**
 * La integración de la mesa → las propuestas. `objetivo` = cuántas pidió la plantilla. Si la dirección no escribió títulos de propuesta, el texto entero es UNA
 * propuesta (con aviso si se pedían más). Una propuesta cuyo guion no se entiende se descarta con su motivo; si ninguna se entiende, `ok: false`.
 */
export function traducirPropuestas(md: string, o: { objetivo: number; /** 21-dic · M1 · `limites.video.pedido_como_el_video`: papel de cada foto y «## Lo que no cambia» obligatorios */ pedidoComoElVideo?: boolean; /** 10-dic · #12 · lo que cuesta DE MÁS por segundo el clip con video de referencia (para el aviso del ensayo) */ extraEnsayoUsdS?: number | null; segundosMin?: number; segundosMax?: number; ronda?: number; /** 29-nov · M3 · las claves del catálogo de estilos vigente (cada propuesta trae su «## Estilo») */ estilos?: readonly string[]; /** 30-nov · M15 · el estilo que fijó la guía de la campaña */ estiloDeLaCampana?: string; /** 22-dic · M10 (c) · «Continúa» en cada plano */ ultimoCuadroContinua?: boolean; /** 22-dic · «3D desde foto» · el modelo de imagen a 3D de la plantilla, solo con `limites.video.modelo_3d` (sin él, la propuesta no lleva costo del 3D) */ modelo3d?: ModeloDe3D; /** 22-dic · M10 (b) · la serie por etapas */ seriePorEtapas?: boolean; /** 22-dic · S4-03 · la escalera de la historia */ escaleraDeLaHistoria?: boolean; /** 22-dic · S4-01 · las pistas del plano */ pistasDelPlano?: boolean; /** 30-dic · ORDEN (C) · lee «## Sonido de los cortes» de cada propuesta */ golpeEnLosCortes?: boolean }): { ok: true; resultado: PropuestasDelVideo } | { ok: false; motivo: string; avisos: string[] } {
  const { bloques, citas, avisos } = partirEnPropuestas(md, o.objetivo)
  const propuestas: PropuestaDeVideo[] = []
  const descartadas: string[] = []
  for (const b of bloques) {
    const g = traducirGuion(b.lineas.join('\n'), { maxPreguntas: 0, ...(o.segundosMin ? { segundosMin: o.segundosMin } : {}), ...(o.segundosMax ? { segundosMax: o.segundosMax } : {}), ...(o.pedidoComoElVideo ? { pedidoComoElVideo: true } : {}), ...(o.estilos ? { estilos: o.estilos } : {}), ...(o.estiloDeLaCampana ? { estiloDeLaCampana: o.estiloDeLaCampana } : {}), ...(o.ultimoCuadroContinua === true ? { ultimoCuadroContinua: true } : {}), ...(o.seriePorEtapas === true ? { seriePorEtapas: true } : {}), ...(o.escaleraDeLaHistoria === true ? { escaleraDeLaHistoria: true } : {}), ...(o.pistasDelPlano === true ? { pistasDelPlano: true } : {}), ...(o.golpeEnLosCortes === true ? { golpeEnLosCortes: true } : {}) })
    const id = `P${propuestas.length + 1}`
    if (!g.ok) { avisos.push(`«${b.titulo}» se descartó: ${g.motivo ?? 'no se pudo traducir su guion'}`); descartadas.push(b.titulo); continue }
    const c = cabecera(b.lineas)
    const nombre = nombreDeLaPropuesta(b.titulo, id)
    const declarados = /(\d+)\s*s\b/i.exec(c.duracion)
    if (declarados && Number(declarados[1]) !== g.segundos) g.avisos.push(`la propuesta dice ${declarados[1]} s y su guion dura ${g.segundos} s: vale el guion`)
    const ensayo = ensayoDeLaPropuesta(g, o.extraEnsayoUsdS)
    const modelo_3d = o.modelo3d ? modelo3dDeLaPropuesta(g.planos ?? [], o.modelo3d) : null
    propuestas.push({ id, nombre, concepto: c.concepto, segundos: g.segundos, red: c.red, objetivo: c.objetivo, por_que: c.por_que, guion: g, texto: [`# ${b.titulo}`, ...b.lineas].join('\n').trim(), ...(ensayo ? { ensayo } : {}), ...(modelo_3d ? { modelo_3d } : {}) })
  }
  if (!propuestas.length) return { ok: false, motivo: 'ninguna propuesta trae un guion que se entienda', avisos }
  avisos.push(...avisosDeCuantasQuedan(o.objetivo, bloques.length, propuestas.length, descartadas, 'por su guion'))
  return { ok: true, resultado: { ronda: o.ronda ?? 1, propuestas, citas, avisos } }
}

/** el artefacto de la aprobación del dueño (lo escribe el paso `aprobar_propuestas` cuando llega la respuesta) */
export interface AprobacionDePropuestas {
  estado: 'esperando' | 'aprobada' | 'observaciones'
  /** la propuesta elegida (solo `aprobada`) */
  propuesta_id?: string
  /** lo que el dueño pidió cambiar (solo `observaciones`; vuelve a la mesa) */
  observaciones?: string
  ronda: number
  /** 30-nov · decisión de Emilio · el dueño eligió, al aprobar, si el video lleva texto animado (la composición con la marca). Sin el dato (aprobaciones de antes), manda la plantilla */
  texto_animado?: boolean
  /** 01-dic · M16 C2 · el dueño eligió, al aprobar, que el clip lleve el ensayo 3D gris como video de referencia (cuesta más). Sin el dato: no */
  ensayo_3d?: boolean
  /** 10-dic · botón «Subtítulos» (boceto aprobado por Emilio 18:34Z) · el dueño eligió, al aprobar, si la pieza lleva subtítulos. Sin el dato (aprobaciones de antes), manda el guion («## Subtítulos») */
  subtitulos?: boolean
  /** 21-dic · M3 (ii) · Lenovo 22:55Z («Emilio elige en las propuestas») · la clave del estilo del catálogo que el dueño eligió en la prueba de estilos. Sin el dato: el de la propuesta */
  estilo?: string
  /**
   * 01-dic · voz a pedido (boceto aprobado por Emilio 07:56Z: «en cada pieza se puede cambiar la voz desde la biblioteca») · la voz que el dueño eligió al aprobar:
   * el id de una voz de la biblioteca (`src/lib/voz/biblioteca.ts`), o null = «Sin voz» (la pieza sale sin locución). Sin el dato (aprobaciones de antes), manda la voz del cliente.
   */
  voz?: string | null
  /** 21-dic · (c) calidad del video (boceto aprobado por Emilio 20:52Z) · la que el dueño eligió al aprobar. Sin el dato, manda la plantilla. La lee `calidadDeLaPieza` */
  calidad?: CalidadDelVideo
  /** 21-dic · (c) las redes de la pieza (boceto aprobado por Emilio 20:52Z): una o más proporciones; el mismo video se recorta a cada una (el recorte es de CC4, S4-14 e).
   *  Sin el dato, la proporción del encargo. La lee `formatosDeLaPieza` */
  formatos?: FormatoDeLaPieza[]
}

/** 21-dic · (c) las calidades que se pueden elegir HOY (el «1080p escalado» espera a que el escalador exista y esté medido) */
export const CALIDADES_DEL_VIDEO = ['720p', '1080p'] as const
export type CalidadDelVideo = (typeof CALIDADES_DEL_VIDEO)[number]
/** 21-dic · (c) las redes del boceto: Reels · TikTok · Shorts (9:16), Feed 4:5 y Feed 1:1 */
export const FORMATOS_DE_LA_PIEZA = ['9:16', '4:5', '1:1'] as const
export type FormatoDeLaPieza = (typeof FORMATOS_DE_LA_PIEZA)[number]
export const esCalidadDelVideo = (x: unknown): x is CalidadDelVideo => typeof x === 'string' && (CALIDADES_DEL_VIDEO as readonly string[]).includes(x)
/** una lista válida de formatos: no vacía, solo los conocidos, sin repetir */
export const sonFormatosDeLaPieza = (x: unknown): x is FormatoDeLaPieza[] =>
  Array.isArray(x) && x.length > 0 && x.every((f) => typeof f === 'string' && (FORMATOS_DE_LA_PIEZA as readonly string[]).includes(f)) && new Set(x).size === x.length

/**
 * La fase de la producción, UNA sola verdad para todos los pasos (las imágenes clave de CC2 en borrador o en final, el clip de CC3):
 *  · `propuesta` = hay propuestas y todavía no hay una aprobada (todo lo que se fabrique es borrador);
 *  · `final` = hay una aprobada, o el encargo no tiene propuestas (lo de hoy).
 */
export function faseDeLaProduccion(e: Pick<Estado, 'artefactos'>): 'propuesta' | 'final' {
  // 17-nov · también las propuestas de IMAGEN (contrato CC5 v1): la misma verdad para el borrador y la final de kit, carrusel y foto
  if (!e.artefactos?.propuestas_video && !e.artefactos?.propuestas_imagen) return 'final'
  const a = e.artefactos.aprobacion_propuestas?.datos as Partial<AprobacionDePropuestas> | undefined
  return a?.estado === 'aprobada' ? 'final' : 'propuesta'
}

/** 21-dic · M3 (ii) · una clave de estilo bien formada (que exista en el catálogo lo decide quien fabrica: el catálogo es de la plantilla) */
export const esClaveDeEstilo = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9_]{1,40}$/.test(x)
