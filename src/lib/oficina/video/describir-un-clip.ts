/**
 * «ESTUDIO · DESCRIBIR CLIPS» · el arnés de UN clip · Sprint 4 (CC2 · Lenovo 16-dic 05:52Z punto 2: describir FUERA del encargo, un turno por clip).
 * El flujo n8n (apagado hasta el «¿le doy?» de Emilio) corre, por cada clip, dos pasos de código alrededor de UN turno del agente de la mirada:
 *   1. `prepararDescripcion` → si el clip ya tiene su descripción vigente (misma huella) se SALTA (no se paga dos veces); si no, mide el clip
 *      (ffmpeg, US$ 0), sube los cuadros y devuelve el pedido al agente + el contexto que el flujo guarda entre los pasos.
 *   2. `recibirDescripcion` → lee la respuesta y verifica lo EXACTO. Si no pasa, el pedido vuelve UNA vez al agente con el motivo;
 *      si tampoco pasa la segunda, el clip queda SIN DESCRIBIR (nada se arregla por código, nada se inventa).
 *      Si pasa, arma `descripcion.v1` y la entrega por la puerta de lo derivado (en seco: arma el cuerpo y no escribe nada).
 * Juzga el agente; el código solo mide, verifica lo exacto y entrega. Sin red, sin base y sin ffmpeg aquí: todo eso se inyecta. Nunca lanza.
 */
import type { PuertoDeDerivados } from '../puertos'
import { limpiarSalida } from '../salida'
import type { ClipMedido, CuadroDelClipSacado } from './cuadros-del-clip'
import {
  AGENTE_QUE_DESCRIBE_EL_CLIP, armarDescripcion, cuerpoDelDerivado, errorDeLaVerificacion, leerDescripcion, repartirParejo,
  tareaDeLaDescripcion, verificarDescripcion, type CuadroDelClip, type DescripcionV1,
} from './descripcion-de-clip'
import { leerGuardada } from './descripciones-del-material'
import { MAX_IMAGENES } from '../../imagenes-del-pedido'

/** el nombre del flujo n8n (un turno por clip) */
export const FLUJO_DESCRIBIR_CLIPS = 'Estudio · describir clips'
/** vueltas del agente por clip: la primera y UNA corrección */
export const INTENTOS_POR_CLIP = 2

const HUELLA = /^[0-9a-f]{64}$/i

export interface ClipParaDescribir { client_id: string; video_id: string; nombre: string; ruta: string }

export type Fallo = { ok: false; error: string }
export interface PuertosDeDescribir {
  /** ffmpeg: duración, audio, cambios de escena y cuadros (`medirElClip`) */
  medir(ruta: string): Promise<ClipMedido>
  /** sha256 del archivo original (`huellaDelArchivo`) */
  huella(ruta: string): Promise<string>
  /** sube los cuadros donde el agente los pueda leer y devuelve sus URL, en el mismo orden */
  subirCuadros(p: { client_id: string; video_id: string; cuadros: CuadroDelClipSacado[] }): Promise<{ ok: true; urls: string[] } | Fallo>
  /** lo ya descrito (para no pagar dos veces) · sin él, se describe igual */
  derivados?: PuertoDeDerivados
  /** la puerta de lo derivado (`POST /api/brain/alimentar/derivado-de-clip`, Fase B) · sin ella, la descripción no se entrega */
  entregar?(cuerpo: Record<string, unknown>): Promise<{ ok: true; repetido: boolean } | Fallo>
}

/** lo que el flujo guarda entre el paso 1, el turno del agente y el paso 2 */
export interface ContextoDeLaDescripcion {
  client_id: string; video_id: string; nombre: string; huella_del_original: string
  duracion_s: number; tiene_audio: boolean; cortes: number[]; cuadros: CuadroDelClip[]; recortados: number; intento: number
}
export interface PedidoAlAgente { agent: string; client_id: string; task: string; images: string[]; step_name: string }

