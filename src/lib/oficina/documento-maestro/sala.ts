/**
 * SPRINT 5 · noche del 16-dic · CC4 · LA SALA del documento maestro: cada fila de la sección 5 (lista de planos) se vuelve el pedido a su herramienta,
 * tal cual la escribió el director (decisión de Lenovo n.º 2), y la sección 6 (producción) lleva el estado de cada fila.
 *
 * Puro: no llama a ningún proveedor, servicio ni agente. Arma los pedidos y lleva los estados; quien los envía es el flujo, cuando Emilio encienda
 * `limites.documento_maestro` (los agentes solo se invocan desde flujos). US$ 0.
 *
 * Reglas:
 * - Una fila se pide con SU herramienta si hoy tiene camino. Si no lo tiene:
 *   · las 7 que tienen camino construido y APAGADO (A8, A10, A11, A13, C3, C4, C5) se piden por ese camino solo si la plantilla lo enciende
 *     (`limites.caminos_de_la_sala: ['A8', …]`); apagadas, como las demás;
 *   · las demás se piden con el REEMPLAZO que escribió el director, si es un código que hoy sí se puede pedir (decisión de Lenovo n.º 3: no bloquea la pieza);
 *   · sin camino ni reemplazo pedible, la fila queda fallida con el motivo (la validación de CC1 ya lo frena antes; aquí no se inventa un reemplazo).
 * - Antes de pedir, las referencias del plano deben estar FIJADAS (sección 4) o ir solo por su descripción: si una está por generar, le falta material
 *   o es una persona real sin permiso, la fila espera.
 * - Un camino que necesita un insumo (la foto para el 3D, el clip para editar, la paleta, el texto de la voz) y no lo trae no se pide a medias.
 * - En una pieza mixta, los planos con clip real en el animatic no se piden: solo se generan los planos sin material (Lenovo 21-dic 22:05Z).
 * - La sección 11 (generar) solo avanza: pendiente → pedida → hecha | fallida (o pendiente → fallida). Hecha y fallida no se reabren aquí.
 */
import {
  SIN_CAMINO_SEGUN_EL_LISTADO_1,
  planosConClipReal,
  type DocumentoMaestro,
  type ElementoFijado,
  type FilaDePlano,
  type Insumo,
  type Produccion,
} from './contrato'

export const TIPOS_DE_PEDIDO = [
  'imagen', 'imagen_con_varias_referencias', 'imagenes_clave', 'kit_de_personaje', 'editar_imagen', 'video', 'editar_video', 'borrador_en_video',
  'modelo_3d', 'animar_3d', 'fondo_pintado', 'unir', 'composicion', 'efecto_de_la_paleta', 'subtitulos', 'ensayo_3d', 'rearmar',
  'efecto_sonoro', 'musica', 'voz', 'voz_propia', 'golpes_de_la_musica', 'oido', 'describir_clip', 'montaje', 'verificar_cortes', 'cortar_y_componer',
  'recorte_foto', 'recorte_video',
] as const
export type TipoDePedido = (typeof TIPOS_DE_PEDIDO)[number]
export type QuienLoEjecuta = 'proveedor' | 'servicio' | 'agente' | 'codigo'

