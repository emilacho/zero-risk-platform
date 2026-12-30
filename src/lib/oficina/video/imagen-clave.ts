/**
 * SPRINT 2 · S2-3 · UNA IMAGEN CLAVE POR PLANO (16-nov · GO-LENOVO sprint 2 calidad de video · firma de Emilio 21:55).
 * Antes de filmar, cada plano de la hoja de la mesa tiene su imagen vertical: el storyboard. En las PROPUESTAS sale en borrador (barato y rápido) y,
 * con la propuesta aprobada, en final con la mejor calidad. El borrador y el final son el MISMO camino con otra calidad (DATO de la plantilla):
 * mismo prompt, misma foto, mismo encuadre; aprobar el borrador significa algo.
 *  · La foto real del cliente en los planos de producto (la que nombra la hoja si sirve; si no, la mejor apta). 17-nov · GO Lenovo «quitar rejas» (fila 3 de CC1): un plano de
 *    ambiente lleva la foto propia que la hoja le NOMBRE si es apta (la fachada, el local); sin foto nombrada se genera, como antes. No rota sobre las aptas.
 *  · Sin foto apta se GENERA desde la hoja: es el camino de los clientes sin fotos y tiene que salir igual de bueno (el prompt lleva todo lo que la hoja sabe del plano).
 *  · El texto en pantalla NUNCA va a la imagen: se compone por código después (S2-5).
 * Puro: sin red, sin base, sin modelo. Agnóstico: no sabe de rubros ni de clientes; lee lo que la hoja traiga y suple lo que falte sin frenar.
 */
import { MAX_IMAGENES } from '../../imagenes-del-pedido'
import { fotosPorImagen, type FotoDeReferencia } from '../foto-de-referencia'
import type { Estado } from '../tipos'
import type { PersonajeDeLaHoja, Plano } from './guion'
import { MAX_FOTOS_POR_IMAGEN } from '../../imagen-sobre-foto'
import { faseDeLaProduccion } from './propuestas'
import { fotoPorId } from '../id-de-foto'
import { idDeLaCara, idDelKit, queEsElKit, queEsLaCara, tipoDe, type KitDelElemento } from './kit'
import type { PruebaDeEstilos } from './prueba-de-estilos'
import { lineaDelPuntoDeLuz } from './pistas'
import { QUE_ES_LA_GUIA, serieEnLaImagenClave, type SerieDeEtapas } from './serie'

export const PASO_IMAGENES_CLAVE = 'imagenes_clave'
/** el mismo paso con la propuesta aprobada (orden acordado con CC1: mesa → imagenes_clave → borrador_video → aprobar_propuestas → imagenes_clave_final → pedido…) */
export const PASO_IMAGENES_CLAVE_FINAL = 'imagenes_clave_final'
/** decisión de Lenovo 16-nov 22:23: en el BORRADOR de las propuestas, un plano que dura MÁS de esto lleva dos cuadros (cómo arranca y cómo termina), no uno */
export const SEGUNDOS_PARA_DOS_CUADROS = 3
export const PASO_REVISAR_IMAGENES_CLAVE = 'revisar_imagenes_clave'
export const ESQUEMA_REVISION_IMAGENES_CLAVE = 'revision_imagenes_clave.v1'

export type FaseDeProduccion = 'borrador' | 'final'
export interface CalidadDeImagenClave { quality: string; size: string }
export type CalidadesDeImagenClave = Record<FaseDeProduccion, CalidadDeImagenClave>

/** la calidad por omisión (la plantilla la puede cambiar en `limites.imagen_clave`): borrador barato, final al máximo que admite el modelo; vertical en los dos */
export const CALIDAD_DE_IMAGEN_CLAVE: CalidadesDeImagenClave = {
  borrador: { quality: 'low', size: '1024x1536' },
  final: { quality: 'max', size: '1024x1536' },
}

/** la hoja de planos (S2-1, CC1): el plano del guion con los campos nuevos, todos opcionales (lo que falta se suple) */
export type PlanoDeLaHoja = Plano & {
  rol?: string
  /** la hoja de CC1 (#1070): true = plano de producto (lleva la foto real) · false = ambiente · sin dato = decide la foto que nombra el plano */
  producto?: boolean
  prompt_imagen?: string
  intencion?: string
  lente?: string
  luz?: string
  estado_final?: string
}

/** la fase: UNA sola verdad, la de CC1 (`faseDeLaProduccion` · #1070): «propuesta» ⇒ borrador; «final» (aprobada, o sin propuestas: el video de hoy) ⇒ final */
export function faseDeProduccion(estado: Pick<Estado, 'artefactos'> | null | undefined): FaseDeProduccion {
  return estado && faseDeLaProduccion(estado) === 'propuesta' ? 'borrador' : 'final'
}

const esTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const esCalidad = (x: unknown): x is CalidadDeImagenClave => !!x && typeof x === 'object' && esTexto((x as CalidadDeImagenClave).quality) && esTexto((x as CalidadDeImagenClave).size)

