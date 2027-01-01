/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · el paso `locucion`: la voz en off de la pieza, con la voz APROBADA del cliente, una vez por plano. US$ 0 por audio.
 *
 * Lee la «Locución» de cada plano del guion vigente (la propuesta aprobada, si hubo), pide cada tramo al servicio de voz con el perfil del cliente
 * (`oficina_perfiles_de_voz`, fuera del cerebro) y guarda los audios en el almacén de la oficina.
 *  · NUNCA frena la pieza: si algo falta (perfil, servicio, un tramo), la pieza sigue SIN locución y queda una ficha de sugerencia que lo dice.
 *  · Todo o nada: si un tramo falla, no hay locución (una voz que se corta en un plano se oye peor que ninguna).
 *  · Sin perfil aprobado NO se elige una voz por el cliente: la voz es de la marca y la aprueba alguien con nombre.
 *  · 01-dic · la voz que el dueño elige al aprobar la propuesta (fila «Voz» de «Opciones de la pieza») manda para ESA pieza; «Sin voz» la apaga sin ficha.
 *  · Si un tramo dura más que su plano, se avisa; no se recortan palabras ni se acelera la voz.
 *  · En seco no se llama al servicio.
 *  · 01-dic · voz a pedido (DALE de Emilio 11:11Z y 12:16Z): el motor del perfil elige el servicio — Kokoro y Chatterbox (`voz-fija`) son
 *    nuestros (US$ 0 por audio); OpenAI es de pago POR USO y su costo entra en el `costo_usd` del paso (también si después falla, porque ya se gastó).
 *    La voz fija tarda minutos: se le piden todos los tramos de una vez y se recogen dentro de `PRESUPUESTO_DE_LA_LOCUCION_MS`.
 *  · 22-dic · S4-16 (b) · la expresión y el idioma del perfil llegan al motor que los admite; lo que no admite sale igual y queda en `avisos`
 *    con el nombre del control. Sin esos campos, la locución de hoy, idéntica.
 * Todavía no está en ninguna plantilla: la mezcla en la unión llega en otra entrega, y sin ella estos audios no suenan en la pieza.
 */
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { Ficha } from '../tipos'
import type { Plano } from './guion'
import { aprobacionDe } from './aprobacion'
import { costoDeLaLocucion, costoPorCaracteres, vozDeLaBiblioteca } from '../../voz/biblioteca'
import { controlesParaElMotor, type ControlesAplicados, type ExpresionDeLaVoz } from '../../voz/controles'

export const FUNCION_LOCUCION = 'locucion'
export const ARTEFACTO_LOCUCION = 'locucion'
/** lo que una voz puede pasarse de su plano sin aviso (una respiración) */
export const HOLGURA_DEL_TRAMO_S = 0.3
/** 01-dic · voz a pedido · cuánto del turno (800 s) se puede ir en recoger la voz: lo que no alcance, se recoge al volver a armar la pieza */
export const PRESUPUESTO_DE_LA_LOCUCION_MS = 690_000
/**
 * 01-dic · 🟡 (a) de CC6 a #1335 · cuántos caracteres por segundo se cuentan al ESTIMAR una voz de pago antes de pedirla. Se cuenta lento a propósito
 * (una locución normal en español va por 14–16): estimar de más frena antes; estimar de menos dejaría pasar un gasto por encima del tope.
 */
export const CARACTERES_POR_SEGUNDO_AL_ESTIMAR = 12
/** lo que costaría, como mucho, leer esos textos con una voz de pago (0 si la voz es gratis o no está en la biblioteca) */
export function costoEstimadoDeLaLocucion(voz: string, textos: string[]): number {
  const v = vozDeLaBiblioteca(voz)
  if (!v) return 0
  // 01-ene · fila 14 + 10 · una voz que cobra por carácter (fal) se estima EXACTA: lo que costará es lo que dice el texto, sin adivinar la velocidad de lectura
  if ((v.costo_por_mil_caracteres_usd ?? 0) > 0) return costoPorCaracteres(v, textos.join(''))
  if (v.costo_por_minuto_usd <= 0) return 0
  const segundos = textos.reduce((s, t) => s + t.length, 0) / CARACTERES_POR_SEGUNDO_AL_ESTIMAR
  return costoDeLaLocucion(v, segundos)
}

