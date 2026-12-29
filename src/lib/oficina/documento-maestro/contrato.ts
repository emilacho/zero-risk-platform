/**
 * EL DOCUMENTO MAESTRO · el contrato (SPRINT 5 · noche del 16-dic · orden de Emilio 19:21Z «hacer el documento maestro y su funcionalidad, estructura, reparto»).
 * Diseño: raw/evidencia/2026-12-16-documento-maestro-estructura/ (CC1) · decisiones provisionales de Lenovo: raw/refs/DECISIONES-NOCHE-LENOVO-2026-12-16.md.
 *
 * v2 (21-dic · SPRINT IMPLEMENTAR · CC1 a): las 15 secciones ACORDADAS CON EMILIO, en su orden y con sus números
 * (raw/refs/DOCUMENTO-MAESTRO-ESTRUCTURA-ACORDADA-2026-12-21-LENOVO.md, paso 1 de 3), literal:
 *   «PREPRODUCCIÓN 0. Ficha del encargo … tipo de pieza: grabada / generada / mixta (esencial). 1. Inventario del material del cliente (esencial) …
 *    2. Tratamiento 3. Guion 4. Referencias fijas 5. Storyboard 6. Voz y música (con licencia) 7. Animatic (en pieza grabada: primer montaje con los clips reales)
 *    8. Lista de planos (tiempos del animatic) 9. Costo 10. Riesgos y faltantes → Emilio aprueba aquí. PRODUCCIÓN 11. Generar clips + revisión de cada clip.
 *    POSPRODUCCIÓN 12. Armar, escalar, color, sonido final, gráficos y subtítulos. 13. Revisión de calidad (creativa, datos, marca). 14. Entrega (formatos,
 *    versiones, portada, pie y hashtags).»
 * Las CLAVES de las secciones de v1 no cambian (lo que ya las usa sigue igual); cambian los números y se suman inventario, voz y música y animatic.
 *
 * 23-dic · ORDEN DE EMILIO (07:07 local · raw/tasks/2026-12-23-ORDEN-EMILIO-a-CC1-documento-maestro-3-correcciones.md): de 15 a 13 secciones.
 * El documento es la guía del DIRECTOR y sigue la investigación de cómo trabajan los directores; costo y riesgos no venían de ella. Literal:
 *   «Sale "9 · Costo" del documento. El costo lo sigue calculando el sistema y se muestra en la tarjeta de la propuesta que aprueba Emilio»;
 *   «Sale "Riesgos". "Faltantes" pasa dentro de 1 · Inventario del material del cliente: qué hay y qué falta (y a quién se pide)»;
 *   «Sale "escalar" de la posproducción. La resolución (720p/1080p) la elige Emilio al aprobar la propuesta en la instancia, y los clips se generan
 *    directamente en esa resolución. Ningún paso sube la resolución después.»
 *   «PREPRODUCCIÓN 0 Ficha · 1 Inventario (y faltantes) · 2 Tratamiento · 3 Guion · 4 Referencias fijas · 5 Storyboard · 6 Voz y música · 7 Animatic ·
 *    8 Lista de planos → Emilio aprueba · PRODUCCIÓN 9 Generar clips + revisión de cada clip · POSPRODUCCIÓN 10 Armar, color, sonido final, gráficos y
 *    subtítulos · 11 Revisión de calidad · 12 Entrega.»
 *   4.ª corrección (Emilio 07:23 local, papel de Lenovo 06:24Z): la 9 declara el camino según el tipo de pieza de la ficha: «Generada: generar los clips que
 *    pide el animatic + revisión de cada clip. Grabada: armar los clips reales del cliente (`video-editor`, M12): montar → cerrar el corte → acabado. Solo se
 *    generan tomas de apoyo si faltan. Mixta: las dos.» → `PRODUCCION_POR_CAMINO`. En la grabada, montar y cerrar el corte quedan en la 9 y la 10 es solo
 *    el acabado (CC5 06:24Z: así trabaja hoy la plantilla grabada).
 * El director creativo escribe la 2, la 4 y la 8 (en dos turnos: la visión antes del animatic, los planos después) y, en el turno de los planos, los
 * faltantes que van dentro de la 1; la mesa la 3; el código la 0, la 1, la 5, la 6, la 9 y la 12; la posproducción la 7 y la 10; la revisión la 11.
 * Regla de continuidad: si un elemento sale distinto entre planos, se corrige SU REFERENCIA (sección 4), no el plano.
 *
 * Puro: sin red, sin base, sin modelo. Agnóstico: no sabe de rubros ni de clientes (sirve igual para un cliente con material y para un canal sin cliente).
 * APAGADO: nada de la oficina lo usa mientras la plantilla no diga `limites.documento_maestro: true` (`documentoMaestroEncendido`).
 */

