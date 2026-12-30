/**
 * VIDEO PLANO POR PLANO · 11-nov · GO Lenovo 16:43 (decisión de Emilio 16:41, camino B: «primero saquemos material premium sin ver el dinero»).
 * Del guion de la mesa → UN pedido por plano: con su foto propia (imagen a video) o, si el plano no tiene foto, desde su texto. Cada plano dura lo que pide
 * el guion; si pide menos que el mínimo del proveedor (4 s), se genera de 4 s y al unir se corta a lo que pide el guion (`cortar_a_s`). Genérico: cualquier
 * cliente, cualquier cantidad de planos. Puro: sin base, sin red, sin modelo.
 */
import { createHash } from 'node:crypto'
import { lineaDeLaEtapa } from './serie'
import { MODELO_APROBADO, RELACION_POR_FORMATO, RESOLUCION_APROBADA, armarPedidoDePlano, fichaPorOmision, type CatalogoDeModelos } from '../../video/parametros'
import type { BriefLeido } from '../brief'
import type { FotoEtiquetada } from '../fotos'
import { buscarFotoPropia, formatoDeVideo, fotosPropiasConDireccion } from './pedido'
import { fichasDeLaPieza, referenciasDelPlano, type FichaDePersonaje } from './ficha'
import { personajeDeLaFigura, type Plano, type TraduccionDeGuion } from './guion'
import { lineaDeAudio } from './audio-del-clip'
import { columnasDelClip } from './pistas'
import { avisoDeImagenDentroDeLaCorrida, corridasDeLaHoja, duracionDelPlano, textoDeLaCorrida } from './corrida'
import { textoDelVideoDeReferencia, type VideoDeReferencia } from './video-de-referencia'
import { COLOR_EN_INGLES, type EscenaDelPlano } from './ensayo-3d'

/**
 * 21-dic · M1 (4) · decisión de Emilio 21:21Z: «no copies este tramo» y «enlace figura de color → personaje» (reel 10: «Mapa de color a personaje»).
 * La referencia del ensayo de un plano + qué figura es quién (su color en inglés → lo que la mesa escribió en `es`) + los tramos de la escena que no se copian,
 * que tienen que caer dentro del ensayo. Solo con el interruptor: el artefacto del ensayo no cambia.
 */
export function referenciaComoElVideo(r: VideoDeReferencia, escena: EscenaDelPlano, segundos: number, /** 22-dic · M16 (A) · CC4 · el personaje del plano que es esa figura: su nombre (como lo dice la ficha) y sus imágenes en el pedido · sin él, lo que escribió la mesa */ personajeDe?: (es: string) => { nombre: string; imagenes: number[] } | null): VideoDeReferencia {
  const figuras = (escena.figuras ?? []).map((f) => {
    const q = personajeDe?.(f.es)
    return { color: COLOR_EN_INGLES[f.color] ?? String(f.color), es: q ? `«${q.nombre}»` : f.es, ...(q?.imagenes.length ? { imagenes: q.imagenes } : {}) }
  })
  const no_copiar = [...(r.no_copiar ?? []), ...(escena.no_copiar ?? [])]
  return { ...r, ...(figuras.length ? { figuras } : {}), ...(no_copiar.length ? { no_copiar } : {}), duracion_s: segundos }
}

