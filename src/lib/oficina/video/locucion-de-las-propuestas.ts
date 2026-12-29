/**
 * 21-dic · M5 parte 2 (CC3) · EL PASO `locucion_propuestas`: la voz se graba ANTES del borrador y de las propuestas, y fija el largo de cada plano.
 *
 * Decisión de Emilio (21:25Z): «una sola locución por pieza antes del animatic que fija el largo de cada plano».
 * Orden de Emilio (20:25Z): «guion → storyboard → voz y música → animatic; el animatic se ve DENTRO de las propuestas (una sola parada)».
 * Respuestas de Lenovo (22:05Z): P1 = A (cada frase aparte, con la misma voz y en el mismo paso; la mezcla las une en una sola pista, como el reel 16) ·
 * P2 = voz + 0,4 s hacia arriba, mínimo 4 s, sin recortar ni acelerar, aviso en Riesgos · P3 = la fila «Voz» se mantiene: si el dueño cambia la voz,
 * la locución se rehace antes de filmar a US$ 0 (lo hace el paso `locucion` después de aprobar) · P4 = se usa el perfil de voz que exista.
 *
 * Va DESPUÉS de `imagenes_clave` (el storyboard) y ANTES de `borrador_video` (lo primero que se paga): así el borrador, el animatic y el video final usan
 * el largo que fijó la voz. Graba la voz de CADA propuesta (el dueño elige entre ellas mirando su animatic), re-mide sus planos y deja las propuestas
 * re-medidas como versión nueva de `propuestas_video`.
 *  · Interruptor: `limites.video.locucion` (el mismo que hace que la hoja pida la «Locución» de cada plano). Apagado = pasa de largo sin tocar nada.
 *  · TODO O NADA entre propuestas: si la voz de una no se puede grabar, NINGUNA se re-mide (el dueño compararía largos con reglas distintas); queda una ficha.
 *  · US$ 0: el tope del paso es 0, así que una voz de pago no se pide (sale sin voz y lo dice).
 *  · En seco no se llama al servicio.
 * Diseño: zr-vault raw/evidencia/2026-12-21-cc3-m5-locucion/DISENO.md
 */
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { Ficha, Paso, Plantilla } from '../tipos'
import { propuestasDe } from './aprobacion'
import { controlesDeLaVoz, grabarTramos, PRESUPUESTO_DE_LA_LOCUCION_MS, tramosDeLocucion, vozDeLaPieza, type PerfilDeVoz, type TramoGrabado } from './locucion'
import { avisoDelLargo, avisosDelPlanoLargo, conLargosDeLaVoz, type LargoDelPlano } from './largos-de-la-voz'
import { locucionEncendida } from './mezcla'
import { parametrosDelVideo } from './propuestas'

export const FUNCION_LOCUCION_PROPUESTAS = 'locucion_propuestas'
export const ARTEFACTO_LOCUCION_PROPUESTAS = 'locucion_propuestas'
export const ARTEFACTO_PROPUESTAS_VIDEO = 'propuestas_video'

export interface LocucionDeUnaPropuesta { id: string; tramos: TramoGrabado[]; largos: LargoDelPlano[]; segundos: number }
export interface LocucionDeLasPropuestas {
  hay_locucion: boolean
  propuestas: LocucionDeUnaPropuesta[]
  voz?: Pick<PerfilDeVoz, 'motor' | 'voz' | 'velocidad' | 'aprobado_por'>
  /** por qué no hay (vacío si la hay) */
  causa?: string
  /** para Riesgos (sección 10): la pieza se pasa del largo pedido */
  avisos: string[]
  simulado?: boolean
}

type Salida = { res: { costo_usd: number; artefacto: Record<string, unknown>; fichas?: Ficha[]; reemplazar_fichas?: { origen: 'chequeo'; donde: string }; otros_artefactos?: Record<string, Record<string, unknown>> } }

const DONDE = 'locucion_propuestas'

