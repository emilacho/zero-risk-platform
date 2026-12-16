/**
 * EL DOCUMENTO MAESTRO · el contrato (SPRINT 5 · noche del 16-dic · orden de Emilio 19:21Z «hacer el documento maestro y su funcionalidad, estructura, reparto»).
 * Diseño: raw/evidencia/2026-12-16-documento-maestro-estructura/ (CC1) · decisiones provisionales de Lenovo: raw/refs/DECISIONES-NOCHE-LENOVO-2026-12-16.md.
 *
 * UN documento por pieza, en el orden de las productoras: VISIÓN (tratamiento) → REFERENCIAS FIJADAS → PLANOS. Once secciones (0–10); cada una dice quién la escribe.
 * El director creativo escribe la 1, la 3, la 5 y la 10; la mesa la 2 y la 8; el código la 0, la 4, la 6 y la 9; la posproducción la 7.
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

/** 6 · lo llena la sala (CC4) */
export const ESTADOS_DE_LA_FILA = ['pendiente', 'pedida', 'hecha', 'fallida'] as const
export interface Produccion {
  filas: Array<{ plano: number; estado: (typeof ESTADOS_DE_LA_FILA)[number]; costo_usd_real?: number; resultado?: string | null }>
}

/** 7 · posproducción (CC5) · el orden de los pasos según el tratamiento */
export interface Posproduccion {
  pasos: string[]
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