/** la calidad de la fase: la de la plantilla si está bien escrita; si no, la de por omisión (nunca frena) */
export function calidadDeLaFase(limites: Record<string, unknown> | null | undefined, fase: FaseDeProduccion): CalidadDeImagenClave {
  const de = (limites?.imagen_clave as Partial<Record<FaseDeProduccion, unknown>> | undefined)?.[fase]
  return esCalidad(de) ? { quality: de.quality.trim(), size: de.size.trim() } : CALIDAD_DE_IMAGEN_CLAVE[fase]
}

/** ¿es un plano del producto? lo dice la hoja (`producto`); si la hoja no lo dice, un plano que nombra una foto propia lo es */
export const esPlanoDeProducto = (p: PlanoDeLaHoja): boolean => (typeof p.producto === 'boolean' ? p.producto : esTexto(p.foto_id))

/** ¿el plano lleva dos cuadros? dura más de SEGUNDOS_PARA_DOS_CUADROS y la hoja dice cómo termina (su estado final o su movimiento) */
export const llevaDosCuadros = (p: PlanoDeLaHoja): boolean =>
  Number(p.hasta) - Number(p.desde) > SEGUNDOS_PARA_DOS_CUADROS && (esTexto(p.estado_final) || esTexto(p.movimiento))

/**
 * el segundo cuadro de un plano largo: el MISMO prompt base (misma escena, misma foto) congelado en el instante en que el plano termina.
 * Así el borrador cuenta el plano entero y el clip tiene adónde llegar.
 */
export function promptDelCierre(p: PlanoDeLaHoja, o: { total: number; proporcion: string; estilo?: { receta: string; ancla: string } }): string {
  const fin = esTexto(p.estado_final) ? p.estado_final.trim() : `the moment right after this movement ends: ${String(p.movimiento ?? '').trim()}`
  return [
    // CC7 🟡 (17-nov): el cuerpo heredado no puede pedir a la vez «congela el inicio» y «congela el final»: en el cierre el movimiento es lo que ya pasó
    promptDeImagenClave(p, o)
      .replace('It will be the first frame of the clip of this shot.', 'It will be the LAST frame of the clip of this shot.')
      .replace('The clip will move like this (freeze the starting instant): ', 'The clip has just moved like this (this frame is where that movement ends): '),
    `Freeze the END of the shot, not its start: ${fin}. Same scene, same subject, same product, same light and same framing style as the first frame of this shot.`,
  ].join('\n')
}

/**
 * el prompt de la imagen clave: el de la hoja si lo trae; si no, se compone con todo lo que la hoja sabe del plano. Siempre pide un cuadro vertical, sin texto
 * (el texto en pantalla se compone por código) y que se pueda continuar en movimiento (es el primer cuadro del clip).
 */
export function promptDeImagenClave(p: PlanoDeLaHoja, o: { total: number; proporcion: string; /** 21-dic · M3 (ii) · el estilo que el dueño eligió en la prueba */ estilo?: { receta: string; ancla: string } }): string {
  // 21-dic · M3 (ii) · Lenovo 22:55Z: el dueño eligió OTRO estilo en la prueba de estilos → la escena del plano queda igual y solo cambia la capa de estilo
  //   (reel 24). No se usa el «Prompt de imagen» de la mesa (trae su estilo destilado) ni la luz (es parte del estilo): la escena + la receta elegida
  const cuerpo = o.estilo
    ? [
        esTexto(p.se_ve) ? `Scene: ${p.se_ve.trim()}` : '',
        esTexto(p.intencion) ? `Intention: ${p.intencion.trim()}` : '',
        esTexto(p.lente) ? `Lens / shot size: ${p.lente.trim()}` : '',
        esTexto(p.movimiento) ? `The clip will move like this (freeze the starting instant): ${p.movimiento.trim()}` : '',
        esTexto(p.estado_final) ? `End state of the shot: ${p.estado_final.trim()}` : '',
        `Style layer: ${o.estilo.receta.trim()}`,
        o.estilo.ancla?.trim() ? `Quality anchor: ${o.estilo.ancla.trim()}` : '',
      ].filter(Boolean).join('\n')
    : esTexto(p.prompt_imagen)
    ? p.prompt_imagen.trim()
    : [
        esTexto(p.se_ve) ? `Scene: ${p.se_ve.trim()}` : '',
        esTexto(p.intencion) ? `Intention: ${p.intencion.trim()}` : '',
        esTexto(p.lente) ? `Lens / shot size: ${p.lente.trim()}` : '',
        esTexto(p.luz) ? `Light: ${p.luz.trim()}` : '',
        esTexto(p.movimiento) ? `The clip will move like this (freeze the starting instant): ${p.movimiento.trim()}` : '',
        esTexto(p.estado_final) ? `End state of the shot: ${p.estado_final.trim()}` : '',
      ].filter(Boolean).join('\n')
  return [
    `Key frame for shot ${p.n} of ${o.total} of a short vertical video (${o.proporcion}). It will be the first frame of the clip of this shot.${esTexto(p.rol) ? ` Narrative role of the shot: ${p.rol.trim()}.` : ''}`,
    cuerpo,
    // 22-dic · S4-01 (b) · el punto de luz del plano (solo con `limites.video.pistas_del_plano`): el primer cuadro ya lleva la luz que sigue el clip
    p.punto_de_luz ? lineaDelPuntoDeLuz(p.punto_de_luz) : '',
    // 18-nov · segunda opinión de GPT (CC6): «premium» estaba en el envoltorio de TODOS los prompts y es palabra prohibida de un manual. El envoltorio fijo no
    //   lleva adjetivos de marca: el estilo lo pone la hoja de la mesa (que sí lee el manual del cliente)
    // 19-nov · AVISO Lenovo (Emilio 16:32): tampoco «Photographic and realistic». El estilo de cada imagen sale del manual del cliente («cómo se produce con IA»)
    //   y lo escribe la mesa en su «Prompt de imagen»; aquí solo queda lo funcional (el cuadro tiene que poder seguir en movimiento)
    'A pose or moment that can continue in motion.',
    'No text, letters, captions, logos or watermarks in the image: any text is added later in editing.',
  ].filter(Boolean).join('\n')
}

