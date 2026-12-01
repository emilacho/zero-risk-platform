/**
 * «REARMAR» UNA PIEZA DE VIDEO CERRADA · Sprint 3 · M11a (CC4 · OK de Emilio al boceto 29-nov 14:07Z).
 * El dueño corrigió el montaje en la línea de tiempo (orden, cortes, textos, cierre). «Rearmar» abre un encargo NUEVO (versión siguiente, como la re-revisión) que:
 *  · arranca en el paso `video` con los materiales de la versión cerrada (guion, copy, pedido…) y la línea revisada (`revisarLineaEditada`) como artefacto `rearmado`;
 *  · en el paso `video` NO llama al proveedor: cada clip va como reutilizado (su copia en nuestro almacén, US$ 0), se une en el orden del dueño y se compone con SUS textos;
 *  · la versión original queda intacta; la nueva sale como pieza pendiente aparte, con su número de versión;
 *  · NO cuenta rondas de «Pedir cambios» ni escribe notas del dueño.
 * Lo que pida un clip nuevo o más largo queda FUERA (se rechaza con su razón): filmar de nuevo es otro encargo, con su cotización.
 * Pura salvo `rearmar`, que usa los puertos del orquestador (los mismos que `reRevisar`).
 */
import type { Db } from './almacen-supabase'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from './cambios-del-dueno'
import { avanzar } from './orquestador'
import type { Puertos } from './puertos'
import type { Estado, Plantilla } from './tipos'
import { estadoInicial } from './tipos'
import { ARTEFACTO_REARMADO, revisarLineaEditada } from './video/linea-editada'
import type { InfoDelCompuesto, LineaDeLaPieza } from './video/motor-composicion'

/** el paso desde el que arranca la versión rearmada */
export const PASO_DEL_REARMADO = 'video'

/** lo que declara un encargo rearmado en su `sala_ref.rearmado` */
export interface Rearmado { desde_encargo: string; desde_hitl: string; pedido_por: string }

/** la línea que guardó la composición de la versión cerrada (null = esa pieza no se compuso, o es de antes de M11) */
export function lineaGuardada(e: Estado): LineaDeLaPieza | null {
  const c = e.artefactos?.video?.datos?.compuesto as InfoDelCompuesto | undefined
  return c && c.compuesto === true && c.linea ? c.linea : null
}

/** Puro. El estado con el que arranca la versión rearmada, o por qué no se puede. */
export function estadoParaRearmar(pl: Pick<Plantilla, 'pasos'>, anterior: Estado, linea: LineaDeLaPieza, desdeEncargo: string): { ok: true; estado: Estado } | { ok: false; error: string } {
  const iVideo = pl.pasos.findIndex((p) => p.clave === PASO_DEL_REARMADO)
  if (iVideo < 0) return { ok: false, error: `la familia no tiene el paso «${PASO_DEL_REARMADO}»: no hay video que rearmar` }
  // lo que la versión cerrada produjo DESDE el paso `video` no se hereda: se vuelve a producir con la línea nueva
  const noSeHereda = new Set(pl.pasos.slice(iVideo).map((p) => p.salida_artefacto))
  const artefactos: Estado['artefactos'] = {}
  for (const [k, v] of Object.entries(anterior.artefactos ?? {})) if (!noSeHereda.has(k)) artefactos[k] = structuredClone(v)
  const pv = artefactos['pedido_video']
  if (!pv) return { ok: false, error: 'la versión cerrada no guardó su pedido de video' }
  // el envío viejo (con su composición) no viaja: el paso `video` registra el del rearmado
  const { envio: _viejo, ...sinEnvio } = pv.datos
  artefactos['pedido_video'] = { ...pv, datos: sinEnvio }
  artefactos[ARTEFACTO_REARMADO] = { version: 1, version_consumida: 0, datos: { linea, desde_encargo: desdeEncargo } }
  return { ok: true, estado: { ...estadoInicial(), ultimo: iVideo - 1, pasos_ejecutados: iVideo, artefactos } }
}

type Fila = Record<string, unknown>
const esObjeto = (x: unknown): x is Fila => typeof x === 'object' && x !== null && !Array.isArray(x)
export type ResultadoDeRearmar = { status: number; cuerpo: Record<string, unknown> }