/** las herramientas que pueden ir en una fila de plano (Listado 1 · tabla por herramienta de CC1). Las de la pieza entera (B5, B6, B8–B11, B13), las guías (E) y las partes fijas (F) no son el pedido de un plano. */
export const HERRAMIENTAS_DE_PLANO: Readonly<Record<string, { tipo: TipoDePedido; por: QuienLoEjecuta }>> = {
  A1: { tipo: 'imagen', por: 'proveedor' },
  A2: { tipo: 'imagenes_clave', por: 'codigo' },
  A3: { tipo: 'kit_de_personaje', por: 'codigo' },
  A4: { tipo: 'editar_imagen', por: 'agente' },
  A5: { tipo: 'imagen_con_varias_referencias', por: 'proveedor' },
  A6: { tipo: 'video', por: 'proveedor' },
  A7: { tipo: 'video', por: 'proveedor' },
  A8: { tipo: 'editar_video', por: 'proveedor' },
  A9: { tipo: 'borrador_en_video', por: 'codigo' },
  A10: { tipo: 'modelo_3d', por: 'proveedor' },
  A11: { tipo: 'animar_3d', por: 'proveedor' },
  A13: { tipo: 'fondo_pintado', por: 'servicio' },
  B1: { tipo: 'unir', por: 'servicio' },
  B2: { tipo: 'composicion', por: 'servicio' },
  B3: { tipo: 'efecto_de_la_paleta', por: 'servicio' },
  B4: { tipo: 'subtitulos', por: 'servicio' },
  B7: { tipo: 'ensayo_3d', por: 'servicio' },
  B12: { tipo: 'rearmar', por: 'agente' },
  C1: { tipo: 'efecto_sonoro', por: 'servicio' },
  C2: { tipo: 'musica', por: 'servicio' },
  C3: { tipo: 'voz', por: 'servicio' },
  C4: { tipo: 'voz', por: 'servicio' },
  C5: { tipo: 'voz', por: 'proveedor' },
  C6: { tipo: 'voz_propia', por: 'servicio' },
  C8: { tipo: 'golpes_de_la_musica', por: 'servicio' },
  D1: { tipo: 'oido', por: 'servicio' },
  D2: { tipo: 'describir_clip', por: 'agente' },
  D3: { tipo: 'montaje', por: 'agente' },
  D4: { tipo: 'verificar_cortes', por: 'codigo' },
  D5: { tipo: 'cortar_y_componer', por: 'codigo' },
  D6: { tipo: 'recorte_foto', por: 'servicio' },
  D7: { tipo: 'recorte_video', por: 'servicio' },
}

/** lo que cada camino APAGADO le pide a su servicio, además de lo común de la fila */
export interface DetalleDelCamino {
  servicio: string
  /** el clip que se edita (A8) */
  clip?: string
  /** la foto real de la que sale el 3D (A10) */
  foto?: string
  /** el modelo 3D que se anima (A11) */
  modelo_3d?: string
  /** la paleta del manual (A13) */
  paleta?: string
  /** lo que dice la voz y cuál (C3–C5) */
  texto?: string
  voz?: string | null
}

const conTexto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const describir = (i: Insumo) => (conTexto(i.detalle) ? `${i.que} (${i.detalle})` : i.que)
/** el primer insumo del primer origen de la lista que la fila trae (el orden de `origenes` es la preferencia) */
const insumoDe = (f: FilaDePlano, origenes: readonly Insumo['origen'][]): Insumo | undefined => {
  for (const o of origenes) {
    const i = f.insumos.find((x) => x.origen === o)
    if (i) return i
  }
  return undefined
}

/** A8, A10–A11, A13, C3–C5: el camino existe, APAGADO. Cada uno dice qué le falta a una fila para poder pedirse por él. */
export const CAMINOS_APAGADOS: Readonly<Record<string, (f: FilaDePlano) => { ok: true; detalle: DetalleDelCamino } | { ok: false; falta: string }>> = {
  A8: (f) => {
    const c = insumoDe(f, ['material_del_dueno', 'creado'])
    return c ? { ok: true, detalle: { servicio: 'Higgsfield · Kling o3', clip: describir(c) } } : { ok: false, falta: 'el clip que se edita (del dueño o generado)' }
  },
  A10: (f) => {
    const c = insumoDe(f, ['material_del_dueno'])
    return c ? { ok: true, detalle: { servicio: 'fal · 3D desde foto', foto: describir(c) } } : { ok: false, falta: 'la foto real del producto o del personaje' }
  },
  A11: (f) => {
    const c = insumoDe(f, ['creado', 'material_del_dueno'])
    return c ? { ok: true, detalle: { servicio: 'fal · animar el 3D', modelo_3d: describir(c) } } : { ok: false, falta: 'el modelo 3D que se anima' }
  },
  A13: (f) => {
    const c = insumoDe(f, ['manual'])
    return c ? { ok: true, detalle: { servicio: 'render · pintura acuarela', paleta: describir(c) } } : { ok: false, falta: 'la paleta del manual de marca' }
  },
  C3: (f) => voz(f, 'voz · Kokoro'),
  C4: (f) => voz(f, 'voz-fija · Chatterbox'),
  C5: (f) => voz(f, 'OpenAI · voz'),
}
function voz(f: FilaDePlano, servicio: string): { ok: true; detalle: DetalleDelCamino } | { ok: false; falta: string } {
  if (!conTexto(f.dialogo_o_sonido)) return { ok: false, falta: 'el texto que dice la voz' }
  return { ok: true, detalle: { servicio, texto: f.dialogo_o_sonido, voz: conTexto(f.voz) ? f.voz : null } }
}
export const CODIGOS_CON_CAMINO_APAGADO: readonly string[] = Object.keys(CAMINOS_APAGADOS)

