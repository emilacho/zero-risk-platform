/**
 * LA MARCA DE ALERTA DEL VIGÍA (encargo 18 · 30-nov · firma de Emilio) · escribe el PORTERO, para la MESA; NO le llega a Emilio.
 * Una pieza que rinde ≥5× la mediana de su PROPIA cuenta (la calcula `vara-de-tendencias`, que es de solo lectura) queda marcada
 * en `cerebro_tendencias.metricas.alerta` sobre la observación MÁS RECIENTE de esa pieza: la mesa la ve en su próxima lectura.
 * Vive aquí (portero-alimenta) y no en `src/lib/cerebro/portero/` porque esa carpeta tiene garantía de solo lectura
 * (`garantias.test.ts`: solo 4 escritores nombrados). Nunca lanza; lo que no pudo marcar lo DICE.
 */
import { UMBRAL_DE_ALERTA_X, type Destacado } from '../cerebro/portero/vara-de-tendencias'

type Fila = Record<string, unknown>
type Traer = (url: string, init?: RequestInit) => Promise<Response>

/** cuántas alertas se marcan por corrida (la marca es por fila: 2 llamadas cada una) */
export const TOPE_DE_ALERTAS_POR_CORRIDA = 20

export async function marcarAlertasDeTendencias(a: { clientId: string; alertas: ReadonlyArray<Destacado>; urlDeLaBase: string; llave: string; ahora: Date; fetchImpl?: Traer }): Promise<{ marcadas: number; errores: string[] }> {
  const traer: Traer = a.fetchImpl ?? ((u, i) => fetch(u, i))
  if (!a.urlDeLaBase || !a.llave) return { marcadas: 0, errores: a.alertas.length ? ['la base no está configurada en el servidor'] : [] }
  const base = a.urlDeLaBase.replace(/\/$/, '')
  const cab = { apikey: a.llave, Authorization: `Bearer ${a.llave}`, 'content-type': 'application/json' }
  let marcadas = 0
  const errores: string[] = []
  // corte: cada marca son 2 llamadas a la base; 20 por corrida acotan el trabajo y las que queden fuera se DICEN en errores (vuelven a salir en la próxima corrida) · firma CC-CEREBRO 2026-12-01
  for (const d of a.alertas.slice(0, TOPE_DE_ALERTAS_POR_CORRIDA)) {
    try {
      const filtro = `client_id=eq.${encodeURIComponent(a.clientId)}&red=eq.${encodeURIComponent(d.red)}&post_ref=eq.${encodeURIComponent(d.post_ref)}`
      const r = await traer(`${base}/rest/v1/cerebro_tendencias?${filtro}&select=id,metricas&order=observado_dia.desc&limit=1`, { headers: cab })
      const fila = r.ok ? (((await r.json()) as Fila[])[0] ?? null) : null
      if (!fila) { errores.push(`alerta ${d.red}/${d.post_ref}: no se encontró la fila`); continue }
      const metricas = fila.metricas && typeof fila.metricas === 'object' && !Array.isArray(fila.metricas) ? (fila.metricas as Fila) : {}
      const w = await traer(`${base}/rest/v1/cerebro_tendencias?id=eq.${encodeURIComponent(String(fila.id))}`, {
        method: 'PATCH', headers: { ...cab, Prefer: 'return=minimal' },
        body: JSON.stringify({ metricas: { ...metricas, alerta: { multiplo: d.multiplo, mediana: d.mediana, medida: d.medida, umbral_x: UMBRAL_DE_ALERTA_X, cuenta: d.autor, marcada_en: a.ahora.toISOString(), para: 'mesa' } } }),
      })
      if (w.ok) marcadas++
      else errores.push(`alerta ${d.red}/${d.post_ref}: HTTP ${w.status}`)
    } catch (e) { errores.push(`alerta ${d.red}/${d.post_ref}: ${e instanceof Error ? e.message : String(e)}`) }
  }
  if (a.alertas.length > TOPE_DE_ALERTAS_POR_CORRIDA) errores.push(`${a.alertas.length - TOPE_DE_ALERTAS_POR_CORRIDA} alertas quedaron sin marcar por el tope de ${TOPE_DE_ALERTAS_POR_CORRIDA} por corrida`)
  return { marcadas, errores }
}
