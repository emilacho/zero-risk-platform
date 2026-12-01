/**
 * EL MATERIAL GRABADO DEL DUEÑO (encargo 19 · Fase B · visto de Emilio 01-dic «dale 12:41 Zúrich»).
 * La puerta DEFINITIVA de registro: `POST /api/brain/alimentar/dueno` con `evento: 'material'` (misma puerta para el piloto y para todos).
 *  · Los BYTES nunca pasan por aquí: van directo al almacén privado `client-videos`, carpeta `dueno/<client_id>/…` (una toma pesa ~0,5 GB
 *    y las rutas no cargan ese cuerpo). Esta puerta REGISTRA: fila en `client_videos` (rol `propio` · tipo `material_dueno` · procedencia
 *    «entregado por el dueño» · fecha de entrega y de grabación si la trae · `hash_archivo` sha256).
 *  · Sin duplicar al resubir: misma huella ⇒ `repetido` (no escribe). Mismo NOMBRE con huella nueva ⇒ el original CAMBIÓ: se actualiza la fila
 *    y lo derivado vigente de ese clip queda RETIRADO con motivo (declarado viejo, jamás borrado).
 *  · `accion: 'evento'` deja la ficha `dato_del_dueno` de la ENTREGA (cuántos archivos, cuánto pesan, cuándo, de quién) con la regla de
 *    personas privadas: se marca y el agente decide, sin borrar.
 *  · `dry_run` DECIDIDO siempre; con `false` exige la firma de corrida (`workflow_id` + `workflow_execution_id`). US$ 0: sin modelo.
 */
import { CLASE_DEL_DUENO } from './dueno'
import { CLASE_DE_DERIVADO } from './derivados-de-clip'

type Fila = Record<string, unknown>
export type Db = { from(tabla: string): any }
const lista = (x: unknown): Fila[] => (Array.isArray(x) ? (x as Fila[]) : [])
const txt = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHA256 = /^[0-9a-f]{64}$/i

export const TIPO_DE_MATERIAL = 'material_dueno'
export const MANEJO_DEL_DUENO = 'dueno'
export const PROCEDENCIA_DEL_DUENO = 'entregado por el dueño'
export const REGLA_DE_PERSONAS = 'puede mostrar personas privadas del negocio: se MARCA y el agente decide, sin borrar'
/** dónde viven los bytes dentro del almacén `client-videos` */
export const carpetaDelDueno = (clientId: string) => `dueno/${clientId}`

interface Respuesta { status: number; body: Record<string, unknown> }
const mal = (errores: string[], status = 400): Respuesta => ({ status, body: { error: 'entrada_invalida', code: 'E-INPUT-INVALID', errores } })

export async function rutaMaterialDelDueno(db: Db, cuerpo: unknown, ahora = new Date(), nuevoId: () => string = () => crypto.randomUUID()): Promise<Respuesta> {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return mal(['el cuerpo debe ser un objeto'])
  const b = cuerpo as Fila
  const errores: string[] = []
  const clientId = txt(b.client_id) ?? ''
  if (!UUID.test(clientId)) errores.push('client_id debe ser un uuid')
  if (typeof b.dry_run !== 'boolean') errores.push('dry_run es obligatorio y decidido: true o false')
  const real = b.dry_run === false
  const workflowId = txt(b.workflow_id)
  const ejecucionId = txt(b.workflow_execution_id)
  if (real && (!workflowId || !ejecucionId)) errores.push('con dry_run=false la corrida se firma: workflow_id y workflow_execution_id')
  const accion = txt(b.accion)
  if (accion !== 'archivo' && accion !== 'evento') errores.push("accion debe ser 'archivo' (registrar un clip) o 'evento' (la ficha de la entrega)")
  if (errores.length) return mal(errores)

  // el cliente existe (mismo trato que el resto de puertas del portero)
  const cl = await db.from('clients').select('id').eq('id', clientId).limit(1)
  if (cl.error) return { status: 502, body: { error: 'clients_no_se_pudo_leer', detalle: String(cl.error.message ?? cl.error) } }
  if (!lista(cl.data).length) return { status: 404, body: { error: 'cliente_inexistente' } }

  if (accion === 'archivo') return registrarArchivo(db, clientId, b, real, { workflowId, ejecucionId, ahora, nuevoId })
  return fichaDelEvento(db, clientId, b, real, { workflowId, ejecucionId, ahora, nuevoId })
}

interface Ctx { workflowId: string | null; ejecucionId: string | null; ahora: Date; nuevoId: () => string }

