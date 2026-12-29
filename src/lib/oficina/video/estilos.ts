/**
 * SPRINT 3 · M3 · EL ESTILO COMO RECETA DE UN CATÁLOGO (29-nov · GO Lenovo a CC2 · informe de mejoras M3 🟢 CC6 · reels 01, 04, 05, 16, 24, con 15 y 23 · OpenMontage A6).
 * Problema de hoy: el estilo iba mezclado en la escena de cada plano, con palabras sueltas («cinematográfico», «premium») que el modelo interpreta como quiere.
 * Arreglo:
 *  · un CATÁLOGO del estudio (sirve a cualquier cliente): cada estilo trae su receta probada (aspecto, luz, recursos, ritmo) y su ancla de calidad;
 *  · la mesa elige UNO por propuesta en «## Estilo» y DESTILA la receta en cada plano (no la pega igual en todos: un prefijo idéntico vuelve iguales
 *    todas las escenas · OpenMontage `skills/creative/image-gen-usage.md:43-44`); un solo recurso distintivo, en 1 o 2 planos;
 *  · con el manual del cliente: si trae su sección «Cómo se produce con IA» (tarjeta `dd4643e2`, la decide Emilio), manda el manual; sin ella, el catálogo.
 *    Este archivo NO lee el manual ni el cerebro: la mesa ya lo tiene delante.
 * El catálogo es DATO de la plantilla si se quiere (`limites.video.estilos`: agrega, reemplaza o quita por clave). Puro: sin red, sin base, sin modelo. US$ 0.
 */

export interface EstiloDelCatalogo {
  clave: string
  nombre: string
  /** cuándo conviene (para que la mesa elija por la pieza, no por gusto) */
  cuando: string
  aspecto: string
  luz: string
  /** recursos propios del estilo: la mesa elige UNO como recurso distintivo de la pieza */
  recursos: string[]
  ritmo: string
  /** la receta en inglés (lo que el modelo entiende): material para destilar por plano, NO un prefijo para pegar */
  receta: string
  /** la frase técnica corta que cierra cada «Prompt de imagen» (reel 23): lo que se ve que causa la calidad, nunca adjetivos vacíos */
  ancla: string
  /** 22-dic · Sprint 4 · S4-09 (a) · pieza ilustrada o animada (no foto): solo con estos estilos valen las referencias de estilo de la pieza */
  ilustrado?: true
}

/** la clave con que la mesa dice «el del manual del cliente» (solo si el manual trae su sección para producir con IA) */
export const ESTILO_DEL_MANUAL = 'manual'
/** el recurso distintivo va en 1 o 2 momentos de la pieza, no en todos (OpenMontage A6) */
export const MAX_PLANOS_DEL_RECURSO = 2
/** un comienzo IGUAL de este largo en todos los «Prompt de imagen» (3 planos o más) es un prefijo pegado, no un estilo destilado */
export const LARGO_DEL_PREFIJO_PEGADO = 60