export interface PedidoDeImagenClave {
  n: number
  prompt: string
  foto: FotoDeReferencia | null
  /** el plano es de producto pero no hay foto apta: se genera desde la hoja (no es un error: es el camino de los clientes sin fotos) */
  sin_foto_apta: boolean
  /** solo los planos largos (`llevaDosCuadros`): el prompt del cuadro de cierre, con la MISMA foto */
  prompt_cierre?: string
  /** 18-nov · las OTRAS fotos reales del plano, detrás de `foto` (las extra que nombra el plano y las de sus personajes), en el orden que explica el prompt */
  otras_fotos?: FotoDeReferencia[]
  /** 18-nov · personajes del plano que no traen foto (ni marca de creación nueva): el prompt pide un diseño nuevo, no uno «real» */
  personajes_sin_foto?: string[]
}

/**
 * un pedido por plano. La foto: solo en los planos de producto; la que nombra la hoja si es apta (si no, queda en `no_aptas` y el plano rota sobre las aptas);
 * los planos de producto sin foto nombrada rotan sobre las aptas que nadie pidió (`fotosPorImagen`, la misma regla del Sprint 1). Determinista: el borrador y el final
 * de la misma hoja piden lo MISMO. `rotar: false` (no se sabe qué fotos muestran el protagonista): solo lleva foto el plano que la nombra; los demás se generan. Puro.
 */
/** 17-nov · fila 3 de CC1: el plano de ambiente que nombra una foto propia APTA la lleva (no rota: solo la que nombra) */
const fotoNombradaApta = (p: PlanoDeLaHoja, aptas: FotoDeReferencia[]): FotoDeReferencia | null => (esTexto(p.foto_id) ? fotoPorId(aptas, p.foto_id) ?? null : null)

export interface FotosDelPlano {
  /** la imagen 1 (la base): la foto del plano; sin ella, la primera foto de sus personajes o de lo que nombra */
  base: FotoDeReferencia | null
  /** las que siguen a la base, en orden */
  otras: FotoDeReferencia[]
  /** lo que el prompt dice de cada imagen y de cada personaje (vacío si el plano no trae nada más que su foto) */
  texto: string
  /** personajes sin foto y sin marca de creación nueva */
  sin_foto: string[]
}

/**
 * 18-nov · GO Lenovo «los creativos ven las fotos» (firma de Emilio 14:16): las fotos reales que lleva la imagen clave de UN plano y lo que es cada una.
 *  · la foto del plano (base) · las otras que el plano nombra (`fotos_extra`) · las de cada personaje que sale (`personajes` → su línea de «## Personajes»).
 *  · un personaje «creación nueva» NO es uno real: su foto es base de estilo y el prompt lo dice.
 *  · un personaje sin foto ni marca: el prompt pide diseñarlo nuevo desde su descripción, sin presentarlo como uno que ya existe (no se inventa lo real).
 * Cada foto va una vez; hasta MAX_FOTOS_POR_IMAGEN con la base. Solo fotos propias con dirección (`propias`). Puro y agnóstico: no sabe de clientes ni de rubros.
 */
