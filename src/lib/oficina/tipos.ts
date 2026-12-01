/**
 * OFICINA DE CREATIVOS v1.1 · SALA 1 · tipos del motor genérico. Diseño: docs/DISENO-2026-10-09-oficina-v1-1-sala-1-post-con-foto.md (+ §16) y docs/DISENO-2026-10-09-oficina-salas-2-3-4.md §1.
 * Nada aquí conoce una familia (post, carrusel, historia): una plantilla es DATO. Sin base, sin red, sin modelo. Nadie lo llama todavía.
 */

/** vocabulario CERRADO de pasos (lo único que el código conoce) */
/** `jefatura` (J8a): abre UNA revisión en la jefatura (oficina propia de revisión) y espera su cierre; reemplaza al jefe, a las correcciones, al revisor externo y a las decisiones de la plantilla */
export const TIPOS_DE_PASO = ['portero', 'agente', 'codigo', 'externo', 'brazo', 'jefatura'] as const
export type TipoDePaso = (typeof TIPOS_DE_PASO)[number]

/**
 * 29-nov · M11a · DECISIÓN DE EMILIO (16:25Z, opción A): la versión REARMADA de una pieza (los clips ya pagados, en el orden y con los textos del dueño)
 * cuesta US$ 0 y va directo a la bandeja del dueño: el motor salta sus pasos de agente y de jefatura (los que cobran). Los pasos de código siguen
 * (chequeos, entrega, cierre). Con este artefacto en el estado el encargo es un rearmado.
 */
export const ARTEFACTO_REARMADO = 'rearmado'
/** los tipos de paso que una versión rearmada NO ejecuta */
export const PASOS_QUE_SALTA_EL_REARMADO: ReadonlySet<string> = new Set(['agente', 'jefatura'])

export const TIPOS_DE_CONDICION = ['siempre', 'si_artefacto', 'si_fichas_abiertas', 'si_cambio', 'cualquiera'] as const

export type OrigenDeFicha = 'chequeo' | 'jefe' | 'externa'
export type Gravedad = 'bloquea' | 'sugerencia'

export type Condicion =
  | { tipo: 'siempre' }
  | { tipo: 'si_artefacto'; artefacto: string; campo: string; igual: unknown }
  | { tipo: 'si_fichas_abiertas'; origen?: OrigenDeFicha; donde?: string | string[]; gravedad?: Gravedad }
  | { tipo: 'si_cambio'; artefacto: string | string[] }
  /** se cumple si se cumple ALGUNA de las condiciones (así un mismo empleado atiende dos motivos en UNA sola llamada) */
  | { tipo: 'cualquiera'; de: Condicion[] }

/** vuelta acotada: tras ejecutar el paso, si `si` se cumple y quedan vueltas, se regresa al paso `paso` (clave) */
export interface VueltaA { paso: string; max: number; si: Condicion }

export interface ContratoDeSalida { esquema: string; reintento_formato: number }

export interface Paso {
  /** clave única dentro de la plantilla (el orden es el de la lista) */
  clave: string
  tipo: TipoDePaso
  /** agente (nombre en `agents`) · o `sala` / `portero` / `GPT` */
  quien: string
  /** solo `codigo`: función de la lista cerrada */
  funcion?: string
  condicion: Condicion
  entrada: string[]
  salida_artefacto: string
  /** tope de gasto del paso (US$); 0 = sin modelo */
  tope_usd: number
  /** 17-nov · T7a · la parte del tope que crece con la pieza: × `limites.video.segundos_max` / × `limites.video.planos_max` (ver `topes-por-duracion.ts`; desaparece al cargar) */
  /** 17-nov · T7b · o una cifra por resolución del video (`{ "720p": 1, "1080p": 2 }`), según `limites.video.resolucion` */
  tope_usd_por_segundo?: number | Readonly<Record<string, number>>
  tope_usd_por_plano?: number
  /** ronda de crítica a la que pertenece (1 = jefe, 2 = externo); las vueltas no la cruzan */
  ronda?: 1 | 2
  /** solo `agente`/`externo`: contrato de formato que hace cumplir el CÓDIGO */
  salida?: ContratoDeSalida
  /** validadores de código sobre la salida, ANTES de usarla */
  valida?: string[]
  vuelve_a?: VueltaA
  /** el segundo cerebro: este paso es la AUTO-REVISIÓN del paso `revisa` (clave de un paso anterior del mismo agente y del mismo artefacto) contra las notas del dueño; si algo choca devuelve la entrega corregida, si no la pieza sigue tal cual */
  revisa?: string
}

