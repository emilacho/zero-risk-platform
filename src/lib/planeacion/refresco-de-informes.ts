/**
 * EL REFRESCO DE LOS INFORMES (encargo 14/18 · 30-nov · firma de Emilio) · US$ 0, solo lectura: decide QUÉ refrescar; el GASTO va después,
 * por la puerta de la mesa (`POST /api/planeacion/mesa-de-analisis`), con su palanca, sus topes y su firma de corrida.
 * Dos criterios, uno por flujo n8n (constructores en `scripts/worker-staging/informes-frescos/`, nacen INACTIVOS):
 *  · `semanal`: mercado y competencia SIEMPRE (firma 19-nov 15:47: la postproducción trabaja con informes frescos; vencen a 7 días);
 *  · `al_vencer`: voz_del_publico, escucha_x y retencion cuando su informe VENCIÓ (30 días) o CAMBIÓ SU BASE (entraron fichas nuevas después del corte).
 *    Un tipo sin informe previo NO se refresca aquí: lo crea el plan (`con_analisis`), y se dice en `omitidos`.
 * No hay cron en el código: disparan los flujos. «Antes de cada plan» ya lo cubre el propio plan (la mesa corre con `con_analisis: true`).
 */
import type { InformeAdjunto } from '../portero-alimenta/contexto-del-cliente'
import { TIPOS_DE_ANALISIS, type TipoDeAnalisis } from './mesa-de-analisis'

export const TIPOS_SEMANALES: ReadonlyArray<TipoDeAnalisis> = ['mercado', 'competencia']
export const TIPOS_AL_VENCER: ReadonlyArray<TipoDeAnalisis> = TIPOS_DE_ANALISIS.filter((t) => !TIPOS_SEMANALES.includes(t))
export const CRITERIOS = ['semanal', 'al_vencer'] as const
export type Criterio = (typeof CRITERIOS)[number]
export const esCriterio = (v: unknown): v is Criterio => typeof v === 'string' && (CRITERIOS as readonly string[]).includes(v)

export type InformeParaElRefresco = Pick<InformeAdjunto, 'tipo' | 'vencido' | 'vigente_hasta' | 'fecha_de_corte' | 'hay_material_nuevo_desde_el_corte' | 'fichas_nuevas_desde_el_corte'>
export interface TipoARefrescar { tipo: TipoDeAnalisis; motivo: string }

/** qué tipos refrescar para UN cliente según el criterio; lo que no se refresca se DICE (nada queda mudo) */
export function tiposARefrescar(criterio: Criterio, informes: ReadonlyArray<InformeParaElRefresco>): { refrescar: TipoARefrescar[]; omitidos: TipoARefrescar[] } {
  if (criterio === 'semanal') {
    return { refrescar: TIPOS_SEMANALES.map((tipo) => ({ tipo, motivo: 'refresco semanal firmado (mercado y competencia vencen a 7 días)' })), omitidos: [] }
  }
  const refrescar: TipoARefrescar[] = []
  const omitidos: TipoARefrescar[] = []
  for (const tipo of TIPOS_AL_VENCER) {
    const inf = informes.find((i) => i.tipo === tipo)
    if (!inf) { omitidos.push({ tipo, motivo: 'sin informe previo: lo crea el plan (con_analisis), no el refresco' }); continue }
    if (inf.vencido) refrescar.push({ tipo, motivo: `vencido${inf.vigente_hasta ? ` desde ${String(inf.vigente_hasta).slice(0, 10)}` : ''}` })
    else if (inf.hay_material_nuevo_desde_el_corte) refrescar.push({ tipo, motivo: `cambió su base: ${String(inf.fichas_nuevas_desde_el_corte)} fichas nuevas desde el corte ${String(inf.fecha_de_corte ?? '').slice(0, 10)}` })
    else omitidos.push({ tipo, motivo: `vigente${inf.vigente_hasta ? ` hasta ${String(inf.vigente_hasta).slice(0, 10)}` : ''} y sin material nuevo` })
  }
  return { refrescar, omitidos }
}

/** el sobre que el flujo manda a la puerta de la mesa para UN cliente (la firma de la corrida la pone el flujo) */
export function sobreDelRefresco(a: { clientId: string; tipos: ReadonlyArray<TipoARefrescar>; dryRun: boolean; workflowId: string; ejecucionId: string }): Record<string, unknown> {
  return {
    client_id: a.clientId, dry_run: a.dryRun, workflow_id: a.workflowId, workflow_execution_id: a.ejecucionId, origen: 'refresco_de_informes',
    pedidos: a.tipos.map((t, i) => ({ objetivo: `informe de ${t.tipo} (refresco: ${t.motivo})`.slice(0, 200), orden: i + 1, params: { tipo: t.tipo } })),
  }
}