export function fotosDelPlano(p: Pick<PlanoDeLaHoja, 'fotos_extra' | 'personajes' | 'papeles_de_las_fotos'>, base: FotoDeReferencia | null, personajes: PersonajeDeLaHoja[], propias: FotoDeReferencia[], /** 19-nov · «lo real es el set» · las fotos que la mesa eligió para la pieza (solo viajan si hay base) */ heredadas: string[] = [], /** 29-nov · M2 · las láminas (kit) de los elementos creados para la pieza: mandan sobre su descripción suelta */ kits: Array<{ id: string; url: string; /** 21-dic · M2 · la cara fijada (kit en piezas) */ cara?: string }> = []): FotosDelPlano {
  const items: Array<{ foto: FotoDeReferencia; que: string }> = []
  const lineas: string[] = []
  const sin_foto: string[] = []
  // 26-nov · los ids de `fotos_extra`, las heredadas y los personajes los escribe un agente: valen acortados (`id-de-foto.ts`)
  const de = (id: string): FotoDeReferencia | null => fotoPorId(propias, id) ?? null
  const poner = (f: FotoDeReferencia | null, que: string): boolean => {
    if (!f || items.length >= MAX_FOTOS_POR_IMAGEN || items.some((x) => x.foto.id === f.id)) return false
    items.push({ foto: f, que }); return true
  }
  // 21-dic · M1 (1) · decisión de Emilio 21:21Z: la foto con su papel dice «úsala solo para X, no copies Y» (no «cópiala igual») · solo llega con `pedido_como_el_video`
  const papel = (f: FotoDeReferencia | null): string | null => {
    const x = f ? (p.papeles_de_las_fotos ?? []).find((y) => fotoPorId([f], y.foto_id)) : undefined
    return x ? `a reference of the client used only for ${x.para.replace(/[.\s]+$/, '')}. Do not copy ${x.no_copiar.replace(/[.\s]+$/, '')}` : null
  }
  if (base) poner(base, papel(base) ?? 'the real photo chosen for this shot')
  for (const id of p.fotos_extra ?? []) { const f = de(id); poner(f, papel(f) ?? 'another real element of the client that this shot shows: keep it exactly as in the photo') }
  if (base) for (const id of heredadas) poner(de(id), 'a real photo of the client chosen for this piece: keep the same real place, light and colors (do not add its contents if this shot does not show them)')
  for (const pid of p.personajes ?? []) {
    const c = personajes.find((x) => x.id === pid)
    if (!c) continue
    const como = c.descripcion ? ` (${c.descripcion})` : ''
    // 29-nov · M2 · con su lámina, el elemento creado se dibuja IGUAL en todos los planos: la lámina va de referencia y sus rasgos, palabra por palabra
    const kit = kits.find((k) => k.id === c.id && esTexto(k.url))
    // 21-dic · M2 · con el kit en piezas, la cara fijada va ANTES que la hoja (reel 21: las piezas se reusan en cada plano); sin cara, igual que antes.
    // Solo si caben las dos (CC7 #1390): con un solo lugar libre entra la hoja, nunca la cara sola (sería un kit a medias)
    // 21-dic · M2 · Lenovo 22:30Z (#1390 A): un lugar REAL viaja con su FOTO primero (es la verdad: «no se inventa») y DESPUÉS su placa (suma los otros ángulos)
    if (kit && tipoDe(c) === 'lugar' && !c.creacion_nueva && c.fotos_ids.length) {
      for (const id of c.fotos_ids) poner(de(id), `the real photo of the place «${c.nombre}»: this is the real place; keep it exactly as in the photo`)
      poner({ id: idDelKit(c.id), url: kit.url }, `the reference plate of the real place «${c.nombre}», made from its real photo: the same place from other angles (if they differ, the photo is the truth)`)
      if (c.descripcion) lineas.push(rasgosFijos(c))
      continue
    }
    if (kit && esTexto(kit.cara) && items.length + 2 <= MAX_FOTOS_POR_IMAGEN) poner({ id: idDeLaCara(c.id), url: kit.cara }, queEsLaCara(c))
    if (kit && poner({ id: idDelKit(c.id), url: kit.url }, queEsElKit(c))) {
      if (c.descripcion) lineas.push(rasgosFijos(c))
      continue
    }
    let suyas = 0
    for (const id of c.fotos_ids) if (poner(de(id), c.creacion_nueva ? `only a STYLE base for «${c.nombre}», a NEW character created for this piece: not an existing one` : `the reference of the real character «${c.nombre}»: same face, body, colors, clothing and details`)) suyas++
    if (!suyas && !c.fotos_ids.some((id) => items.some((x) => x.foto.id === id.trim()))) {
      if (c.creacion_nueva) lineas.push(`«${c.nombre}»${como} is a NEW character created for this piece, designed from this description.`)
      else { sin_foto.push(c.nombre); lineas.push(`«${c.nombre}»${como}: there is no photo of this character, so design it new from this description and do not present it as an existing character of the brand.`) }
    } else if (c.descripcion) lineas.push(rasgosFijos(c))
  }
  const [primera, ...otras] = items
  const conPapel = (p.papeles_de_las_fotos ?? []).length > 0
  const roles = items.length > 1 || (items.length === 1 && (items[0].foto.id !== base?.id || conPapel)) ? items.map((x, i) => `Image ${i + 1} is ${x.que}.`) : []
  const texto = [...(roles.length ? [`Reference images, in order: ${roles.join(' ')}`] : []), ...lineas].join('\n')
  return { base: primera?.foto ?? null, otras: otras.map((x) => x.foto), texto, sin_foto }
}

/**
 * 29-nov · Sprint 3 · M1 (informe de los 30 reels + OpenMontage A1) · lo que no cambia en la pieza va IDÉNTICO en cada imagen y cada clip: el lugar, la luz,
 * la paleta y los rasgos fijos. El estilo NO va aquí: se escribe por plano en su prompt (pegar el mismo prefijo en todos hace que todas las escenas se vean iguales).
 */