async function registrarArchivo(db: Db, clientId: string, b: Fila, real: boolean, c: Ctx): Promise<Respuesta> {
  const a = (b.archivo && typeof b.archivo === 'object' && !Array.isArray(b.archivo) ? b.archivo : {}) as Fila
  const errores: string[] = []
  const nombre = txt(a.nombre)
  const path = txt(a.path)
  const hash = (txt(a.hash_archivo) ?? '').toLowerCase()
  const bytes = Number(a.bytes)
  if (!nombre) errores.push('archivo.nombre es obligatorio (el nombre original del clip)')
  if (!path) errores.push('archivo.path es obligatorio (dónde quedaron los bytes en el almacén)')
  else if (!String(path).startsWith(`${carpetaDelDueno(clientId)}/`)) errores.push(`archivo.path debe vivir en ${carpetaDelDueno(clientId)}/ (la carpeta del dueño de ESTE cliente)`)
  if (!SHA256.test(hash)) errores.push('archivo.hash_archivo debe ser el sha256 (64 hex) del archivo ENTERO')
  if (!Number.isFinite(bytes) || bytes <= 0) errores.push('archivo.bytes debe ser el tamaño real (> 0)')
  const fechaGrabacion = txt(a.fecha_grabacion)
  if (fechaGrabacion && !Number.isFinite(Date.parse(fechaGrabacion))) errores.push('archivo.fecha_grabacion no se entiende (ISO)')
  if (errores.length) return mal(errores)

  const previos = await db.from('client_videos').select('id, post_id, hash_archivo, estado').eq('client_id', clientId).eq('owner_role', 'propio').eq('handle', MANEJO_DEL_DUENO).eq('tipo', TIPO_DE_MATERIAL).limit(2000)
  if (previos.error) return { status: 502, body: { error: 'client_videos_no_se_pudo_leer', detalle: String(previos.error.message ?? previos.error) } }
  const filas = lista(previos.data)
  const porHuella = filas.find((f) => String(f.hash_archivo ?? '').toLowerCase() === hash && f.estado === 'ok')
  const porNombre = filas.find((f) => f.post_id === nombre)

  if (porHuella) return { status: 200, body: { ok: true, dry_run: !real, repetido: true, video_id: String(porHuella.id), detalle: 'misma huella: el clip ya está dentro, no se duplica' } }

  const duracion = Number(a.duracion_s)
  const metricas = { procedencia: PROCEDENCIA_DEL_DUENO, fecha_entrega: c.ahora.toISOString(), regla_personas: REGLA_DE_PERSONAS, workflow_id: c.workflowId, workflow_execution_id: c.ejecucionId }
  if (porNombre) {
    // el original CAMBIÓ (mismo nombre, huella nueva): se actualiza la fila y lo derivado queda declarado viejo
    if (!real) return { status: 200, body: { ok: true, dry_run: true, actualizaria: true, video_id: String(porNombre.id), detalle: 'mismo nombre con huella nueva: actualizaría el original y retiraría sus derivados vigentes' } }
    const up = await db.from('client_videos').update({ path, bytes, hash_archivo: hash, duracion_s: Number.isFinite(duracion) && duracion > 0 ? duracion : null, posted_at: fechaGrabacion, caption: txt(a.nota), estado: 'ok', causa: null, metricas: { ...metricas, version_anterior_hash: porNombre.hash_archivo ?? null } }).eq('id', String(porNombre.id)).eq('client_id', clientId)
    if (up.error) return { status: 502, body: { error: 'no_se_pudo_actualizar', detalle: String(up.error.message ?? up.error) } }
    const ret = await db.from('cerebro_fichas').update({ retirada_en: c.ahora.toISOString(), motivo_retirada: `el original cambió el ${c.ahora.toISOString().split('T')[0]} (huella nueva): este derivado quedó viejo; se declara, no se borra` })
      .eq('client_id', clientId).eq('clase', CLASE_DE_DERIVADO).like('atributo', `clip:${String(porNombre.id)}:%`).is('retirada_en', null)
    return { status: 200, body: { ok: true, dry_run: false, actualizado: true, video_id: String(porNombre.id), derivados_retirados: ret.error ? `no se pudo: ${String(ret.error.message ?? ret.error)}` : 'los vigentes del clip', guardado_en: path } }
  }

  if (!real) return { status: 200, body: { ok: true, dry_run: true, entraria: true, detalle: 'clip nuevo: crearía la fila con procedencia del dueño y huella' } }
  const id = c.nuevoId()
  const w = await db.from('client_videos').insert({
    id, client_id: clientId, owner_role: 'propio', handle: MANEJO_DEL_DUENO, post_id: nombre, tipo: TIPO_DE_MATERIAL, estado: 'ok', causa: null,
    path, bytes, hash_archivo: hash, duracion_s: Number.isFinite(duracion) && duracion > 0 ? duracion : null,
    caption: txt(a.nota), posted_at: fechaGrabacion, post_url: null, fuente_url: null, transcripcion: null, metricas,
  })
  if (w.error) return { status: 502, body: { error: 'no_se_pudo_guardar', detalle: String(w.error.message ?? w.error) } }
  return { status: 200, body: { ok: true, dry_run: false, guardado: true, video_id: id, guardado_en: path } }
}

