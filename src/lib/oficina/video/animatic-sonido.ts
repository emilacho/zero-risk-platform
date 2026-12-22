/**
 * 22-dic · SPRINT IMPLEMENTAR · c) ANIMATIC (CC3 con CC5) · el paso de código `animatic_sonido`: la PISTA DE SONIDO del animatic de cada propuesta.
 *
 * Decisión de Emilio (SPRINT 21-dic, CC3 c): «Animatic: storyboard + voz + música + golpes de la música → video de imágenes fijas con tiempos (junto con CC5)».
 * ORDEN de Emilio (22-dic 07:22Z): el paso `animatic` de CC5 va «después del de CC3 y antes de `aprobar_propuestas`»; reparto de Lenovo (22-dic 00:11Z):
 * «CC3: voz, música y golpes; tú (CC5): el video de imágenes fijas con tiempos».
 * Contrato con CC5 (22-dic 00:11Z y 02:46Z): `artefactos.animatic_sonido.datos = { propuestas: [...] }`, una por propuesta con el MISMO `id` que
 * `propuestas_video` / `imagenes_clave`: `{ id, segundos, planos: [{ n, desde, hasta }], mezcla }` (`SonidoDelAnimatic`) o `{ id, errores }`.
 *
 * Qué hace, por propuesta (puro salvo el kit sonoro, que se pide UNA vez por encargo):
 *  · los TIEMPOS: los planos del guion de la propuesta, ya re-medidos por su voz (`locucion_propuestas` deja `propuestas_video` con el largo que fijó la voz);
 *  · la VOZ: los tramos que `locucion_propuestas` grabó para esa propuesta, cada uno al inicio de su plano (la misma `vozDeLaPieza` del video final);
 *  · los GOLPES: los efectos de la hoja con el kit del cliente (la misma `mezclaDeLaPieza` del video final, con su interruptor `limites.video.sonido`);
 *  · la MÚSICA: no hay biblioteca todavía (`musica_propia` sigue APAGADA); si alguien la enciende, se avisa igual que en el video final.
 * Así el animatic suena como sonará la pieza: mismas reglas, mismos segundos.
 *
 * Interruptor: el mismo del animatic, `limites.video.animatic` (solo `true`). Apagado = pasa de largo sin leer nada ni pedir el kit.
 * Nada frena el encargo: lo que no se puede armar queda como `{ id, errores }` con su motivo, y el paso de CC5 lo salta.
 * US$ 0: no llama a ningún proveedor (la voz ya está grabada; el kit sale de nuestro almacén). En seco no se pide el kit.
 */
import { datos } from '../ayudas'
import type { ResultadoDePaso } from '../motor'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import { ARTEFACTO_ANIMATIC_SONIDO, type SonidoDelAnimatic } from './animatic'
import { propuestasDe } from './aprobacion'
import { musicaPropiaEncendida } from './audio-del-clip'
import { ARTEFACTO_LOCUCION_PROPUESTAS, type LocucionDeLasPropuestas } from './locucion-de-las-propuestas'
import { locucionEncendida, mezclaDeLaPieza, refuerzoDeLosEfectos, sonidoEncendido, vozDeLaPieza, type ClipEnOrden, type MezclaDelUnidor } from './mezcla'
import { animaticEncendido, FUNCION_ANIMATIC } from './paso-animatic'
import type { PropuestaDeVideo } from './propuestas'

export const FUNCION_SONIDO_DEL_ANIMATIC = 'animatic_sonido'
export const OMITIDO_APAGADO = 'apagado'
export const OMITIDO_SIN_PROPUESTAS = 'sin propuestas'
export const AVISO_LOCUCION_APAGADA = 'la locución está apagada: el animatic sale sin voz'

/** lo que deja el paso por propuesta: la forma de CC5 + los avisos (lo que el dueño debe saber; no frenan) */
export interface SonidoDeLaPropuesta extends SonidoDelAnimatic { avisos: string[] }
export interface PropuestaSinSonido { id: string; errores: string[] }
export interface SonidoDelAnimaticDelEncargo {
  propuestas: Array<SonidoDeLaPropuesta | PropuestaSinSonido>
  costo_usd: 0
  omitido?: string
  /** en seco: los golpes van apagados y el kit no se pide */
  simulado?: boolean
}

const redondear = (x: number) => Math.round(x * 1000) / 1000
const MEZCLA_VACIA = (): MezclaDelUnidor => ({ voz: [], musica: null, efectos: [] })

/**
 * los tiempos del animatic de una propuesta: sus planos tal cual quedaron (re-medidos por la voz) · los clips «en orden» con el largo de cada plano,
 * que es lo que miden la voz y los efectos. Un plano sin tiempos válidos no arma (no se adivina).
 */
export function tiemposDeLaPropuesta(p: Pick<PropuestaDeVideo, 'guion'>): { ok: true; planos: SonidoDelAnimatic['planos']; clips: ClipEnOrden[]; segundos: number } | { ok: false; error: string } {
  const planos = Array.isArray(p.guion?.planos) ? p.guion.planos : []
  if (!planos.length) return { ok: false, error: 'la propuesta no trae planos' }
  const malos = planos.filter((x) => !Number.isInteger(x.n) || !Number.isFinite(x.desde) || !Number.isFinite(x.hasta) || !(x.hasta > x.desde)).map((x) => x.n)
  if (malos.length) return { ok: false, error: `${malos.length === 1 ? 'el plano' : 'los planos'} ${malos.join(', ')} no ${malos.length === 1 ? 'tiene' : 'tienen'} tiempos válidos` }
  const clips = planos.map((x) => ({ n: x.n, cortar_a_s: x.hasta - x.desde }))
  return { ok: true, planos: planos.map((x) => ({ n: x.n, desde: x.desde, hasta: x.hasta })), clips, segundos: redondear(clips.reduce((s, c) => s + c.cortar_a_s, 0)) }
}