export function bloqueDeLoQueNoCambia(noCambia: string | undefined): string {
  const t = typeof noCambia === 'string' ? noCambia.trim() : ''
  return t ? `Fixed for every shot of this piece (keep it identical): ${t}` : ''
}

/**
 * 29-nov · M2 · A1 de OpenMontage («repeat the same 3–6 disambiguating visual attributes for each named subject verbatim. Pronouns and "the same character"
 * do not work»): los rasgos que la mesa escribió del elemento van IGUALES, palabra por palabra, en cada plano donde sale. No gasta: es texto.
 */
export const rasgosFijos = (c: Pick<PersonajeDeLaHoja, 'nombre' | 'descripcion'>): string => `«${c.nombre}» has exactly these traits in every shot (keep them identical): ${String(c.descripcion ?? '').trim()}.`

export function pedidosDeImagenClave(o: { /** 21-dic · M1 · `limites.video.pedido_como_el_video`: cada foto con su papel · apagado = como hoy */ pedido_como_el_video?: boolean; /** 21-dic · M3 (ii) · el estilo elegido por el dueño (solo en el final) */ estilo?: { receta: string; ancla: string }; planos: PlanoDeLaHoja[]; aptas: FotoDeReferencia[]; proporcion: string; rotar?: boolean; /** 18-nov · los personajes de la hoja */ personajes?: PersonajeDeLaHoja[]; /** 18-nov · las fotos propias con dirección (para las extra y las de los personajes) */ propias?: FotoDeReferencia[]; /** 29-nov · M1 · «## Lo que no cambia» de la hoja */ no_cambia?: string; /** 29-nov · M2 · las láminas de los elementos creados de ESTA hoja */ kits?: Array<{ id: string; url: string; cara?: string }>; /** 22-dic · M10 (b) · la serie por etapas de ESTA hoja y su imagen guía (foto propia o generada) */ serie?: SerieDeEtapas; guia_de_la_serie?: FotoDeReferencia | null }): { pedidos: PedidoDeImagenClave[]; no_aptas: Array<{ n: number; id: string }> } {
  const fijo = bloqueDeLoQueNoCambia(o.no_cambia)
  const deProducto = o.planos.filter(esPlanoDeProducto)
  const pedidas = deProducto.map((p) => (esTexto(p.foto_id) ? p.foto_id.trim() : null))
  const porFoto = fotosPorImagen(o.aptas, pedidas)
  if (o.rotar === false) porFoto.fotos = porFoto.fotos.map((f, i) => (pedidas[i] && f?.id === pedidas[i] ? f : null))
  const fotoDe = new Map(deProducto.map((p, i) => [p.n, porFoto.fotos[i] ?? null]))
  // 19-nov · «lo real es el set» (ADENDA 1: nadie arma un juego aparte) · las fotos que la mesa nombró en la hoja valen para toda la pieza: un plano que no nombra
  //   fotos extra ni personajes las hereda (las de personajes NO: no se mete a un personaje en un plano que no lo muestra)
  const deLaPieza = [...new Set(o.planos.flatMap((p) => [p.foto_id, ...(p.fotos_extra ?? [])]).filter(esTexto).map((s) => s.trim()))]
  const pedidos = o.planos.map((p) => {
    const producto = esPlanoDeProducto(p)
    const fotoDelPlano = producto ? fotoDe.get(p.n) ?? null : fotoNombradaApta(p, o.aptas)
    const forma = { total: o.planos.length, proporcion: o.proporcion, ...(o.estilo ? { estilo: o.estilo } : {}) }
    // 21-dic · M1 (1) · apagado, el papel de las fotos no viaja: el texto es el de siempre
    const r = fotosDelPlano(o.pedido_como_el_video === true ? p : { ...p, papeles_de_las_fotos: undefined }, fotoDelPlano, o.personajes ?? [], o.propias ?? [], p.fotos_extra?.length || p.personajes?.length ? [] : deLaPieza, o.kits ?? [])
    // 22-dic · M10 (b) · una etapa de la serie: la imagen guía va de referencia (base si el plano no trae foto; si no, detrás de las suyas, si cabe)
    //   y la línea de la etapa con el encuadre y la luz palabra por palabra. Sin etapa o sin serie: nada (como hoy)
    const se = serieEnLaImagenClave(p, o.serie, o.guia_de_la_serie)
    let base = r.base, otras = r.otras, rolDeLaGuia = ''
    if (se.guia && !base) { base = se.guia; rolDeLaGuia = `Reference image: Image 1 is ${QUE_ES_LA_GUIA}.` }
    else if (se.guia && base && 1 + otras.length < MAX_FOTOS_POR_IMAGEN && ![base, ...otras].some((f) => f.id === se.guia!.id)) {
      otras = [...otras, se.guia]
      rolDeLaGuia = `${r.texto.includes('Reference images') ? '' : 'Image 1 is the real photo chosen for this shot. '}Image ${otras.length + 1} is ${QUE_ES_LA_GUIA}.`
    }
    const mas = (s: string) => [s, fijo, r.texto, rolDeLaGuia, se.linea].filter(Boolean).join('\n')
    return {
      n: p.n, prompt: mas(promptDeImagenClave(p, forma)), foto: base, sin_foto_apta: producto && !fotoDelPlano,
      ...(llevaDosCuadros(p) ? { prompt_cierre: mas(promptDelCierre(p, forma)) } : {}),
      ...(otras.length ? { otras_fotos: otras } : {}), ...(r.sin_foto.length ? { personajes_sin_foto: r.sin_foto } : {}),
    }
  })
  return { pedidos, no_aptas: porFoto.no_aptas.map(({ i, id }) => ({ n: deProducto[i].n, id })) }
}