/** la voz aprobada del cliente (una fila activa de `oficina_perfiles_de_voz`) */
export interface PerfilDeVoz { motor: import('../../voz/biblioteca').MotorDeVoz; voz: string; velocidad: number; aprobado_por: string; aprobado_en: string; /** 22-dic · S4-16 (b) · sin él, la de hoy */ expresion?: ExpresionDeLaVoz; /** 22-dic · S4-16 (b) · sin él, español */ idioma?: string; /** 22-dic · S4-16 (b) · Lenovo 18:55Z · × la velocidad de hoy; sin él, la de siempre */ ritmo?: number }
export interface TramoDeLocucion { plano: number; desde: number; hasta: number; texto: string }
export interface TramoGrabado extends TramoDeLocucion { url: string; duracion_s: number; cabe: boolean }
export interface Locucion {
  hay_locucion: boolean
  tramos: TramoGrabado[]
  voz?: Pick<PerfilDeVoz, 'motor' | 'voz' | 'velocidad' | 'aprobado_por'> & { /** 22-dic · S4-16 (b) · lo que de verdad llegó al motor (solo si cambia algo) */ controles?: ControlesAplicados }
  /** por qué no hay locución (vacío si la hay) */
  causa?: string
  avisos: string[]
  simulado?: boolean
}

/** los planos que llevan voz, en orden (sin locución = el plano no lleva voz) */
export function tramosDeLocucion(planos: Array<Pick<Plano, 'n' | 'desde' | 'hasta' | 'locucion'>>): TramoDeLocucion[] {
  return planos.filter((p) => typeof p.locucion === 'string' && p.locucion.trim()).map((p) => ({ plano: p.n, desde: p.desde, hasta: p.hasta, texto: (p.locucion as string).trim() }))
}

/** ¿cabe la voz en su plano? (con la holgura de una respiración) */
export const cabeEnSuPlano = (t: Pick<TramoDeLocucion, 'desde' | 'hasta'>, duracion_s: number): boolean => duracion_s <= t.hasta - t.desde + HOLGURA_DEL_TRAMO_S

const nombreDelTramo = (plano: number) => `locucion-plano-${plano}.wav`

type Salida = { res: { costo_usd: number; artefacto: Record<string, unknown>; fichas?: Ficha[]; reemplazar_fichas?: { origen: 'chequeo'; donde: string } } }