export interface PedidoDePlano {
  /** número del plano en el guion (el orden de la unión) */
  n: number
  prompt: string
  formato: string
  /** lo que se le pide al proveedor (4–30 s) */
  segundos: number
  /** lo que dura el plano en el guion: al unir, el clip se corta a esto (si es igual a `segundos`, no se corta) */
  cortar_a_s: number
  resolucion: string
  relacion: string
  audio: true
  /** la foto propia del plano (0 o 1): con foto va por imagen a video; la foto tiene que llegar ENCUADRADA a `relacion` (esa ruta no admite proporción) */
  fotos: string[]
  /** el id que citó el guion y no se halló entre las propias (el plano sale desde su texto) */
  foto_no_hallada: string | null
  plano: true
  /** 17-nov · T1b · el modelo del catálogo con que se abrió el encargo: la ruta usa ESE (no el por omisión vigente al enviar) */
  modelo?: string
  /** clave idempotente del plano: `<clave del guion>:p<n>` */
  clave: string
  /** 17-nov · S2-4 · de dónde sale el primer cuadro del clip: su imagen clave final (#1072/#1076), la foto propia del plano o solo el texto */
  primer_cuadro: 'imagen_clave' | 'foto_propia' | 'texto' | /** 22-dic · M10 (c) · el último cuadro real del clip del plano anterior */ 'ultimo_cuadro_del_anterior'
  /**
   * 17-nov · S2-4 tramo 3 · la HUELLA del contenido del clip: lo que decide qué genera el proveedor (el primer cuadro ORIGINAL —antes del encuadre—, el texto, el formato,
   * los segundos, la resolución, la proporción y el audio). Mismo contenido = misma huella, en este encargo o en otro del mismo cliente: un clip ya pagado se reutiliza.
   */
  huella: string
  /** 17-nov · S2-4 tramo 4 · el plano es del BORRADOR de esta propuesta («P1»…): el lote se une por propuesta */
  propuesta?: string
  /** 17-nov · Sprint 3 · T2 · la ficha de los personajes del plano (después de su foto): con ella el clip va por `reference-to-video` */
  referencias?: string[]
  /** 17-nov · Sprint 3 · T2 · los personajes que salen en el plano (ids de la hoja) */
  personajes?: string[]
  /** 01-dic · M16 · el ensayo 3D gris del plano como video de referencia (con él el clip va por `reference-to-video`) */
  videos?: Array<{ url: string; segundos: number }>
  /** 29-nov · M1 · el texto no entraba entero en el tope del modelo: se dejó fuera, ENTERO, lo de la pieza (lo que no cambia y, si hizo falta, la ficha técnica) para que el texto del plano llegue completo */
  fuera_del_texto?: Array<'lo_que_no_cambia' | 'ficha_tecnica'>
  /** 22-dic · Sprint 3 · M10 (c) · la escena sigue del plano anterior (su número): el clip ESPERA a ese y arranca de su último cuadro real (`continuidad.ts`) · lo leen `enviarPlanos` y `sondearPlanos` */
  continua_de?: number
  /** 22-dic · Sprint 3 · M10 (a) · el clip es UNA corrida de varios planos seguidos (sus números, en orden; el primero es `n`): `cortar_a_s` es la suma · lo leen la unión (un clip) y la hoja del envío */
  corrida?: number[]
  /** 22-dic · M10 (c) · respaldo B: la imagen de cierre del plano anterior, si el último cuadro real no se puede sacar */
  respaldo_de_cierre?: string
}

/** la huella del contenido de un clip (ver `PedidoDePlano.huella`) · el cliente no entra: la búsqueda en el libro ya filtra por cliente */
export function huellaDelClip(c: { fuente: string | null; prompt: string; formato: string; segundos: number; resolucion: string; relacion: string; audio: boolean; /** Sprint 3 · T2 · la ficha del clip (sin ficha, la huella es la de siempre: los clips pagados se siguen reutilizando) */ referencias?: string[]; /** Sprint 3 · T1b · el modelo que lo genera (con el aprobado de siempre, la huella es la de siempre: los clips pagados se siguen reutilizando) */ modelo?: string; /** 01-dic · M16 · el ensayo del clip (sin ensayo, la huella es la de siempre) */ videos?: Array<{ url: string; segundos: number }> }): string {
  const base: unknown[] = ['clip.v1', c.fuente, c.prompt, c.formato, c.segundos, c.resolucion, c.relacion, c.audio]
  if (c.referencias?.length) base.push(c.referencias)
  if (c.videos?.length) base.push({ videos: c.videos.map((x) => [x.url, x.segundos]) })
  if (c.modelo && c.modelo !== MODELO_APROBADO) base.push({ modelo: c.modelo })
  return createHash('sha256').update(JSON.stringify(base)).digest('hex').slice(0, 40)
}

/** la imagen clave de un plano tal como la deja el paso `imagenes_clave` (solo hace falta su primer cuadro) */
export interface PrimerCuadro { n: number; url: string }

/** cuánto dura un plano en el guion (entero ≥ 1) · vive en `corrida.ts` (una sola cuenta para la corrida y el pedido) */
export { duracionDelPlano }