export interface ImagenClaveDelPlano {
  n: number
  /** el primer cuadro (lo leen el clip de CC3 y la revisión) */
  url: string
  /** todos los cuadros del plano, en orden: [arranque] o [arranque, cierre] en los planos largos (contrato con CC1/CC5: la tarjeta los muestra) */
  imagenes?: string[]
  prompt: string
  foto_referencia_id: string | null
  referencia_usada: boolean
  /** 18-nov · las otras fotos reales que viajaron con la base (personajes, productos, lugares) */
  otras_referencias_ids?: string[]
  /** lo que costaron TODOS los cuadros del plano */
  costo_usd: number
  generation_id: string
}

/** las imágenes clave de UNA propuesta (fase de propuestas: la tarjeta del dueño las lee por id · `decisiones-propuestas.ts` de CC1) */
export interface ImagenesClaveDeLaPropuesta {
  id: string
  planos: ImagenClaveDelPlano[]
  costo_usd: number
  planos_sin_imagen?: number[]
}

/** lo que deja el paso `imagenes_clave` (lo leen la revisión, el clip de cada plano · S2-4 · y la tarjeta de propuestas) */
export interface ImagenesClave {
  fase: FaseDeProduccion
  calidad: CalidadDeImagenClave
  /** en final: las del guion. En borrador (propuestas) va vacía y cada propuesta trae las suyas en `propuestas` */
  planos: ImagenClaveDelPlano[]
  propuestas?: ImagenesClaveDeLaPropuesta[]
  /** el paso final no regeneró: el encargo no tenía propuestas y `imagenes_clave` ya era final (copia, sin gasto) */
  copiado_de?: string
  /** hay imágenes REALES que mirar (en ensayo son simuladas: false, y la revisión no se llama) */
  hay_imagenes: boolean
  simulado?: boolean
  planos_sin_imagen?: number[]
  /** 29-nov · M2 · las láminas de los elementos creados (solo con el kit encendido y si alguno vuelve en varios planos) */
  kits?: KitDelElemento[]
  /** 21-dic · M3 · la prueba de estilos del borrador (solo encendida): el mismo plano en 2–3 estilos (`video/prueba-de-estilos.ts`) */
  prueba_de_estilos?: PruebaDeEstilos
  /** 22-dic · M10 (b) · las imágenes guía GENERADAS de las series por etapas (una por hoja; en final se reusa la de la propuesta aprobada) */
  guias_de_serie?: import('./serie').GuiaDeLaSerieGenerada[]
}

/**
 * las imágenes clave FINALES del encargo (las que leen la revisión, el clip y la mirada): las de `imagenes_clave_final` si ese paso corrió; si no, las de
 * `imagenes_clave` cuando ya eran finales (el video sin propuestas). Las de borrador de las propuestas NUNCA: esas solo son para que el dueño elija. Puro
 */
export function imagenesClaveVigentes(e: Pick<Estado, 'artefactos'>): ImagenesClave | null {
  for (const k of [PASO_IMAGENES_CLAVE_FINAL, PASO_IMAGENES_CLAVE]) {
    const d = e.artefactos?.[k]?.datos as unknown as ImagenesClave | undefined
    if (d && d.fase !== 'borrador') return d
  }
  return null
}

// ───────────────────────── la revisión con visión (decisión de Emilio 16-nov 20:53: AVISA y devuelve a la mesa UNA vez; luego sigue)
export interface RevisionDeImagenesClave {
  coincide: boolean
  por_plano: Array<{ plano: number; coincide: boolean; correccion: string }>
  para_la_mesa: string
  /** M9 antes · la crítica dura (solo con `limites.video.critica_dura`); sin puntos, la clave no está */
  critica?: PuntoDeLaCritica[]
}

/**
 * 29-dic · M9 «antes» · LA CRÍTICA DURA ANTES DE PAGAR (decisión de Emilio 21-dic 21:29Z · orden 29-dic 07:20 «manda a hacer todo eso»).
 * Sobre el material barato (las imágenes clave finales, antes de pedir los clips pagados) el mismo revisor mira además la pieza ENTERA como un
 * director exigente: el arranque, si las tomas aburren, si se ve plástico, y lo que él vea. JUZGA EL AGENTE; el código solo arma el pedido y lee.
 * Lo que dice va a la mesa (donde trabaja el director), que decide (D9): cualquier punto, leve o grave, la devuelve UNA vez (Lenovo 29-dic 07:15Z), con
 * la misma vuelta y el mismo tope de la revisión de siempre; `grave` es solo la etiqueta que sugiere el revisor. Nada frena. Apagado (`limites.video.critica_dura` ≠ true) el pedido y el camino son los de hoy.
 * 0 = la pieza entera (el ritmo, el arranque); n = el plano n.
 */