/** el interruptor de cada camino: APAGADO salvo que la plantilla lo nombre en `limites.caminos_de_la_sala` (solo cuentan los 7 caminos construidos) */
export function caminosEncendidos(limites: unknown): Set<string> {
  const l = limites && typeof limites === 'object' && !Array.isArray(limites) ? (limites as Record<string, unknown>).caminos_de_la_sala : null
  return new Set(Array.isArray(l) ? l.filter((c): c is string => typeof c === 'string' && CODIGOS_CON_CAMINO_APAGADO.includes(c)) : [])
}

export interface ReferenciaDelPedido {
  id: string
  nombre: string
  lamina: string | null
  /** las demás imágenes fijadas de la referencia (la primera va en `lamina`) */
  imagenes: string[]
  /** algo creado que sale en un solo plano: va por su descripción, sin lámina */
  solo_descripcion: boolean
}

/**
 * Con qué estados de la sección 3 se puede pedir la fila (acuerdo de CC3, 16-dic 21:44Z):
 * - `fijada` y `solo_descripcion` dejan pedir;
 * - `por_generar`, `falta_material` y `sin_permiso` (una persona real sin permiso vigente) la frenan.
 */
export const SE_PUEDE_PEDIR_CON: readonly NonNullable<ElementoFijado['estado']>[] = ['fijada', 'solo_descripcion']

/** el pedido de UNA fila a su herramienta */
export interface PedidoDeLaSala {
  plano: number
  /** el código que se pide de verdad: el de la fila, o su reemplazo */
  herramienta: string
  /** el código que escribió el director */
  de_la_fila: string
  por_reemplazo: boolean
  /** si va por reemplazo: la explicación que escribió el director (`reemplazo_detalle`), o null */
  reemplazo_detalle: string | null
  /** 'hoy' = la herramienta tiene camino; 'camino_encendido' = uno de los 7 caminos apagados, encendido en la plantilla */
  camino: 'hoy' | 'camino_encendido'
  tipo: TipoDePedido
  por: QuienLoEjecuta
  /** encuadre · movimiento · acción · lo que se dice o suena, tal cual la fila */
  instruccion: string
  segundos: number
  cantidad: number
  referencias: ReferenciaDelPedido[]
  insumos: Insumo[]
  efecto_sonoro: string | null
  voz: string | null
  entrega: string
  sigue_a: string
  si_falla: string
  costo_usd_estimado: number
  detalle?: DetalleDelCamino
}

export type DecisionDeLaFila =
  | { plano: number; decision: 'pedir'; pedido: PedidoDeLaSala }
  | { plano: number; decision: 'espera'; espera: string[] }
  | { plano: number; decision: 'no_se_pide'; motivo: string }

export interface OpcionesDeLaSala {
  /** códigos sin camino según el catálogo vivo de CC2; por omisión, la foto del Listado 1 (igual que la validación de CC1) */
  sinCamino?: readonly string[]
  /** los caminos apagados que la plantilla encendió (`caminosEncendidos(limites)`); por omisión, ninguno */
  encendidos?: ReadonlySet<string>
}

