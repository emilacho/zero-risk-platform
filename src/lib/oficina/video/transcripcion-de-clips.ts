/**
 * 13-dic · Sprint 4 · «Editor de material grabado» (CC3) · LA TRANSCRIPCIÓN CON TIEMPOS de cada clip del dueño.
 * El oído de E2 (whisper.cpp large-v3-turbo + detector silero, en el servicio de render · US$ 0) escucha el clip;
 * aquí se arma `transcripcion.v1`, el contrato acordado con CC1 (el montajista) en
 * raw/tasks/2026-12-13-PLAN-CC1-sprint4-el-montajista.md:
 *   · `palabras`: cada palabra con su tiempo (para no partir una palabra al cortar);
 *   · `transcripcion`: las mismas palabras agrupadas POR FRASE (corta en pausa ≥ 0,6 s, en «.», «?», «!», «…», y nunca pasa de 12 s);
 *   · `texto_oido`: la 2.ª escucha sin detector, la referencia de QUÉ se dijo (las palabras con tiempo pueden perder alguna);
 *   · `duracion_s` y `tiene_audio`: medidos por ffprobe, NO por el oído.
 * Un clip sin voz NO es un error: listas vacías, `inicio_de_voz: null` y un aviso.
 * Todo es puro: el código solo ordena y redondea lo que oyó el oído; nunca inventa ni corrige palabras.
 * Sale por `POST /api/brain/alimentar/derivado-de-clip` (tipo `transcripcion`, el JSON entero en `texto`, con la huella del original).
 */
import { leerPalabras, type PalabraConTiempo } from './subtitulos'