export async function pasoDeLocucion(P: Puertos, enc: Encargo, reloj: () => number = Date.now, tope_usd = 0): Promise<Salida> {
  const e = enc.estado_del_motor
  const g = datos(e, 'guion') as unknown as { planos?: Plano[] } | undefined
  const tramos = tramosDeLocucion(Array.isArray(g?.planos) ? g.planos : [])
  const fin = (l: Locucion, fichas: Ficha[] = [], costo_usd = 0): Salida => ({ res: { costo_usd: Math.round(costo_usd * 1e6) / 1e6, artefacto: l as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: 'locucion' }, ...(fichas.length ? { fichas } : {}) } })
  // la ficha dice que la pieza sale sin la voz que pidió la hoja; no frena (sugerencia)
  const sinVoz = (causa: string, costo_usd = 0): Salida => fin({ hay_locucion: false, tramos: [], causa, avisos: [] }, [fichaNueva(`locucion-sin-voz-${e.pasos_ejecutados}`, 'chequeo', 'locucion', 'sugerencia', `la pieza sale sin locución: ${causa}`, 'la locución de la hoja de planos', 'revisar la voz del cliente y el servicio de voz')], costo_usd)
  if (!tramos.length) return fin({ hay_locucion: false, tramos: [], causa: 'ningún plano trae locución', avisos: [] })
  if (enc.dry_run) return fin({ hay_locucion: false, tramos: [], causa: 'en seco no se graba la voz', avisos: [], simulado: true })
  const v = await vozDeLaPieza(P, enc)
  if ('apagada' in v) return fin({ hay_locucion: false, tramos: [], causa: v.apagada, avisos: [] })
  if ('sin' in v) return sinVoz(v.sin)
  const perfil = v.perfil
  // 21-dic · M5 parte 2 (P3 de Lenovo) · si la voz ya se grabó ANTES de las propuestas (`locucion_propuestas`) con esta misma voz y estos mismos textos,
  // se reusa (US$ 0 y sin esperar al servicio); si el dueño cambió la voz al aprobar, se graba de nuevo aquí, antes de filmar
  const reusada = locucionYaGrabada(e, perfil, tramos)
  const r = reusada ? { ok: true as const, listos: reusada, costo: 0 } : await grabarTramos(P, enc, `oficina/${enc.client_id}/${enc.id}/locucion-${e.pasos_ejecutados}`, perfil, tramos, reloj() + PRESUPUESTO_DE_LA_LOCUCION_MS, reloj, tope_usd)
  if (!r.ok) return sinVoz(r.causa, r.costo)
  const listos = r.listos
  const avisos = listos.filter((x) => !x.cabe).map((x) => `plano ${x.plano}: la voz dura ${x.duracion_s.toFixed(1)} s y el plano ${(x.hasta - x.desde).toFixed(1)} s`)
  const fichas = avisos.length ? [fichaNueva(`locucion-larga-${e.pasos_ejecutados}`, 'chequeo', 'locucion', 'sugerencia', `la voz no cabe en su plano: ${avisos.join('; ')}`, 'la duración de cada plano', 'acortar la locución de esos planos o alargarlos')] : []
  const cv = controlesDeLaVoz(perfil)
  return fin({ hay_locucion: true, tramos: listos, voz: { motor: perfil.motor, voz: perfil.voz, velocidad: perfil.velocidad, aprobado_por: perfil.aprobado_por, ...cv.conControles }, avisos: [...avisos, ...cv.avisos] }, fichas, r.costo)
}

/**
 * 21-dic · M5 parte 2 (P3) · los tramos que `locucion_propuestas` ya grabó para la propuesta APROBADA, si sirven tal cual: la misma voz (motor, voz y velocidad)
 * y los mismos textos plano por plano. Vuelven con los tiempos del guion vigente y su `cabe`. Cualquier diferencia = null (se graba de nuevo).
 */
export function locucionYaGrabada(e: Encargo['estado_del_motor'], perfil: Pick<PerfilDeVoz, 'motor' | 'voz' | 'velocidad' | 'expresion' | 'idioma' | 'ritmo'>, tramos: TramoDeLocucion[]): TramoGrabado[] | null {
  const lp = datos(e, 'locucion_propuestas') as { hay_locucion?: unknown; voz?: Partial<PerfilDeVoz>; propuestas?: Array<{ id?: unknown; tramos?: TramoGrabado[] }> } | undefined
  const id = aprobacionDe(e)?.propuesta_id
  if (!lp || lp.hay_locucion !== true || !id || !lp.voz) return null
  if (lp.voz.motor !== perfil.motor || lp.voz.voz !== perfil.voz || lp.voz.velocidad !== perfil.velocidad) return null
  // 22-dic · S4-16 (b) · con otros controles (expresión, idioma, ritmo) la voz grabada no es la misma: se graba de nuevo
  if (JSON.stringify((lp.voz as { controles?: unknown }).controles ?? null) !== JSON.stringify(controlesDeLaVoz(perfil).conControles.controles ?? null)) return null
  const previos = (Array.isArray(lp.propuestas) ? lp.propuestas : []).find((x) => x.id === id)?.tramos
  if (!Array.isArray(previos) || previos.length !== tramos.length) return null
  const out: TramoGrabado[] = []
  for (const t of tramos) {
    const x = previos.find((y) => y.plano === t.plano)
    if (!x || x.texto !== t.texto || typeof x.url !== 'string' || !x.url || !(Number(x.duracion_s) > 0)) return null
    out.push({ ...t, url: x.url, duracion_s: x.duracion_s, cabe: cabeEnSuPlano(t, x.duracion_s) })
  }
  return out
}