export const CATALOGO_DE_ESTILOS: readonly EstiloDelCatalogo[] = [
  {
    clave: 'foto_natural', nombre: 'Fotografía de luz natural', cuando: 'lo real del cliente: su local, su gente, su producto en uso; cuando hay fotos propias',
    aspecto: 'real, con textura de piel y materiales, colores fieles', luz: 'de ventana o de sol, con dirección clara', recursos: ['poca profundidad de campo', 'contraluz suave', 'grano fino'], ritmo: 'medio',
    receta: 'natural-light photography: real textures of skin and materials, true-to-life colors, light from a window or the sun with a clear direction, shallow depth of field',
    ancla: 'sharp focus on the subject, natural texture, true-to-life colors',
  },
  {
    clave: 'foto_producto', nombre: 'Producto en estudio', cuando: 'el producto es el héroe: lanzamientos, detalles, empaques',
    aspecto: 'limpio, el producto aislado, superficies controladas', luz: 'de estudio, suave y envolvente, con un reflejo que dibuja la forma', recursos: ['macro del detalle', 'giro lento del producto', 'gota o vapor'], ritmo: 'lento a medio',
    receta: 'studio product photography: clean seamless surface, the product isolated, soft wrap-around light with one highlight that draws its shape, controlled reflections',
    ancla: 'crisp edges, accurate material and color of the product, clean background',
  },
  {
    clave: 'documental', nombre: 'Documental en mano', cuando: 'detrás de escena, testimonio, día a día; contenido que tiene que sentirse hecho por personas',
    aspecto: 'espontáneo, encuadre imperfecto, gente real haciendo', luz: 'la que hay en el lugar', recursos: ['cámara en mano', 'acercamiento corto', 'mirada a cámara'], ritmo: 'rápido',
    receta: 'handheld documentary look: candid real people doing the action, imperfect framing, available light of the place, slight motion',
    ancla: 'natural available light, candid expressions, real environment details',
  },
  {
    clave: 'cine', nombre: 'Cine', cuando: 'una historia con emoción: la gran idea pide atmósfera y drama',
    aspecto: 'color graduado, contraste marcado, composición amplia', luz: 'motivada por una fuente de la escena, con sombras profundas', recursos: ['ángulo bajo con gran angular', 'luz por detrás con bruma', 'silueta'], ritmo: 'lento',
    receta: 'film look: graded color with deep shadows, light motivated by a source inside the scene, wide composition with foreground depth',
    ancla: 'light motivated by a visible source, deep shadows with detail, foreground depth',
  },
  {
    clave: 'acuarela', ilustrado: true, nombre: 'Ilustración en acuarela', cuando: 'lo cálido, artesanal o infantil; una marca con trazo propio',
    aspecto: 'pintado a mano, bordes que se funden, papel visible', luz: 'suave, sin sombras duras', recursos: ['manchas que se expanden', 'trazo de lápiz debajo', 'papel con textura'], ritmo: 'lento',
    receta: 'hand-painted watercolor illustration: soft bleeding edges, visible paper texture, light pencil underdrawing, gentle light without hard shadows',
    ancla: 'visible paper texture, consistent brush strokes, soft color bleeding',
  },
  {
    clave: 'ilustracion_plana', ilustrado: true, nombre: 'Ilustración plana', cuando: 'explicar algo, datos, servicios sin producto físico',
    aspecto: 'formas simples, colores planos de la paleta, sin degradados', luz: 'sin luz realista: sombras planas', recursos: ['formas que se transforman', 'iconos', 'fondo de un solo color'], ritmo: 'medio a rápido',
    receta: 'flat 2D vector illustration: simple geometric shapes, flat color areas from a limited palette, flat shadows, no gradients, no realistic lighting',
    ancla: 'clean vector edges, flat colors from a limited palette, consistent line weight',
  },
  {
    clave: 'collage', ilustrado: true, nombre: 'Collage y motion gráfico', cuando: 'lo joven, editorial o de tendencia; mezclar fotos propias con gráfica',
    aspecto: 'recortes de foto y papel, capas, gráfica encima', luz: 'la de cada recorte; sombra dura de papel', recursos: ['recorte con borde blanco', 'capas que entran una tras otra', 'trama de papel'], ritmo: 'rápido',
    receta: 'paper cut-out collage: photo cut-outs with white borders layered on textured paper, hard paper drop shadows, bold graphic shapes',
    ancla: 'clean cut-out edges, visible paper grain, hard drop shadows',
  },
  {
    clave: '3d_estilizado', ilustrado: true, nombre: '3D estilizado', cuando: 'personajes o productos creados; algo lúdico o imposible de fotografiar',
    aspecto: 'formas redondeadas, materiales suaves, como de animación', luz: 'global, suave, con un borde de luz', recursos: ['materiales de arcilla o plástico mate', 'cámara que orbita', 'rebote'], ritmo: 'medio',
    receta: 'stylized 3D render: rounded shapes, soft matte materials, soft global illumination with a rim light, toy-like proportions',
    ancla: 'soft global illumination, consistent matte materials, clean shapes',
  },
  {
    clave: 'stop_motion', ilustrado: true, nombre: 'Stop motion', cuando: 'lo artesanal y lo divertido; objetos que se mueven solos',
    aspecto: 'objetos o plastilina reales, huellas de mano, imperfección', luz: 'de mesa, cálida, con sombras suaves', recursos: ['objetos que aparecen cuadro a cuadro', 'huellas de dedos', 'escenario de cartón'], ritmo: 'medio, entrecortado',
    receta: 'stop-motion look: handmade clay or real objects on a tabletop set, visible fingerprints and imperfections, warm practical light with soft shadows',
    ancla: 'tactile handmade textures, warm practical light, tabletop scale',
  },
]

const esTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** la clave tal como la escribe la mesa: sin tildes, minúsculas, espacios y guiones a «_» */
export const normalizarClave = (s: string): string => sinTildes(s).trim().replace(/[\s-]+/g, '_').replace(/[^a-z0-9_]/g, '')

/**
 * el catálogo vigente: el del estudio + lo que diga la plantilla (`limites.video.estilos`: lista de estilos; misma clave reemplaza, clave nueva agrega,
 * `{ clave, quitar: true }` quita). Lo incompleto se ignora (un estilo sin receta no es receta).
 */
export function catalogoDeEstilos(limites: Record<string, unknown> | null | undefined): EstiloDelCatalogo[] {
  const extra = (limites?.video as Record<string, unknown> | undefined)?.estilos
  const cat = new Map(CATALOGO_DE_ESTILOS.map((e) => [e.clave, e]))
  if (Array.isArray(extra)) {
    for (const x of extra as Array<Record<string, unknown>>) {
      if (!x || !esTexto(x.clave)) continue
      const clave = normalizarClave(x.clave)
      if (!clave || clave === ESTILO_DEL_MANUAL) continue
      if (x.quitar === true) { cat.delete(clave); continue }
      if (!esTexto(x.nombre) || !esTexto(x.receta)) continue
      const base = cat.get(clave)
      cat.set(clave, {
        clave, nombre: x.nombre.trim(), receta: x.receta.trim(),
        cuando: esTexto(x.cuando) ? x.cuando.trim() : base?.cuando ?? '',
        aspecto: esTexto(x.aspecto) ? x.aspecto.trim() : base?.aspecto ?? '',
        luz: esTexto(x.luz) ? x.luz.trim() : base?.luz ?? '',
        recursos: Array.isArray(x.recursos) ? (x.recursos as unknown[]).filter(esTexto).map((r) => r.trim()) : base?.recursos ?? [],
        ritmo: esTexto(x.ritmo) ? x.ritmo.trim() : base?.ritmo ?? '',
        ancla: esTexto(x.ancla) ? x.ancla.trim() : base?.ancla ?? '',
        // 22-dic · S4-09 (a) · `ilustrado: true|false` en la plantilla manda; sin él, el del estilo del estudio con esa clave
        ...((typeof x.ilustrado === 'boolean' ? x.ilustrado : base?.ilustrado === true) ? { ilustrado: true as const } : {}),
      })
    }
  }
  return [...cat.values()]
}

/** las claves del catálogo vigente (lo que el traductor acepta sin avisar) */
export const clavesDelCatalogo = (cat: readonly EstiloDelCatalogo[]): string[] => cat.map((e) => e.clave)

/** el catálogo tal como lo lee la mesa: una línea por estilo con su receta y su ancla */
export function textoDelCatalogo(cat: readonly EstiloDelCatalogo[]): string {
  return cat.map((e) => `- \`${e.clave}\` · ${e.nombre} — cuándo: ${e.cuando} · aspecto: ${e.aspecto} · luz: ${e.luz} · recursos: ${e.recursos.join(', ')} · ritmo: ${e.ritmo} · receta: «${e.receta}» · ancla: «${e.ancla}»`).join('\n')
}

/** lo que la mesa escribió en «## Estilo» */
export interface EstiloDeLaHoja {
  /** la clave del catálogo, o `manual` (normalizada) */
  clave: string
  /** el recurso distintivo de la pieza (uno solo) */
  recurso?: string
  /** los planos donde va el recurso */
  planos_del_recurso?: number[]
  /** 22-dic · S4-09 (a) · `Referencias de estilo: <id>, <id>` · fotos propias del cliente que muestran el aspecto (2 a 5; solo piezas ilustradas o animadas) */
  referencias?: string[]
}