async function fichaDelEvento(db: Db, clientId: string, b: Fila, real: boolean, c: Ctx): Promise<Respuesta> {
  const e = (b.evento_entrega && typeof b.evento_entrega === 'object' && !Array.isArray(b.evento_entrega) ? b.evento_entrega : {}) as Fila
  const errores: string[] = []
  const cargaRef = txt(e.carga_ref)
  const total = Number(e.total_archivos)
  const totalBytes = Number(e.total_bytes)
  if (!cargaRef) errores.push('evento_entrega.carga_ref es obligatorio (identifica ESTA entrega, p. ej. naufrago-clips-2026-12-01)')
  if (!Number.isInteger(total) || total <= 0) errores.push('evento_entrega.total_archivos debe ser el conteo real (> 0)')
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) errores.push('evento_entrega.total_bytes debe ser el peso real (> 0)')
  if (errores.length) return mal(errores)

  const atributo = `material:${cargaRef}`
  const ya = await db.from('cerebro_fichas').select('id').eq('client_id', clientId).eq('clase', CLASE_DEL_DUENO).eq('atributo', atributo).is('retirada_en', null).limit(1)
  if (ya.error) return { status: 502, body: { error: 'cerebro_fichas_no_se_pudo_leer', detalle: String(ya.error.message ?? ya.error) } }
  if (lista(ya.data).length) return { status: 200, body: { ok: true, dry_run: !real, repetida: true, ficha_id: String(lista(ya.data)[0].id), detalle: 'la ficha de esta entrega ya existe' } }
  if (!real) return { status: 200, body: { ok: true, dry_run: true, entraria: true, atributo } }

  const gb = Math.round((totalBytes / 1024 ** 3) * 10) / 10
  const ingresoId = c.nuevoId()
  const wi = await db.from('cerebro_ingresos').insert({ id: ingresoId, client_id: clientId, origen: 'dueno', fuente_ref: atributo, es_completa: false, huella: `${c.ahora.toISOString().split('T')[0]}:material_dueno:${cargaRef}`, material: null, estado: 'fichado', workflow_id: c.workflowId, workflow_execution_id: c.ejecucionId })
  if (wi.error) return { status: 502, body: { error: 'no_se_pudo_guardar_el_ingreso', detalle: String(wi.error.message ?? wi.error) } }
  const fichaId = c.nuevoId()
  const wf = await db.from('cerebro_fichas').insert({
    id: fichaId, client_id: clientId, ingreso_id: ingresoId, ref: atributo, clase: CLASE_DEL_DUENO, atributo,
    titulo: `Material grabado entregado por el dueño · ${cargaRef}`,
    que_es: 'entrega de material grabado del dueño (clips originales, enteros, en el almacén del cerebro)',
    contenido: `El dueño entregó ${total} archivos de video (${gb} GB) el ${c.ahora.toISOString().split('T')[0]}${txt(e.de_quien) ? ` · entregado por ${txt(e.de_quien)}` : ''}. Los originales viven ENTEROS en el almacén privado (carpeta ${carpetaDelDueno(clientId)}/) y se leen por el portero (material del dueño: índice y entrega por número). Regla de personas: ${REGLA_DE_PERSONAS}.`,
    origen: 'dueno', propiedad: 'propia', fecha_fuente: c.ahora.toISOString(), reconfirmado_en: c.ahora.toISOString(), plazo: null, vigente_hasta: null,
    version_de: null, huella: `material:${cargaRef}`, juzgado_por: 'regla', observado_en: c.ahora.toISOString(), sede: null,
    decision: 'suma', razon_de_decision: 'la palabra y el material del dueño mandan: queda la ficha del evento de entrega',
    alcance: 'cliente', descartada: false, retirada_en: null, motivo_retirada: null,
    provenance_tag: { type: 'evidence', source: 'alimentar_dueno_material', trust_level: 'trusted', canal: 'material_del_dueno', datos: { carga_ref: cargaRef, total_archivos: total, total_bytes: totalBytes, regla_personas: REGLA_DE_PERSONAS } },
  })
  if (wf.error) return { status: 502, body: { error: 'no_se_pudo_guardar_la_ficha', detalle: String(wf.error.message ?? wf.error) } }
  return { status: 200, body: { ok: true, dry_run: false, guardada: true, ficha_id: fichaId, atributo } }
}
