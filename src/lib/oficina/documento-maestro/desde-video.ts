/**
 * EL DOCUMENTO MAESTRO DESDE LO QUE YA HACE `video_mesa` · fila 29 de la LISTA de interruptores (`documento_maestro`) · CC1 · 1-ene-2027.
 * ORDEN de Emilio (1-ene 20:00Z · raw/tasks/2027-01-01-ORDEN-EMILIO-a-CC1-CC7-terminar-sprint-mejoras-video.md): «Que el motor lea la llave y que
 * `video_mesa` use el documento (13 secciones) y el storyboard de la sección 5. Interno: el dueño solo ve las propuestas».
 *
 * Las secciones que escribe el CÓDIGO salen de los artefactos que la plantilla ya deja, sin pedir nada nuevo (US$ 0):
 *   0 · ficha        ← `encargo` (el brief, la proporción, el formato) + el tope de la plantilla + la duración del guion
 *   1 · inventario   ← las fotos PROPIAS del cliente que trae `encargo.F` (lo que no está no se inventa; los faltantes los escribe el director)
 *   3 · guion        ← los planos del guion de la propuesta (lo escribió la mesa)
 *   5 · storyboard   ← las imágenes clave (las de la propuesta en borrador; las finales cuando existen)
 *   6 · voz y música ← la locución que dicen los planos y la música de la mezcla del animatic (null = no lleva)
 *   7 · animatic     ← los tramos del sonido del animatic (el corte bloqueado) y su video
 * Las del director (2, 4 y 8, y los faltantes dentro de la 1) las escriben sus dos turnos (`director.ts`); la 9 a la 12, lo que viene después.
 *
 * Puro: sin red, sin base, sin modelo. Agnóstico: no nombra rubros ni clientes. Lo usa el motor SOLO con `limites.documento_maestro: true`.
 */
import {
  documentoNuevo,
  type Animatic,
  type DocumentoMaestro,
  type FichaDelEncargo,
  type GrabadaGeneradaOMixta,
  type Guion,
  type Inventario,
  type MaterialDelCliente,
  type Storyboard,
  type VozYMusica,
} from './contrato'

/** lo que el documento lee del artefacto `encargo` de `abrir_video` (solo lo que usa: la forma completa es `BaseV` de `orquestador-video.ts`) */
export interface EncargoParaElDocumento {
  brief?: { red?: unknown; idioma?: unknown } | null
  proporcion?: unknown
  formato_video?: unknown
  F?: { fotos?: unknown } | null
}
/** un plano del guion de la mesa (la forma de `Plano` de `video/guion.ts`, solo lo que usa) */
export interface PlanoParaElDocumento {
  n: number
  desde: number
  hasta: number
  se_ve?: unknown
  locucion?: unknown
}
export interface GuionParaElDocumento {
  planos?: PlanoParaElDocumento[] | null
  segundos?: unknown
}
/** las imágenes clave de UNA propuesta o las finales (la forma de `ImagenClaveDelPlano`, solo lo que usa) */
export interface ImagenesParaElDocumento {
  planos?: Array<{ n: number; url?: unknown }> | null
}
/** el sonido del animatic de UNA propuesta (la forma de `SonidoDelAnimatic`, solo lo que usa) */
export interface SonidoParaElDocumento {
  id?: unknown
  planos?: Array<{ n: number; desde: number; hasta: number }> | null
  mezcla?: { voz?: Array<{ url?: unknown }> | null; musica?: { url?: unknown } | null } | null
}
/** el animatic de UNA propuesta (la forma de `AnimaticDeLaPropuesta`, solo lo que usa) */
export interface AnimaticParaElDocumento {
  url?: unknown
}

const texto = (x: unknown): string => (typeof x === 'string' ? x.trim() : '')
const numero = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const r2 = (x: number) => Math.round(x * 100) / 100
/** el idioma por omisión de la oficina cuando el brief no lo dice (los guiones se escriben en español) */
export const IDIOMA_POR_OMISION = 'es'