/** Nombre del paso para el corredor: uno PROPIO por video, por contenido (huella) y por vuelta. El corredor guarda y reusa
 *  la respuesta por (workflow_id, client_id, step_name); con el nombre del agente como paso, dos clips del mismo cliente en la
 *  misma ejecución se pisaban y el 2.º recibía la descripción del 1.º (prueba real del 16-dic: el 2.º clip llegó con el texto
 *  del 1.º, US$ 0 y 0,5 s). Así, un reintento del MISMO clip y la MISMA vuelta sí puede reusar lo ya pagado. */
export const pasoDeLaDescripcion = (ctx: Pick<ContextoDeLaDescripcion, 'video_id' | 'huella_del_original' | 'intento'>): string =>
  `describir_clip:${ctx.video_id}:${ctx.huella_del_original.toLowerCase().slice(0, 16)}:v${ctx.intento}`

export type Preparado =
  | { estado: 'ya_descrito'; video_id: string }
  | { estado: 'no_se_pudo'; video_id: string; causa: string }
  | { estado: 'pedir'; video_id: string; pedido: PedidoAlAgente; contexto: ContextoDeLaDescripcion }

export type Recibido =
  | { estado: 'vuelve'; video_id: string; pedido: PedidoAlAgente; contexto: ContextoDeLaDescripcion; motivos: string[] }
  | { estado: 'sin_describir'; video_id: string; motivos: string[] }
  | { estado: 'en_seco' | 'entregado' | 'repetido'; video_id: string; descripcion: DescripcionV1; cuerpo: Record<string, unknown> }
  | { estado: 'no_se_entrego'; video_id: string; descripcion: DescripcionV1; cuerpo: Record<string, unknown>; causa: string }

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e))
/** llama a un puerto sin dejar escapar nada: ni un rechazo ni un error lanzado de forma síncrona (CC6 · #1365) */
const seguro = <T>(fn: () => Promise<T>): Promise<T | Fallo> => Promise.resolve().then(fn).catch((e: unknown) => ({ ok: false as const, error: mensaje(e) }))
const pedidoDe = (ctx: ContextoDeLaDescripcion, errorDeFormato?: string): PedidoAlAgente => {
  const { task, images } = tareaDeLaDescripcion({ nombre: ctx.nombre, duracion_s: ctx.duracion_s, tiene_audio: ctx.tiene_audio, cuadros: ctx.cuadros, cortes: ctx.cortes, errorDeFormato })
  return { agent: AGENTE_QUE_DESCRIBE_EL_CLIP, client_id: ctx.client_id, task, images, step_name: pasoDeLaDescripcion(ctx) }
}

/** PASO 1 · mide el clip y arma el pedido (o lo salta si ya está descrito en esta versión). US$ 0 */
export async function prepararDescripcion(P: PuertosDeDescribir, clip: ClipParaDescribir): Promise<Preparado> {
  const { client_id, video_id, nombre, ruta } = clip
  const no = (causa: string): Preparado => ({ estado: 'no_se_pudo', video_id, causa })
  if (!client_id || !video_id || !ruta) return no('faltan client_id, video_id o la ruta del clip')
  let huella: string
  try { huella = (await P.huella(ruta)).toLowerCase() } catch (e) { return no(`no se pudo leer el clip para su huella: ${mensaje(e)}`) }
  if (!HUELLA.test(huella)) return no('la huella del clip no es un sha256')

  if (P.derivados) {
    const derivados = P.derivados
    const r = await seguro(() => derivados.leer({ client_id, video_ids: [video_id], tipo: 'descripcion' }))
    // si el lector falla se describe igual: la puerta contesta «repetido» y no se guarda dos veces
    if (r.ok && r.derivados.some((g) => g.video_id === video_id && leerGuardada(g.texto)?.video_id === video_id && leerGuardada(g.texto)?.huella_del_original.toLowerCase() === huella)) {
      return { estado: 'ya_descrito', video_id }
    }
  }

  let m: ClipMedido
  try { m = await P.medir(ruta) } catch (e) { return no(`ffmpeg no pudo medir el clip: ${mensaje(e)}`) }
  if (m.causa) return no(m.causa)
  if (!(m.duracion_s && m.duracion_s > 0)) return no('el clip no tiene duración medible')
  const sacados = repartirParejo([...m.cuadros].sort((a, b) => a.segundo - b.segundo), MAX_IMAGENES)
  if (!sacados.length) return no('no se pudo sacar ningún cuadro del clip')

  const subida = await seguro(() => P.subirCuadros({ client_id, video_id, cuadros: sacados }))
  if (!subida.ok) return no(`no se pudieron subir los cuadros: ${subida.error}`)
  if (subida.urls.length !== sacados.length) return no(`se subieron ${subida.urls.length} de ${sacados.length} cuadros`)

  const contexto: ContextoDeLaDescripcion = {
    client_id, video_id, nombre: nombre || video_id, huella_del_original: huella,
    duracion_s: m.duracion_s, tiene_audio: m.tiene_audio, cortes: m.cortes,
    cuadros: sacados.map((c, i) => ({ segundo: c.segundo, url: subida.urls[i] })),
    recortados: Math.max(0, m.momentos - sacados.length), intento: 1,
  }
  return { estado: 'pedir', video_id, pedido: pedidoDe(contexto), contexto }
}