/**
 * el texto de UN plano para el modelo: lo que se ve, la cámara y el audio del video entero (para que los clips suenen parecido).
 * 17-nov · S2-5 (aviso de CC2) · el texto en pantalla NO va al modelo: se compone después, por código, con la marca (la regla fija del pedido dice «sin texto en pantalla»).
 */
export function promptDelPlano(p: Plano, audio: string, max = 3600, musicaPropia = false): string {
  // 22-dic · Sprint 4 · S4-01 (e) · sin imagen clave: lo que se ve + las columnas (lo libre de la hoja habla desde el cuadro clave: aquí no va). Sin recorte (G9): si no cabe, lo dice `armarPedidoDePlano`
  const col = columnasDelClip({ ...p, prompt_video: undefined })
  if (col) return [p.se_ve, col, lineaDeAudio(audio, musicaPropia)].filter(Boolean).join('\n')
  const t = [
    p.se_ve,
    p.movimiento ? `Cámara: ${p.movimiento}.` : '',
    lineaDeAudio(audio, musicaPropia),
  ].filter(Boolean).join(' ')
  return t.slice(0, max)
}

/**
 * 17-nov · S2-4 · el texto del CLIP cuando arranca de su imagen clave: el «Prompt de video» de la hoja (S2-1: solo movimiento y cámara, el proceso de la acción
 * y su estado final; lo que se ve ya está en el cuadro) + el audio del video entero. Sin ese campo, el de siempre (`promptDelPlano`).
 */
export function promptDelClip(p: Plano, audio: string, max = 3600, musicaPropia = false): string {
  const pv = typeof p.prompt_video === 'string' ? p.prompt_video.trim() : ''
  if (!pv) return promptDelPlano(p, audio, max, musicaPropia)
  // 22-dic · Sprint 4 · S4-01 (e) · con las pistas del plano (solo existen con `limites.video.pistas_del_plano`), el clip sale de las columnas; lo libre va debajo como detalle
  const col = columnasDelClip(p)
  if (col) return musicaPropia ? [col, lineaDeAudio(audio, true)].join('\n') : [col, audio ? `Audio: ${audio}` : 'Audio: música o sonido ambiente acorde a la escena.'].join('\n')
  // 30-nov · M6 · con música propia, sin recorte nuevo (G9): si el tramo no cabe, lo dice `armarPedidoDePlano` (tope de 4000) en vez de cortarlo callado
  if (musicaPropia) return [pv, lineaDeAudio(audio, true)].join(' ')
  return [pv, audio ? `Audio: ${audio}` : 'Audio: música o sonido ambiente acorde a la escena.'].join(' ').slice(0, max)
}

/** el buscador de fotos por omisión: el MISMO del pedido de una toma (#1047 · id exacto o nombre corto que empieza una sola foto propia; uno ambiguo no se adivina) */
export function buscadorDeFotos(fotos: FotoEtiquetada[]): (id: string) => string | null {
  const propias = fotosPropiasConDireccion(fotos)
  return (id) => { const h = buscarFotoPropia(id, propias); return h && 'url' in h ? h.url : null }
}

/**
 * 29-nov · Sprint 3 · M1 · la ficha técnica del plano (reels 10 y 25: el modelo lee qué es la toma) y lo que no cambia en la pieza, idéntico en todos los planos.
 * El estilo y la acción siguen siendo del plano (su «Prompt de video»): aquí no se agrega ningún adjetivo. Nada se recorta (G9): si no entra, sale entero (ver `textoDelClip`).
 */
/** 21-dic · M1 (2) · Lenovo 22:30Z: los cuadros por segundo que se piden son los de la entrega (el unidor sale a 30: `video-unir.ts` FPS), para no convertir */
export const CUADROS_POR_SEGUNDO_DEL_CLIP = 30
/** 21-dic · M1 · el interruptor `limites.video.pedido_como_el_video`: solo `true` exacto (apagado en todas las plantillas) */
export const pedidoComoElVideoEncendido = (pl: { limites?: unknown }): boolean => (((pl.limites ?? {}) as { video?: { pedido_como_el_video?: unknown } }).video?.pedido_como_el_video === true)
/** 21-dic · M1 (2) · con `pedido_como_el_video` (`relacion` y `fps`): «Shot 1 of 3 · 4 s · 9:16 · 30 fps · …», como el reel 10 («13 seconds, 4:3, 24fps») · sin ellos, la de siempre */
export const fichaTecnicaDelClip = (p: Pick<Plano, 'n'>, o: { total: number; segundos: number; relacion?: string; fps?: number }): string =>
  `Shot ${p.n} of ${o.total} · ${o.segundos} s${o.relacion && o.fps ? ` · ${o.relacion} · ${o.fps} fps` : ''} · one continuous take, no cuts inside this shot.`