export async function pasoDeLocucionDeLasPropuestas(P: Puertos, enc: Encargo, pl: Pick<Plantilla, 'limites'>, minimo_s: number, reloj: () => number = Date.now, tope_usd = 0, /** 🟡 CC7 · lo más que el modelo admite por plano */ maximo_plano_s?: number): Promise<Salida> {
  const e = enc.estado_del_motor
  const fin = (l: LocucionDeLasPropuestas, fichas: Ficha[] = [], costo_usd = 0, otros?: Record<string, Record<string, unknown>>): Salida => ({
    res: { costo_usd: Math.round(costo_usd * 1e6) / 1e6, artefacto: l as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: DONDE }, ...(fichas.length ? { fichas } : {}), ...(otros ? { otros_artefactos: otros } : {}) },
  })
  const nada = (causa: string, extra: Partial<LocucionDeLasPropuestas> = {}): Salida => fin({ hay_locucion: false, propuestas: [], causa, avisos: [], ...extra })
  // la ficha dice que las propuestas salen con el largo del guion y sin voz; no frena (sugerencia)
  const sinVoz = (causa: string, costo_usd = 0): Salida => fin({ hay_locucion: false, propuestas: [], causa, avisos: [] }, [fichaNueva(`locucion-propuestas-sin-voz-${e.pasos_ejecutados}`, 'chequeo', DONDE, 'sugerencia', `las propuestas salen sin locución y con el largo del guion: ${causa}`, 'la locución de la hoja de planos', 'revisar la voz del cliente y el servicio de voz')], costo_usd)

  if (!locucionEncendida(pl)) return nada('la locución está apagada en la plantilla')
  const pv = propuestasDe(e)
  const lista = (pv?.propuestas ?? []).map((p) => ({ p, tramos: tramosDeLocucion(Array.isArray(p.guion?.planos) ? p.guion.planos : []) }))
  if (!lista.some((x) => x.tramos.length)) return nada('ninguna propuesta trae locución')
  if (enc.dry_run) return nada('en seco no se graba la voz', { simulado: true })

  const v = await vozDeLaPieza(P, enc)
  if ('apagada' in v) return nada(v.apagada)
  if ('sin' in v) return sinVoz(v.sin)
  const perfil = v.perfil
  // 22-dic · S4-16 (b) · los controles que admite el motor (los mismos que usa `grabarTramos`)
  const cv = controlesDeLaVoz(perfil)
  // la voz fija tarda minutos: se le piden TODOS los textos de TODAS las propuestas de una vez y se recogen dentro del tiempo del turno
  if (P.adelantarVoz) {
    try { await P.adelantarVoz({ motor: perfil.motor, voz: perfil.voz, textos: lista.flatMap((x) => x.tramos.map((t) => t.texto)), ...cv.conControles }) } catch { /* cada tramo se pide igual al recogerlo */ }
  }
  const hasta = reloj() + PRESUPUESTO_DE_LA_LOCUCION_MS
  const maximo = parametrosDelVideo(pl).segundos_max
  const hechas: LocucionDeUnaPropuesta[] = []
  const guiones = new Map<string, unknown>()
  const avisos: string[] = []
  let costo = 0
  for (const { p, tramos } of lista) {
    if (!tramos.length) { hechas.push({ id: p.id, tramos: [], largos: [], segundos: p.guion.segundos }); continue }
    const r = await grabarTramos(P, enc, `oficina/${enc.client_id}/${enc.id}/locucion-propuestas-${e.pasos_ejecutados}/${p.id}`, perfil, tramos, hasta, reloj, tope_usd, false)
    costo += r.costo
    // todo o nada: una propuesta sin voz deja a TODAS con el largo del guion
    if (!r.ok) return sinVoz(`${p.id}: ${r.causa}`, costo)
    const m = conLargosDeLaVoz(p.guion, r.listos, minimo_s)
    guiones.set(p.id, m.guion)
    // los tramos quedan con los tiempos NUEVOS de su plano (así `cabe` y la mezcla miran el largo que fijó la voz)
    const porPlano = new Map(m.guion.planos.map((x) => [x.n, x]))
    const listos = r.listos.map((t) => { const q = porPlano.get(t.plano); return q ? { ...t, desde: q.desde, hasta: q.hasta, cabe: true } : t })
    hechas.push({ id: p.id, tramos: listos, largos: m.largos, segundos: m.guion.segundos })
    const a = avisoDelLargo(m.guion.segundos, maximo, p.id)
    if (a) avisos.push(a)
    avisos.push(...avisosDelPlanoLargo(m.largos, maximo_plano_s, p.id))
  }
  // las propuestas re-medidas: versión nueva de `propuestas_video` (lo demás de cada propuesta, igual)
  const nuevas = { ...(pv as unknown as Record<string, unknown>), propuestas: (pv?.propuestas ?? []).map((p) => (guiones.has(p.id) ? { ...p, guion: guiones.get(p.id), segundos: (guiones.get(p.id) as { segundos: number }).segundos } : p)) }
  const fichas = avisos.length ? [fichaNueva(`locucion-propuestas-largo-${e.pasos_ejecutados}`, 'chequeo', DONDE, 'sugerencia', `riesgo: ${avisos.join('; ')}`, 'el largo pedido de la pieza', 'acortar la locución o aceptar la pieza más larga')] : []
  return fin({ hay_locucion: true, propuestas: hechas, voz: { motor: perfil.motor, voz: perfil.voz, velocidad: perfil.velocidad, aprobado_por: perfil.aprobado_por, ...cv.conControles }, avisos: [...avisos, ...cv.avisos] }, fichas, costo, { [ARTEFACTO_PROPUESTAS_VIDEO]: nuevas })
}

