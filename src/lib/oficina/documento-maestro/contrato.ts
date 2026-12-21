/**
 * EL DOCUMENTO MAESTRO · el contrato (SPRINT 5 · noche del 16-dic · orden de Emilio 19:21Z «hacer el documento maestro y su funcionalidad, estructura, reparto»).
 * Diseño: raw/evidencia/2026-12-16-documento-maestro-estructura/ (CC1) · decisiones provisionales de Lenovo: raw/refs/DECISIONES-NOCHE-LENOVO-2026-12-16.md.
 *
 * UN documento por pieza, en el orden de las productoras: VISIÓN (tratamiento) → REFERENCIAS FIJADAS → PLANOS → POSPRODUCCIÓN → REVISIÓN → ENTREGA.
 * Trece secciones (0–12); cada una dice quién la escribe. La 11 y la 12 se sumaron el 21-dic según la investigación (encargo de Lenovo, «sí» de Emilio).
 * El director creativo escribe la 1, la 3, la 5 y la 10; la mesa la 2 y la 8; el código la 0, la 4, la 6, la 9 y la 12; la posproducción la 7; la revisión la 11.
 * Regla de continuidad: si un elemento sale distinto entre planos, se corrige SU REFERENCIA (sección 3), no el plano.
 *
 * Puro: sin red, sin base, sin modelo. Agnóstico: no sabe de rubros ni de clientes (sirve igual para un cliente con material y para un canal sin cliente).
 * APAGADO: nada de la oficina lo usa mientras la plantilla no diga `limites.documento_maestro: true` (`documentoMaestroEncendido`).
 */

export const VERSION_DEL_DOCUMENTO_MAESTRO = 'documento_maestro.v1' as const

/** las secciones, en su orden · `escribe` = quién la llena (el director solo la 1, 3, 5 y 10) */
export const SECCIONES_DEL_DOCUMENTO = [
  { numero: 0, clave: 'ficha', titulo: 'Ficha del encargo', escribe: 'codigo' },
  { numero: 1, clave: 'tratamiento', titulo: 'Tratamiento', escribe: 'director' },
  { numero: 2, clave: 'guion', titulo: 'Guion', escribe: 'mesa' },
  { numero: 3, clave: 'referencias', titulo: 'Referencias fijadas', escribe: 'director' },
  { numero: 4, clave: 'storyboard', titulo: 'Storyboard', escribe: 'codigo' },
  { numero: 5, clave: 'lista_de_planos', titulo: 'Lista de planos', escribe: 'director' },
  { numero: 6, clave: 'produccion', titulo: 'Producción', escribe: 'codigo' },
  { numero: 7, clave: 'posproduccion', titulo: 'Posproducción', escribe: 'posproduccion' },
  { numero: 8, clave: 'pie', titulo: 'Pie de foto y hashtags', escribe: 'mesa' },
  { numero: 9, clave: 'costo', titulo: 'Costo', escribe: 'codigo' },
  { numero: 10, clave: 'riesgos', titulo: 'Riesgos y faltantes', escribe: 'director' },
  // 21-dic · lo que faltaba según la investigación (raw/refs/GUIA-LENOVO-…-2026-12-16.md, AMPLIACIÓN): van al final para no cambiar los números de las demás
  { numero: 11, clave: 'revision_de_calidad', titulo: 'Revisión de calidad', escribe: 'revision' },
  { numero: 12, clave: 'entrega', titulo: 'Entrega', escribe: 'codigo' },
] as const
export type ClaveDeSeccion = (typeof SECCIONES_DEL_DOCUMENTO)[number]['clave']
export const SECCIONES_DEL_DIRECTOR: readonly ClaveDeSeccion[] = SECCIONES_DEL_DOCUMENTO.filter((s) => s.escribe === 'director').map((s) => s.clave)

/** lo que Emilio ve al aprobar las propuestas (la única parada · F5): secciones 1–5, 8, 9 y 10 */
export const SECCIONES_QUE_VE_EMILIO: readonly ClaveDeSeccion[] = ['tratamiento', 'guion', 'referencias', 'storyboard', 'lista_de_planos', 'pie', 'costo', 'riesgos']

/**
 * Los códigos de herramienta del Listado 1 (CC2 · raw/evidencia/2026-12-16-listado-herramientas/). Son el VOCABULARIO del contrato:
 * una fila de la lista de planos nombra su herramienta por código. El catálogo vivo (estado, costo, licencia) es de CC2 y se pasa a la validación.
 */