const instruccionDe = (f: FilaDePlano) =>
  [f.encuadre, f.movimiento, f.accion, f.dialogo_o_sonido].map((x) => (conTexto(x) ? x.trim() : '')).filter(Boolean).join(' · ')

/** decide UNA fila: con qué herramienta se pide, o por qué espera o no se pide */
export function decidirFila(f: FilaDePlano, elementos: readonly ElementoFijado[], opciones: OpcionesDeLaSala = {}): DecisionDeLaFila {
  const sinCamino = opciones.sinCamino ?? SIN_CAMINO_SEGUN_EL_LISTADO_1
  const encendidos = opciones.encendidos ?? new Set<string>()
  const pedible = (c: string) => !!HERRAMIENTAS_DE_PLANO[c] && !sinCamino.includes(c)

  let herramienta = f.herramienta
  let camino: PedidoDeLaSala['camino'] = 'hoy'
  let detalle: DetalleDelCamino | undefined
  if (!HERRAMIENTAS_DE_PLANO[f.herramienta]) return { plano: f.plano, decision: 'no_se_pide', motivo: `${f.herramienta} no es la herramienta de un plano (es de la pieza entera, una guía o una parte fija)` }
  if (!pedible(f.herramienta)) {
    const armar = CAMINOS_APAGADOS[f.herramienta]
    if (armar && encendidos.has(f.herramienta)) {
      const r = armar(f)
      if (!r.ok) return { plano: f.plano, decision: 'no_se_pide', motivo: `${f.herramienta} encendido, pero a la fila le falta ${r.falta}` }
      camino = 'camino_encendido'
      detalle = r.detalle
    } else if (conTexto(f.reemplazo) && pedible(f.reemplazo.trim())) {
      herramienta = f.reemplazo.trim()
    } else {
      return { plano: f.plano, decision: 'no_se_pide', motivo: `${f.herramienta} hoy no se puede pedir y su reemplazo «${f.reemplazo ?? ''}» tampoco` }
    }
  }

  const refs: ReferenciaDelPedido[] = []
  const espera: string[] = []
  for (const id of f.referencias) {
    const e = elementos.find((x) => x.id === id)
    if (!e) espera.push(`${id}: no está en la sección 3`)
    else if (!e.estado || !SE_PUEDE_PEDIR_CON.includes(e.estado)) espera.push(`${id}: ${e.estado ?? 'sin fijar'}`)
    else refs.push({ id: e.id, nombre: e.nombre, lamina: e.estado === 'solo_descripcion' ? null : e.lamina ?? null, imagenes: e.estado === 'solo_descripcion' ? [] : (e.imagenes ?? []), solo_descripcion: e.estado === 'solo_descripcion' })
  }
  if (espera.length) return { plano: f.plano, decision: 'espera', espera }

  const h = HERRAMIENTAS_DE_PLANO[herramienta]
  const pedido: PedidoDeLaSala = {
    plano: f.plano,
    herramienta,
    de_la_fila: f.herramienta,
    por_reemplazo: herramienta !== f.herramienta,
    reemplazo_detalle: herramienta !== f.herramienta && conTexto(f.reemplazo_detalle) ? f.reemplazo_detalle : null,
    camino,
    tipo: h.tipo,
    por: h.por,
    instruccion: instruccionDe(f),
    segundos: f.duracion_s,
    cantidad: f.cantidad ?? 1,
    referencias: refs,
    insumos: f.insumos,
    efecto_sonoro: conTexto(f.efecto_sonoro) ? f.efecto_sonoro : null,
    voz: conTexto(f.voz) ? f.voz : null,
    entrega: f.entrega,
    sigue_a: f.sigue_a,
    si_falla: f.si_falla,
    costo_usd_estimado: f.costo_usd_estimado,
    ...(detalle ? { detalle } : {}),
  }
  return { plano: f.plano, decision: 'pedir', pedido }
}

export interface ResultadoDeLaSala {
  /** una decisión por fila, en el orden de los planos */
  decisiones: DecisionDeLaFila[]
  /** la sección 6 recién abierta */
  produccion: Produccion
}

