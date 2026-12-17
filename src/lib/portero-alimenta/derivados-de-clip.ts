/**
 * LO DERIVADO DE UN CLIP (encargo 19 · Fase B · puerta NUEVA aprobada por Emilio 01-dic «Apruebo la puerta nueva … tal como la propones»).
 * `POST /api/brain/alimentar/derivado-de-clip` · el `estudio` entrega lo que sacó de un clip del dueño (transcripción con tiempos ·
 * descripción de lo que se ve) y queda como registro HIJO, nunca encima del original:
 *  · una ficha por derivado (`clase derivado_de_clip` · atributo `clip:<video_id>:<tipo>`) con QUIÉN lo sacó (oficina + agente), CUÁNDO
 *    y la HUELLA del original al momento de sacarlo; el texto entra ENTERO (nada se recorta);
 *  · una huella que NO coincide con el original vivo se RECHAZA (409): el derivado sería de otra versión;
 *  · una versión nueva del mismo derivado RETIRA la anterior con motivo y la encadena con `version_de` (jamás se borra);
 *  · así el siguiente agente REUSA la transcripción en vez de pagarla de nuevo.
 * Llave interna · `dry_run` decidido · con `false` firma de corrida. US$ 0: sin modelo (el gasto de transcribir es del estudio, no de esta puerta).
 */
type Fila = Record<string, unknown>
export type Db = { from(tabla: string): any }
const lista = (x: unknown): Fila[] => (Array.isArray(x) ? (x as Fila[]) : [])
const txt = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHA256 = /^[0-9a-f]{64}$/i

export const CLASE_DE_DERIVADO = 'derivado_de_clip'
export const TIPOS_DE_DERIVADO = ['transcripcion', 'descripcion'] as const
export type TipoDeDerivado = (typeof TIPOS_DE_DERIVADO)[number]
export const atributoDeDerivado = (videoId: string, tipo: TipoDeDerivado) => `clip:${videoId}:${tipo}`

interface Respuesta { status: number; body: Record<string, unknown> }
const mal = (errores: string[], status = 400): Respuesta => ({ status, body: { error: 'entrada_invalida', code: 'E-INPUT-INVALID', errores } })

