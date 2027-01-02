/**
 * EL DOCUMENTO MAESTRO DENTRO DE `video_mesa` · fila 29 (`limites.documento_maestro`) · CC1 · 1-ene-2027.
 * ORDEN de Emilio (1-ene 20:00Z): «Que el motor lea la llave y que `video_mesa` use el documento (13 secciones) y el storyboard de la sección 5.
 * Interno: el dueño solo ve las propuestas». Opción 1 del plan de CC1 (20:03Z): el documento es el de la propuesta APROBADA y se arma justo después de
 * aprobar; la tarjeta del dueño no cambia.
 *
 * Los pasos, en la plantilla, van justo después de `aprobar_propuestas` y alrededor de las imágenes clave finales:
 *   aprobar_propuestas → abrir_documento_maestro (código: 0, 1, 3, 5 en borrador, 6 y 7)
 *                      → director_vision (agente: 2 tratamiento + 4 referencias fijas) → documento_vision (código: lo integra y lo valida)
 *                      → imagenes_clave_final (ya existe: es la sección 5 final)
 *                      → director_lista_de_planos (agente: 8 + los faltantes dentro de la 1) → documento_planos (código: la 5 final, la 8 y los faltantes)
 * El director es `creative-director-mesa` y se invoca desde el flujo, como todos los agentes. Apagada la llave, los pasos de código pasan de largo
 * (US$ 0, sin documento) y los del director no corren (su condición mira el documento abierto).
 * El paso del video lee el storyboard de la sección 5 y las notas del director de la 8 (`notasDelDirectorPorPlano`).
 * Nada de esto llega a la tarjeta del dueño. Agnóstico: no nombra rubros ni clientes.
 */
import { datos } from '../ayudas'
import type { ResultadoDePaso } from '../motor'
import type { Estado, Paso, Plantilla } from '../tipos'
import { imagenesClaveVigentes, PASO_IMAGENES_CLAVE, type ImagenesClave } from '../video/imagen-clave'
import { TOPE_DEL_TEXTO_DEL_CLIP } from '../video/planos'
import { aprobacionDe } from '../video/aprobacion'
import { ARTEFACTO_ANIMATIC_SONIDO } from '../video/animatic'
import { ARTEFACTO_ANIMATIC } from '../video/paso-animatic'
import { CATALOGO_DE_HERRAMIENTAS, codigosSinCamino, precioEnPalabras } from './catalogo'
import { documentoMaestroEncendido, type DocumentoMaestro } from './contrato'
import { documentoDesdeElVideo, storyboardDesdeLasImagenes, type SonidoParaElDocumento } from './desde-video'
import { leerRespuestaDelDirector, tareaDelDirector, type HerramientaParaElDirector, type TurnoDelDirector } from './director'

export const ARTEFACTO_DOCUMENTO_MAESTRO = 'documento_maestro'
export const FUNCION_ABRIR_DOCUMENTO = 'abrir_documento_maestro'
export const FUNCION_INTEGRAR_TURNO = 'integrar_turno_del_director'
export const PASO_DIRECTOR_VISION = 'director_vision'
export const PASO_DOCUMENTO_VISION = 'documento_vision'
export const PASO_DIRECTOR_PLANOS = 'director_lista_de_planos'
export const PASO_DOCUMENTO_PLANOS = 'documento_planos'
export const ESQUEMA_VISION = 'documento_vision.v1'
export const ESQUEMA_PLANOS = 'documento_planos.v1'
export const AGENTE_DEL_DOCUMENTO = 'creative-director-mesa'
export const PASO_APROBAR = 'aprobar_propuestas'
export const PASO_IMAGENES_CLAVE_FINAL = 'imagenes_clave_final'
export const OMITIDO_APAGADO = 'apagado'

/**
 * el tope de cada turno del director: UNA llamada de texto (sin imágenes), con la ficha, el inventario, el guion, el catálogo de herramientas y el manual.
 * Lo esperado es ≈ US$ 0,3 por turno; el tope también corta la corrida, así que se deja el mismo margen que el turno del director de los planos (`video/director.ts`).
 */
export const TOPE_DEL_TURNO_DEL_DOCUMENTO_USD = 1.5
/** lo ESPERADO por pieza (sube `reserva_por_pieza_usd`): los dos turnos, sin historia real todavía */
export const RESERVA_POR_PIEZA_DEL_DOCUMENTO_USD = 0.6