/** la sala entera: decide cada fila de la sección 5 y abre la sección 6. El documento ya pasó la validación de CC1. */
export function abrirLaSala(doc: DocumentoMaestro, opciones: OpcionesDeLaSala = {}): ResultadoDeLaSala {
  // mixta: solo se generan los planos sin material (Lenovo 22:05Z); los que tienen clip real no se piden
  const reales = planosConClipReal(doc)
  const filas = [...(doc.secciones.lista_de_planos?.filas ?? [])].filter((f) => !reales.has(f.plano)).sort((a, b) => a.plano - b.plano)
  const elementos = doc.secciones.referencias?.elementos ?? []
  const decisiones = filas.map((f) => decidirFila(f, elementos, opciones))
  const produccion: Produccion = {
    filas: decisiones.map((d) =>
      d.decision === 'pedir'
        ? { plano: d.plano, estado: 'pendiente' as const, resultado: null }
        : d.decision === 'espera'
          ? { plano: d.plano, estado: 'pendiente' as const, resultado: `espera la referencia: ${d.espera.join('; ')}` }
          : { plano: d.plano, estado: 'fallida' as const, resultado: d.motivo },
    ),
  }
  return { decisiones, produccion }
}

/** los pedidos que se pueden enviar ya: su fila está pendiente y no espera nada */
export function pedidosListos(sala: ResultadoDeLaSala): PedidoDeLaSala[] {
  return sala.decisiones.flatMap((d) => {
    if (d.decision !== 'pedir') return []
    const fila = sala.produccion.filas.find((x) => x.plano === d.plano)
    return fila?.estado === 'pendiente' ? [d.pedido] : []
  })
}

export type EventoDeLaFila =
  | { tipo: 'pedida' }
  | { tipo: 'hecha'; costo_usd_real: number; resultado: string }
  | { tipo: 'fallida'; resultado: string; costo_usd_real?: number }

const DESDE: Readonly<Record<EventoDeLaFila['tipo'], readonly string[]>> = { pedida: ['pendiente'], hecha: ['pedida'], fallida: ['pendiente', 'pedida'] }

/** anota en la sección 6 lo que pasó con una fila; solo avanza (no reabre hecha ni fallida, no salta de pendiente a hecha) */
export function anotarEnProduccion(p: Produccion, plano: number, ev: EventoDeLaFila): { ok: true; produccion: Produccion } | { ok: false; error: string } {
  const i = p.filas.findIndex((x) => x.plano === plano)
  if (i < 0) return { ok: false, error: `el plano ${plano} no está en la producción` }
  const actual = p.filas[i]
  if (!DESDE[ev.tipo].includes(actual.estado)) return { ok: false, error: `el plano ${plano} está ${actual.estado}: no pasa a ${ev.tipo}` }
  const costoValido = (c: unknown) => typeof c === 'number' && Number.isFinite(c) && c >= 0
  let fila: Produccion['filas'][number]
  if (ev.tipo === 'pedida') fila = { plano, estado: 'pedida', resultado: null }
  else if (ev.tipo === 'hecha') {
    if (!costoValido(ev.costo_usd_real)) return { ok: false, error: `el plano ${plano}: costo real no válido` }
    if (!conTexto(ev.resultado)) return { ok: false, error: `el plano ${plano}: hecha sin decir dónde quedó` }
    fila = { plano, estado: 'hecha', costo_usd_real: ev.costo_usd_real, resultado: ev.resultado }
  } else {
    if (!conTexto(ev.resultado)) return { ok: false, error: `el plano ${plano}: fallida sin motivo` }
    if (ev.costo_usd_real !== undefined && !costoValido(ev.costo_usd_real)) return { ok: false, error: `el plano ${plano}: costo real no válido` }
    fila = { plano, estado: 'fallida', resultado: ev.resultado, ...(ev.costo_usd_real !== undefined ? { costo_usd_real: ev.costo_usd_real } : {}) }
  }
  const filas = [...p.filas]
  filas[i] = fila
  return { ok: true, produccion: { ...p, filas } }
}