const serie = (letra: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${letra}${i + 1}`)
export const CODIGOS_DE_HERRAMIENTA: readonly string[] = [...serie('A', 13), ...serie('B', 13), ...serie('C', 9), ...serie('D', 8), ...serie('E', 8), ...serie('F', 5)]
export const esCodigoDeHerramienta = (x: unknown): x is string => typeof x === 'string' && CODIGOS_DE_HERRAMIENTA.includes(x)

/**
 * Las herramientas que HOY la oficina no puede pedir, según el Listado 1 del 16-dic (foto fija). La validación usa el catálogo vivo de CC2 cuando se lo pasan;
 * esta lista es solo el valor por omisión. F4 (la jefatura) queda sin camino porque no entra en este sprint (orden de Emilio), alineado con el catálogo de CC2. Decisión de Lenovo (provisional) n.º 3: una fila con una de ellas NO bloquea la pieza: lleva su reemplazo y va a Riesgos.
 */
export const SIN_CAMINO_SEGUN_EL_LISTADO_1: readonly string[] = ['A5', 'A8', 'A10', 'A11', 'A12', 'A13', 'B12', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C9', 'D2', 'D7', 'D8', 'F4']

/**
 * De dónde sale un insumo, en el orden que dio Emilio (ADENDA 18:54Z): material del dueño → `cerebro` → manual de marca → tendencias raspadas.
 * `biblioteca` = las bibliotecas del sistema (efectos sonoros y voces, decisiones de Emilio 19:12Z y 19:17Z; también la del estudio).
 * `creado` = no había fuente: entonces es obligatorio decir quién lo crea, cómo y cuánto cuesta.
 */
export const ORIGENES_DEL_INSUMO = ['material_del_dueno', 'cerebro', 'manual', 'tendencias', 'biblioteca', 'creado'] as const
export type OrigenDelInsumo = (typeof ORIGENES_DEL_INSUMO)[number]

export interface QuienLoCrea {
  /** agente, herramienta (código) o proveedor */
  quien: string
  como: string
  costo_usd?: number
}

export interface Insumo {
  /** qué es (p. ej. «la toma del plato», «el tono de la marca») */
  que: string
  origen: OrigenDelInsumo
  /** de dónde exactamente (la ficha, el archivo, la sección del manual, el reel de referencia…) */
  detalle?: string
  /** obligatorio cuando `origen` es `creado` */
  quien_crea?: QuienLoCrea
}

/** 0 · lo escribe el código desde el encargo */
export interface FichaDelEncargo {
  tipo_de_pieza: string
  red: string
  formato: string
  duracion_s: number | null
  idioma: string
  tope_usd: number
}

/** 1 · el ancla de la pieza · lo escribe el director en su primer turno */
export interface Tratamiento {
  objetivo: string
  publico: string
  /** la idea en una frase */
  idea: string
  tono: string
  /** color, luz, cámara, ritmo */
  estilo_visual: string
  /** voz, música y efectos (de las bibliotecas del sistema) */
  sonido: string
  referencias: string[]
  /** de dónde salió cada cosa del tratamiento */
  fuentes: Insumo[]
  /** quién aparece (21-dic): actor real, personaje creado o solo voz · opcional para no romper los documentos de antes; si falta, la validación avisa */
  casting?: Casting[]
  /** cómo va vestido cada uno (21-dic) */
  vestuario?: string
  /** locación, utilería y ambientación (21-dic) */
  direccion_de_arte?: DireccionDeArte
}

/** quién aparece en la pieza · `actor_real` = una persona real (sale de su foto con permiso, nunca se dibuja) */
export const TIPOS_DE_CASTING = ['actor_real', 'personaje_creado', 'solo_voz'] as const
export interface Casting {
  /** el papel (p. ej. «el dueño», «la clienta», «el narrador») */
  papel: string
  tipo: (typeof TIPOS_DE_CASTING)[number]
  /** el id de la sección 3 que lo fija, si sale en cuadro (la voz sola no lo necesita) */
  referencia?: string
  detalle?: string
}
export interface DireccionDeArte {
  locacion: string
  utileria: string
  ambientacion: string
}

/** 2 · lo escribe la mesa */
export interface PlanoDelGuion {
  numero: number
  que_pasa: string
  se_dice?: string
  duracion_s: number
}
export interface Guion {
  planos: PlanoDelGuion[]
}

/** 3 · cada personaje, producto o lugar que se repite, y de dónde sale · lo escribe el director */
export const TIPOS_DE_ELEMENTO = ['personaje', 'producto', 'lugar'] as const
export interface ElementoFijado {
  id: string
  tipo: (typeof TIPOS_DE_ELEMENTO)[number]
  nombre: string
  origen: OrigenDelInsumo
  detalle?: string
  /** si se crea: con qué herramienta (normalmente A3 · kit de personaje) */
  herramienta?: string
  quien_crea?: QuienLoCrea
  /** los planos de la lista que lo usan: para saber cuáles rehacer si su referencia cambia (regla de continuidad) */
  planos?: number[]
  /** ids de las fotos del dueño que lo muestran, si las hay (para buscarlas sin adivinar) */
  fotos_ids?: string[]
  /** es una persona real: nunca se dibuja y exige permiso vigente de sus fotos */
  persona_real?: boolean
  /** lo llena el paso `fijar_referencias` (CC3), no el director */
  estado?: (typeof ESTADOS_DE_LA_REFERENCIA)[number]
  /** la lámina o foto que quedó fijada (ruta o id), si hay: la primera; el resto va en `imagenes` */
  lamina?: string | null
  imagenes?: string[]
}
/**
 * `sin_permiso` = una persona real cuyas fotos no tienen permiso vigente: no sale.
 * `solo_descripcion` = algo creado que sale en un solo plano: no necesita lámina.
 * (los dos, pedidos por CC3 el 16-dic 21:08Z para su paso `fijar_referencias`)
 */
export const ESTADOS_DE_LA_REFERENCIA = ['fijada', 'por_generar', 'falta_material', 'sin_permiso', 'solo_descripcion'] as const
export interface ReferenciasFijadas {
  elementos: ElementoFijado[]
}

/** 4 · lo llena el código (imágenes clave · A2) */
export interface Storyboard {
  cuadros: Array<{ plano: number; imagen?: string | null }>
  /**
   * (21-dic · CORRECCIÓN) en una pieza generada: el storyboard cronometrado con la voz (y la música si se corta al ritmo) = el corte bloqueado.
   * La lista de planos toma de aquí sus duraciones. Se ve junto a las propuestas; si es un punto de aprobación aparte lo decide Emilio (pregunta abierta).
   */
  animatic?: Animatic
}
export interface Animatic {
  /** la duración de cada plano, medida sobre la voz fijada */
  duraciones: Array<{ plano: number; duracion_s: number }>
  /** la voz con la que se cronometró (archivo o id) */
  voz: string
  /** la música, si se corta al ritmo */
  musica?: string
}

/** 5 · el corazón: una fila por plano · lo escribe el director; la sala la ejecuta tal cual (decisión de Lenovo n.º 2) */
export interface FilaDePlano {
  plano: number
  encuadre: string
  movimiento: string
  accion: string
  duracion_s: number
  /** cuántas unidades pide la fila cuando la herramienta cobra por unidad (imágenes, láminas); por omisión 1 */
  cantidad?: number
  dialogo_o_sonido: string
  /** código del Listado 1 (A1…F5) */
  herramienta: string
  insumos: Insumo[]
  /** ids de la sección 3 que usa este plano */
  referencias: string[]
  quien_ejecuta: string
  /** qué entrega, en qué formato y dónde queda */
  entrega: string
  sigue_a: string
  si_falla: string
  costo_usd_estimado: number
  /** el efecto elegido de la biblioteca de efectos sonoros (opcional) */
  efecto_sonoro?: string
  /** la voz elegida de las voces del sistema (opcional) */
  voz?: string
  /**
   * obligatorio si la herramienta hoy no tiene camino: con qué se hace mientras tanto, como CÓDIGO del Listado 1 que sí se pueda pedir
   * (el costo de CC2 lo cotiza por ese código; un texto libre se cotizaba en 0 · 🟡 de CC6 a #1376/#1377)
   */
  reemplazo?: string
  /** la explicación del reemplazo, en palabras (opcional) */
  reemplazo_detalle?: string
}
export interface ListaDePlanos {
  filas: FilaDePlano[]
}

/**
 * Las columnas de la lista de planos con su nombre a la vista (21-dic). La columna «referencias que usa este plano» ya existía como `referencias`
 * (ids de la sección 3, validados contra ella); aquí queda nombrada explícitamente, que es lo que pidió la investigación.
 */
export const COLUMNAS_DE_LA_LISTA_DE_PLANOS: ReadonlyArray<{ clave: keyof FilaDePlano; titulo: string }> = [
  { clave: 'plano', titulo: 'Plano' },
  { clave: 'encuadre', titulo: 'Encuadre' },
  { clave: 'movimiento', titulo: 'Movimiento' },
  { clave: 'accion', titulo: 'Acción' },
  { clave: 'duracion_s', titulo: 'Duración (s)' },
  { clave: 'dialogo_o_sonido', titulo: 'Diálogo o sonido' },
  { clave: 'referencias', titulo: 'Referencias que usa este plano' },
  { clave: 'herramienta', titulo: 'Herramienta' },
  { clave: 'insumos', titulo: 'De dónde sale el insumo' },
  { clave: 'quien_ejecuta', titulo: 'Quién lo ejecuta' },
  { clave: 'entrega', titulo: 'Qué entrega' },
  { clave: 'sigue_a', titulo: 'Adónde sigue' },
  { clave: 'si_falla', titulo: 'Si falla' },
  { clave: 'costo_usd_estimado', titulo: 'Costo estimado (US$)' },
]

/** 6 · lo llena la sala (CC4) */
export const ESTADOS_DE_LA_FILA = ['pendiente', 'pedida', 'hecha', 'fallida'] as const
export interface Produccion {
  filas: Array<{ plano: number; estado: (typeof ESTADOS_DE_LA_FILA)[number]; costo_usd_real?: number; resultado?: string | null }>
}

/** 7 · posproducción (CC5) · el orden de los pasos según el tratamiento */
export interface Posproduccion {
  pasos: string[]
  /** (21-dic) generada con IA o con material grabado: cambia el orden · si falta, sale de la ficha (`caminoDeLaPieza`) */
  camino?: CaminoDeLaPieza
  /** (21-dic) las etapas, en el orden de su camino: ver `ETAPAS_POR_CAMINO` · opcional */
  etapas?: EtapaDeLaPosproduccion[]
  /** (21-dic) la revisión de continuidad y defectos de cada clip generado · opcional */
  revision_por_clip?: RevisionDelClip[]
}

/**
 * CORRECCIÓN de la guía (21-dic 18:05Z, Emilio: «revisa la lógica»): con IA el orden se INVIERTE, como en animación: se edita primero y se genera después.
 *  · `generada`: la voz primero (y la música si se corta al ritmo) → ANIMATIC (el storyboard cronometrado con esa voz y esa música = el corte bloqueado,
 *    en preproducción, cuando cambiar es barato) → generar solo lo que el animatic pide → revisión de cada clip → reemplazar cada cuadro del animatic
 *    por su clip → acabado (color, mezcla final, subtítulos sobre la voz final, gráficos) → revisión final.
 *  · `grabada` (material grabado del dueño): el orden de la filmación: la música antes si se corta al ritmo → montar → bloquear → acabado → revisión final.
 * `grupo` iguales = van en paralelo. Después de la 7 siguen la sección 11 (revisión de calidad) y la 12 (entrega).
 */
export const CAMINOS_DE_LA_PIEZA = ['generada', 'grabada'] as const
export type CaminoDeLaPieza = (typeof CAMINOS_DE_LA_PIEZA)[number]
const ACABADO = (grupo: number) =>
  [
    { clave: 'color', titulo: 'Igualar el color', grupo },
    { clave: 'mezcla_final', titulo: 'Mezcla final del sonido', grupo },
    { clave: 'subtitulos', titulo: 'Subtítulos sobre la voz final', grupo },
    { clave: 'graficos', titulo: 'Gráficos y títulos', grupo },
  ] as const
export const ETAPAS_POR_CAMINO = {
  generada: [
    { clave: 'voz_y_musica', titulo: 'La voz primero (y la música si se corta al ritmo)', grupo: 1 },
    { clave: 'animatic', titulo: 'Animatic: el storyboard cronometrado con la voz y la música (el corte bloqueado)', grupo: 2 },
    { clave: 'generar', titulo: 'Generar solo lo que el animatic pide', grupo: 3 },
    { clave: 'revision_por_clip', titulo: 'Revisión de continuidad y defectos de cada clip', grupo: 4 },
    { clave: 'reemplazar_cuadros', titulo: 'Reemplazar cada cuadro del animatic por su clip', grupo: 5 },
    ...ACABADO(6),
    { clave: 'revision_final', titulo: 'Revisión final', grupo: 7 },
  ],
  grabada: [
    { clave: 'musica_al_ritmo', titulo: 'La música elegida antes, si se corta al ritmo', grupo: 1 },
    { clave: 'montar', titulo: 'Montar el material', grupo: 2 },
    { clave: 'corte_bloqueado', titulo: 'Corte bloqueado', grupo: 3 },
    ...ACABADO(4),
    { clave: 'revision_final', titulo: 'Revisión final', grupo: 5 },
  ],
} as const
export type EtapaDeLaPosproduccion = (typeof ETAPAS_POR_CAMINO)[CaminoDeLaPieza][number]['clave']

/** el camino de una pieza: `video_grabado` usa el material grabado; todo lo demás se genera */
export const caminoDeLaPieza = (ficha: { tipo_de_pieza?: string } | undefined): CaminoDeLaPieza => (ficha?.tipo_de_pieza === 'video_grabado' ? 'grabada' : 'generada')

/**
 * En qué etapa cae cada paso que hoy arma la posproducción (CC5 · `posproduccion.ts`, sus 8 claves sin mover). Solo DESCRIBE: no cambia el orden en que trabaja la oficina.
 * Diferencia que queda anotada (no se resuelve aquí): hoy la voz y la música se piden DESPUÉS de generar los clips; la corrección las pone ANTES, en el animatic.
 */
export const ETAPA_DE_CADA_PASO: Readonly<Record<CaminoDeLaPieza, Readonly<Record<string, EtapaDeLaPosproduccion>>>> = {
  generada: {
    voz: 'voz_y_musica',
    musica: 'voz_y_musica',
    efectos_sonoros: 'mezcla_final',
    unir: 'reemplazar_cuadros',
    composicion: 'graficos',
    efectos_visuales: 'color',
    subtitulos: 'subtitulos',
    mirada: 'revision_final',
  },
  grabada: {
    voz: 'mezcla_final',
    musica: 'musica_al_ritmo',
    efectos_sonoros: 'mezcla_final',
    unir: 'montar',
    composicion: 'graficos',
    efectos_visuales: 'color',
    subtitulos: 'subtitulos',
    mirada: 'revision_final',
  },
}

/**
 * Preguntas abiertas para Emilio que el documento deja anotadas y NO decide (21-dic).
 */
export const PREGUNTAS_ABIERTAS_PARA_EMILIO = [
  { clave: 'se_declara_que_es_ia', pregunta: '¿Se declara que la pieza está hecha con IA?' },
  { clave: 'animatic_aprobacion', pregunta: 'El animatic se ve junto a las propuestas: ¿es solo para verlo o es un punto de aprobación aparte?' },
] as const

/** por cada falla de un clip se decide una de estas · `sin_fallas` = pasa tal cual al armado */
export const DECISIONES_DEL_CLIP = ['sin_fallas', 'reparar', 'volver_a_generar', 'revision_humana'] as const
export interface RevisionDelClip {
  plano: number
  /** lo que se vio: continuidad (un elemento sale distinto) o defectos (manos, texto deformado, cortes…) · vacío si no hay */
  fallas: string[]
  decision: (typeof DECISIONES_DEL_CLIP)[number]
  /** si la falla es de continuidad, el id de la sección 3 cuya referencia se corrige (regla de continuidad: se corrige la referencia, no el plano) */
  referencia_a_corregir?: string
}

/** 8 · la mesa */
export interface Pie {
  pie_de_foto: string
  hashtags: string[]
}

/** 9 · el código (CC2: desde los precios del catálogo) */
export interface Costo {
  por_fila: Array<{ plano: number; usd: number }>
  total_usd: number
  tope_usd: number
}

/** 10 · lo que falta y con qué se reemplaza · lo escribe el director */
export const ORIGENES_DEL_RIESGO = ['falta_material', 'falta_dato', 'herramienta_sin_camino', 'licencia', 'consentimiento', 'otro'] as const
export interface Riesgo {
  que: string
  origen: (typeof ORIGENES_DEL_RIESGO)[number]
  plano?: number
  reemplazo?: string
}
export interface Riesgos {
  items: Riesgo[]
}

/**
 * 11 · REVISIÓN DE CALIDAD (21-dic) · se mide CONTRA EL TRATAMIENTO (el estándar escrito), con tres miradas.
 * Solo registra lo que vio cada mirada: NO agrega ningún punto de aprobación de Emilio ni decide qué pasa con la pieza.
 */
export const MIRADAS_DE_CALIDAD = [
  { clave: 'creativa', titulo: 'Creativa', mira: 'la historia y la estética, contra la idea, el tono y el estilo del tratamiento' },
  { clave: 'datos', titulo: 'De datos', mira: 'que lo que la pieza afirma sea cierto y salga de una fuente' },
  { clave: 'marca_legal', titulo: 'De marca y legal', mira: 'afirmaciones, marcas, permisos de las personas y si se declara que es IA' },
] as const
export const RESULTADOS_DE_LA_MIRADA = ['pendiente', 'pasa', 'con_observaciones', 'no_pasa'] as const
export interface MiradaDeCalidad {
  mirada: (typeof MIRADAS_DE_CALIDAD)[number]['clave']
  resultado: (typeof RESULTADOS_DE_LA_MIRADA)[number]
  observaciones: string[]
  /** quién miró (agente o paso del sistema) */
  quien?: string
}
export interface RevisionDeCalidad {
  /** siempre el tratamiento (sección 1) */
  contra: 'tratamiento'
  miradas: MiradaDeCalidad[]
}

/** 12 · ENTREGA (21-dic) · un máster y un derivado por cada red, cada uno con su especificación */
export const FORMAS_DE_SUBTITULO = ['quemados', 'archivo_aparte', 'ambos', 'sin_subtitulos'] as const
export interface EspecificacionDeEntrega {
  /** la red de destino (en el máster: «máster») */
  destino: string
  /** contenedor (p. ej. «mp4») */
  formato: string
  /** códec de video y de audio (p. ej. «H.264», «AAC») */
  codec_video: string
  codec_audio: string
  /** ancho×alto (p. ej. «1080x1920») y relación (p. ej. «9:16») */
  medida: string
  relacion: string
  fps: number
  duracion_s_max?: number
  peso_mb_max?: number
  subtitulos: (typeof FORMAS_DE_SUBTITULO)[number]
  /** lo que se deja libre arriba y abajo para la interfaz de la red, en % de la altura */
  zona_segura?: { arriba_pct: number; abajo_pct: number }
  /** de dónde sale la portada/miniatura (un plano, una imagen clave…) */
  portada?: string
}
export interface Entrega {
  master: EspecificacionDeEntrega
  derivados: EspecificacionDeEntrega[]
  /** los subtítulos y el audio también se entregan como archivos aparte */
  archivos_aparte?: Array<'subtitulos' | 'audio'>
  /** se revisó a tamaño de celular antes de entregar */
  revisado_en_celular?: boolean
  /** dónde queda la pieza final (ruta, carpeta o id) */
  donde_queda: string
  /**
   * PREGUNTA ABIERTA PARA EMILIO (21-dic): ¿se declara que la pieza está hecha con IA? Nadie la decide: queda vacía (null) hasta que Emilio responda.
   */
  se_declara_que_es_ia: boolean | null
}

export interface SeccionesDelDocumento {
  ficha?: FichaDelEncargo
  tratamiento?: Tratamiento
  guion?: Guion
  referencias?: ReferenciasFijadas
  storyboard?: Storyboard
  lista_de_planos?: ListaDePlanos
  produccion?: Produccion
  posproduccion?: Posproduccion
  pie?: Pie
  costo?: Costo
  riesgos?: Riesgos
  revision_de_calidad?: RevisionDeCalidad
  entrega?: Entrega
}

export interface DocumentoMaestro {
  version: typeof VERSION_DEL_DOCUMENTO_MAESTRO
  secciones: SeccionesDelDocumento
}

/** un documento vacío con su ficha (lo abre el código al empezar la pieza) */
export const documentoNuevo = (ficha: FichaDelEncargo): DocumentoMaestro => ({ version: VERSION_DEL_DOCUMENTO_MAESTRO, secciones: { ficha } })

/** el interruptor: APAGADO salvo que la plantilla diga `limites.documento_maestro: true` (decisión de Lenovo n.º 4: todo se construye apagado) */
export const documentoMaestroEncendido = (limites: unknown): boolean =>
  !!limites && typeof limites === 'object' && !Array.isArray(limites) && (limites as Record<string, unknown>).documento_maestro === true
