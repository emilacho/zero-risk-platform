/**
 * 16-dic · Sprint 5 noche (CC3) · SECCIÓN 3 del documento maestro: LAS REFERENCIAS FIJADAS (`referencias.v1`).
 * Antes de cualquier imagen clave o clip, el director declara cada elemento que se repite (personaje, producto o lugar) y DE DÓNDE sale;
 * este paso (puro: sin red ni base) lo verifica contra lo que el cliente de verdad tiene y deja cada elemento con su estado:
 *  · `fijada`          → tiene imágenes (fotos del dueño, material grabado o del `cerebro` en solo lectura, o su lámina ya hecha);
 *  · `por_generar`     → es algo CREADO (no real) y lleva lámina del kit de personaje: la pide quien construye el storyboard;
 *  · `falta_material`  → es algo REAL del cliente (su producto, su local, una persona) sin foto: NUNCA se inventa; se le pide al dueño;
 *  · `sin_permiso`     → una persona real cuyas fotos no tienen permiso vigente: no sale (no se clona ni se inventa a nadie);
 *  · `solo_descripcion`→ algo creado que sale en un solo plano: no necesita lámina, va por su descripción.
 * Lo que no queda `fijada` ni `por_generar` queda como aviso para quien aprueba, en palabras (23-dic: ya no hay sección de Riesgos).
 * Corregir es EN LA REFERENCIA (regla del documento maestro): `corregirReferencia` cambia un elemento y devuelve SOLO los planos que lo usan.
 * APAGADO: vive dentro del documento maestro (contrato de CC1 · `documentoMaestroEncendido`, apagado); nadie llama a este paso todavía.
 * Encaja en el contrato con `fijarSeccion3`: lee la sección 4 (lo que declaró el director) y la 8 (qué planos usan cada elemento) y llena `estado` y `lamina`.
 * Diseño: zr-vault raw/evidencia/2026-12-16-cc3-fijar-referencias/BOCETO.md · orden: raw/tasks/2026-12-16-SPRINT5-NOCHE-LENOVO-a-CC1-CC7-construir-documento-maestro.md
 */
import type { ElementoFijado, FilaDePlano, ReferenciasFijadas } from './contrato'

export const VERSION_DE_REFERENCIAS = 'referencias.v1' as const
/** las mismas 4 imágenes por elemento que la ficha de hoy (`video/ficha.ts` · MAX_IMAGENES_POR_PERSONAJE) */
export const MAX_IMAGENES_POR_ELEMENTO = 4
/** la misma regla del kit de hoy (`video/kit.ts` · KIT_MIN_PLANOS): lámina solo si el elemento vuelve en 2 planos o más */
export const PLANOS_PARA_LAMINA = 2

export type TipoDeReferencia = 'personaje' | 'producto' | 'lugar'
/** de dónde dice el director que sale · `cerebro` = fotos del cliente que ya están en su almacén (solo lectura) */
export type FuenteDeReferencia = 'fotos_propias' | 'material_grabado' | 'cerebro' | 'kit'
export type EstadoDeReferencia = 'fijada' | 'por_generar' | 'falta_material' | 'sin_permiso' | 'solo_descripcion'

/** lo que declara el director en la sección 4, por elemento */
export interface ElementoDeclarado {
  id: string
  nombre: string
  tipo: TipoDeReferencia
  descripcion?: string
  /** ¿es algo REAL del cliente (su plato, su local, una persona que existe)? Lo real nunca se dibuja */
  real: boolean
  /** ¿es una persona real? (exige permiso vigente por foto) */
  persona_real?: boolean
  fuente: FuenteDeReferencia
  /** ids de las fotos o tomas que el director nombra (de `fotos_propias`, `material_grabado` o `cerebro`) */
  fotos_ids?: string[]
  /** los planos donde sale */
  planos: number[]
}

/** una foto hallada: su dirección y, si muestra una persona real, si hay permiso vigente (lo decide `permisos.ts`, no este paso) */
export interface FotoHallada { url: string; con_permiso?: boolean; permiso_id?: string }

export interface ReferenciaFijada {
  id: string
  nombre: string
  tipo: TipoDeReferencia
  descripcion?: string
  fuente: FuenteDeReferencia
  estado: EstadoDeReferencia
  /** https; vacías salvo `fijada` */
  imagenes: string[]
  planos: number[]
  /** fotos nombradas que no existen (se declaran, no se inventan) */
  fotos_no_halladas: string[]
  /** por qué no quedó fijada (aviso para quien aprueba) */
  motivo?: string
  /** con persona real: los permisos que la dejan salir */
  permisos?: string[]
  /** cuántas veces se corrigió (empieza en 0) */
  version: number
}

export interface ReferenciasV1 {
  version: typeof VERSION_DE_REFERENCIAS
  elementos: ReferenciaFijada[]
  /** los avisos para quien aprueba, en palabras */
  riesgos: string[]
}

const esHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/\S+$/.test(u)
const unicos = (xs: number[]) => [...new Set(xs.filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)

function riesgoDe(r: ReferenciaFijada): string | null {
  if (r.estado === 'falta_material') return `«${r.nombre}» (${r.tipo}): falta material: ${r.motivo}`
  if (r.estado === 'sin_permiso') return `«${r.nombre}»: ${r.motivo}`
  if (r.estado === 'solo_descripcion' && r.fotos_no_halladas.length) return `«${r.nombre}»: las fotos ${r.fotos_no_halladas.join(', ')} no existen; va solo por su descripción`
  return null
}

/** fija UN elemento · `buscarFoto(id)` = la foto o toma del cliente (null si no existe) · `lamina` = su lámina ya hecha, si la hay */
export function fijarElemento(d: ElementoDeclarado, buscarFoto: (id: string) => FotoHallada | null, lamina?: string | null, version = 0): ReferenciaFijada {
  const planos = unicos(d.planos)
  const base = { id: d.id, nombre: d.nombre, tipo: d.tipo, ...(d.descripcion ? { descripcion: d.descripcion } : {}), fuente: d.fuente, planos, version }
  const imagenes: string[] = []
  const fotos_no_halladas: string[] = []
  const permisos: string[] = []
  let sinPermiso = 0
  if (d.fuente !== 'kit') {
    for (const id of d.fotos_ids ?? []) {
      const f = buscarFoto(id)
      if (!f || !esHttps(f.url)) { fotos_no_halladas.push(id); continue }
      if (d.persona_real && !f.con_permiso) { sinPermiso++; continue }
      if (d.persona_real && f.permiso_id && !permisos.includes(f.permiso_id)) permisos.push(f.permiso_id)
      if (!imagenes.includes(f.url) && imagenes.length < MAX_IMAGENES_POR_ELEMENTO) imagenes.push(f.url)
    }
  }
  const sin = { ...base, imagenes: [] as string[], fotos_no_halladas }
  if (imagenes.length) return { ...base, estado: 'fijada', imagenes, fotos_no_halladas, ...(permisos.length ? { permisos } : {}) }
  // una persona real: solo con sus fotos con permiso. Nunca lámina, nunca clon
  if (d.persona_real) {
    return sinPermiso
      ? { ...sin, estado: 'sin_permiso', motivo: `sus fotos no tienen permiso vigente de persona real (${sinPermiso}); no sale` }
      : { ...sin, estado: 'falta_material', motivo: 'no hay fotos suyas; una persona real no se dibuja ni se clona: pedirlas al dueño' }
  }
  // lo real del cliente (su plato, su local) sin foto: no se inventa
  if (d.real) return { ...sin, estado: 'falta_material', motivo: `no hay foto ${d.fuente === 'kit' ? '(pidió lámina, pero es real: lo real no se dibuja)' : 'de lo que nombró el director'}; pedirla al dueño` }
  // creado: su lámina si ya está; si vuelve en 2 planos o más, lámina por hacer; si sale en uno, su descripción alcanza
  if (esHttps(lamina)) return { ...base, estado: 'fijada', imagenes: [lamina], fotos_no_halladas }
  if (planos.length >= PLANOS_PARA_LAMINA) return { ...sin, estado: 'por_generar' }
  return { ...sin, estado: 'solo_descripcion' }
}

/** la sección 4 completa · un id repetido se declara una sola vez (el primero) y el resto queda como aviso */
export function fijarReferencias(o: { declarados: ElementoDeclarado[]; buscarFoto: (id: string) => FotoHallada | null; laminas?: Record<string, string> }): ReferenciasV1 {
  const vistos = new Set<string>()
  const elementos: ReferenciaFijada[] = []
  const riesgos: string[] = []
  for (const d of o.declarados) {
    if (vistos.has(d.id)) { riesgos.push(`«${d.nombre}»: el id «${d.id}» se declaró dos veces; vale la primera`); continue }
    vistos.add(d.id)
    const r = fijarElemento(d, o.buscarFoto, o.laminas?.[d.id] ?? null)
    elementos.push(r)
    const x = riesgoDe(r)
    if (x) riesgos.push(x)
  }
  return { version: VERSION_DE_REFERENCIAS, elementos, riesgos }
}

/** las imágenes de referencia de UN plano: las de cada elemento fijado que sale en él (personaje, producto Y lugar: todas llegan al clip) */
export function imagenesDelPlano(r: ReferenciasV1, n: number, max = 30): string[] {
  const out: string[] = []
  for (const e of r.elementos) {
    if (e.estado !== 'fijada' || !e.planos.includes(n)) continue
    for (const u of e.imagenes) if (!out.includes(u) && out.length < max) out.push(u)
  }
  return out
}

/**
 * CORREGIR EN LA REFERENCIA, NO EN EL PLANO · cambia UN elemento (otras fotos, otra lámina, otra descripción) y lo vuelve a fijar.
 * Devuelve las referencias nuevas y `planos_a_rehacer`: SOLO los planos donde sale ese elemento (los demás se reúsan: no se paga dos veces).
 * Con un id que no existe, nada cambia y no hay planos que rehacer.
 */
export function corregirReferencia(
  r: ReferenciasV1,
  id: string,
  cambio: { fotos_ids?: string[]; lamina?: string | null; descripcion?: string },
  buscarFoto: (id: string) => FotoHallada | null,
  declarados: ElementoDeclarado[],
): { referencias: ReferenciasV1; planos_a_rehacer: number[] } {
  const i = r.elementos.findIndex((e) => e.id === id)
  const d = declarados.find((x) => x.id === id)
  if (i < 0 || !d) return { referencias: r, planos_a_rehacer: [] }
  const viejo = r.elementos[i]
  const nuevoDeclarado: ElementoDeclarado = { ...d, ...(cambio.fotos_ids ? { fotos_ids: cambio.fotos_ids } : {}), ...(cambio.descripcion ? { descripcion: cambio.descripcion } : {}) }
  const nuevo = fijarElemento(nuevoDeclarado, buscarFoto, cambio.lamina ?? null, viejo.version + 1)
  const elementos = r.elementos.map((e, k) => (k === i ? nuevo : e))
  const riesgos = elementos.map(riesgoDe).filter((x): x is string => !!x)
  return { referencias: { version: VERSION_DE_REFERENCIAS, elementos, riesgos }, planos_a_rehacer: nuevo.planos }
}

/* ───────────── el enlace con el contrato de CC1 (secciones 4 y 8) ───────────── */

/** 16-dic · #1383 (CC1): el contrato ya tiene los 5 estados; se guardan tal cual (la sala de CC4 decide qué deja pedir) */
export const estadoDelContrato = (e: EstadoDeReferencia): NonNullable<ElementoFijado['estado']> => e

/** de dónde sale, en las palabras del contrato · `creado` = no es real (lleva lámina); todo lo demás es REAL del cliente (sale de su foto)
 *  planos: los que declara el elemento (`planos`) MÁS los de las filas de la sección 8 que lo nombran · fotos: las pasadas, o las del elemento (`fotos_ids`), o su `detalle` */
export function declaradoDesdeElContrato(e: ElementoFijado, filas: Array<Pick<FilaDePlano, 'plano' | 'referencias'>>, o: { fotos_ids?: string[]; persona_real?: boolean } = {}): ElementoDeclarado {
  const real = e.origen !== 'creado'
  return {
    id: e.id,
    nombre: e.nombre,
    tipo: e.tipo,
    real,
    ...(real && (o.persona_real || e.persona_real === true) ? { persona_real: true } : {}),
    fuente: e.origen === 'creado' ? 'kit' : e.origen === 'cerebro' ? 'cerebro' : 'fotos_propias',
    // los ids de las fotos: los que se pasen o, si no, el `detalle` del director (de dónde exactamente: el archivo)
    fotos_ids: o.fotos_ids ?? e.fotos_ids ?? (e.detalle ? [e.detalle] : []),
    planos: [...(Array.isArray(e.planos) ? e.planos : []), ...filas.filter((f) => Array.isArray(f.referencias) && f.referencias.includes(e.id)).map((f) => f.plano)],
  }
}

/**
 * fija la sección 4 de un documento: devuelve la sección con `estado` y `lamina` llenos (lo demás del director, intacto) y el detalle `referencias.v1` (imágenes, motivos, avisos).
 * `fotos` y `personas_reales` (por id) se suman a lo que el elemento ya trae (`fotos_ids`, `persona_real` · #1383). `lamina` = la primera imagen fijada; `imagenes` = el resto (como dice el contrato).
 */
export function fijarSeccion3(o: {
  referencias: ReferenciasFijadas
  filas: Array<Pick<FilaDePlano, 'plano' | 'referencias'>>
  buscarFoto: (id: string) => FotoHallada | null
  laminas?: Record<string, string>
  fotos?: Record<string, string[]>
  personas_reales?: string[]
}): { referencias: ReferenciasFijadas; detalle: ReferenciasV1 } {
  const declarados = o.referencias.elementos.map((e) => declaradoDesdeElContrato(e, o.filas, { fotos_ids: o.fotos?.[e.id], persona_real: (o.personas_reales ?? []).includes(e.id) }))
  const detalle = fijarReferencias({ declarados, buscarFoto: o.buscarFoto, laminas: o.laminas })
  const elementos = o.referencias.elementos.map((e) => {
    const r = detalle.elementos.find((x) => x.id === e.id)
    // un id repetido: el contrato conserva su fila, sin estado (el aviso ya queda en los avisos)
    if (!r || o.referencias.elementos.find((x) => x.id === e.id) !== e) return { ...e }
    return { ...e, estado: estadoDelContrato(r.estado), lamina: r.imagenes[0] ?? null, ...(r.imagenes.length > 1 ? { imagenes: r.imagenes.slice(1) } : {}) }
  })
  return { referencias: { ...o.referencias, elementos }, detalle }
}