export const VERSION_DEL_DOCUMENTO_MAESTRO = 'documento_maestro.v2' as const

/** las etapas de la estructura acordada: la aprobación de Emilio va entre la preproducción y la producción */
export const ETAPAS_DEL_DOCUMENTO = ['preproduccion', 'produccion', 'posproduccion'] as const

/** las secciones, en su orden · `escribe` = quién la llena · `etapa` = en qué parte de la estructura acordada va */
export const SECCIONES_DEL_DOCUMENTO = [
  { numero: 0, clave: 'ficha', titulo: 'Ficha del encargo', escribe: 'codigo', etapa: 'preproduccion' },
  { numero: 1, clave: 'inventario', titulo: 'Inventario del material del cliente', escribe: 'codigo', etapa: 'preproduccion' },
  { numero: 2, clave: 'tratamiento', titulo: 'Tratamiento', escribe: 'director', etapa: 'preproduccion' },
  { numero: 3, clave: 'guion', titulo: 'Guion', escribe: 'mesa', etapa: 'preproduccion' },
  { numero: 4, clave: 'referencias', titulo: 'Referencias fijas', escribe: 'director', etapa: 'preproduccion' },
  { numero: 5, clave: 'storyboard', titulo: 'Storyboard', escribe: 'codigo', etapa: 'preproduccion' },
  { numero: 6, clave: 'voz_y_musica', titulo: 'Voz y música', escribe: 'codigo', etapa: 'preproduccion' },
  // «lo arma `video-editor` con golpes de la música» (paso 3, punto 7)
  { numero: 7, clave: 'animatic', titulo: 'Animatic', escribe: 'posproduccion', etapa: 'preproduccion' },
  { numero: 8, clave: 'lista_de_planos', titulo: 'Lista de planos', escribe: 'director', etapa: 'preproduccion' },
  { numero: 9, clave: 'produccion', titulo: 'Producción: generar o armar según el tipo de pieza', escribe: 'codigo', etapa: 'produccion' },
  { numero: 10, clave: 'posproduccion', titulo: 'Posproducción', escribe: 'posproduccion', etapa: 'posproduccion' },
  { numero: 11, clave: 'revision_de_calidad', titulo: 'Revisión de calidad', escribe: 'revision', etapa: 'posproduccion' },
  { numero: 12, clave: 'entrega', titulo: 'Entrega', escribe: 'codigo', etapa: 'posproduccion' },
] as const
export type ClaveDeSeccion = (typeof SECCIONES_DEL_DOCUMENTO)[number]['clave']
export const SECCIONES_DEL_DIRECTOR: readonly ClaveDeSeccion[] = SECCIONES_DEL_DOCUMENTO.filter((s) => s.escribe === 'director').map((s) => s.clave)
/** el número de una sección (para los mensajes: «8 · la lista de planos…») */
export const numeroDe = (clave: ClaveDeSeccion): number => SECCIONES_DEL_DOCUMENTO.find((s) => s.clave === clave)!.numero

/** «8 Lista de planos → Emilio aprueba»: después de la 8, antes de generar · la única parada (paso 3, punto 7: «una sola parada») */
export const APRUEBA_EMILIO_DESPUES_DE: ClaveDeSeccion = 'lista_de_planos'

/**
 * Lo que Emilio ve al aprobar las propuestas: toda la preproducción (1–8), con los faltantes dentro del inventario (1).
 * El costo NO es una sección: lo calcula el código (`costo.ts`, `costoDelDocumento`) y va en la tarjeta de la propuesta (orden de Emilio, 23-dic).
 * El animatic va DENTRO de las propuestas (Emilio 20:25Z: «el animatic se ve DENTRO de las propuestas (una sola parada)»).
 */
export const SECCIONES_QUE_VE_EMILIO: readonly ClaveDeSeccion[] = SECCIONES_DEL_DOCUMENTO.filter((s) => s.etapa === 'preproduccion' && s.clave !== 'ficha').map((s) => s.clave)