/** el artefacto `documento_maestro` · `abierto: false` = no hay documento (apagado o sin lo esencial) y los turnos del director no corren */
export interface DocumentoDelEncargo {
  abierto: boolean
  documento?: DocumentoMaestro
  /** la propuesta de la que sale (la aprobada) */
  propuesta_id?: string
  /** los turnos del director que ya quedaron integrados */
  turnos?: TurnoDelDirector[]
  /** lo que no se pudo integrar o no validó: el documento sigue, pero queda a la vista de quien lo revise (no es del dueño) */
  problemas?: string[]
  avisos?: string[]
  omitido?: string
}

const sale = (a: DocumentoDelEncargo): { res: ResultadoDePaso } => ({ res: { costo_usd: 0, artefacto: a as unknown as Record<string, unknown> } })
const documentoDe = (e: Pick<Estado, 'artefactos'>): DocumentoDelEncargo | null => (datos(e as Estado, ARTEFACTO_DOCUMENTO_MAESTRO) as unknown as DocumentoDelEncargo | undefined) ?? null

/** el documento vigente del encargo (el último que integró algo), o null si no hay */
export function documentoDelEncargo(e: Pick<Estado, 'artefactos'>): DocumentoMaestro | null {
  const d = documentoDe(e)
  return d?.abierto && d.documento ? d.documento : null
}

/** lo de UNA propuesta en un artefacto que trae `propuestas: [{ id, … }]` */
function deLaPropuesta<T>(e: Pick<Estado, 'artefactos'>, artefacto: string, id: string): T | null {
  const d = datos(e as Estado, artefacto) as { propuestas?: unknown } | undefined
  const ps = Array.isArray(d?.propuestas) ? (d!.propuestas as Array<{ id?: unknown }>) : []
  return (ps.find((p) => p?.id === id) as T | undefined) ?? null
}

/**
 * el paso `abrir_documento_maestro` · US$ 0 · apagado, pasa de largo sin documento. Encendido, arma el de la propuesta aprobada con lo que ya hay:
 * el encargo, el guion (el de la aprobada), sus imágenes clave de borrador, el sonido y el animatic de su propuesta.
 */
export function abrirDocumentoDelVideo(e: Estado, pl: Pick<Plantilla, 'limites' | 'familia'>, dry_run = false): { res: ResultadoDePaso } {
  if (!documentoMaestroEncendido(pl.limites)) return sale({ abierto: false, omitido: OMITIDO_APAGADO })
  // en ensayo el documento no se abre y los turnos del director se saltan (como el director de planos, M14): no hay molde simulado para sus esquemas
  if (dry_run) return sale({ abierto: false, omitido: OMITIDO_EN_ENSAYO })
  const a = aprobacionDe(e)
  const id = a?.estado === 'aprobada' && typeof a.propuesta_id === 'string' ? a.propuesta_id : null
  // las imágenes de borrador de la aprobada; sin propuestas, las de `imagenes_clave` (ya eran finales)
  const imagenes = id ? deLaPropuesta<{ planos?: unknown }>(e, PASO_IMAGENES_CLAVE, id) : (datos(e, PASO_IMAGENES_CLAVE) as unknown as ImagenesClave | undefined) ?? null
  const r = documentoDesdeElVideo({
    familia: pl.familia,
    tope_usd: pl.limites.tope_encargo_usd,
    encargo: datos(e, 'encargo') as never,
    guion: datos(e, 'guion') as never,
    imagenes: imagenes as never,
    sonido: id ? deLaPropuesta<SonidoParaElDocumento>(e, ARTEFACTO_ANIMATIC_SONIDO, id) : null,
    animatic: id ? deLaPropuesta<{ url?: unknown }>(e, ARTEFACTO_ANIMATIC, id) : null,
  })
  if (!r.ok) return sale({ abierto: false, omitido: r.motivo })
  return sale({ abierto: true, documento: r.documento, ...(id ? { propuesta_id: id } : {}), turnos: [] })
}

/** las herramientas como las ve el director: A, B, C y D del catálogo (las de E y F no se piden por fila) */
export function herramientasParaElDirector(): HerramientaParaElDirector[] {
  return CATALOGO_DE_HERRAMIENTAS.filter((h) => 'ABCD'.includes(h.grupo)).map((h) => ({
    codigo: h.codigo,
    nombre: h.nombre,
    se_puede_pedir_hoy: h.camino === 'si',
    costo: precioEnPalabras(h.precio),
    ...(h.reemplazo ? { reemplazo: h.reemplazo } : {}),
  }))
}