/** PASO 2 · lee y verifica la respuesta del agente; vuelve UNA vez con el motivo, o entrega. Con `dry_run` no escribe nada */
export async function recibirDescripcion(
  P: Pick<PuertosDeDescribir, 'entregar'>, ctx: ContextoDeLaDescripcion, respuesta: unknown,
  o: { dry_run: boolean; workflow_id?: string; workflow_execution_id?: string },
): Promise<Recibido> {
  const { video_id } = ctx
  let crudo: Record<string, unknown> | null = null
  let motivos: string[]
  const limpia = limpiarSalida(typeof respuesta === 'string' ? respuesta : '')
  if (!limpia.ok) motivos = [`la respuesta no trae el JSON pedido (${limpia.error})`]
  else {
    try {
      const v: unknown = JSON.parse(limpia.json)
      if (v && typeof v === 'object' && !Array.isArray(v)) crudo = v as Record<string, unknown>
    } catch { /* abajo */ }
    motivos = crudo ? [] : ['la respuesta no es un objeto JSON válido']
  }
  const leida = crudo ? leerDescripcion(crudo) : null
  if (crudo && leida) motivos = verificarDescripcion(crudo, leida, ctx.duracion_s)

  if (motivos.length || !leida) {
    if (ctx.intento < INTENTOS_POR_CLIP) {
      const contexto = { ...ctx, intento: ctx.intento + 1 }
      return { estado: 'vuelve', video_id, pedido: pedidoDe(contexto, errorDeLaVerificacion(motivos)), contexto, motivos }
    }
    return { estado: 'sin_describir', video_id, motivos }
  }

  const descripcion = armarDescripcion({
    video_id, huella_del_original: ctx.huella_del_original, duracion_s: ctx.duracion_s, tiene_audio: ctx.tiene_audio,
    cuadros_vistos: ctx.cuadros.map((c) => c.segundo), leida, recortados: ctx.recortados,
  })
  const cuerpo = cuerpoDelDerivado({ client_id: ctx.client_id, descripcion, dry_run: o.dry_run, workflow_id: o.workflow_id, workflow_execution_id: o.workflow_execution_id })
  if (o.dry_run) return { estado: 'en_seco', video_id, descripcion, cuerpo }
  // lo real se firma con el flujo que lo corrió (manual: ninguna corrida sin workflow_id ni workflow_execution_id)
  if (!o.workflow_id || !o.workflow_execution_id) return { estado: 'no_se_entrego', video_id, descripcion, cuerpo, causa: 'una entrega real necesita workflow_id y workflow_execution_id' }
  if (!P.entregar) return { estado: 'no_se_entrego', video_id, descripcion, cuerpo, causa: 'la puerta de lo derivado no está conectada en este entorno' }
  const entregar = P.entregar
  const r = await seguro(() => entregar(cuerpo))
  if (!r.ok) return { estado: 'no_se_entrego', video_id, descripcion, cuerpo, causa: r.error }
  return { estado: r.repetido ? 'repetido' : 'entregado', video_id, descripcion, cuerpo }
}
