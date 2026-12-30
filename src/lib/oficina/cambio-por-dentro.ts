/**
 * 22-dic · M11 (CC5) · «Pedir cambios» POR DENTRO · la ruta de verdad (lo puro vive en video/cambio.ts).
 * Respuestas de Lenovo 22-dic 01:15Z: (1) la pieza de hoy SIGUE PENDIENTE y la nueva llega como «vista previa»; Aplicar = la de hoy pasa a `edited`
 * y la nueva queda pendiente; Descartar = la nueva se cierra. (2) encargo o mesa → el encargo cierra `cotizado` (no es fallo). Todo APAGADO:
 * solo corre con una plantilla que trae `limites.video.cambios_por_dentro === true` (ninguna la trae hoy).
 */
import type { Db } from './almacen-supabase'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from './cambios-del-dueno'
import { avanzar } from './orquestador'
import type { Puertos } from './puertos'
import type { Rearmado } from './rearmar'
import { estadoInicial, type Estado } from './tipos'
import { cambiosPorDentroEncendidos, estadoParaElCambio, estadoParaLaFinal, PREFIJO_DE_LA_VISTA_PREVIA, RESOLUCION_DE_LA_VISTA_PREVIA } from './video/cambio'

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
type Fila = Record<string, unknown>
export type ResultadoDelCambio = { status: number; cuerpo: Record<string, unknown> }

/** lo que declara en su `sala_ref.rearmado` un encargo nacido de un cambio por dentro */
export interface RearmadoPorCambio extends Rearmado { cambio: true; ronda: number; pedido: string; descartada?: true; /** 30-dic · S4-14 (9) · la final de esa vista previa de 540p */ final_de?: string }

/** la ronda de cambios que ya gastó un encargo nacido de un cambio por dentro (0 si no lo es, o si no reemplazó a la pieza) */
export function rondaDelCambioPorDentro(sala_ref: unknown): number {
  if (!esObjeto(sala_ref) || !esObjeto(sala_ref.rearmado) || sala_ref.rearmado.cambio !== true) return 0
  return Number(sala_ref.rearmado.ronda) || 0
}

/**
 * Lo llama `pedirCambios` ANTES de tomar la pieza: si la familia tiene los cambios por dentro encendidos y la pieza guardó su línea (o su lista de cortes),
 * abre la versión siguiente sembrada en el editor y deja la pieza de hoy PENDIENTE. `null` = no aplica: sigue el camino de siempre (la mesa).
 */
export async function pedirCambioPorDentro(P: Puertos, enc: Fila, p: { hitl_id: string; comentario: string; reviewer: string; ronda: number }): Promise<ResultadoDelCambio | null> {
  const pl = await P.almacen.leerPlantilla(String(enc.familia))
  if (!pl || !cambiosPorDentroEncendidos(pl.plantilla)) return null
  const em = esObjeto(enc.estado_del_motor) ? (enc.estado_del_motor as unknown as Estado) : estadoInicial()
  const sem = estadoParaElCambio(pl.plantilla, em, { pedido: p.comentario, desde_encargo: String(enc.id), desde_hitl: p.hitl_id })
  if (!sem.ok) return null // una pieza que no guardó su línea no se cambia por dentro: va a la mesa, como siempre
  const sala = esObjeto(enc.sala_ref) ? enc.sala_ref : {}
  const cal = esObjeto(sala.fila) ? { fila: sala.fila } : {}
  const re: RearmadoPorCambio = { desde_encargo: String(enc.id), desde_hitl: p.hitl_id, pedido_por: p.reviewer, cambio: true, ronda: p.ronda, pedido: p.comentario.trim() }
  const c = await P.almacen.crearEncargo({
    client_id: String(enc.client_id), campana_id: typeof enc.campana_id === 'string' ? enc.campana_id : null, parte_id: String(enc.parte_id), brief_id: String(enc.brief_id), tipo_de_grupo: String(enc.tipo_de_grupo), familia: String(enc.familia),
    // el tope es el de la plantilla encendida (ya suma las dos llamadas al editor), no el de la versión anterior
    tope_usd: Number(pl.plantilla.limites.tope_encargo_usd), dry_run: false, prueba: false,
    sala_ref: { _journey_id: sala._journey_id ?? null, _sala_correlation_id: sala._sala_correlation_id ?? null, ...cal }, estado_del_motor: sem.estado, rearmado: re,
  })
  if (!c.ok) return { status: 409, cuerpo: { error: 'no_se_pudo_pedir_el_cambio', detalle: c.error } }
  if (!c.nuevo) return { status: 409, cuerpo: { error: 'no_se_pudo_pedir_el_cambio', detalle: 'ya existía' } }
  const sal = await avanzar(P, c.encargo.id)
  return { status: sal.status, cuerpo: { ...sal.cuerpo, encargo_id: c.encargo.id, por_dentro: true, ronda: p.ronda, la_pieza_sigue_pendiente: true } }
}