export const loQueNoCambiaDelClip = (noCambia: string | undefined): string => {
  const t = typeof noCambia === 'string' ? noCambia.trim() : ''
  return t ? `Fixed for every shot of this piece (keep it identical): ${t}` : ''
}
export function cabeceraDelClip(p: Pick<Plano, 'n'>, o: { total: number; segundos: number; no_cambia?: string }): string {
  return [fichaTecnicaDelClip(p, o), loQueNoCambiaDelClip(o.no_cambia)].filter(Boolean).join('\n')
}

/** el tope de texto del modelo de video (lo valida `armarPedidoDePlano` en video/parametros.ts: de 10 a 4000 caracteres) */
export const TOPE_DEL_TEXTO_DEL_CLIP = 4000
/**
 * 29-nov · M1 (🔴 de CC6 a #1295) · el texto del plano por prioridad, sin cortar nada: el texto del plano SIEMPRE va entero; delante, la ficha técnica y lo que no cambia
 * si caben con la ficha de personajes. Si no caben, sale primero lo que no cambia (entero) y después la ficha técnica; el pedido dice qué quedó fuera.
 */
export function textoDelClip(o: { plano: string; ficha_tecnica: string; no_cambia: string; personajes: string }): { texto: string; fuera: Array<'lo_que_no_cambia' | 'ficha_tecnica'> } {
  const junto = (xs: string[]) => xs.filter(Boolean).join('\n\n')
  const cabe = (cab: string) => junto([o.personajes, cab, o.plano]).length <= TOPE_DEL_TEXTO_DEL_CLIP
  const opciones: Array<{ cab: string; fuera: Array<'lo_que_no_cambia' | 'ficha_tecnica'> }> = [
    { cab: [o.ficha_tecnica, o.no_cambia].filter(Boolean).join('\n'), fuera: [] },
    { cab: o.ficha_tecnica, fuera: o.no_cambia ? ['lo_que_no_cambia'] : [] },
    { cab: '', fuera: [...(o.no_cambia ? ['lo_que_no_cambia' as const] : []), 'ficha_tecnica'] },
  ]
  const elegida = opciones.find((x) => cabe(x.cab)) ?? opciones[2]
  return { texto: junto([elegida.cab, o.plano]), fuera: elegida.fuera }
}