/** lo que dejó este paso (para que la locución de después de aprobar reuse la voz si el dueño no la cambió) */
export const locucionDeLasPropuestasDe = (e: Encargo['estado_del_motor']): LocucionDeLasPropuestas | null => (datos(e, ARTEFACTO_LOCUCION_PROPUESTAS) as unknown as LocucionDeLasPropuestas | undefined) ?? null

/** los dos pasos de la voz en la plantilla de video con propuestas */
export const PASO_LOCUCION_PROPUESTAS: Paso = { clave: FUNCION_LOCUCION_PROPUESTAS, tipo: 'codigo', quien: 'sala', funcion: FUNCION_LOCUCION_PROPUESTAS, condicion: { tipo: 'siempre' }, entrada: ['imagenes_clave'], salida_artefacto: ARTEFACTO_LOCUCION_PROPUESTAS, tope_usd: 0 }
export const PASO_LOCUCION_FINAL: Paso = { clave: 'locucion', tipo: 'codigo', quien: 'sala', funcion: 'locucion', condicion: { tipo: 'siempre' }, entrada: ['guion'], salida_artefacto: 'locucion', tope_usd: 0 }

/**
 * 21-dic · M5 parte 2 · la GEMELA en código de la migración que encendería la locución (NO aplicada: el encendido es decisión de Emilio):
 * `limites.video.locucion = true` + `locucion_propuestas` justo antes de `borrador_video` (después del storyboard) + `locucion` justo después de
 * `aprobar_propuestas` (reusa la voz o la regraba si el dueño la cambió). Sin propuestas o sin borrador = null (no se puede fijar el largo antes de pagar).
 * Idempotente: si los pasos ya están, no los repite. No toca nada más.
 */
export function conLocucionEncendida<T extends Pick<Plantilla, 'limites' | 'pasos'>>(pl: T): T | null {
  const sin = pl.pasos.filter((p) => p.funcion !== FUNCION_LOCUCION_PROPUESTAS && p.funcion !== 'locucion')
  const iB = sin.findIndex((p) => p.funcion === 'borrador_video')
  const iA = sin.findIndex((p) => p.funcion === 'aprobar_propuestas')
  const iIc = sin.findIndex((p) => p.funcion === 'imagenes_clave')
  if (iB < 0 || iA < 0 || iIc < 0 || !(iIc < iB && iB < iA)) return null
  const pasos = sin.flatMap((p, i) => (i === iB ? [PASO_LOCUCION_PROPUESTAS, p] : i === iA ? [p, PASO_LOCUCION_FINAL] : [p]))
  return { ...pl, pasos, limites: { ...pl.limites, video: { ...((pl.limites.video ?? {}) as Record<string, unknown>), locucion: true } } }
}