/** 0 · la pieza de `video_mesa` se genera; la de `video_grabado` se arma con el material del cliente */
export const grabadaOGeneradaDeLaFamilia = (familia: string): GrabadaGeneradaOMixta => (familia === 'video_grabado' ? 'grabada' : 'generada')

/** 0 · la ficha · null si el encargo no trae lo esencial (la red o la proporción): no se inventa */
export function fichaDesdeElEncargo(enc: EncargoParaElDocumento | null | undefined, familia: string, tope_usd: unknown, guion?: GuionParaElDocumento | null): FichaDelEncargo | null {
  const red = texto(enc?.brief?.red)
  const formato = texto(enc?.proporcion)
  const tope = numero(tope_usd)
  if (!red || !formato || tope === null || tope < 0) return null
  const segundos = numero(guion?.segundos)
  return {
    tipo_de_pieza: texto(enc?.formato_video) || familia,
    grabada_o_generada: grabadaOGeneradaDeLaFamilia(familia),
    red,
    formato,
    duracion_s: segundos !== null && segundos > 0 ? segundos : null,
    idioma: texto(enc?.brief?.idioma) || IDIOMA_POR_OMISION,
    tope_usd: tope,
  }
}

/** 1 · el inventario: SOLO las fotos propias del cliente (las de la competencia y las de referencia no son su material), por su id */
export function inventarioDesdeLasFotos(fotos: unknown): Inventario {
  const materiales: MaterialDelCliente[] = []
  const vistos = new Set<string>()
  for (const f of Array.isArray(fotos) ? fotos : []) {
    const o = (f ?? {}) as Record<string, unknown>
    const id = texto(o.id)
    if (!id || vistos.has(id)) continue
    if (o.origen !== undefined && o.origen !== 'propia') continue
    vistos.add(id)
    // la descripción NO lee las etiquetas de la foto (son columnas del cerebro: solo las nombran sus lectores permitidos); el director ve la foto por su id
    materiales.push({ id, tipo: 'foto', descripcion: `foto del cliente ${id}`, fuente: 'las fotos del cliente' })
  }
  return { materiales }
}

/** 3 · el guion de la mesa: un plano por cada plano, en orden, con su duración y lo que dice la voz */
export function guionDesdeLaMesa(g: GuionParaElDocumento | null | undefined): Guion | null {
  const planos = (Array.isArray(g?.planos) ? g!.planos! : []).filter((p) => numero(p?.n) !== null).sort((a, b) => a.n - b.n)
  if (!planos.length) return null
  return {
    planos: planos.map((p) => {
      const dice = texto(p.locucion)
      return { numero: p.n, que_pasa: texto(p.se_ve) || `plano ${p.n}`, duracion_s: r2(Math.max(0, (numero(p.hasta) ?? 0) - (numero(p.desde) ?? 0))), ...(dice ? { se_dice: dice } : {}) }
    }),
  }
}

/** 5 · el storyboard: la imagen clave de cada plano del guion (null si ese plano no tiene imagen) · sin ninguna imagen, no hay storyboard */
export function storyboardDesdeLasImagenes(imagenes: ImagenesParaElDocumento | null | undefined, guion: Guion | null): Storyboard | null {
  const porPlano = new Map((Array.isArray(imagenes?.planos) ? imagenes!.planos! : []).filter((p) => numero(p?.n) !== null && texto(p.url)).map((p) => [p.n, texto(p.url)]))
  if (!porPlano.size) return null
  const numeros = guion?.planos.map((p) => p.numero) ?? [...porPlano.keys()].sort((a, b) => a - b)
  return { cuadros: numeros.map((n) => ({ plano: n, imagen: porPlano.get(n) ?? null })) }
}

/**
 * 6 · la voz y la música. La locución sale del texto que dicen los planos (la mesa lo escribe con `limites.video.locucion`); sin texto, la pieza no lleva voz.
 * `voz` = la voz grabada para el animatic, si la hay; si no, la voz del cliente que toque al grabar (el documento no inventa un nombre).
 * La música sale de la mezcla del animatic; sin ella, la pieza no lleva música.
 */