export const VERSION_DE_LA_TRANSCRIPCION = 'transcripcion.v1'
export const MOTOR_DE_LA_TRANSCRIPCION = 'whisper.cpp large-v3-turbo + silero'
/** una pausa de este largo o más entre dos palabras cierra la frase */
export const PAUSA_QUE_CIERRA_FRASE_S = 0.6
/** una frase nunca pasa de este largo: si sigue, se cierra en la palabra que lo cruzaría */
export const FRASE_MAX_S = 12
const FIN_DE_FRASE = /[.!?…]["'»)\]]*$/
const SHA256 = /^[0-9a-f]{64}$/i
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface TramoConTexto { desde: number; hasta: number; texto: string }
export interface TranscripcionV1 {
  version: typeof VERSION_DE_LA_TRANSCRIPCION
  video_id: string
  huella_del_original: string
  idioma: string
  motor: string
  duracion_s: number
  tiene_audio: boolean
  inicio_de_voz: number | null
  transcripcion: TramoConTexto[]
  palabras: TramoConTexto[]
  texto_oido: string | null
  avisos: string[]
}

/** segundos con 2 decimales */
const r2 = (n: number): number => Math.round(n * 100) / 100

/** agrupa las palabras (ya ordenadas) en frases: pausa ≥ 0,6 s, fin de frase, o tope de 12 s */
export function frasesDePalabras(palabras: PalabraConTiempo[]): TramoConTexto[] {
  const frases: TramoConTexto[] = []
  let actual: PalabraConTiempo[] = []
  const cerrar = () => {
    if (!actual.length) return
    frases.push({ desde: r2(actual[0].desde), hasta: r2(actual[actual.length - 1].hasta), texto: actual.map((p) => p.texto).join(' ') })
    actual = []
  }
  for (const p of palabras) {
    const previa = actual[actual.length - 1]
    if (previa) {
      const pausa = Math.round((p.desde - previa.hasta) * 1000) >= Math.round(PAUSA_QUE_CIERRA_FRASE_S * 1000)
      const muyLarga = p.hasta - actual[0].desde > FRASE_MAX_S
      if (FIN_DE_FRASE.test(previa.texto) || pausa || muyLarga) cerrar()
    }
    actual.push(p)
  }
  cerrar()
  return frases
}

/** lo que devolvió el oído (la forma de `ResultadoDelAnalisis`, solo lo que se usa) */
export interface LoQueOyo { palabras: unknown[] | null; inicio_de_voz: number | null; texto_oido?: string | null; avisos?: string[] }
/** lo que se midió del archivo con ffprobe, más quién es el clip */
export interface DatosDelClip { video_id: string; huella_del_original: string; idioma: string; duracion_s: number; tiene_audio: boolean }

/**
 * 16-dic (CC3 · GO de Lenovo) · la COBERTURA: palabras con tiempo / palabras del texto oído. Por debajo de 0,8 va un aviso: lo que se oyó sin tiempo
 * no se puede cortar (con dos voces, la del parlante del teléfono quedó fuera hasta un 64 %: raw/evidencia/2026-12-16-s4-cinco-tomas/).
 * Con muy pocas palabras oídas no se mide (una diferencia de 1–2 palabras no dice nada).
 */
export const COBERTURA_MINIMA = 0.8
export const PALABRAS_OIDAS_PARA_MEDIR_COBERTURA = 10
const contarPalabras = (t: string): number => t.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length

/** arma `transcripcion.v1` · `ok: false` solo si los datos del clip están mal (eso es un error del llamador, no del clip) */
export function armarTranscripcion(clip: DatosDelClip, oido: LoQueOyo | null): { ok: true; transcripcion: TranscripcionV1 } | { ok: false; errores: string[] } {
  const errores: string[] = []
  if (!UUID.test(clip.video_id)) errores.push('video_id debe ser un uuid')
  if (!SHA256.test(clip.huella_del_original)) errores.push('huella_del_original debe ser el sha256 del original')
  if (!/^[a-z]{2}$/.test(clip.idioma)) errores.push('idioma: dos letras')
  if (!(Number.isFinite(clip.duracion_s) && clip.duracion_s > 0)) errores.push('duracion_s debe ser un número mayor que 0 (lo mide ffprobe)')
  if (typeof clip.tiene_audio !== 'boolean') errores.push('tiene_audio: true o false (lo mide ffprobe)')
  if (errores.length) return { ok: false, errores }

  const avisos = [...(oido?.avisos ?? [])]
  const base = { version: VERSION_DE_LA_TRANSCRIPCION, video_id: clip.video_id, huella_del_original: clip.huella_del_original.toLowerCase(), idioma: clip.idioma, motor: MOTOR_DE_LA_TRANSCRIPCION, duracion_s: r2(clip.duracion_s), tiene_audio: clip.tiene_audio } as const
  const sinVoz = (motivo: string): TranscripcionV1 => ({ ...base, inicio_de_voz: null, transcripcion: [], palabras: [], texto_oido: oido?.texto_oido?.trim() || null, avisos: [...avisos, motivo] })

  if (!clip.tiene_audio) return { ok: true, transcripcion: sinVoz('el clip no tiene pista de audio: sin voz que transcribir') }
  if (!oido) return { ok: true, transcripcion: sinVoz('el oído no devolvió resultado: sin voz que transcribir') }
  const lectura = leerPalabras(oido.palabras, { segundos: clip.duracion_s })
  if (!lectura.ok) return { ok: true, transcripcion: sinVoz(`sin voz: ${lectura.motivo}`) }

  const palabras = lectura.palabras.map((p) => ({ desde: r2(p.desde), hasta: r2(p.hasta), texto: p.texto }))
  if (lectura.descartadas) avisos.push(`${lectura.descartadas} palabra(s) del oído sin tiempo válido o fuera del clip: no entran`)
  const inicio = oido.inicio_de_voz != null && Number.isFinite(oido.inicio_de_voz) ? r2(oido.inicio_de_voz) : palabras[0].desde
  const oidas = contarPalabras(oido.texto_oido ?? '')
  if (oidas >= PALABRAS_OIDAS_PARA_MEDIR_COBERTURA && palabras.length / oidas < COBERTURA_MINIMA) {
    avisos.push(`cobertura baja: ${palabras.length} de ${oidas} palabras oídas tienen tiempo (${Math.round((palabras.length / oidas) * 100)} %); lo que se oyó sin tiempo no se puede cortar`)
  }
  return { ok: true, transcripcion: { ...base, inicio_de_voz: inicio, transcripcion: frasesDePalabras(lectura.palabras), palabras, texto_oido: oido.texto_oido?.trim() || null, avisos } }
}

/** el cuerpo de `POST /api/brain/alimentar/derivado-de-clip` · el JSON va ENTERO en `texto` */
export function cuerpoDelDerivado(t: TranscripcionV1, o: { client_id: string; dry_run: boolean; workflow_id?: string; workflow_execution_id?: string }): Record<string, unknown> {
  return {
    client_id: o.client_id,
    video_id: t.video_id,
    tipo_derivado: 'transcripcion',
    texto: JSON.stringify(t),
    huella_del_original: t.huella_del_original,
    sacado_por: { oficina: 'estudio', agente: 'oido-e2' },
    dry_run: o.dry_run,
    ...(o.workflow_id ? { workflow_id: o.workflow_id } : {}),
    ...(o.workflow_execution_id ? { workflow_execution_id: o.workflow_execution_id } : {}),
  }
}

/** 13-dic · cuánto se espera, como mucho, a que el oído termine un clip (el servicio corta a los 8 min por su cuenta) */
export const ESPERA_MAX_DEL_OIDO_MS = 9 * 60 * 1000
export const PAUSA_ENTRE_CONSULTAS_MS = 5000
/** el oído del servicio de render (el mismo puerto de la composición de video): pedir y consultar */
export interface OidoDelServicio {
  analizar(p: { voz: { nombre: string; url: string } | null; musica: null; idioma: string; vocabulario?: string[]; umbral_vad?: number }): Promise<{ ok: true; id: string } | { ok: false; error: string; reintentar: boolean }>
  analisis(id: string): Promise<{ ok: true; estado: 'en_fila' | 'rindiendo' | 'listo' | 'fallido'; error: string | null; resultado: LoQueOyo | null } | { ok: false; error: string; reintentar: boolean }>
}
/** el clip a transcribir: lo que `leer_material` ya sabe de él (url del almacén, duración y audio medidos, huella) */
export interface ClipParaTranscribir extends DatosDelClip { nombre: string; url: string }

/**
 * transcribe UN clip con el oído (US$ 0): pide, consulta hasta que termina y arma `transcripcion.v1`.
 * Un clip sin audio no se manda al oído. Nunca lanza: lo que falla vuelve como `ok: false` con el motivo (sin inventar una transcripción).
 */
export async function transcribirClip(S: OidoDelServicio, c: ClipParaTranscribir, o: { vocabulario?: string[]; umbralVad?: number; esperar?: (ms: number) => Promise<void>; ahora?: () => number; maxEsperaMs?: number } = {}): Promise<{ ok: true; transcripcion: TranscripcionV1 } | { ok: false; error: string }> {
  const esperar = o.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const ahora = o.ahora ?? Date.now
  if (!c.tiene_audio) {
    const r = armarTranscripcion(c, null)
    return r.ok ? r : { ok: false, error: r.errores.join('; ') }
  }
  const previo = armarTranscripcion(c, null) // valida los datos del clip ANTES de gastar tiempo del oído
  if (!previo.ok) return { ok: false, error: previo.errores.join('; ') }
  try {
    const pedido = await S.analizar({ voz: { nombre: c.nombre, url: c.url }, musica: null, idioma: c.idioma, ...(o.vocabulario?.length ? { vocabulario: o.vocabulario } : {}), ...(o.umbralVad !== undefined ? { umbral_vad: o.umbralVad } : {}) })
    if (!pedido.ok) return { ok: false, error: `el oído no tomó el clip: ${pedido.error}` }
    const hasta = ahora() + (o.maxEsperaMs ?? ESPERA_MAX_DEL_OIDO_MS)
    for (;;) {
      const e = await S.analisis(pedido.id)
      if (e.ok && e.estado === 'listo') {
        const r = armarTranscripcion(c, e.resultado)
        return r.ok ? r : { ok: false, error: r.errores.join('; ') }
      }
      if (e.ok && e.estado === 'fallido') return { ok: false, error: `el oído falló: ${e.error ?? 'sin detalle'}` }
      if (!e.ok && !e.reintentar) return { ok: false, error: `no se pudo consultar al oído: ${e.error}` }
      if (ahora() >= hasta) return { ok: false, error: 'el oído no terminó a tiempo' }
      await esperar(PAUSA_ENTRE_CONSULTAS_MS)
    }
  } catch (err) {
    return { ok: false, error: `el oído no respondió: ${err instanceof Error ? err.message : String(err)}` }
  }
}