/**
 * El dueño decide sobre una VISTA PREVIA (la pieza nueva que trae `metadata.vista_previa`).
 * Aplicar: la pieza de hoy pasa a `edited` (solo si sigue pendiente) y la vista previa queda pendiente como la pieza vigente.
 * Descartar: la vista previa se cierra (`rejected`) y su encargo queda marcado `descartada` (ya no ocupa el lugar de la pieza de hoy).
 * 30-dic · S4-14 (9) · una vista previa de 540p NO queda como la vigente: Aplicar la cierra y arma la MISMA versión a la resolución de la pieza (US$ 0,
 * lo ya pagado); la pieza de hoy sigue pendiente hasta que esa final llega a la bandeja y la retira (pieza de siempre). Si la final no sale, la de hoy sigue.
 */
export async function decidirVistaPrevia(db: Db, p: { hitl_id: string; accion: 'aplicar' | 'descartar'; reviewer: string }, ahora: () => Date = () => new Date(), P?: Puertos): Promise<ResultadoDelCambio> {
  // 🟡 s15 de CC6 (23-dic) · solo «aplicar» aplica y solo «descartar» descarta; cualquier otra cosa se rechaza ANTES de leer la bandeja (nunca cae en «aplicar»)
  const accion: unknown = p.accion
  if (accion !== 'aplicar' && accion !== 'descartar') return { status: 400, cuerpo: { error: 'entrada_invalida', errores: ['`accion` debe ser «aplicar» o «descartar»'] } }
  const h = await db.from('hitl_queue').select('id, status, type, title, metadata').eq('id', p.hitl_id).maybeSingle()
  if (h.error) return { status: 500, cuerpo: { error: 'bandeja_error', detalle: h.error.message } }
  const fila = h.data as Fila | null
  if (!fila) return { status: 404, cuerpo: { error: 'pieza_inexistente' } }
  if (fila.type !== TIPO_PIEZA_DE_OFICINA_BANDEJA) return { status: 409, cuerpo: { error: 'no_es_una_pieza_de_la_oficina', tipo: fila.type } }
  const meta = esObjeto(fila.metadata) ? fila.metadata : {}
  const vp = esObjeto(meta.vista_previa) ? meta.vista_previa : null
  if (!vp || typeof vp.de_hitl !== 'string' || vp.aplicada === true) return { status: 409, cuerpo: { error: 'no_es_una_vista_previa' } }
  if (fila.status !== 'pending') return { status: 409, cuerpo: { error: 'ya_decidida', estado: fila.status } }
  const hora = ahora().toISOString()

  if (p.accion === 'descartar') {
    const u = await db.from('hitl_queue').update({ status: 'rejected', reviewer: p.reviewer, decided_at: hora, resolved_at: hora, decision: { vista_previa_descartada: true, de_hitl: vp.de_hitl } }).eq('id', p.hitl_id).eq('status', 'pending').select('id')
    if (u.error) return { status: 500, cuerpo: { error: 'bandeja_error', detalle: u.error.message } }
    if (((u.data as Fila[] | null) ?? []).length === 0) return { status: 409, cuerpo: { error: 'ya_decidida', detalle: 'otra decisión se tomó mientras tanto' } }
    const en = await db.from('oficina_encargos').select('id, sala_ref').eq('hitl_queue_id', p.hitl_id).limit(1)
    const enc = ((en.data as Fila[] | null) ?? [])[0]
    if (enc && esObjeto(enc.sala_ref) && esObjeto(enc.sala_ref.rearmado)) {
      await db.from('oficina_encargos').update({ sala_ref: { ...enc.sala_ref, rearmado: { ...enc.sala_ref.rearmado, descartada: true } } }).eq('id', enc.id)
    }
    return { status: 200, cuerpo: { accion: 'descartado', la_pieza_de_hoy: vp.de_hitl } }
  }

  if (vp.resolucion === RESOLUCION_DE_LA_VISTA_PREVIA) return aplicarLaDe540p(db, P, { hitl_id: p.hitl_id, reviewer: p.reviewer, de_hitl: vp.de_hitl, meta, vp, hora })

  // aplicar · primero la pieza de hoy (con condición: si ya se decidió, la vista previa no se aplica)
  const vieja = await db.from('hitl_queue').update({ status: 'edited', reviewer: p.reviewer, decided_at: hora, resolved_at: hora, decision: { cambio_aplicado: true, por_la_pieza: p.hitl_id } }).eq('id', vp.de_hitl).eq('status', 'pending').select('id')
  if (vieja.error) return { status: 500, cuerpo: { error: 'bandeja_error', detalle: vieja.error.message } }
  if (((vieja.data as Fila[] | null) ?? []).length === 0) return { status: 409, cuerpo: { error: 'la_pieza_de_hoy_ya_se_decidio', de_hitl: vp.de_hitl } }
  const titulo = typeof fila.title === 'string' && fila.title.startsWith(PREFIJO_DE_LA_VISTA_PREVIA) ? fila.title.slice(PREFIJO_DE_LA_VISTA_PREVIA.length) : fila.title
  await db.from('hitl_queue').update({ title: titulo, metadata: { ...meta, vista_previa: { ...vp, aplicada: true, cuando: hora, por: p.reviewer } } }).eq('id', p.hitl_id).eq('status', 'pending')
  return { status: 200, cuerpo: { accion: 'aplicado', la_pieza_de_hoy: vp.de_hitl, pieza_vigente: p.hitl_id } }
}