export function pedidosPorPlano(o: {
  guion: Pick<TraduccionDeGuion, 'planos' | 'audio' | 'personajes' | 'no_cambia' | 'serie'>
  brief: Pick<BriefLeido, 'formato' | 'red'>
  fotos: FotoEtiquetada[]
  clave: string
  resolucion?: string
  relacion?: string
  /** cómo se halla la dirección de una foto citada por el guion · por omisión, el de #1047 (exacto o nombre corto único) */
  buscarFoto?: (id: string) => string | null
  /** 17-nov · S2-4 · las imágenes clave FINALES vigentes: la de cada plano es el primer cuadro de su clip (manda sobre la foto propia, que ya fue su referencia) */
  imagenesClave?: PrimerCuadro[]
  /** 17-nov · T1 · el catálogo de modelos que leyó el encargo al abrir (el MISMO que valida la ruta); sin él, el del código */
  catalogo?: CatalogoDeModelos
  /** 29-nov · M2 · las láminas de los elementos creados de esta hoja (las de su propuesta en el borrador; las de la pieza en final) */
  kits?: Array<{ id: string; url: string; cara?: string }>
  /** 30-nov · M6 · la pieza trae música propia (va una vez sobre el video unido): cada clip pide solo el sonido de la escena · apagado = como hoy */
  musica_propia?: boolean
  /**
   * 01-dic · M16 · el ensayo 3D gris de los planos que lo llevan (lo decidió la mesa, plano por plano): su dirección pública, su duración
   * y qué se toma de él. El texto de `textoDelVideoDeReferencia` va delante del pedido; sin ensayos, todo como hoy.
   */
  ensayos?: Array<{ n: number; url: string; segundos: number; referencia: VideoDeReferencia }>
  /** 22-dic · M10 (b) · `limites.video.serie_por_etapas`: cada etapa de la serie lleva su línea (qué cambia, y el encuadre y la luz palabra por palabra) · apagado = como hoy */
  serie_por_etapas?: boolean
  /** 22-dic · M10 (c) · `limites.video.ultimo_cuadro_continua`: el plano que dice «Continúa» espera al anterior; `cierres` = la imagen de cierre de cada plano largo (respaldo B) */
  continuidad?: { cierres: Array<{ n: number; url: string }> }
  /** 22-dic · M10 (a) · `limites.video.corrida_unica`: los planos seguidos que dicen «Continúa» van en UN clip con un tramo por plano (`corrida.ts`) */
  corridaUnica?: boolean
  /** 21-dic · M1 · `limites.video.pedido_como_el_video` (decisión de Emilio 21:21Z «corregir para que quede como el video») · apagado = como hoy */
  pedido_como_el_video?: boolean
}): { ok: true; pedidos: PedidoDePlano[]; /** Sprint 3 · T2 · las fichas de la pieza (vacío si la hoja no trae personajes) */ fichas: FichaDePersonaje[]; /** 22-dic · M10 (a) · lo que la corrida dejó sin usar (nunca en silencio) */ avisos?: string[] } | { ok: false; errores: string[] } {
  const ficha = fichaPorOmision(o.catalogo)
  const planos = [...(o.guion.planos ?? [])].sort((a, b) => a.n - b.n || a.desde - b.desde)
  if (!planos.length) return { ok: false, errores: ['el guion no tiene planos'] }
  const buscar = o.buscarFoto ?? buscadorDeFotos(o.fotos)
  const formato = formatoDeVideo(o.brief)
  const errores: string[] = []
  const pedidos: PedidoDePlano[] = []
  // Sprint 3 · T2 · la ficha de cada personaje (fotos propias que la hoja le nombra o la imagen clave de su primer plano) · sin «## Personajes», ninguna
  const fichas = fichasDeLaPieza({ personajes: o.guion.personajes, planos, buscarFoto: buscar, imagenesClave: o.imagenesClave, ...(o.kits?.length ? { kits: o.kits } : {}) })
  // 22-dic · M10 (a) · las corridas (grupos de 2 o más planos seguidos que continúan y caben en un clip); el ensayo 3D va siempre aparte
  const corridas = o.corridaUnica ? corridasDeLaHoja(planos, ficha.segundos_max, new Set((o.ensayos ?? []).map((e) => e.n))) : []
  const cabezaDe = new Map(corridas.flatMap((g) => g.map((n) => [n, g[0]] as const)))
  const avisos: string[] = []
  for (const [ip, p] of planos.entries()) {
    // dentro de una corrida (no su primer plano): su tramo ya va en el clip de la corrida
    if ((cabezaDe.get(p.n) ?? p.n) !== p.n) continue
    const grupo = corridas.find((g) => g[0] === p.n)
    const miembros = grupo ? grupo.map((n) => planos.find((x) => x.n === n)!) : null
    const dura = miembros ? miembros.reduce((s, x) => s + duracionDelPlano(x), 0) : duracionDelPlano(p)
    // 22-dic · M10 (c) · de qué plano continúa (el anterior de la lista) y su imagen de cierre (respaldo B)
    const anterior0 = o.continuidad && p.continua && ip > 0 ? planos[ip - 1] : undefined
    const anterior = anterior0 ? planos.find((x) => x.n === (cabezaDe.get(anterior0.n) ?? anterior0.n)) : undefined
    const cierre = anterior0 ? o.continuidad?.cierres.find((x) => x.n === anterior0.n && typeof x.url === 'string' && x.url.trim() !== '')?.url : undefined
    if (dura > ficha.segundos_max) { errores.push(`el plano ${p.n} dura ${dura} s y el modelo admite hasta ${ficha.segundos_max} s por plano`); continue }
    const ic = (o.imagenesClave ?? []).find((x) => x.n === p.n && typeof x.url === 'string' && x.url.trim() !== '')
    for (const m of miembros?.slice(1) ?? []) if (m.foto_id || (o.imagenesClave ?? []).some((x) => x.n === m.n && typeof x.url === 'string' && x.url.trim() !== '')) avisos.push(avisoDeImagenDentroDeLaCorrida(m.n, p.n))
    const url = ic ? ic.url : p.foto_id ? buscar(p.foto_id) : null
    const primer_cuadro: PedidoDePlano['primer_cuadro'] = ic ? 'imagen_clave' : url ? 'foto_propia' : 'texto'
    // Sprint 3 · T2 · cuántas imágenes admite el modelo que se va a usar: la ficha del catálogo del encargo (el mismo que valida la ruta · CC7 sobre #1108)
    const ref = referenciasDelPlano(miembros ? { n: p.n, personajes: [...new Set(miembros.flatMap((x) => x.personajes ?? []))] } : p, fichas, url, ficha.referencias_max)
    // 01-dic · M16 · el ensayo del plano: su texto (para qué sirve y qué no se dibuja de él) va delante, junto a la ficha de los personajes
    // 22-dic · M16 (A) · CC4 · cada figura del ensayo que es un personaje del plano lleva su nombre y el número de su lámina en este mismo pedido
    const personajeDe = (es: string) => { const id = personajeDeLaFigura(es, p.personajes ?? []); const f = id ? fichas.find((x) => x.id === id) : undefined; return f ? { nombre: f.nombre, imagenes: ref.imagenes_de[f.id] ?? [] } : null }
    const ensayo = ensayoDelPlano(p.n, o.ensayos, o.pedido_como_el_video === true ? p.ensayo : undefined, personajeDe)
    if (ensayo && !ensayo.ok) { errores.push(...ensayo.errores.map((e) => `plano ${p.n}: ${e}`)); continue }
    // 22-dic · M10 (b) · la etapa del plano: la MISMA línea que su imagen clave (el clip no ve las otras etapas: el encuadre y la luz se le repiten palabra por palabra)
    const etapa = o.serie_por_etapas === true && p.etapa && o.guion.serie ? lineaDeLaEtapa(p.etapa, o.guion.serie) : ''
    const delante = [ensayo?.texto ?? '', ref.texto, etapa].filter(Boolean).join('\n\n')
    // 29-nov · M1 · la ficha técnica y lo que no cambia van delante del texto del plano, sin desplazarlo (`textoDelClip`)
    const conLaPieza = textoDelClip({ plano: miembros ? textoDeLaCorrida(miembros, o.guion.audio, o.musica_propia === true) : ic ? promptDelClip(p, o.guion.audio, undefined, o.musica_propia === true) : promptDelPlano(p, o.guion.audio, undefined, o.musica_propia === true), ficha_tecnica: fichaTecnicaDelClip(p, { total: planos.length, segundos: dura, ...(o.pedido_como_el_video === true ? { relacion: o.relacion ?? RELACION_POR_FORMATO[formato] ?? '9:16', fps: CUADROS_POR_SEGUNDO_DEL_CLIP } : {}) }), no_cambia: loQueNoCambiaDelClip(o.guion.no_cambia), personajes: delante })
    const delClip = conLaPieza.texto
    const v = armarPedidoDePlano({ prompt: delante ? `${delante}\n\n${delClip}` : delClip, formato, segundos: Math.max(ficha.segundos_min, dura), resolucion: o.resolucion ?? RESOLUCION_APROBADA, ...(o.relacion ? { relacion: o.relacion } : {}), audio: true, fotos: url ? [url] : [], ...(ref.urls.length ? { referencias: ref.urls } : {}), ...(ensayo?.ok ? { videos: [ensayo.video] } : {}) }, o.catalogo)
    if (!v.ok) { errores.push(...v.errores.map((e) => `plano ${p.n}: ${e}`)); continue }
    const referencias = v.pedido.referencias ?? []
    const videos = v.pedido.videos ?? []
    pedidos.push({ n: p.n, prompt: v.pedido.prompt, formato: v.pedido.formato, segundos: v.pedido.segundos, cortar_a_s: dura, resolucion: v.pedido.resolucion, relacion: v.pedido.relacion, audio: true, fotos: v.pedido.fotos, foto_no_hallada: p.foto_id && !url && !ic ? p.foto_id : null, plano: true, clave: `${o.clave}:p${p.n}`, primer_cuadro, huella: huellaDelClip({ fuente: url, prompt: v.pedido.prompt, formato: v.pedido.formato, segundos: v.pedido.segundos, resolucion: v.pedido.resolucion, relacion: v.pedido.relacion, audio: v.pedido.audio === true, referencias, modelo: v.pedido.modelo, videos }), modelo: v.pedido.modelo, ...(referencias.length ? { referencias } : {}), ...(videos.length ? { videos } : {}), ...(p.personajes?.length ? { personajes: p.personajes } : {}), ...(conLaPieza.fuera.length ? { fuera_del_texto: conLaPieza.fuera } : {}), ...(anterior ? { continua_de: anterior.n, ...(cierre ? { respaldo_de_cierre: cierre } : {}) } : {}), ...(miembros ? { corrida: miembros.map((x) => x.n) } : {}) })
  }
  if (errores.length) return { ok: false, errores }
  return { ok: true, pedidos, fichas, ...(avisos.length ? { avisos } : {}) }
}

