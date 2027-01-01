/**
 * 1-ene · fila 28 (CC5) · EL «DALE» A LA COTIZACIÓN DE UN CAMBIO (ORDEN de Emilio 1-ene 20:00Z: «con cotización antes de rehacer lo pagado»).
 * Con `cambios_por_dentro` encendido, si el editor propone rehacer lo pagado (un encargo o volver a la mesa), el encargo cierra `cotizado`, no gasta y le
 * avisa al dueño en el hilo de la pieza (M11, conexión (e)). Faltaba cómo contestar: sin esto, volver a «Pedir cambios» mandaba otra vez al editor, que
 * cotizaba de nuevo (un ciclo sin salida).
 *   · «dale»: abre la versión de cambios por el CAMINO DE SIEMPRE (la mesa), con el mismo pedido, sobre la misma pieza y sin volver a pasar por el editor.
 *     Toma la pieza de hoy con condición (un segundo «dale» o un «Aprobar» a la vez reciben 409). Solo si la versión nace, la cotización queda `aceptada`.
 *   · «no»: la cotización queda `rechazada`; no se abre nada y la pieza de hoy sigue pendiente, como estaba.
 * La decisión queda en `sala_ref.rearmado.cotizacion` del encargo cotizado (quién, cuándo y, si se aceptó, el encargo que abrió).
 */
import type { Db } from './almacen-supabase'
import { pedirCambios } from './cambios'
import type { Puertos } from './puertos'
import { ARTEFACTO_CAMBIO } from './video/cambio'

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
type Fila = Record<string, unknown>
export type ResultadoDeLaCotizacion = { status: number; cuerpo: Record<string, unknown> }
export type AccionDeLaCotizacion = 'dale' | 'no'
export interface DecisionDeLaCotizacion { decision: 'aceptada' | 'rechazada'; por: string; cuando: string; encargo_id?: string }

/** la cotización que dejó el paso `aplicar_cambio` en un encargo `cotizado` (null si no hay una legible) */
function cotizacionDe(enc: Fila): Fila | null {
  const em = esObjeto(enc.estado_del_motor) ? enc.estado_del_motor : {}
  const art = esObjeto(em.artefactos) ? em.artefactos : {}
  const c = esObjeto(art[ARTEFACTO_CAMBIO]) ? art[ARTEFACTO_CAMBIO] : {}
  const datos = esObjeto(c.datos) ? c.datos : {}
  const k = esObjeto(datos.cotizacion) ? datos.cotizacion : null
  return k && (k.camino === 'encargo' || k.camino === 'mesa') ? k : null
}

export async function decidirCotizacion(db: Db, P: Puertos, p: { encargo_id: string; accion: AccionDeLaCotizacion; reviewer: string }, ahora: () => Date = () => new Date()): Promise<ResultadoDeLaCotizacion> {
  // la acción se mira ANTES de leer nada: solo «dale» abre y solo «no» rechaza (cualquier otra cosa, 400)
  const accion: unknown = p.accion
  if (accion !== 'dale' && accion !== 'no') return { status: 400, cuerpo: { error: 'entrada_invalida', errores: ['`accion` debe ser «dale» o «no»'] } }
  const en = await db.from('oficina_encargos').select('*').eq('id', p.encargo_id).maybeSingle()
  if (en.error) return { status: 500, cuerpo: { error: 'oficina_error', detalle: en.error.message } }
  const enc = en.data as Fila | null
  if (!enc) return { status: 404, cuerpo: { error: 'encargo_inexistente' } }
  if (enc.estado !== 'cotizado') return { status: 409, cuerpo: { error: 'no_es_una_cotizacion', estado: enc.estado } }
  const sala = esObjeto(enc.sala_ref) ? enc.sala_ref : {}
  const re = esObjeto(sala.rearmado) ? sala.rearmado : null
  if (!re || re.cambio !== true) return { status: 409, cuerpo: { error: 'no_es_un_cambio_por_dentro' } }
  if (esObjeto(re.cotizacion)) return { status: 409, cuerpo: { error: 'ya_decidida', decision: re.cotizacion.decision } }
  const coti = cotizacionDe(enc)
  const pedido = typeof re.pedido === 'string' ? re.pedido.trim() : ''
  const desde_hitl = typeof re.desde_hitl === 'string' ? re.desde_hitl : ''
  if (!coti || !pedido || !desde_hitl) return { status: 409, cuerpo: { error: 'cotizacion_incompleta', detalle: !coti ? 'sin cotización legible' : !pedido ? 'sin el pedido del dueño' : 'sin la pieza de la que sale' } }
  const cuando = ahora().toISOString()
  const marcar = async (d: DecisionDeLaCotizacion) => {
    const u = await db.from('oficina_encargos').update({ sala_ref: { ...sala, rearmado: { ...re, cotizacion: d } } }).eq('id', p.encargo_id).eq('estado', 'cotizado').select('id')
    return u.error ? u.error.message : null
  }

  if (p.accion === 'no') {
    const e = await marcar({ decision: 'rechazada', por: p.reviewer, cuando })
    if (e) return { status: 500, cuerpo: { error: 'oficina_error', detalle: e } }
    return { status: 200, cuerpo: { accion: 'rechazada', encargo_id: p.encargo_id, la_pieza_sigue_pendiente: desde_hitl } }
  }

  // «dale»: la versión de cambios por la mesa, sobre la pieza de la que salió el pedido (pedirCambios la toma con condición y cuenta la ronda)
  const r = await pedirCambios(db, P, { hitl_id: desde_hitl, comentario: pedido, laminas: [], reviewer: p.reviewer, sin_por_dentro: true })
  if (r.status !== 200) return { status: r.status, cuerpo: { error: 'no_se_pudo_abrir_la_mesa', detalle: r.cuerpo } }
  const nuevo = typeof r.cuerpo.encargo_id === 'string' ? r.cuerpo.encargo_id : undefined
  const e = await marcar({ decision: 'aceptada', por: p.reviewer, cuando, ...(nuevo ? { encargo_id: nuevo } : {}) })
  // la versión ya nació: si la marca no se guarda, se avisa (no se deshace lo abierto; un segundo «dale» igual recibe 409 porque la pieza ya se tomó)
  if (e) await P.avisar({ canal: 'alertas', encargo_id: p.encargo_id, texto: `⚠️ La cotización del cambio se aceptó y la mesa abrió, pero no se pudo marcar como aceptada: ${e}`, dry_run: false })
  return { status: 200, cuerpo: { ...r.cuerpo, accion_de_la_cotizacion: 'aceptada', desde_la_cotizacion: p.encargo_id } }
}