export async function rutaDerivadoDeClip(db: Db, cuerpo: unknown, ahora = new Date(), nuevoId: () => string = () => crypto.randomUUID()): Promise<Respuesta> {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) return mal(['el cuerpo debe ser un objeto'])
  const b = cuerpo as Fila
  const errores: string[] = []
  const clientId = txt(b.client_id) ?? ''
  const videoId = txt(b.video_id) ?? ''
  const tipo = txt(b.tipo_derivado) as TipoDeDerivado | null
  const texto = typeof b.texto === 'string' && b.texto.trim() ? b.texto : null
  const huella = (txt(b.huella_del_original) ?? '').toLowerCase()
  const sacadoPor = (b.sacado_por && typeof b.sacado_por === 'object' && !Array.isArray(b.sacado_por) ? b.sacado_por : {}) as Fila
  const oficina = txt(sacadoPor.oficina)
  const agente = txt(sacadoPor.agente)
  if (!UUID.test(clientId)) errores.push('client_id debe ser un uuid')
  if (!UUID.test(videoId)) errores.push('video_id debe ser un uuid (la fila del clip en el almacén de videos)')
  if (!tipo || !(TIPOS_DE_DERIVADO as readonly string[]).includes(tipo)) errores.push("tipo_derivado debe ser 'transcripcion' o 'descripcion'")
  if (!texto) errores.push('texto es obligatorio y entra ENTERO (nada se recorta)')
  if (!SHA256.test(huella)) errores.push('huella_del_original debe ser el sha256 del original del que se sacó')
  if (!oficina || !agente) errores.push('sacado_por.oficina y sacado_por.agente dicen QUIÉN lo sacó')
  if (typeof b.dry_run !== 'boolean') errores.push('dry_run es obligatorio y decidido: true o false')
  const real = b.dry_run === false
  const workflowId = txt(b.workflow_id)
  const ejecucionId = txt(b.workflow_execution_id)
  if (real && (!workflowId || !ejecucionId)) errores.push('con dry_run=false la corrida se firma: workflow_id y workflow_execution_id')
  if (errores.length) return mal(errores)

  const v = await db.from('client_videos').select('id, hash_archivo, estado, post_id, tipo').eq('id', videoId).eq('client_id', clientId).limit(1)
  if (v.error) return { status: 502, body: { error: 'client_videos_no_se_pudo_leer', detalle: String(v.error.message ?? v.error) } }
  const video = lista(v.data)[0]
  if (!video) return { status: 404, body: { error: 'clip_inexistente', detalle: 'no hay un clip con ese video_id para ese cliente' } }
  const hashVigente = String(video.hash_archivo ?? '').toLowerCase()
  if (hashVigente !== huella) return { status: 409, body: { error: 'huella_no_coincide', detalle: 'el original vivo tiene otra huella: este derivado es de otra versión del clip; vuelve a leer el original y sácalo de nuevo', hash_vigente: hashVigente || null } }

  const atributo = atributoDeDerivado(videoId, tipo as TipoDeDerivado)
  const prev = await db.from('cerebro_fichas').select('id, huella').eq('client_id', clientId).eq('clase', CLASE_DE_DERIVADO).eq('atributo', atributo).is('retirada_en', null).limit(1)
  if (prev.error) return { status: 502, body: { error: 'cerebro_fichas_no_se_pudo_leer', detalle: String(prev.error.message ?? prev.error) } }
  const anterior = lista(prev.data)[0] ?? null
  if (anterior && String(anterior.huella ?? '') === `derivado:${huella}:${tipo}`) {
    return { status: 200, body: { ok: true, dry_run: !real, repetido: true, ficha_id: String(anterior.id), detalle: 'ya existe este derivado de ESTA versión del original: reúsalo en vez de pagarlo de nuevo' } }
  }
  if (!real) return { status: 200, body: { ok: true, dry_run: true, entraria: true, atributo, reemplazaria: anterior ? String(anterior.id) : null } }

  if (anterior) {
    const ret = await db.from('cerebro_fichas').update({ retirada_en: ahora.toISOString(), motivo_retirada: `lo reemplaza una versión nueva del ${ahora.toISOString().split('T')[0]} (${oficina}/${agente}); se declara viejo, no se borra` }).eq('id', String(anterior.id)).eq('client_id', clientId)
    if (ret.error) return { status: 502, body: { error: 'no_se_pudo_retirar_la_anterior', detalle: String(ret.error.message ?? ret.error) } }
  }
  const ingresoId = nuevoId()
  const wi = await db.from('cerebro_ingresos').insert({ id: ingresoId, client_id: clientId, origen: 'plataforma', fuente_ref: atributo, es_completa: false, huella: `${ahora.toISOString().split('T')[0]}:derivado:${videoId}:${tipo}`, material: null, estado: 'fichado', workflow_id: workflowId, workflow_execution_id: ejecucionId })
  if (wi.error) return { status: 502, body: { error: 'no_se_pudo_guardar_el_ingreso', detalle: String(wi.error.message ?? wi.error) } }
  const fichaId = nuevoId()
  const wf = await db.from('cerebro_fichas').insert({
    id: fichaId, client_id: clientId, ingreso_id: ingresoId, ref: atributo, clase: CLASE_DE_DERIVADO, atributo,
    titulo: `${tipo === 'transcripcion' ? 'Transcripción con tiempos' : 'Descripción de lo que se ve'} · clip ${String(video.post_id ?? videoId)}`,
    que_es: `derivado de un clip del dueño (${tipo}) · registro hijo: el original queda intacto`,
    contenido: texto,
    origen: 'plataforma', propiedad: 'propia', fecha_fuente: ahora.toISOString(), reconfirmado_en: ahora.toISOString(), plazo: null, vigente_hasta: null,
    version_de: anterior ? String(anterior.id) : null, huella: `derivado:${huella}:${tipo}`, juzgado_por: 'regla', observado_en: ahora.toISOString(), sede: null,
    decision: anterior ? 'reemplaza' : 'suma', razon_de_decision: anterior ? 'versión nueva del derivado: la anterior queda retirada y encadenada' : 'primer derivado de este clip y tipo',
    alcance: 'cliente', descartada: false, retirada_en: null, motivo_retirada: null,
    provenance_tag: { type: 'evidence', source: 'alimentar_derivado_de_clip', trust_level: 'trusted', canal: 'derivado_de_clip', datos: { video_id: videoId, tipo_derivado: tipo, huella_del_original: huella, sacado_por: { oficina, agente } } },
  })
  if (wf.error) return { status: 502, body: { error: 'no_se_pudo_guardar_la_ficha', detalle: String(wf.error.message ?? wf.error) } }
  return { status: 200, body: { ok: true, dry_run: false, guardada: true, ficha_id: fichaId, atributo, reemplazo: anterior ? String(anterior.id) : null } }
}