/** «## Estilo»: `Estilo: <clave> · Recurso distintivo: <uno> · En planos: 2, 5` (en una o varias líneas; tolera negritas y viñetas) */
export function leerEstilo(lineas: string[]): EstiloDeLaHoja | null {
  let clave = '', recurso = '', planos: number[] = [], referencias: string[] = []
  for (const raw of lineas) {
    for (const trozo of raw.replace(/^\s*[-*•]\s+/, '').split(/\s+·\s+/)) {
      const m = /^\*{0,2}([^:*\n]{2,30}?)\*{0,2}\s*:\s*(.+)$/.exec(trozo.trim())
      if (!m) { if (!clave && esTexto(trozo) && !/:/.test(trozo)) clave = normalizarClave(trozo.replace(/[`*]/g, '').split(/\s+[|(—–-]\s+/)[0]); continue }
      const k = sinTildes(m[1]).trim()
      const v = m[2].replace(/[`*]/g, '').trim()
      if (/^estilo$/.test(k) && !clave) clave = normalizarClave(v.split(/\s+[|(—–]\s*|\s+-\s+/)[0])
      else if (/^recurso( distintivo)?$/.test(k) && !recurso) recurso = v.replace(/\s*\(.*\)\s*$/, '').trim()
      else if (/^referencias( de estilo)?$/.test(k) && !referencias.length) referencias = [...new Set(v.split(/\s*[,;]\s*|\s+y\s+/).map((x) => x.trim()).filter(Boolean))]
      else if (/^en (los )?planos?$|^planos?( del recurso)?$/.test(k) && !planos.length) planos = [...new Set((v.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0))].sort((a, b) => a - b)
    }
  }
  if (!clave) return null
  return { clave, ...(recurso ? { recurso } : {}), ...(planos.length ? { planos_del_recurso: planos } : {}), ...(referencias.length ? { referencias } : {}) }
}

/**
 * 29-nov · M3 sobre M8 · el recurso distintivo vive en el «Sello» de «## Estructura» (M8 · A3 de OpenMontage: un solo sello, en 1 o 2 planos), no en una
 * línea aparte del estilo: es UNA sola instrucción para la mesa. `Sello: <uno> · en planos: 2, 4` → el recurso y sus planos. Sin sello, nada.
 */
export function leerSello(lineas: string[]): Pick<EstiloDeLaHoja, 'recurso' | 'planos_del_recurso'> {
  for (const raw of lineas) {
    const trozos = raw.replace(/^\s*[-*•]\s+/, '').split(/\s+·\s+/)
    const m0 = /^\*{0,2}sello\*{0,2}\s*:\s*(.+)$/i.exec((trozos[0] ?? '').trim())
    if (!m0) continue
    const recurso = m0[1].replace(/[`*]/g, '').replace(/\s*\(.*\)\s*$/, '').trim()
    let planos: number[] = []
    for (const t of trozos.slice(1)) {
      const m = /^\*{0,2}en (los )?planos?\*{0,2}\s*:\s*(.+)$/i.exec(sinTildes(t).trim())
      if (m && !m[2].trim().startsWith('<')) { planos = [...new Set((m[2].match(/\d+/g) ?? []).map(Number).filter((n) => n > 0))].sort((a, b) => a - b); break }
    }
    return { ...(recurso && !/^</.test(recurso) ? { recurso } : {}), ...(planos.length ? { planos_del_recurso: planos } : {}) }
  }
  return {}
}

/** cuántas letras del principio son IGUALES en todos los textos (sin espacios al borde) · 0 sin textos */
export function largoDelComienzoComun(textos: string[]): number {
  if (!textos.length) return 0
  const [primero, ...resto] = textos
  let i = 0
  while (i < primero.length && resto.every((t) => t[i] === primero[i])) i++
  return i
}

/**
 * los avisos del estilo de una hoja (no frenan: van con los avisos del guion a la ficha) · US$ 0, por código (lo exacto); juzgar si el estilo es el
 * adecuado es de la JEFATURA, no de aquí.
 */
export function avisosDelEstilo(o: { estilo: EstiloDeLaHoja | null; planos: Array<{ n: number; prompt_imagen?: string }>; claves: readonly string[]; /** 30-nov · M15 · el estilo que fijó la guía de la campaña (clave) */ deLaCampana?: string }): string[] {
  const av: string[] = []
  if (!o.planos.length) return av
  if (!o.estilo) av.push(`la hoja no dice su estilo («## Estilo»): cada plano se genera con el estilo que traiga su prompt${o.deLaCampana ? ` (la guía de la campaña fija «${o.deLaCampana}»)` : ''}`)
  else {
    if (o.estilo.clave !== ESTILO_DEL_MANUAL && !o.claves.includes(o.estilo.clave)) av.push(`el estilo «${o.estilo.clave}» no está en el catálogo del estudio: se usa lo que la mesa escribió en cada plano`)
    // 30-nov · M15 · la pieza se sale de la guía de su campaña: se ve distinta de las demás piezas (avisa; elegir otro a propósito es de la mesa y lo juzga la JEFATURA)
    if (o.deLaCampana && o.estilo.clave !== o.deLaCampana) av.push(`la guía de estilo de la campaña fija «${o.deLaCampana}» y esta hoja usa «${o.estilo.clave}»: la pieza se verá distinta del resto de la campaña`)
    const enPlanos = o.estilo.planos_del_recurso ?? []
    if (enPlanos.length > MAX_PLANOS_DEL_RECURSO) av.push(`el sello (recurso distintivo) va en ${enPlanos.length} planos (${enPlanos.join(', ')}): rinde en 1 o 2 momentos, no en todos`)
    const existen = new Set(o.planos.map((p) => p.n))
    const fuera = enPlanos.filter((n) => !existen.has(n))
    if (fuera.length) av.push(`el sello (recurso distintivo) nombra plano(s) que la hoja no tiene: ${fuera.join(', ')}`)
  }
  const prompts = o.planos.map((p) => (p.prompt_imagen ?? '').trim()).filter(Boolean)
  if (prompts.length >= 3 && prompts.length === o.planos.length) {
    const largo = largoDelComienzoComun(prompts)
    if (largo >= LARGO_DEL_PREFIJO_PEGADO) av.push(`todos los «Prompt de imagen» empiezan con las mismas ${largo} letras: el estilo se destila en cada plano, no se pega igual (vuelve iguales las escenas)`)
  }
  return av
}

/**
 * 30-nov · Sprint 3 · M15 · UNA GUÍA DE ESTILO POR CAMPAÑA (GO Lenovo a CC2 · Emilio 29-nov 16:45Z · reel 01 «Write a shared style bible» · REPASO §6).
 * La gran idea escribe en «## Cómo se ve», una vez para toda la campaña, el estilo (una clave de este catálogo o `manual`), la paleta, la lente, la textura y el ritmo.
 * La hoja de cada pieza los lleva en LO DECIDIDO como «FIJO · <parte>: <qué> · PORQUÉ: …» (`cadena/hoja.ts` `loDecidido`), y aquí se leen: la mesa de la pieza
 * hereda el estilo en vez de elegirlo, y el traductor avisa si la hoja se va a otro. Puro: sin red, sin base, sin modelo. US$ 0.
 */
export interface GuiaDeLaCampana {
  /** la clave del catálogo (o `manual`) que fijó la campaña; solo si la reconoce el catálogo vigente */
  estilo?: string
  /** lo que la guía dijo del estilo, tal cual, cuando no es una clave del catálogo (una gran idea que lo describió con palabras) */
  estilo_texto?: string
  paleta?: string
  lente?: string
  textura?: string
  ritmo?: string
}
export const PARTES_DE_LA_GUIA = ['paleta', 'lente', 'textura', 'ritmo'] as const
const RE_FIJO_DE_LA_GUIA = /^\s*FIJO\s*·\s*(estilo|paleta|lente|textura|ritmo)\s*:\s*(.*?)\s*(?:·\s*PORQU[EÉ]\s*:.*)?$/i

/** la guía de la campaña que trae LO DECIDIDO del brief de la pieza; `null` si no trae ninguna parte (una gran idea vieja) */
export function guiaDeLaCampana(loDecidido: readonly string[] | null | undefined, claves: readonly string[]): GuiaDeLaCampana | null {
  const g: GuiaDeLaCampana = {}
  for (const linea of loDecidido ?? []) {
    const m = RE_FIJO_DE_LA_GUIA.exec(String(linea))
    if (!m || !esTexto(m[2])) continue
    const parte = sinTildes(m[1]) as 'estilo' | (typeof PARTES_DE_LA_GUIA)[number]
    const valor = m[2].replace(/[`*]/g, '').trim()
    if (parte === 'estilo') {
      if (g.estilo || g.estilo_texto) continue
      const clave = normalizarClave(valor.split(/\s*[|(—–·]\s*|\s+-\s+/)[0])
      if (clave === ESTILO_DEL_MANUAL || claves.includes(clave)) g.estilo = clave
      else g.estilo_texto = valor
    } else if (!g[parte]) g[parte] = valor
  }
  return Object.keys(g).length ? g : null
}

/**
 * 21-dic · Sprint IMPLEMENTAR · M15 · Emilio 21:37Z: «que la hereden TODAS las piezas de la campaña (posts, carruseles y videos), no solo video».
 * Las piezas de imagen que la heredan (el kit queda fuera: Emilio no lo nombró; pregunta 3 del DISEÑO a Lenovo). Solo con el interruptor de la plantilla
 * `limites.guia_de_la_campana` en `true` exacto: apagado, la mesa y el pedido de cada imagen son los de hoy.
 */
export const PIEZAS_DE_IMAGEN_CON_GUIA = ['post', 'carrusel'] as const
export const guiaEnImagenEncendida = (limites: unknown): boolean => !!limites && typeof limites === 'object' && (limites as Record<string, unknown>).guia_de_la_campana === true
/** lo que la imagen hereda de la guía: paleta, lente y textura (el ritmo es del video) y el estilo cuando la gran idea lo describió con palabras */
export const PARTES_DE_LA_GUIA_EN_IMAGEN = ['paleta', 'lente', 'textura'] as const
const EN_INGLES: Record<(typeof PARTES_DE_LA_GUIA_EN_IMAGEN)[number], string> = { paleta: 'palette', lente: 'lens', textura: 'texture' }
/** el bloque fijo que el CÓDIGO agrega a cada pedido de imagen de la pieza (como «## Lo que no cambia» del video): idéntico en todas las piezas; vacío si la guía no trae nada para imagen */
export function bloqueFijoDeLaGuia(g: GuiaDeLaCampana | null | undefined): string {
  const partes = [
    ...(g?.estilo_texto ? [`style: ${g.estilo_texto}`] : []),
    ...PARTES_DE_LA_GUIA_EN_IMAGEN.filter((p) => g?.[p]).map((p) => `${EN_INGLES[p]}: ${g![p]}`),
  ]
  return partes.length ? `Fixed for every piece of this campaign (keep it identical): ${partes.join('; ')}.` : ''
}
/** el pedido de una imagen con el bloque fijo de la guía al final (una sola vez: si ya lo trae, no lo repite) */
export function conLaGuiaDeLaCampana(prompt: string, g: GuiaDeLaCampana | null | undefined): string {
  const b = bloqueFijoDeLaGuia(g)
  return !b || prompt.includes(b) ? prompt : `${prompt.trimEnd()}\n\n${b}`
}

/** las partes de la guía que no son el estilo, en una línea («paleta: … · lente: …»); vacío si no hay */
export const textoDeLaGuia = (g: GuiaDeLaCampana | null | undefined): string => PARTES_DE_LA_GUIA.filter((p) => g?.[p]).map((p) => `${p}: ${g![p]}`).join(' · ')