/** lo que el director lee del cliente, en texto: el manual y el plan (lo que no esté, no va) */
export function fuentesParaElDirector(e: Pick<Estado, 'artefactos'>): Array<{ nombre: string; texto: string }> {
  const F = (datos(e as Estado, 'encargo') as { F?: { manual_texto?: unknown; plan_texto?: unknown } } | undefined)?.F
  const out: Array<{ nombre: string; texto: string }> = []
  if (typeof F?.manual_texto === 'string' && F.manual_texto.trim()) out.push({ nombre: 'manual', texto: F.manual_texto })
  if (typeof F?.plan_texto === 'string' && F.plan_texto.trim()) out.push({ nombre: 'plan', texto: F.plan_texto })
  return out
}

/** el pedido al director para el paso que toca · null si no es un paso del documento o no hay documento abierto */
export function pedidoDelDocumento(paso: Paso, e: Estado, errorDeFormato?: string): { task: string; images: string[]; esquema: string } | null {
  const turno: TurnoDelDirector | null = paso.clave === PASO_DIRECTOR_VISION ? 'vision' : paso.clave === PASO_DIRECTOR_PLANOS ? 'planos' : null
  const doc = documentoDelEncargo(e)
  if (!turno || !doc) return null
  // 2-ene · k6 (CC5 01:01Z) · el pedido NO lleva el storyboard (ni sus imágenes): el director escribe la lista de planos con el guion, los tiempos
  //   del animatic y el inventario. La sección 5 pasa a las imágenes finales al INTEGRAR (`integrarTurno`), no aquí: antes había un
  //   `conStoryboardFinal` en este punto que no cambiaba nada del pedido (código muerto, lo mostró el sabotaje que sobrevivió)
  const task = tareaDelDirector({ documento: doc, herramientas: herramientasParaElDirector(), fuentes: fuentesParaElDirector(e) }, turno)
  return {
    task: errorDeFormato ? `${task}\n\nTu respuesta anterior no cumplió el formato: ${errorDeFormato}. Responde de nuevo SOLO con el JSON.` : task,
    images: [],
    esquema: paso.salida?.esquema ?? (turno === 'vision' ? ESQUEMA_VISION : ESQUEMA_PLANOS),
  }
}

/** el documento con la sección 5 de las imágenes clave VIGENTES (las finales, si ya corrieron); si no hay ninguna, igual que estaba */
export function conStoryboardFinal(doc: DocumentoMaestro, e: Pick<Estado, 'artefactos'>): DocumentoMaestro {
  const ic = imagenesClaveVigentes(e)
  const sb = ic ? storyboardDesdeLasImagenes(ic, doc.secciones.guion ?? null) : null
  return sb ? { ...doc, secciones: { ...doc.secciones, storyboard: sb } } : doc
}

/**
 * los pasos `documento_vision` y `documento_planos` · US$ 0 · integran lo que escribió el director (SOLO lo de su turno) y lo validan.
 * Si no validó, el documento queda con lo que sí vale y los problemas a la vista; la pieza sigue (el documento es interno, el dueño no lo ve).
 */
export function integrarTurno(e: Estado, pl: Pick<Plantilla, 'limites'>, turno: TurnoDelDirector): { res: ResultadoDePaso } {
  const d = documentoDe(e)
  if (!documentoMaestroEncendido(pl.limites) || !d?.abierto || !d.documento) return sale(d ?? { abierto: false, omitido: OMITIDO_APAGADO })
  const respuesta = datos(e, turno === 'vision' ? PASO_DIRECTOR_VISION : PASO_DIRECTOR_PLANOS)
  const base = turno === 'planos' ? conStoryboardFinal(d.documento, e) : d.documento
  if (!respuesta) return sale({ ...d, documento: base, problemas: [...(d.problemas ?? []), `el director no entregó su turno «${turno}»`] })
  if (respuesta.ilegible === true) return sale({ ...d, documento: base, problemas: [...(d.problemas ?? []), `el director ${respuesta.sin_respuesta === true ? 'no respondió' : 'entregó'} su turno «${turno}»${respuesta.sin_respuesta === true ? '' : ' ilegible'}: ${(Array.isArray(respuesta.errores) ? respuesta.errores : []).join(' · ') || 'sin detalle'}`] })
  const l = leerRespuestaDelDirector(base, JSON.stringify(respuesta), codigosSinCamino(), turno)
  if (!l.validacion.ok) return sale({ ...d, documento: base, problemas: [...(d.problemas ?? []), ...l.validacion.problemas.map((p) => `${turno}: ${p}`)], avisos: [...(d.avisos ?? []), ...l.validacion.avisos] })
  return sale({ ...d, documento: l.documento, turnos: [...(d.turnos ?? []), turno], avisos: [...(d.avisos ?? []), ...l.validacion.avisos] })
}

