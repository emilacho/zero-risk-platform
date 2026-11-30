/**
 * CUÁNTO COSTARÁ EL VIDEO FINAL DE CADA PROPUESTA · Sprint 3 · M7 (CC4 · GO Lenovo 29-nov · boceto aprobado por Emilio 14:07Z · US$ 0).
 *
 * El dueño aprueba la propuesta ANTES de pagar el video. Para que apruebe sabiendo, su tarjeta dice «Final ≈ US$ X cotizado gratis»:
 *  · cada plano de cada propuesta se cotiza con el brazo de video en `dry_run` (el mismo «cotizar primero» de siempre: estima GRATIS con el proveedor,
 *    no envía nada ni anota el libro), a la resolución del video FINAL (`limites.video.resolucion`), y la propuesta suma sus planos;
 *  · si un plano no se puede cotizar, esa propuesta queda SIN cifra (null) con su motivo: nunca se adivina ni se suma a medias;
 *  · es una estimación: los clips que ya están pagados (misma huella) se reutilizan a US$ 0 al filmar, así que el final puede salir más barato, nunca más caro
 *    por esta cuenta.
 * Nunca lanza: una cotización que falla no frena el encargo (el dueño ve «Final —», como hasta hoy).
 */
import type { Puertos } from '../puertos'
import { comoPedidoDelBrazo } from './motor-planos'
import type { PedidoDePlano } from './planos'

/** lo que se guarda por propuesta (lo lee la tarjeta por `direccion/decisiones-propuestas.ts`) */
export interface CotizacionFinalDeLaPropuesta {
  id: string
  /** la suma de sus planos · null = no se pudo cotizar (ver `error`) */
  final_usd: number | null
  planos: number
  error?: string
}
export interface CotizacionFinal {
  resolucion: string
  propuestas: CotizacionFinalDeLaPropuesta[]
}

/** la etiqueta del flujo de cada cotización: lleva «:cotizar» (es una estimación gratis) y nunca «:borrador» (no es el borrador) */
export const ejecucionDeLaCotizacionFinal = (encargoId: string, propuesta: string, n: number) => `${encargoId}:cotizar-final:${propuesta}:${n}`

/**
 * cotiza el final de cada propuesta. `pedidos` = los planos de TODAS las propuestas (cada uno con su `propuesta`), armados a la resolución final;
 * `errores` = las propuestas cuyos planos no forman un pedido válido (quedan sin cifra con ese motivo).
 */
export async function cotizarElFinal(
  P: Pick<Puertos, 'video'>,
  enc: { id: string; client_id: string; familia: string },
  o: { ids: string[]; pedidos: PedidoDePlano[]; errores: Array<{ id: string; error: string }>; resolucion: string; tope_usd: number },
): Promise<CotizacionFinal> {
  const cotizar = P.video?.cotizar
  const propuestas = await Promise.all(o.ids.map(async (id): Promise<CotizacionFinalDeLaPropuesta> => {
    const suyos = o.pedidos.filter((p) => p.propuesta === id)
    const malo = o.errores.find((x) => x.id === id)
    if (malo) return { id, final_usd: null, planos: suyos.length, error: malo.error }
    if (!suyos.length) return { id, final_usd: null, planos: 0, error: 'la propuesta no trae planos' }
    if (!cotizar) return { id, final_usd: null, planos: suyos.length, error: 'el brazo de video no está conectado: no se puede cotizar' }
    try {
      const cs = await Promise.all(suyos.map((p) => cotizar({ pedido: comoPedidoDelBrazo(p), client_id: enc.client_id, encargo_id: enc.id, tope_usd: o.tope_usd, workflow_id: `oficina:${enc.familia}`, workflow_execution_id: ejecucionDeLaCotizacionFinal(enc.id, id, p.n) })))
      const fallo = cs.findIndex((c) => !c.ok)
      if (fallo >= 0) {
        const c = cs[fallo] as { ok: false; error: string }
        return { id, final_usd: null, planos: suyos.length, error: `el plano ${suyos[fallo].n} no se pudo cotizar: ${c.error}` }
      }
      const suma = cs.reduce((s, c) => s + (c.ok ? c.costo_estimado_usd : 0), 0)
      return { id, final_usd: Math.round(suma * 10000) / 10000, planos: suyos.length }
    } catch (e) {
      return { id, final_usd: null, planos: suyos.length, error: e instanceof Error ? e.message : String(e) }
    }
  }))
  return { resolucion: o.resolucion, propuestas }
}