/**
 * 21-dic · M5 parte 2 (CC3) · LA VOZ DE LA PIEZA, sacada de `pasoDeLocucion` sin cambiar lo que decide: lo que el dueño eligió al aprobar ESTA pieza
 * manda; si no eligió, la voz aprobada del cliente. `apagada` = el dueño eligió «Sin voz» (sin ficha); `sin` = falta algo (con ficha).
 */
export async function vozDeLaPieza(P: Puertos, enc: Encargo): Promise<{ perfil: PerfilDeVoz } | { sin: string } | { apagada: string }> {
  const e = enc.estado_del_motor
  // 01-dic · voz a pedido (boceto aprobado 07:56Z) · lo que el dueño eligió al aprobar ESTA pieza manda sobre la voz del cliente
  const aprobacion = aprobacionDe(e)
  const elegida = aprobacion?.estado === 'aprobada' && aprobacion.voz !== undefined ? aprobacion.voz : undefined
  if (elegida === null) return { apagada: 'el dueño eligió «Sin voz» para esta pieza' }
  if (typeof elegida === 'string') {
    const v = vozDeLaBiblioteca(elegida)
    if (!v?.motor) return { sin: `la voz elegida «${elegida}» no está en la biblioteca o no tiene servicio` }
    return { perfil: { motor: v.motor, voz: v.id, velocidad: 1, aprobado_por: 'el dueño, al aprobar la propuesta', aprobado_en: '' } }
  }
  if (!P.perfilDeVoz) return { sin: 'la lectura de la voz del cliente no está conectada en este entorno' }
  const leido = await P.perfilDeVoz(enc.client_id)
  if (leido && 'error' in leido) return { sin: `no se pudo leer la voz del cliente: ${leido.error}` }
  if (!leido) return { sin: 'el cliente no tiene una voz aprobada' }
  return { perfil: leido }
}

/**
 * 22-dic · S4-16 (b) · los controles de la voz (expresión, idioma, ritmo) que admite su motor: `conControles` va al servicio y al artefacto;
 * `avisos` nombra cada control que el motor no admite. Sin controles = `{}` (lo de siempre). Lo usan los dos pasos que graban la voz.
 */
export function controlesDeLaVoz(perfil: Pick<PerfilDeVoz, 'motor' | 'expresion' | 'idioma' | 'ritmo'> & { voz?: string }): { conControles: { controles?: ControlesAplicados }; avisos: string[] } {
  // 01-ene · fila 14 + 10 · la voz va para fal: MiniMax y ElevenLabs admiten controles distintos
  const { aplicados, avisos } = controlesParaElMotor(perfil.motor, { expresion: perfil.expresion, idioma: perfil.idioma, ritmo: perfil.ritmo }, perfil.voz)
  return { conControles: aplicados.expresion || aplicados.idioma || aplicados.ritmo !== undefined ? { controles: aplicados } : {}, avisos }
}

/**
 * 21-dic · M5 parte 2 (CC3) · GRABAR los tramos con una voz y guardarlos (sacado de `pasoDeLocucion` sin cambiar lo que hace): todo o nada; una voz de pago
 * no se pide si lo estimado no cabe en el tope; lo ya gastado más el siguiente tramo tampoco; el tiempo se corta en `hasta_ms`.
 * `adelantar` = pedirle al servicio todos los textos de una vez (la voz fija tarda minutos); quien graba varias propuestas los adelanta juntos y pasa `false`.
 */