/**
 * 01-dic · M16 · el ensayo de un plano: ninguno (sin ensayos o sin ensayo para ese plano), o su video y el texto que lo acompaña.
 * Dos ensayos para el mismo plano es un error (no se elige uno a ciegas). El texto lo arma `textoDelVideoDeReferencia` (CC1, #1305): si le falta algo, el plano no sale.
 */
export function ensayoDelPlano(n: number, ensayos: Array<{ n: number; url: string; segundos: number; referencia: VideoDeReferencia }> | undefined, /** 21-dic · M1 (4) · la escena del plano, SOLO con `limites.video.pedido_como_el_video`: suma qué figura es quién y los tramos que no se copian · sin ella, el texto de siempre */ escena?: EscenaDelPlano, personajeDe?: (es: string) => { nombre: string; imagenes: number[] } | null):
  | null | { ok: true; texto: string; video: { url: string; segundos: number } } | { ok: false; errores: string[] } {
  const suyos = (ensayos ?? []).filter((e) => e.n === n)
  if (!suyos.length) return null
  if (suyos.length > 1) return { ok: false, errores: [`hay ${suyos.length} ensayos para el mismo plano`] }
  const e = suyos[0]
  const t = textoDelVideoDeReferencia({ ...(escena ? referenciaComoElVideo(e.referencia, escena, e.segundos, personajeDe) : e.referencia), indice: 1 })
  if (!t.ok) return { ok: false, errores: t.errores.map((x) => `ensayo 3D: ${x}`) }
  return { ok: true, texto: t.texto, video: { url: e.url, segundos: e.segundos } }
}