export interface PuntoDeLaCritica { plano: number; problema: string; que_hacer: string; grave: boolean }

/** el interruptor de la crítica dura: DATO de la plantilla; nace apagado */
export const criticaDuraEncendida = (limites: Record<string, unknown> | undefined): boolean => ((limites?.video ?? {}) as { critica_dura?: unknown }).critica_dura === true

/** lo que se suma al contrato de la revisión con la crítica encendida (el contrato de siempre no cambia) */
export const CONTRATO_DE_LA_CRITICA = 'y, además, "critica": [{"plano": 0, "problema": "…", "que_hacer": "…", "grave": false}]  (plano 0 = la pieza entera; vacía si no ves nada que valga la pena; grave = tú crees que filmar así sería pagar por algo flojo)'

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** lo que el agente devolvió → lo que guarda la sala (ya pasó el esquema); nada se inventa */
export function leerRevisionDeImagenesClave(v: Record<string, unknown>): RevisionDeImagenesClave {
  const por_plano = (Array.isArray(v.por_plano) ? v.por_plano : [])
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ plano: Number(x.plano), coincide: x.coincide === true, correccion: txt(x.correccion) }))
    .filter((x) => Number.isFinite(x.plano))
  const critica = (Array.isArray(v.critica) ? v.critica : [])
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) => ({ plano: Number(x.plano), problema: txt(x.problema), que_hacer: txt(x.que_hacer), grave: x.grave === true }))
    .filter((x) => Number.isFinite(x.plano) && x.problema !== '')
  return { coincide: v.coincide === true, por_plano, para_la_mesa: txt(v.para_la_mesa), ...(critica.length ? { critica } : {}) }
}

/** ¿la crítica trae algún punto? Lenovo 29-dic 07:15Z (D9): TODA observación llega al director, también la leve; `grave` es solo la etiqueta que sugiere el revisor, no una puerta */
export const hayCritica = (r: RevisionDeImagenesClave): boolean => (r.critica ?? []).length > 0

export const lineaDeLaCritica = (p: PuntoDeLaCritica): string => `- ${p.plano > 0 ? `plano ${p.plano}` : 'la pieza entera'}${p.grave ? ' (grave, según el revisor)' : ''}: ${p.problema}${p.que_hacer ? ` → ${p.que_hacer}` : ''}`

const lineaDelPlano = (p: PlanoDeLaHoja): string => {
  const campos = [
    esTexto(p.rol) ? `rol: ${p.rol.trim()}` : '',
    esTexto(p.intencion) ? `intención: ${p.intencion.trim()}` : '',
    esTexto(p.se_ve) ? `se ve: ${p.se_ve.trim()}` : '',
    esTexto(p.lente) ? `lente: ${p.lente.trim()}` : '',
    esTexto(p.luz) ? `luz: ${p.luz.trim()}` : '',
    esTexto(p.estado_final) ? `estado final: ${p.estado_final.trim()}` : '',
    esPlanoDeProducto(p) ? 'sale el producto' : '',
  ].filter(Boolean)
  return `- Plano ${p.n} (${p.desde}–${p.hasta} s)${campos.length ? `: ${campos.join(' · ')}` : ''}`
}

/**
 * el pedido al agente: cada imagen clave con su plano y, en los planos de producto, la foto real que la imagen tenía que respetar.
 * JUZGA EL AGENTE: no hay lista de cosas que buscar; el código solo arma el pedido y lee `coincide`.
 */