/** «el paso del video usa el documento»: la fila de la lista de planos de cada plano, en texto, para sumar a su pedido (vacío si no hay documento) */
export function notasDelDirectorPorPlano(e: Pick<Estado, 'artefactos'>): Map<number, string> {
  const d = documentoDe(e)
  const filas = d?.abierto && d.turnos?.includes('planos') ? d.documento?.secciones.lista_de_planos?.filas ?? [] : []
  const out = new Map<number, string>()
  for (const f of filas) {
    const partes = [f.encuadre && `encuadre ${f.encuadre}`, f.movimiento && `movimiento ${f.movimiento}`, f.accion && `acción: ${f.accion}`].filter(Boolean)
    if (partes.length) out.set(f.plano, `Dirección del plano (lista de planos): ${partes.join(' · ')}.`)
  }
  return out
}

/**
 * los pedidos por plano con la dirección de la lista de planos al final de su texto (el documento es la guía del director: la sala lo ejecuta).
 * Un plano cuya nota no entra en el texto del clip (`TOPE_DEL_TEXTO_DEL_CLIP`) sale como estaba y queda anotado. Sin notas, iguales. Puro.
 */
export function planosConLaDireccion<T extends { n: number; prompt: string }>(planos: T[], notas: Map<number, string>): { planos: T[]; sin_entrar: number[] } {
  const sin_entrar: number[] = []
  const salida = planos.map((p) => {
    const nota = notas.get(p.n)
    if (!nota) return p
    const prompt = `${p.prompt}

${nota}`
    if (prompt.length > TOPE_DEL_TEXTO_DEL_CLIP) { sin_entrar.push(p.n); return p }
    return { ...p, prompt }
  })
  return { planos: salida, sin_entrar }
}

const siDocumentoAbierto = { tipo: 'si_artefacto', artefacto: ARTEFACTO_DOCUMENTO_MAESTRO, campo: 'abierto', igual: true } as const

/** los 5 pasos del documento (DATO) · el tope de los turnos es el de encendido: esta plantilla solo se usa al encender */
export function pasosDelDocumento(): { antesDeLasFinales: Paso[]; despuesDeLasFinales: Paso[] } {
  const codigo = (clave: string, funcion: string, entrada: string[]): Paso => ({ clave, tipo: 'codigo', quien: 'sala', funcion, condicion: { tipo: 'siempre' }, entrada, salida_artefacto: ARTEFACTO_DOCUMENTO_MAESTRO, tope_usd: 0 })
  const agente = (clave: string, esquema: string, entrada: string[]): Paso => ({ clave, tipo: 'agente', quien: AGENTE_DEL_DOCUMENTO, condicion: siDocumentoAbierto, entrada, salida_artefacto: clave, tope_usd: TOPE_DEL_TURNO_DEL_DOCUMENTO_USD, salida: { esquema, reintento_formato: 1 } })
  return {
    antesDeLasFinales: [
      codigo(FUNCION_ABRIR_DOCUMENTO, FUNCION_ABRIR_DOCUMENTO, ['encargo', 'guion', 'aprobacion_propuestas']),
      agente(PASO_DIRECTOR_VISION, ESQUEMA_VISION, [ARTEFACTO_DOCUMENTO_MAESTRO]),
      codigo(PASO_DOCUMENTO_VISION, FUNCION_INTEGRAR_TURNO, [ARTEFACTO_DOCUMENTO_MAESTRO, PASO_DIRECTOR_VISION]),
    ],
    despuesDeLasFinales: [
      agente(PASO_DIRECTOR_PLANOS, ESQUEMA_PLANOS, [ARTEFACTO_DOCUMENTO_MAESTRO, PASO_IMAGENES_CLAVE_FINAL]),
      codigo(PASO_DOCUMENTO_PLANOS, FUNCION_INTEGRAR_TURNO, [ARTEFACTO_DOCUMENTO_MAESTRO, PASO_DIRECTOR_PLANOS]),
    ],
  }
}