/**
 * 22-dic · (d) de CC6 y CC7 a #1413 · en el animatic no hay clips: el aviso del video final («el video sale con el sonido de los clips…»)
 * se le dice al dueño con lo que de verdad pasa (los golpes no entran). La causa y el aviso de la música, tal cual.
 */
export const avisoDelAnimatic = (a: string) => a.replace(/^el video sale con el sonido de los clips(?:, sin los efectos)?/, 'el animatic sale sin los golpes')

export async function pasoDelSonidoDelAnimatic(
  P: Pick<Puertos, 'video'>,
  enc: Pick<Encargo, 'client_id' | 'dry_run' | 'estado_del_motor'>,
  pl: Pick<Plantilla, 'limites'>,
): Promise<{ res: ResultadoDePaso }> {
  const sale = (a: SonidoDelAnimaticDelEncargo) => ({ res: { costo_usd: 0, artefacto: a as unknown as Record<string, unknown> } })
  if (!animaticEncendido(pl)) return sale({ propuestas: [], costo_usd: 0, omitido: OMITIDO_APAGADO })
  const e = enc.estado_del_motor
  const lista = propuestasDe(e)?.propuestas ?? []
  if (!lista.length) return sale({ propuestas: [], costo_usd: 0, omitido: OMITIDO_SIN_PROPUESTAS })

  const lp = datos(e, ARTEFACTO_LOCUCION_PROPUESTAS) as unknown as LocucionDeLasPropuestas | undefined
  const conVoz = locucionEncendida(pl)
  // el kit se pide UNA vez para todas las propuestas (y solo si alguna trae efectos: lo decide `mezclaDeLaPieza`); en seco, nunca (los golpes van apagados)
  const pedirKit = P.video?.kitSonoro ? P.video.kitSonoro.bind(P.video) : null
  let kit: ReturnType<NonNullable<typeof pedirKit>> | null = null
  const kitUnaVez = pedirKit ? () => (kit ??= pedirKit(enc.client_id)) : undefined

  const propuestas: SonidoDelAnimaticDelEncargo['propuestas'] = []
  for (const p of lista) {
    const t = tiemposDeLaPropuesta(p)
    if (!t.ok) { propuestas.push({ id: p.id, errores: [t.error] }); continue }
    const avisos: string[] = []
    // la voz de ESTA propuesta (la grabada antes del borrador); todo o nada, como en el video final
    let voz: Array<{ url: string; en_s: number }> = []
    if (!conVoz) avisos.push(AVISO_LOCUCION_APAGADA)
    else if (!lp) avisos.push('la locución está encendida, pero la voz de las propuestas no se grabó: el animatic sale sin voz')
    else if (lp.hay_locucion !== true) avisos.push(`el animatic sale sin voz: ${lp.causa || 'no hay locución'}`)
    else {
      const tramos = lp.propuestas?.find((x) => x.id === p.id)?.tramos ?? []
      if (tramos.length) {
        const v = vozDeLaPieza({ hay_locucion: true, tramos }, t.clips)
        if (v.aviso) { propuestas.push({ id: p.id, errores: [v.aviso] }); continue }
        voz = v.voz
        avisos.push(...v.avisos)
      }
    }
    // los golpes (efectos de la hoja con el kit) y la música, con las mismas reglas que el video final
    const m = await mezclaDeLaPieza({
      encendido: !enc.dry_run && sonidoEncendido(pl),
      musicaPropia: musicaPropiaEncendida(pl),
      refuerzo: refuerzoDeLosEfectos(pl),
      planos: p.guion.planos,
      clips: t.clips,
      voz,
      ...(kitUnaVez ? { kit: kitUnaVez } : {}),
    })
    if (m.aviso) avisos.push(avisoDelAnimatic(m.aviso))
    avisos.push(...m.avisos)
    propuestas.push({ id: p.id, segundos: t.segundos, planos: t.planos, mezcla: m.mezcla ?? MEZCLA_VACIA(), avisos })
  }
  return sale({ propuestas, costo_usd: 0, ...(enc.dry_run ? { simulado: true } : {}) })
}

/** el paso (DATO): sin tope, porque no gasta */
export const PASO_SONIDO_DEL_ANIMATIC: Paso = { clave: FUNCION_SONIDO_DEL_ANIMATIC, tipo: 'codigo', quien: 'sala', funcion: FUNCION_SONIDO_DEL_ANIMATIC, condicion: { tipo: 'siempre' }, entrada: [ARTEFACTO_LOCUCION_PROPUESTAS], salida_artefacto: ARTEFACTO_ANIMATIC_SONIDO, tope_usd: 0 }

/** la plantilla con el paso justo ANTES del `animatic` de CC5 (una sola vez); sin el paso del animatic, igual que estaba */
export function conElSonidoDelAnimatic(pasos: Paso[]): Paso[] {
  if (pasos.some((p) => p.funcion === FUNCION_SONIDO_DEL_ANIMATIC)) return pasos
  const i = pasos.findIndex((p) => p.funcion === FUNCION_ANIMATIC)
  if (i < 0) return pasos
  const con = [...pasos]
  con.splice(i, 0, PASO_SONIDO_DEL_ANIMATIC)
  return con
}