export function tareaDeLaRevisionDeImagenesClave(o: { imagenes: ImagenClaveDelPlano[]; planos: PlanoDeLaHoja[]; fotos: Array<{ id: string; url: string }>; brief_texto: string; red: string; contrato: string; errorDeFormato?: string; max?: number; critica_dura?: boolean }): { task: string; images: string[] } {
  // CC7 (16-nov): el servicio de agentes acepta como mucho MAX_IMAGENES por pedido (la misma constante que valida la puerta). Primero las imágenes clave
  //   (repartidas parejo si no caben todas); cada foto real se muestra UNA vez aunque sea la vara de varios planos, y solo si queda lugar. Lo que no cabe, se dice
  const max = Math.max(1, o.max ?? MAX_IMAGENES)
  const vistas = o.imagenes.length <= max ? o.imagenes : Array.from(new Set(Array.from({ length: max }, (_, i) => Math.round((i * (o.imagenes.length - 1)) / Math.max(1, max - 1))))).map((i) => o.imagenes[i])
  let lugar = max - vistas.length
  const images: string[] = []
  const lineas: string[] = []
  const fotoEn = new Map<string, number>()
  for (const im of vistas) {
    images.push(im.url)
    lineas.push(`- imagen ${images.length}: imagen clave del plano ${im.n}${im.foto_referencia_id ? ` (hecha sobre la foto real «${im.foto_referencia_id}»)` : ''}`)
    const real = im.foto_referencia_id ? fotoPorId(o.fotos, im.foto_referencia_id) : undefined
    if (!real?.url) continue
    const ya = fotoEn.get(real.id)
    if (ya) lineas.push(`  (la vara del producto del plano ${im.n} es la foto REAL «${real.id}», ya mostrada como imagen ${ya})`)
    else if (lugar > 0) { images.push(real.url); lugar--; fotoEn.set(real.id, images.length); lineas.push(`- imagen ${images.length}: la foto REAL «${real.id}» del cliente: es la vara del producto del plano ${im.n}`) }
    else lineas.push(`  (la foto real «${real.id}» del plano ${im.n} no se muestra: el pedido admite ${max} imágenes)`)
  }
  const sinImagen = o.planos.filter((p) => !vistas.some((im) => im.n === p.n)).map((p) => p.n)
  const task = [
    '## La pieza\nUn video corto en preparación. Antes de filmar, cada plano tiene su imagen clave (el primer cuadro de su clip). Revisas el storyboard ANTES de gastar en el video.',
    `## La fila del brief (lo que la pieza tiene que contar)\n${o.brief_texto.trim() || '(sin texto)'}\nRed: ${o.red || '(sin red)'}`,
    `## La hoja de planos (lo que cada plano tiene que mostrar)\n${o.planos.map(lineaDelPlano).join('\n') || '- (sin planos)'}`,
    `## Las imágenes que te muestro (en orden)${sinImagen.length ? ` · los planos ${sinImagen.join(', ')} no tienen imagen: no los juzgues` : ''}\n${lineas.join('\n') || '- (ninguna)'}`,
    '## Tu trabajo\nMira cada imagen clave contra su plano como lo haría el director antes de filmar: ¿cumple el rol y la intención del plano?, ¿se ve lo que la hoja pide?, en los planos de producto, ¿el producto es el de la foto real (mismo plato u objeto, sin agregados ni cambios)?, ¿hay texto, letras o logos que no deberían estar? Lo importante lo decides tú leyendo la hoja y la fila. Por cada plano di si coincide y, si no, la corrección concreta que el equipo creativo tendría que hacer en la hoja. Si todo coincide, dilo y no inventes defectos.',
    ...(o.critica_dura ? [SECCION_DE_LA_CRITICA_DURA] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}${o.critica_dura ? `\n${CONTRATO_DE_LA_CRITICA}` : ''}`,
  ].join('\n\n')
  return { task, images }
}

/** M9 antes · lo que se le suma al revisor con la crítica encendida: mirar la pieza entera antes de pagar. Los ejemplos son de Emilio (reel 20) y no son una lista */
export const SECCION_DE_LA_CRITICA_DURA = '## La crítica dura, antes de pagar\nEstas imágenes son baratas; los clips que vienen después, no. Antes de que se paguen, mira la secuencia ENTERA como un director exigente que no quiere pagar por algo flojo. Por ejemplo: un arranque flojo que no engancha en el primer segundo, tomas aburridas (el mismo encuadre una y otra vez, nada que cambie), algo que se ve plástico o falso. Son ejemplos, no una lista: lo que tú veas, con tu criterio. Por cada punto di el plano (0 si es la pieza entera), qué falla, qué haría la mesa y si te parece grave. Todos tus puntos van al director, que decide. Si la pieza está bien, deja la crítica vacía: no inventes defectos para cumplir.'

/** lo que la mesa recibe cuando las imágenes clave vuelven (la dirección lo lee como devolución). Puro */
export function avisoDeLaRevisionALaMesa(r: RevisionDeImagenesClave): string {
  const malos = r.por_plano.filter((p) => !p.coincide)
  const critica = r.critica ?? []
  return [
    ...(malos.length || !critica.length ? ['Un agente revisó las imágenes clave (el storyboard) ANTES de filmar y no todas cuentan lo que pide la hoja. Corrijan la hoja de esos planos y vuelvan a integrarla completa:'] : []),
    ...malos.map((p) => `- plano ${p.plano}: ${p.correccion || 'no coincide con la hoja'}`),
    ...(critica.length ? [`La crítica dura antes de pagar los clips (llegan todos los puntos; «grave» es la etiqueta del revisor: el director decide qué toma; si cambian la hoja, vuelvan a integrarla completa):`, ...critica.map(lineaDeLaCritica)] : []),
    ...(r.para_la_mesa ? [`Lo que pide el agente: ${r.para_la_mesa}`] : []),
  ].join('\n').slice(0, 3000)
}

/** lo que la jefatura y la entrega leen: lo que vio el agente, legible */
export function revisionLegible(r: RevisionDeImagenesClave): string {
  return [
    `Revisión de las imágenes clave antes de filmar: ${r.coincide ? 'coinciden con la hoja' : 'NO todas coinciden'}.`,
    ...r.por_plano.filter((p) => !p.coincide).map((p) => `- plano ${p.plano}: ${p.correccion || 'no coincide'}`),
    ...(r.critica?.length ? ['La crítica dura antes de pagar:', ...r.critica.map(lineaDeLaCritica)] : []),
  ].join('\n')
}