/** Con `solo_revisar` no crea nada: dice si la línea sirve (y con qué avisos) o todas las razones por las que no. */
export async function rearmar(db: Db, P: Puertos, p: { hitl_id: string; reviewer: string; linea: unknown; solo_revisar?: boolean }): Promise<ResultadoDeRearmar> {
  const h = await db.from('hitl_queue').select('id, status, type, client_id').eq('id', p.hitl_id).maybeSingle()
  if (h.error) return { status: 500, cuerpo: { error: 'bandeja_error', detalle: h.error.message } }
  const fila = h.data as Fila | null
  if (!fila) return { status: 404, cuerpo: { error: 'pieza_inexistente' } }
  if (fila.type !== TIPO_PIEZA_DE_OFICINA_BANDEJA) return { status: 409, cuerpo: { error: 'no_es_una_pieza_de_la_oficina', tipo: fila.type } }
  if (fila.status !== 'pending') return { status: 409, cuerpo: { error: 'ya_decidida', estado: fila.status } }

  const en = await db.from('oficina_encargos').select('*').eq('hitl_queue_id', p.hitl_id).limit(1)
  if (en.error) return { status: 500, cuerpo: { error: 'oficina_error', detalle: en.error.message } }
  const enc = ((en.data as Fila[] | null) ?? [])[0]
  if (!enc) return { status: 409, cuerpo: { error: 'la_pieza_no_tiene_encargo' } }
  if (enc.dry_run === true) return { status: 409, cuerpo: { error: 'es_un_ensayo' } }
  if (enc.estado !== 'cerrado' && enc.estado !== 'cerrado_por_tope') return { status: 409, cuerpo: { error: 'encargo_no_cerrado', estado: enc.estado } }

  const hermanos = await db.from('oficina_encargos').select('id, version_encargo, dry_run').eq('parte_id', enc.parte_id).eq('brief_id', enc.brief_id).eq('tipo_de_grupo', enc.tipo_de_grupo)
  if (hermanos.error) return { status: 500, cuerpo: { error: 'oficina_error', detalle: hermanos.error.message } }
  const masNueva = ((hermanos.data as Fila[] | null) ?? []).find((x) => x.dry_run !== true && Number(x.version_encargo) > Number(enc.version_encargo))
  if (masNueva) return { status: 409, cuerpo: { error: 'ya_hay_una_version_mas_nueva', version: masNueva.version_encargo, encargo_id: masNueva.id } }

  const em = esObjeto(enc.estado_del_motor) ? (enc.estado_del_motor as unknown as Estado) : estadoInicial()
  const original = lineaGuardada(em)
  if (!original) return { status: 409, cuerpo: { error: 'la_pieza_no_guardo_su_linea', detalle: 'solo se puede rearmar un video compuesto que guardó su línea de tiempo' } }
  const rev = revisarLineaEditada(original, p.linea)
  if (!rev.ok) return { status: 422, cuerpo: { error: 'linea_no_valida', errores: rev.errores } }
  if (p.solo_revisar) return { status: 200, cuerpo: { accion: 'revisado', puede: true, segundos: rev.segundos, cambian_los_clips: rev.cambian_los_clips, avisos: rev.avisos, costo_usd: 0 } }

  const pl = await P.almacen.leerPlantilla(String(enc.familia))
  if (!pl) return { status: 409, cuerpo: { error: 'familia_sin_plantilla', familia: enc.familia } }
  const sem = estadoParaRearmar(pl.plantilla, em, rev.linea, String(enc.id))
  if (!sem.ok) return { status: 409, cuerpo: { error: 'no_se_puede_rearmar', detalle: sem.error } }

  const sala = esObjeto(enc.sala_ref) ? enc.sala_ref : {}
  const cal = esObjeto(sala.fila) ? { fila: sala.fila } : {}
  const re: Rearmado = { desde_encargo: String(enc.id), desde_hitl: p.hitl_id, pedido_por: p.reviewer }
  const c = await P.almacen.crearEncargo({
    client_id: String(enc.client_id), campana_id: typeof enc.campana_id === 'string' ? enc.campana_id : null, parte_id: String(enc.parte_id), brief_id: String(enc.brief_id), tipo_de_grupo: String(enc.tipo_de_grupo), familia: String(enc.familia),
    tope_usd: Number(enc.tope_usd ?? pl.plantilla.limites.tope_encargo_usd), dry_run: false, prueba: false,
    sala_ref: { _journey_id: sala._journey_id ?? null, _sala_correlation_id: sala._sala_correlation_id ?? null, ...cal }, estado_del_motor: sem.estado, rearmado: re,
  })
  if (!c.ok) return { status: 409, cuerpo: { error: 'no_se_pudo_rearmar', detalle: c.error } }
  if (!c.nuevo) return { status: 409, cuerpo: { error: 'no_se_pudo_rearmar', detalle: 'ya existía' } }
  const sal = await avanzar(P, c.encargo.id)
  return { status: sal.status, cuerpo: { ...sal.cuerpo, encargo_id: c.encargo.id, desde_encargo: re.desde_encargo, segundos: rev.segundos, avisos: rev.avisos } }
}