export interface ReglaDeIndicacion { regla: string; aplica: string }
export interface Limites {
  /** pasos extra permitidos por encima del largo de la plantilla (reintentos y vueltas) */
  margen: number
  tope_encargo_usd: number
  /** 17-nov · T7a · la parte del tope del encargo que crece con la pieza: × `limites.video.segundos_max` (ver `topes-por-duracion.ts`; desaparece al cargar) */
  tope_encargo_usd_por_segundo?: number | Readonly<Record<string, number>>
  max_rondas: number
  /** mesa de concepto: integraciones mínimas (rondas) antes de dar por buena la pieza */
  rondas_minimas?: number
  /** mesas de la cadena: minutos de plazo de la mesa entera (el vigía de los turnos sigue siendo de 12 min) */
  plazo_mesa_min?: number
  /** tope TOTAL de una prueba que reparte su gasto entre varios encargos o noches: la holgura que queda = limite − base − lo que ESTE encargo gastó desde que se midió la base; una llamada cuya reserva no cabe no arranca */
  prueba?: { limite_usd: number; base_usd: number; encargo_base_usd: number }
  imagenes_generadas_max?: number
  reuso_dias?: number
  [otro: string]: unknown
}
export interface Plantilla {
  tipo: string
  familia: string
  /** fila #19 · la clase de la pieza (post_img | carrusel | kit | video | interna) la declara la plantilla; ver `clase.ts` */
  clase?: string
  pasos: Paso[]
  limites: Limites
  /** agente → reglas con su aplicador (código | jefe | gpt | guia) */
  indicaciones: Record<string, ReglaDeIndicacion[]>
}

export interface Ficha {
  id: string
  origen: OrigenDeFicha
  donde: string
  gravedad: Gravedad
  estado: 'abierta' | 'tomada' | 'no_tomada'
  que?: string
  contra_que?: string
  propuesta?: string
  razon?: string
  /**
   * REGLA DURA de la lista firmada por Emilio (DECISION-EMILIO reglas duras · 17-nov): SOLO la pone el código de cada regla (chequeos 1-5 · entrega 6 · láminas 7 · D1-D3).
   * Al cierre, solo una ficha dura abierta frena la pieza; lo demás que «bloquea» hace volver al creador y, si queda, es una observación declarada.
   */
  dura?: true
}

export interface Artefacto {
  version: number
  /** última versión que consumió algún paso (para `si_cambio`) */
  version_consumida: number
  datos: Record<string, unknown>
}

export interface Estado {
  /** índice del último paso ejecutado en la lista (-1 = ninguno) */
  ultimo: number
  /** cuántos pasos se ejecutaron (incluye repeticiones por vuelta) */
  pasos_ejecutados: number
  gasto_usd: number
  vueltas: Record<string, number>
  artefactos: Record<string, Artefacto>
  fichas: Ficha[]
  /** lo que se le avisa al dueño junto a lo revisado; no devuelve nada */
  avisos?: string[]
  /** 11-nov · la causa legible de un cierre `fallido` (la escribe `fallar`; ver `causa-del-fallo.ts`) */
  fallo?: { motivo: string; en: string; pasos_ejecutados: number; gasto_usd: number; corte_nuestro?: { origen: import('./causa-del-fallo').OrigenDeCorteNuestro } }
  /** 24-nov · entrega 2a · retomar donde se cayó: el paso de una pieza (sin mesa) cayó por causa EXTERNA (saldo, proveedor, red). El encargo NO cierra `fallido`:
   *  queda `en_paso`, sin turno corriendo, con esto a la vista; `siguiente` lo quita y vuelve a pedir el MISMO paso. Ausente o null = no está en pausa */
  pausa_externa?: import('./mesa/causa-externa').PausaExterna | null
}

export const estadoInicial = (): Estado => ({ ultimo: -1, pasos_ejecutados: 0, gasto_usd: 0, vueltas: {}, artefactos: {}, fichas: [] })

export type Siguiente =
  | { accion: 'ejecutar'; indice: number; paso: Paso; vuelta?: string }
  | { accion: 'fin' }
  | { accion: 'cierre_por_tope'; razon: 'tope_de_pasos' | 'tope_de_gasto' | 'tope_de_prueba'; detalle: string }