export function vozYMusicaDesdeElSonido(guion: Guion | null, sonido: SonidoParaElDocumento | null | undefined): VozYMusica {
  const dichos = (guion?.planos ?? []).map((p) => p.se_dice ?? '').filter(Boolean)
  const vozGrabada = (sonido?.mezcla?.voz ?? []).map((v) => texto(v?.url)).find(Boolean)
  const musica = texto(sonido?.mezcla?.musica?.url)
  return {
    locucion: dichos.length
      ? { voz: vozGrabada ? 'la voz grabada del animatic' : 'la voz del cliente (se elige al grabar)', servicio: 'voz_fija', de_marca: true, texto: dichos.join(' '), archivo: vozGrabada || null }
      : null,
    musica: musica ? { nombre: 'la música de la mezcla del animatic', origen: 'biblioteca', licencia: 'la de la biblioteca del sistema', archivo: musica, al_ritmo: false } : null,
  }
}

/** 7 · el animatic: la duración de cada plano medida sobre la voz (el corte bloqueado que usa la lista de planos) · null si no hay tramos */
export function animaticDesdeElSonido(sonido: SonidoParaElDocumento | null | undefined, animatic: AnimaticParaElDocumento | null | undefined): Animatic | null {
  const tramos = (Array.isArray(sonido?.planos) ? sonido!.planos! : []).filter((t) => numero(t?.n) !== null && numero(t?.desde) !== null && numero(t?.hasta) !== null)
  if (!tramos.length) return null
  const voz = (sonido?.mezcla?.voz ?? []).map((v) => texto(v?.url)).find(Boolean)
  const musica = texto(sonido?.mezcla?.musica?.url)
  return {
    duraciones: [...tramos].sort((a, b) => a.n - b.n).map((t) => ({ plano: t.n, duracion_s: r2(Math.max(0, t.hasta - t.desde)) })),
    voz: voz || 'sin voz',
    ...(musica ? { musica } : {}),
    video: texto(animatic?.url) || null,
  }
}

export interface PiezasDelVideo {
  familia: string
  tope_usd: unknown
  encargo: EncargoParaElDocumento | null | undefined
  guion: GuionParaElDocumento | null | undefined
  imagenes?: ImagenesParaElDocumento | null
  sonido?: SonidoParaElDocumento | null
  animatic?: AnimaticParaElDocumento | null
}
export type DocumentoDesdeElVideo = { ok: true; documento: DocumentoMaestro } | { ok: false; motivo: string }

/**
 * Abre el documento con las secciones del código (0, 1, 3, 5, 6 y 7). Sin ficha o sin guion no hay documento: el motor lo deja anotado y la pieza sigue
 * como hoy (el documento es interno; nada del dueño depende de él).
 */
export function documentoDesdeElVideo(p: PiezasDelVideo): DocumentoDesdeElVideo {
  const ficha = fichaDesdeElEncargo(p.encargo, p.familia, p.tope_usd, p.guion)
  if (!ficha) return { ok: false, motivo: 'el encargo no trae la red, la proporción o un tope válido: no se abre el documento maestro' }
  const guion = guionDesdeLaMesa(p.guion)
  if (!guion) return { ok: false, motivo: 'el guion no trae planos: no se abre el documento maestro' }
  const doc = documentoNuevo(ficha)
  const storyboard = storyboardDesdeLasImagenes(p.imagenes, guion)
  const animatic = animaticDesdeElSonido(p.sonido, p.animatic)
  doc.secciones = {
    ...doc.secciones,
    inventario: inventarioDesdeLasFotos(p.encargo?.F?.fotos),
    guion,
    ...(storyboard ? { storyboard } : {}),
    voz_y_musica: vozYMusicaDesdeElSonido(guion, p.sonido),
    ...(animatic ? { animatic } : {}),
  }
  return { ok: true, documento: doc }
}