/** los dos pasos del director en el documento (el motor no tumba la pieza si su respuesta queda ilegible: el documento es interno) */
export const esTurnoDelDocumento = (clave: string): boolean => clave === PASO_DIRECTOR_VISION || clave === PASO_DIRECTOR_PLANOS
/** lo que guarda el motor como respuesta de un turno ilegible tras su reintento; `integrarTurno` lo deja anotado */
export const respuestaIlegibleDelDirector = (errores: readonly string[]): Record<string, unknown> => ({ ilegible: true, errores: [...errores] })
/** 2-ene · CC5 00:46Z · el turno del director volvió SIN respuesta (error que no es causa externa, p. ej. cortó por su tope): tampoco tumba la pieza; queda anotado */
export const sinRespuestaDelDirector = (motivo: string): Record<string, unknown> => ({ ilegible: true, sin_respuesta: true, errores: [motivo] })

/** lo que queda en el artefacto cuando el encargo es un ensayo (dry_run) */
export const OMITIDO_EN_ENSAYO = 'ensayo'

/** de qué turno es un paso de integración (por su clave) */
export const turnoDelPasoDeIntegracion = (clave: string): TurnoDelDirector | null => (clave === PASO_DOCUMENTO_VISION ? 'vision' : clave === PASO_DOCUMENTO_PLANOS ? 'planos' : null)

/**
 * la plantilla con el documento maestro ENCENDIDO · pura · se niega (lanza) si falta la parada o las imágenes clave finales, o si ya lo tiene.
 *  · los 5 pasos en su lugar y `limites.documento_maestro = true`;
 *  · el margen sube 5 por cada pasada que puede repetirlos (la primera + cada vuelta que vuelve a un paso ANTES de ellos, a su máximo);
 *  · el tope del encargo sube lo de los dos turnos; `reserva_por_pieza_usd` sube lo esperado (si la plantilla la trae).
 */
export function conDocumentoMaestroEncendido(pl: Plantilla): Plantilla {
  const claves = pl.pasos.map((p) => p.clave)
  const iAprobar = claves.indexOf(PASO_APROBAR)
  const iFinales = claves.indexOf(PASO_IMAGENES_CLAVE_FINAL)
  if (iAprobar < 0 || iFinales < 0 || iFinales < iAprobar) throw new Error(`la plantilla ${pl.familia} no tiene «${PASO_APROBAR}» seguida de «${PASO_IMAGENES_CLAVE_FINAL}»`)
  if (documentoMaestroEncendido(pl.limites) || claves.some((c) => c === FUNCION_ABRIR_DOCUMENTO || c === PASO_DIRECTOR_VISION || c === PASO_DIRECTOR_PLANOS)) {
    throw new Error(`la plantilla ${pl.familia} ya tiene el documento maestro`)
  }
  const { antesDeLasFinales, despuesDeLasFinales } = pasosDelDocumento()
  const nuevos = antesDeLasFinales.length + despuesDeLasFinales.length
  const pasos = pl.pasos.flatMap((p) => (p.clave === PASO_IMAGENES_CLAVE_FINAL ? [...antesDeLasFinales, structuredClone(p), ...despuesDeLasFinales] : [structuredClone(p)]))
  const pasadas = 1 + pl.pasos.reduce((s, p, k) => {
    const destino = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1
    return s + (k > iAprobar && destino >= 0 && destino <= iFinales ? Number(p.vuelve_a?.max) || 0 : 0)
  }, 0)
  const l = structuredClone(pl.limites) as Record<string, unknown>
  return {
    ...structuredClone(pl),
    pasos,
    limites: {
      ...l,
      documento_maestro: true,
      margen: Number(l.margen ?? 0) + nuevos * pasadas,
      tope_encargo_usd: +(Number(l.tope_encargo_usd ?? 0) + 2 * TOPE_DEL_TURNO_DEL_DOCUMENTO_USD).toFixed(4),
      ...(typeof l.reserva_por_pieza_usd === 'number' ? { reserva_por_pieza_usd: +(l.reserva_por_pieza_usd + RESERVA_POR_PIEZA_DEL_DOCUMENTO_USD).toFixed(4) } : {}),
    } as unknown as Plantilla['limites'],
  }
}