export async function grabarTramos(P: Puertos, enc: Pick<Encargo, 'client_id' | 'id'>, carpeta: string, perfil: PerfilDeVoz, tramos: TramoDeLocucion[], hasta_ms: number, reloj: () => number, tope_usd: number, adelantar = true): Promise<{ ok: true; listos: TramoGrabado[]; costo: number } | { ok: false; causa: string; costo: number }> {
  if (!P.hablar) return { ok: false, causa: 'el servicio de voz no está conectado en este entorno', costo: 0 }
  // 01-dic · 🟡 (a) de CC6 · una voz de pago no se pide si lo estimado no cabe en el tope del paso (tope 0 = el paso no puede gastar): sale sin locución y lo dice
  const estimado = costoEstimadoDeLaLocucion(perfil.voz, tramos.map((t) => t.texto))
  const tope = Number.isFinite(tope_usd) ? tope_usd : 0 // un tope que no es número no autoriza gasto
  if (estimado > 0 && estimado > tope) return { ok: false, causa: `la voz ${perfil.voz} es de pago: costaría hasta US$ ${estimado.toFixed(4)} y el tope del paso es US$ ${tope.toFixed(4)}`, costo: 0 }
  // 22-dic · S4-16 (b) · cada motor recibe solo lo que admite (`controlesDeLaVoz`); el resto queda como aviso en el paso que guarda la voz
  const { conControles } = controlesDeLaVoz(perfil)
  if (adelantar && P.adelantarVoz) {
    try { await P.adelantarVoz({ motor: perfil.motor, voz: perfil.voz, textos: tramos.map((t) => t.texto), ...conControles }) } catch { /* sin respuesta: cada tramo se pide igual al recogerlo */ }
  }
  const grabados: Array<TramoDeLocucion & { wav: Buffer; duracion_s: number }> = []
  let costo = 0
  for (const t of tramos) {
    const limite_ms = hasta_ms - reloj()
    // lo ya gastado más este tramo, estimado, tampoco pasa del tope (el estimado entero cabía, pero lo real puede salir más caro)
    if (costo > 0 && costo + costoEstimadoDeLaLocucion(perfil.voz, [t.texto]) > tope) return { ok: false, causa: `lo ya gastado en la voz de pago (US$ ${costo.toFixed(4)}) más el plano ${t.plano} pasaría del tope del paso`, costo }
    if (limite_ms <= 0) return { ok: false, causa: `se acabó el tiempo del turno antes del plano ${t.plano} (el servicio sigue trabajando: al volver a armar la pieza se recoge)`, costo }
    const r = await P.hablar({ texto: t.texto, voz: perfil.voz, velocidad: perfil.velocidad, motor: perfil.motor, limite_ms, ...conControles })
    costo += r.ok ? (r.costo_usd ?? 0) : 0
    if (!r.ok) return { ok: false, causa: `el plano ${t.plano} no se pudo grabar (${r.error})`, costo }
    grabados.push({ ...t, wav: r.wav, duracion_s: r.duracion_s })
  }
  const gu = await P.guardarArchivos(carpeta, grabados.map((x) => ({ nombre: nombreDelTramo(x.plano), bytes: x.wav, tipo: 'audio/wav' })))
  if (!gu.ok) return { ok: false, causa: `no se pudieron guardar los audios: ${gu.error}`, costo }
  const faltan = grabados.filter((x) => !gu.urls[nombreDelTramo(x.plano)]).map((x) => x.plano)
  if (faltan.length) return { ok: false, causa: `el almacén no devolvió la dirección del audio de ${faltan.length === 1 ? 'el plano' : 'los planos'} ${faltan.join(', ')}`, costo }
  return { ok: true, listos: grabados.map(({ wav: _wav, ...x }) => ({ ...x, url: gu.urls[nombreDelTramo(x.plano)], cabe: cabeEnSuPlano(x, x.duracion_s) })), costo }
}