/**
 * el pedido del plano con su nuevo primer cuadro (el último cuadro real del anterior o la imagen de cierre ya encuadrada): la huella se recalcula con esa
 * fuente (es otro contenido; el libro no lo confunde con el clip de siempre). Puro.
 */
export function conPrimerCuadro(p: PedidoDePlano, url: string, fuente: 'ultimo_cuadro_del_anterior' | 'imagen_clave'): PedidoDePlano {
  return {
    ...p, fotos: [url], primer_cuadro: fuente, foto_no_hallada: null,
    huella: huellaDelClip({ fuente: url, prompt: p.prompt, formato: p.formato, segundos: p.segundos, resolucion: p.resolucion, relacion: p.relacion, audio: true, referencias: p.referencias ?? [], modelo: p.modelo, videos: p.videos ?? [] }),
  }
}

/** lo que se generará en total (segundos pedidos al proveedor) y lo que durará el video unido · para cotizar la suma contra el tope */
export const segundosGenerados = (ps: Pick<PedidoDePlano, 'segundos'>[]) => ps.reduce((s, p) => s + p.segundos, 0)
export const segundosDelVideoUnido = (ps: Pick<PedidoDePlano, 'cortar_a_s'>[]) => ps.reduce((s, p) => s + p.cortar_a_s, 0)