/**
 * Lo de la 12 (entrega) que Emilio TAMBIÉN ve en la propuesta. Lenovo, 21-dic 22:05Z (provisional, para que Emilio lo revise en raw/refs/DECISIONES-NOCHE-LENOVO-2026-12-21.md):
 * «Pie y hashtags: se guardan en la entrega y se siguen mostrando en la propuesta (no se le quita a Emilio nada que hoy aprueba)».
 * (Lenovo lo escribió cuando la entrega era la 14; con las 13 secciones del 23-dic es la 12.)
 */
export const DE_LA_ENTREGA_VE_EMILIO_EN_LA_PROPUESTA = ['pie'] as const

/**
 * Los códigos de herramienta del Listado 1 (CC2 · raw/evidencia/2026-12-16-listado-herramientas/). Son el VOCABULARIO del contrato:
 * una fila de la lista de planos nombra su herramienta por código. El catálogo vivo (estado, costo, licencia) es de CC2 y se pasa a la validación.
 */
const serie = (letra: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${letra}${i + 1}`)
export const CODIGOS_DE_HERRAMIENTA: readonly string[] = [...serie('A', 13), ...serie('B', 13), ...serie('C', 9), ...serie('D', 8), ...serie('E', 8), ...serie('F', 5)]
export const esCodigoDeHerramienta = (x: unknown): x is string => typeof x === 'string' && CODIGOS_DE_HERRAMIENTA.includes(x)

/**
 * Las herramientas que HOY la oficina no puede pedir, según el Listado 1 del 16-dic (foto fija). La validación usa el catálogo vivo de CC2 cuando se lo pasan;
 * esta lista es solo el valor por omisión. F4 (la jefatura) queda sin camino porque no entra en este sprint (orden de Emilio), alineado con el catálogo de CC2. Decisión de Lenovo (provisional) n.º 3: una fila con una de ellas NO bloquea la pieza: lleva su reemplazo en la misma fila (`reemplazo`).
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

/**
 * «tipo de pieza: grabada / generada / mixta (esencial)» (estructura acordada, sección 0).
 * `grabada` = se hace con el material grabado del cliente · `generada` = se genera con IA · `mixta` = las dos cosas.
 */
export const GRABADA_GENERADA_O_MIXTA = ['grabada', 'generada', 'mixta'] as const
export type GrabadaGeneradaOMixta = (typeof GRABADA_GENERADA_O_MIXTA)[number]

/** 0 · lo escribe el código desde el encargo */
export interface FichaDelEncargo {
  /** el formato de la oficina (p. ej. «reel», «video_grabado») */
  tipo_de_pieza: string
  /** (v2 · esencial) grabada, generada o mixta · si falta, la validación lo pide */
  grabada_o_generada?: GrabadaGeneradaOMixta
  red: string
  formato: string
  duracion_s: number | null
  idioma: string
  tope_usd: number
  /** las zonas libres de texto (lo que tapa la interfaz de la red), en % de la altura · si no se sabe, no se inventa */
  zonas_libres_de_texto?: { arriba_pct: number; abajo_pct: number }
}

/**
 * 1 · INVENTARIO DEL MATERIAL DEL CLIENTE (v2 · esencial) · lo llena el código: `cerebro` → el oído → describir clip (paso 2).
 * Estructura acordada, literal: «Inventario del material del cliente (esencial): fotos, clips descritos y transcritos, logos, personajes, voces con permiso».
 * Paso 2, «si no hay»: «pieza generada; no se inventa». Un inventario vacío es válido; lo que no está NO se inventa.
 */
export const TIPOS_DE_MATERIAL = ['foto', 'clip', 'logo', 'personaje', 'voz', 'musica', 'otro'] as const
export interface MaterialDelCliente {
  id: string
  tipo: (typeof TIPOS_DE_MATERIAL)[number]
  /** qué se ve o qué es (en un clip: lo que pasa en él) */
  descripcion: string
  /** de dónde sale: la ficha del `cerebro`, el archivo subido… */
  fuente: string
  /** lo que se dice en un clip con habla (los clips van «descritos y transcritos») */
  transcripcion?: string
  duracion_s?: number
  /** una voz o una persona que sale: tiene permiso escrito vigente («voces con permiso») */
  con_permiso?: boolean
}
/**
 * Lo que falta (23-dic, orden de Emilio: «"Faltantes" pasa dentro de 1 · Inventario del material del cliente: qué hay y qué falta (y a quién se pide)»).
 * Lo escribe el director en su turno de los planos; el inventario de lo que hay lo sigue llenando el código. Lo que falta NO se inventa.
 */
export const ORIGENES_DEL_FALTANTE = ['falta_material', 'falta_dato', 'licencia', 'consentimiento', 'otro'] as const
export interface Faltante {
  que: string
  origen: (typeof ORIGENES_DEL_FALTANTE)[number]
  /** a quién se le pide (p. ej. «el dueño», «el cliente», «Emilio») */
  a_quien_se_pide: string
  /** el plano que lo necesita, si es uno */
  plano?: number
  /** con qué sale la pieza mientras tanto, si sale */
  reemplazo?: string
}
export interface Inventario {
  materiales: MaterialDelCliente[]
  /** qué falta y a quién se pide · opcional (vacío = no falta nada) */
  faltantes?: Faltante[]
}

/** 2 · el ancla de la pieza · lo escribe el director en su primer turno */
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
  /** el id de la sección 4 que lo fija, si sale en cuadro (la voz sola no lo necesita) */
  referencia?: string
  detalle?: string
}
export interface DireccionDeArte {
  locacion: string
  utileria: string
  ambientacion: string
}

/** 3 · lo escribe la mesa */
export interface PlanoDelGuion {
  numero: number
  que_pasa: string
  se_dice?: string
  duracion_s: number
}
export interface Guion {
  planos: PlanoDelGuion[]
}

/** 4 · cada personaje, producto o lugar que se repite, y de dónde sale · lo escribe el director */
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

/** 5 · lo llena el código (imágenes clave · A2) */
export interface Storyboard {
  cuadros: Array<{ plano: number; imagen?: string | null }>
}

/**
 * 6 · VOZ Y MÚSICA (v2 · «Voz y música (con licencia)») · lo llena el código: la voz con `voz-fija` (C4) o `voz`; la música del dueño con licencia.
 * Decisiones de Emilio (paso 3, punto 5, 21-dic 20:14Z), literal:
 *   «voz de marca fija por cliente, sugerida desde el manual de marca o desde el material del cliente … el caso sin cliente usa una voz fija del catálogo»;
 *   «si no hay voz adecuada: sale con la más parecida + aviso en Riesgos» (23-dic: Riesgos ya no es sección; queda el aviso); «se mantienen los dos servicios (`voz` rápido, `voz-fija` natural)».
 * Paso 2: «voz clonada solo con consentimiento escrito». Paso 3, punto 6 (Emilio 20:24Z): la música «es creación propia del sistema».
 * Va ANTES del animatic: el animatic se cronometra con esta voz (paso 3, punto 7: «guion → storyboard → voz y música → animatic»).
 */
export const SERVICIOS_DE_VOZ = ['voz', 'voz_fija'] as const
export interface Locucion {
  /** la voz elegida, por su nombre en el catálogo de voces */
  voz: string
  servicio: (typeof SERVICIOS_DE_VOZ)[number]
  /** es la voz de marca fija del cliente */
  de_marca: boolean
  /** no había una voz adecuada y sale la más parecida: la validación lo deja como aviso para quien aprueba (no es una sección) */
  la_mas_parecida?: boolean
  /** es una voz clonada: exige consentimiento escrito */
  clonada?: boolean
  /** dónde está el consentimiento escrito de la persona (archivo o id) */
  consentimiento_escrito?: string
  /** todo lo que se dice, en orden */
  texto: string
  /** el audio grabado, cuando ya existe */
  archivo?: string | null
  duracion_s?: number
}
export interface MusicaDeLaPieza {
  nombre: string
  origen: OrigenDelInsumo
  /** la licencia con que se usa («propia» si la crea el sistema) */
  licencia: string
  archivo?: string | null
  /** se corta al ritmo de la música (el animatic toma sus golpes) */
  al_ritmo: boolean
}
export interface VozYMusica {
  /** null = la pieza no lleva voz */
  locucion: Locucion | null
  /** null = la pieza no lleva música */
  musica: MusicaDeLaPieza | null
}

/**
 * 7 · ANIMATIC (v2 · sección propia) · lo arma `video-editor`: storyboard + voz + música + golpes de la música (paso 3, punto 7).
 * Estructura acordada: «Animatic (en pieza grabada: primer montaje con los clips reales)». Es el corte bloqueado: la lista de planos (8) toma de aquí sus tiempos.
 * Va DENTRO de las propuestas (Emilio 20:25Z: «el animatic se ve DENTRO de las propuestas (una sola parada)»): no es otra aprobación.
 */
export interface Animatic {
  /** la duración de cada plano, medida sobre la voz fijada */
  duraciones: Array<{ plano: number; duracion_s: number }>
  /** la voz con la que se cronometró (archivo o id) */
  voz: string
  /** la música, si se corta al ritmo */
  musica?: string
  /** los golpes de la música, en segundos desde el inicio (para cortar al ritmo) */
  golpes_s?: number[]
  /** los planos que en el animatic ya son el clip real del cliente (pieza grabada) */
  clips_reales?: number[]
  /** el video del animatic, cuando ya existe (archivo o id) */
  video?: string | null
}

/** 8 · el corazón: una fila por plano · lo escribe el director; la sala la ejecuta tal cual (decisión de Lenovo n.º 2) */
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
  /** ids de la sección 4 que usa este plano */
  referencias: string[]
  quien_ejecuta: string
  /** qué entrega, en qué formato y dónde queda */
  entrega: string
  sigue_a: string
  si_falla: string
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
 * (ids de la sección 4, validados contra ella); aquí queda nombrada explícitamente, que es lo que pidió la investigación.
 * 23-dic (Lenovo 17:05Z): sale la columna «Costo estimado». Emilio quitó Costo del documento; el costo lo calcula el código (`costo.ts`)
 * con los precios del catálogo y va en la tarjeta de la propuesta.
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
]

/**
 * 9 · GENERAR CLIPS + REVISIÓN DE CADA CLIP · lo llena la sala (CC4); la revisión de cada clip la hace la mirada del video (CC5).
 * Decisión de Emilio (paso 3, punto 8, 20:26Z), literal: «la mirada del video (`marketing_video_optimization_specialist`) revisa cada clip apenas sale,
 * contra su imagen del storyboard y sus referencias → pasa / se vuelve a generar (con tope de intentos) / revisión humana».
 * 23-dic (Emilio): los clips se generan DIRECTAMENTE en la resolución que eligió al aprobar (`aprobacion.calidad`); ningún paso la sube después.
 */
export const ESTADOS_DE_LA_FILA = ['pendiente', 'pedida', 'hecha', 'fallida'] as const
export interface Produccion {
  filas: Array<{ plano: number; estado: (typeof ESTADOS_DE_LA_FILA)[number]; costo_usd_real?: number; resultado?: string | null }>
  /** la revisión de cada clip apenas sale · opcional */
  revision_por_clip?: RevisionDelClip[]
}

/** 10 · POSPRODUCCIÓN (CC5): «Armar, color, sonido final, gráficos y subtítulos» · el orden de los pasos según el tratamiento (23-dic: sin «escalar») */
export interface Posproduccion {
  pasos: string[]
  /** (21-dic) generada con IA o con material grabado: cambia cómo se arma · si falta, sale de la ficha (`caminoDeLaPieza`) */
  camino?: CaminoDeLaPieza
  /** (21-dic) las etapas, en su orden: ver `ETAPAS_POR_CAMINO` · opcional */
  etapas?: EtapaDeLaPosproduccion[]
}

/**
 * CORRECCIÓN de la guía (21-dic 18:05Z, Emilio: «revisa la lógica»): con IA el orden se INVIERTE, como en animación: se edita primero y se genera después.
 * La voz y la música (6), el animatic (7) y la producción (9: generar o armar, según `PRODUCCION_POR_CAMINO`) son SECCIONES; la posproducción (10):
 *  · `generada`: reemplazar cada cuadro del animatic por su clip → acabado (color, mezcla final, subtítulos sobre la voz final, gráficos).
 *  · `grabada` (material grabado del dueño): solo el acabado; montar y cerrar el corte ya pasaron en la 9 (4.ª corrección, 23-dic).
 *  · `mixta`: los clips reales ya se montaron en la 9; reemplazar los cuadros que quedan por los clips generados → acabado.
 * Sin «escalar» (23-dic, Emilio): la resolución la elige Emilio al aprobar y los clips ya salen en ella. Color: «posproducción iguala el color entre clips
 * (referencia común) y aplica el look del manual de marca; automático, US$ 0» (punto 10, 20:30Z). `grupo` iguales = van en paralelo.
 * Después siguen la 11 (revisión de calidad) y la 12 (entrega).
 */
export const CAMINOS_DE_LA_PIEZA = ['generada', 'grabada', 'mixta'] as const
export type CaminoDeLaPieza = (typeof CAMINOS_DE_LA_PIEZA)[number]
const ACABADO = [
  { clave: 'color', titulo: 'Igualar el color entre clips y aplicar el look del manual', grupo: 2 },
  { clave: 'mezcla_final', titulo: 'Sonido final (mezcla de voz, música y efectos)', grupo: 2 },
  { clave: 'subtitulos', titulo: 'Subtítulos sobre la voz final', grupo: 2 },
  { clave: 'graficos', titulo: 'Gráficos y títulos', grupo: 2 },
] as const
export const ETAPAS_POR_CAMINO = {
  generada: [{ clave: 'reemplazar_cuadros', titulo: 'Armar: reemplazar cada cuadro del animatic por su clip', grupo: 1 }, ...ACABADO],
  /** grabada (4.ª corrección): montar y cerrar el corte son de la 9; aquí queda el acabado */
  grabada: [...ACABADO],
  /** mixta (Lenovo 22:05Z): «animatic con clips reales donde hay y la imagen del storyboard donde no; solo se generan los planos sin material» · los reales se montan en la 9 */
  mixta: [{ clave: 'reemplazar_cuadros', titulo: 'Armar: reemplazar los cuadros del storyboard por los clips generados', grupo: 1 }, ...ACABADO],
} as const
export type EtapaDeLaPosproduccion = (typeof ETAPAS_POR_CAMINO)[CaminoDeLaPieza][number]['clave']

/** el camino de una pieza: el que dice la ficha (grabada o mixta); en las fichas de antes, grabada si es `video_grabado`; todo lo demás se genera */
export const caminoDeLaPieza = (ficha: { tipo_de_pieza?: string; grabada_o_generada?: string } | undefined): CaminoDeLaPieza =>
  ficha?.grabada_o_generada === 'mixta'
    ? 'mixta'
    : ficha?.grabada_o_generada === 'grabada' || (ficha?.grabada_o_generada === undefined && ficha?.tipo_de_pieza === 'video_grabado')
      ? 'grabada'
      : 'generada'

/**
 * 9 · PRODUCCIÓN: generar o armar según el tipo de pieza (4.ª corrección · Emilio 07:23 local · CORRECCIÓN 21-dic de la guía). Es lo que dice la sección 9
 * y lo que lee el director en el turno de los planos. Solo DESCRIBE: quien genera es la sala (CC4) y quien arma lo grabado es el editor (CC5, M12).
 */
export const PRODUCCION_POR_CAMINO: Readonly<Record<CaminoDeLaPieza, string>> = {
  generada: 'generar los clips que pide el animatic, con la revisión de cada clip apenas sale',
  grabada: 'armar los clips reales del cliente: el editor monta y cierra el corte; solo se generan tomas de apoyo si faltan',
  mixta: 'las dos: armar los clips reales donde hay material y generar, con la revisión de cada clip, los planos que no lo tienen',
}
export const produccionDeLaPieza = (ficha: { tipo_de_pieza?: string; grabada_o_generada?: string } | undefined): string =>
  PRODUCCION_POR_CAMINO[caminoDeLaPieza(ficha)]

/**
 * Los planos que NO se generan: en una pieza mixta, los que tienen clip real en el animatic (`animatic.clips_reales`).
 * Lenovo 22:05Z: «solo se generan los planos sin material». En la generada no hay ninguno.
 */
export const planosConClipReal = (doc: { secciones: { ficha?: { tipo_de_pieza?: string; grabada_o_generada?: string }; animatic?: { clips_reales?: number[] } } }): Set<number> =>
  new Set(caminoDeLaPieza(doc.secciones.ficha) === 'mixta' && Array.isArray(doc.secciones.animatic?.clips_reales) ? doc.secciones.animatic.clips_reales : [])

/**
 * Dónde cae cada paso que hoy arma la posproducción (CC5 · `posproduccion.ts`, sus 8 claves sin mover): en qué SECCIÓN y, si es la 10, en qué etapa.
 * Solo DESCRIBE: no cambia el orden en que trabaja la oficina. Diferencia que queda anotada (no se resuelve aquí): hoy la voz y la música se piden
 * DESPUÉS de generar los clips; la estructura acordada las pone ANTES, en la sección 6.
 */
export interface DondeCaeElPaso {
  seccion: ClaveDeSeccion
  etapa?: EtapaDeLaPosproduccion
}
const PASOS_EN_COMUN = {
  voz: { seccion: 'voz_y_musica' },
  musica: { seccion: 'voz_y_musica' },
  efectos_sonoros: { seccion: 'posproduccion', etapa: 'mezcla_final' },
  composicion: { seccion: 'posproduccion', etapa: 'graficos' },
  efectos_visuales: { seccion: 'posproduccion', etapa: 'color' },
  subtitulos: { seccion: 'posproduccion', etapa: 'subtitulos' },
  mirada: { seccion: 'revision_de_calidad' },
} as const satisfies Record<string, DondeCaeElPaso>
export const DONDE_CAE_CADA_PASO: Readonly<Record<CaminoDeLaPieza, Readonly<Record<string, DondeCaeElPaso>>>> = {
  generada: { ...PASOS_EN_COMUN, unir: { seccion: 'posproduccion', etapa: 'reemplazar_cuadros' } },
  /** 4.ª corrección: en la grabada, unir es montar y cerrar el corte, que van en la 9 */
  grabada: { ...PASOS_EN_COMUN, unir: { seccion: 'produccion' } },
  mixta: { ...PASOS_EN_COMUN, unir: { seccion: 'posproduccion', etapa: 'reemplazar_cuadros' } },
}

/**
 * Lo que Emilio ya decidió y el documento aplica (paso 3 · 21-dic), con su cita literal. Ya no quedan preguntas abiertas de la estructura.
 */
export const DECISIONES_DE_EMILIO = [
  { clave: 'no_se_declara_ia', cita: '¿Declarar IA?: ❌ NO (Emilio 20:47Z)' },
  { clave: 'animatic_dentro_de_las_propuestas', cita: 'el animatic se ve DENTRO de las propuestas (una sola parada) (Emilio 20:25Z)' },
  { clave: 'calidad_en_la_propuesta', cita: 'la calidad la elige Emilio en la propuesta, en la misma instancia donde elige, descarta, pide cambios y pone o no subtítulos (Emilio 20:28Z)' },
  { clave: 'redes_en_la_propuesta', cita: 'Las redes de cada pieza las elige Emilio en la propuesta, igual que la calidad (Emilio 20:31Z)' },
  { clave: 'revision_de_cada_clip', cita: 'pasa / se vuelve a generar (con tope de intentos) / revisión humana (Emilio 20:26Z)' },
  { clave: 'sin_costo_en_el_documento', cita: 'El costo lo sigue calculando el sistema y se muestra en la tarjeta de la propuesta que aprueba Emilio (Emilio 23-dic 07:07)' },
  { clave: 'faltantes_en_el_inventario', cita: '«Faltantes» pasa dentro de 1 · Inventario del material del cliente: qué hay y qué falta (y a quién se pide) (Emilio 23-dic 07:07)' },
  { clave: 'sin_escalar', cita: 'los clips se generan directamente en esa resolución. Ningún paso sube la resolución después (Emilio 23-dic 07:07)' },
] as const

/**
 * Lo que eligió Emilio en la propuesta (la única parada): la calidad, las redes y si lleva subtítulos.
 * null = todavía no eligió. Los clips se generan directamente en esa calidad (sin escalar después) y la entrega arma un derivado por cada red elegida.
 */
export interface AprobacionDeEmilio {
  calidad: string | null
  redes: string[]
  subtitulos: boolean | null
}

/** por cada clip se decide una de estas (Emilio 20:26Z): pasa · se vuelve a generar (con tope de intentos) · revisión humana */
export const DECISIONES_DEL_CLIP = ['pasa', 'volver_a_generar', 'revision_humana'] as const
export interface RevisionDelClip {
  plano: number
  /** qué intento es (1 = el primero) · el tope lo pone la plantilla, no el documento */
  intento?: number
  /** lo que se vio: continuidad (un elemento sale distinto) o defectos (manos, texto deformado, cortes…) · vacío si no hay */
  fallas: string[]
  decision: (typeof DECISIONES_DEL_CLIP)[number]
  /** si la falla es de continuidad, el id de la sección 4 cuya referencia se corrige (regla de continuidad: se corrige la referencia, no el plano) */
  referencia_a_corregir?: string
}

/** el pie de foto y los hashtags: los escribe la mesa (`copy_video`) y van dentro de la 12 · Entrega («formatos, versiones, portada, pie y hashtags») */
export interface Pie {
  pie_de_foto: string
  hashtags: string[]
}

/**
 * Un aviso para quien aprueba, que arma el CÓDIGO (la posproducción sin camino, el pie que no sirve…). 23-dic: ya no hay sección «Riesgos»;
 * dónde se muestra lo decide Lenovo (CC1 propuso la tarjeta de la propuesta, junto al costo). Lo que FALTA va en `inventario.faltantes`.
 */
export const ORIGENES_DEL_RIESGO = ['falta_material', 'falta_dato', 'herramienta_sin_camino', 'licencia', 'consentimiento', 'otro'] as const
export interface Riesgo {
  que: string
  origen: (typeof ORIGENES_DEL_RIESGO)[number]
  plano?: number
  reemplazo?: string
}

/**
 * 11 · REVISIÓN DE CALIDAD (21-dic · «creativa, datos, marca») · se mide CONTRA EL TRATAMIENTO (el estándar escrito), con tres miradas.
 * Solo registra lo que vio cada mirada: NO agrega ningún punto de aprobación de Emilio ni decide qué pasa con la pieza.
 */
export const MIRADAS_DE_CALIDAD = [
  { clave: 'creativa', titulo: 'Creativa', mira: 'la historia y la estética, contra la idea, el tono y el estilo del tratamiento' },
  { clave: 'datos', titulo: 'De datos', mira: 'que lo que la pieza afirma sea cierto y salga de una fuente' },
  { clave: 'marca_legal', titulo: 'De marca y legal', mira: 'afirmaciones, marcas y permisos de las personas (no se declara que es IA: Emilio 20:47Z)' },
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
  /** siempre el tratamiento (sección 2) */
  contra: 'tratamiento'
  miradas: MiradaDeCalidad[]
}

/** 12 · ENTREGA · «máster + derivados por red (9:16 Reels/TikTok, 4:5 o 1:1 feed), portada y zonas libres» (Emilio 20:31Z) · cada uno con su especificación */
export const FORMAS_DE_SUBTITULO = ['quemados', 'archivo_aparte', 'ambos', 'sin_subtitulos'] as const
/** 21-dic · 🟡 de CC7 (#1386) · la medida sale de la relación, a 1080 de ancho (las tres de la decisión de Emilio 20:31Z: 9:16, 4:5 y 1:1) */
export const MEDIDA_POR_RELACION: Readonly<Record<string, string>> = { '9:16': '1080x1920', '4:5': '1080x1350', '1:1': '1080x1080' }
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
  /** el pie de foto y los hashtags de la mesa («pie y hashtags», sección 12) */
  pie?: Pie
  /** decidido por Emilio (20:47Z: «¿Declarar IA?: ❌ NO»): la pieza no lo declara · `true` no es válido */
  se_declara_que_es_ia: false
}

export interface SeccionesDelDocumento {
  ficha?: FichaDelEncargo
  inventario?: Inventario
  tratamiento?: Tratamiento
  guion?: Guion
  referencias?: ReferenciasFijadas
  storyboard?: Storyboard
  voz_y_musica?: VozYMusica
  animatic?: Animatic
  lista_de_planos?: ListaDePlanos
  produccion?: Produccion
  posproduccion?: Posproduccion
  revision_de_calidad?: RevisionDeCalidad
  entrega?: Entrega
}

export interface DocumentoMaestro {
  version: typeof VERSION_DEL_DOCUMENTO_MAESTRO
  secciones: SeccionesDelDocumento
  /** lo que eligió Emilio en la propuesta (calidad, redes, subtítulos) · falta mientras no la ve */
  aprobacion?: AprobacionDeEmilio
}

/** un documento vacío con su ficha (lo abre el código al empezar la pieza) */
export const documentoNuevo = (ficha: FichaDelEncargo): DocumentoMaestro => ({ version: VERSION_DEL_DOCUMENTO_MAESTRO, secciones: { ficha } })

/** el interruptor: APAGADO salvo que la plantilla diga `limites.documento_maestro: true` (decisión de Lenovo n.º 4: todo se construye apagado) */
export const documentoMaestroEncendido = (limites: unknown): boolean =>
  !!limites && typeof limites === 'object' && !Array.isArray(limites) && (limites as Record<string, unknown>).documento_maestro === true