/**
 * 30-dic · S4-14 (9) · Aplicar una vista previa de 540p: (1) la pieza de hoy tiene que seguir pendiente (si no, 409 y nada cambia); (2) la vista previa se
 * cierra con condición (un segundo clic da 409); (3) nace la versión FINAL desde su encargo, a la resolución de la pieza, y arranca. Si la final no puede
 * nacer, la vista previa vuelve a pendiente y la de hoy no se tocó.
 */
async function aplicarLaDe540p(db: Db, P: Puertos | undefined, a: { hitl_id: string; reviewer: string; de_hitl: string; meta: Fila; vp: Fila; hora: string }): Promise<ResultadoDelCambio> {
  if (!P) return { status: 500, cuerpo: { error: 'sin_puertos', detalle: 'la vista previa de 540p necesita armar la final y no hay con qué' } }
  const hoy = await db.from('hitl_queue').select('id, status').eq('id', a.de_hitl).maybeSingle()
  if (hoy.error) return { status: 500, cuerpo: { error: 'bandeja_error', detalle: hoy.error.message } }
  if ((hoy.data as Fila | null)?.status !== 'pending') return { status: 409, cuerpo: { error: 'la_pieza_de_hoy_ya_se_decidio', de_hitl: a.de_hitl } }
  const en = await db.from('oficina_encargos').select('*').eq('hitl_queue_id', a.hitl_id).limit(1)
  if (en.error) return { status: 500, cuerpo: { error: 'oficina_error', detalle: en.error.message } }
  const enc = ((en.data as Fila[] | null) ?? [])[0]
  if (!enc) return { status: 409, cuerpo: { error: 'la_pieza_no_tiene_encargo' } }
  const pl = await P.almacen.leerPlantilla(String(enc.familia))
  if (!pl) return { status: 409, cuerpo: { error: 'familia_sin_plantilla', familia: enc.familia } }
  const sem = estadoParaLaFinal(pl.plantilla, (esObjeto(enc.estado_del_motor) ? enc.estado_del_motor : estadoInicial()) as unknown as Estado, a.hitl_id)
  if (!sem.ok) return { status: 409, cuerpo: { error: 'no_se_puede_armar_la_final', detalle: sem.error } }
  const cierre = { status: 'edited', reviewer: a.reviewer, decided_at: a.hora, resolved_at: a.hora, decision: { vista_previa_aplicada: true, se_arma_la_final: true, de_hitl: a.de_hitl } }
  const u = await db.from('hitl_queue').update({ ...cierre, metadata: { ...a.meta, vista_previa: { ...a.vp, aplicada: true, cuando: a.hora, por: a.reviewer } } }).eq('id', a.hitl_id).eq('status', 'pending').select('id')
  if (u.error) return { status: 500, cuerpo: { error: 'bandeja_error', detalle: u.error.message } }
  if (((u.data as Fila[] | null) ?? []).length === 0) return { status: 409, cuerpo: { error: 'ya_decidida', detalle: 'otra decisión se tomó mientras tanto' } }
  const sala = esObjeto(enc.sala_ref) ? enc.sala_ref : {}
  const cal = esObjeto(sala.fila) ? { fila: sala.fila } : {}
  const re = esObjeto(sala.rearmado) ? (sala.rearmado as unknown as RearmadoPorCambio) : null
  const c = await P.almacen.crearEncargo({
    client_id: String(enc.client_id), campana_id: typeof enc.campana_id === 'string' ? enc.campana_id : null, parte_id: String(enc.parte_id), brief_id: String(enc.brief_id), tipo_de_grupo: String(enc.tipo_de_grupo), familia: String(enc.familia),
    tope_usd: Number(enc.tope_usd ?? pl.plantilla.limites.tope_encargo_usd), dry_run: false, prueba: false,
    sala_ref: { _journey_id: sala._journey_id ?? null, _sala_correlation_id: sala._sala_correlation_id ?? null, ...cal }, estado_del_motor: sem.estado,
    rearmado: { ...(re ?? { desde_hitl: a.de_hitl, pedido_por: a.reviewer, cambio: true, ronda: 0, pedido: '' }), desde_encargo: String(enc.id), final_de: a.hitl_id } as RearmadoPorCambio,
  })
  if (!c.ok || !c.nuevo) {
    // la final no nació: la vista previa vuelve a pendiente (la pieza de hoy no se tocó)
    await db.from('hitl_queue').update({ status: 'pending', reviewer: null, decided_at: null, resolved_at: null, decision: null, metadata: a.meta }).eq('id', a.hitl_id).eq('status', 'edited')
    return { status: 409, cuerpo: { error: 'no_se_pudo_armar_la_final', detalle: c.ok ? 'ya existía' : c.error } }
  }
  const sal = await avanzar(P, c.encargo.id)
  return { status: sal.status, cuerpo: { ...sal.cuerpo, motor: sal.cuerpo.accion, accion: 'aplicado_armando_la_final', la_pieza_de_hoy: a.de_hitl, encargo_id: c.encargo.id, la_pieza_sigue_pendiente: true } }
}
