/**
 * CUENTAS REFERENTES (encargo 18 · Parte 2 · 30-nov · firma de Emilio) · la lista de cuentas que el vigía lee POR CUENTA, como FICHAS del cerebro.
 *  · Dos capas: `competencia` (los competidores del alta: `clients.config.apify.competitor_list`) y `mercado` (las cuentas que más rinden
 *    en `cerebro_tendencias`, propuestas desde lo que YA se raspó: nada se raspa para proponer).
 *  · `dato_del_dueno` MANDA: una ficha de cuenta con origen «dueno» siempre está dentro y la sincronización JAMÁS la retira.
 *  · La lista entra y sale SOLA, sin borrar: una cuenta que deja de justificarse queda retirada con fecha y motivo; si reaparece,
 *    la ficha nueva lleva `version_de` a la vieja. Historia completa, nunca DELETE.
 *  · Sin tabla nueva ni agente nuevo (regla del encargo): se reusa `cerebro_fichas` (clase `cuenta_referente`) y la propuesta es por código
 *    determinista desde las dos fuentes que nombra el encargo; el analista de competencia la ve en su material y puede pedir ajustes.
 */
import { competidoresDeLaFicha } from './tendencias'

type Fila = Record<string, unknown>
export type Db = { from(tabla: string): any }
const lista = (x: unknown): Fila[] => (Array.isArray(x) ? (x as Fila[]) : [])
const txt = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

export const CLASE_DE_CUENTA_REFERENTE = 'cuenta_referente'
/** cuántas cuentas como mucho mira el vigía por cliente (el costo previo para Emilio se calcula con esto) */
export const MAXIMO_DE_CUENTAS = 20
export const REDES_DE_LECTURA = ['tiktok', 'instagram', 'x', 'youtube'] as const
export type RedDeLectura = (typeof REDES_DE_LECTURA)[number]
export type CapaDeCuenta = 'competencia' | 'mercado'
export type FuenteDeCuenta = 'alta' | 'tendencias' | 'dueno'

export interface CuentaReferente { red: RedDeLectura; handle: string; capa: CapaDeCuenta; fuente: FuenteDeCuenta }
export interface CuentaVigente extends CuentaReferente { ficha_id: string; del_dueno: boolean }

/** @, URL o basura → el puro manejo en minúsculas; vacío si no queda nada usable (o si es demasiado largo para ser un manejo real) */
export const limpiaHandle = (h: unknown): string => {
  if (typeof h !== 'string') return ''
  const limpio = h.trim().replace(/^https?:\/\/(www\.)?[a-z.]+\//i, '').replace(/\/.*$/, '').replace(/\?.*$/, '').replace(/^@/, '').toLowerCase()
  return limpio.length > 60 ? '' : limpio
}

const llaveDe = (c: { red: string; handle: string }) => `${c.red}|${c.handle.toLowerCase()}`

/**
 * La propuesta, PURA y US$ 0: competidores del alta (capa competencia) + las cuentas de referencia que más rinden
 * en lo ya guardado de `cerebro_tendencias` (capa mercado, por su mejor pieza medible), hasta `MAXIMO_DE_CUENTAS`.
 */
export function propuestaDeCuentasReferentes(a: {
  cliente: { config?: unknown } | null
  tendencias: ReadonlyArray<{ red: string; autor: string | null; origen: string | null; vistas: number | null; me_gusta: number | null }>
}): CuentaReferente[] {
  const vistas = new Set<string>()
  const out: CuentaReferente[] = []
  const meter = (c: CuentaReferente) => { const k = llaveDe(c); if (!c.handle || vistas.has(k) || out.length >= MAXIMO_DE_CUENTAS) return; vistas.add(k); out.push(c) }
  // los competidores del alta, con el lector que YA existe (`competidoresDeLaFicha`); «twitter» en el alta cuenta como «x»
  for (const comp of competidoresDeLaFicha(a.cliente?.config)) {
    for (const red of REDES_DE_LECTURA) {
      const h = limpiaHandle(comp.handles[red] ?? (red === 'x' ? comp.handles.twitter : undefined))
      if (h) meter({ red, handle: h, capa: 'competencia', fuente: 'alta' })
    }
  }
  // capa mercado: cuentas de REFERENCIA (no competidores) por su mejor pieza, de mayor a menor
  const mejor = new Map<string, { red: RedDeLectura; handle: string; valor: number }>()
  for (const t of a.tendencias) {
    const red = t.red as RedDeLectura
    if (!(REDES_DE_LECTURA as readonly string[]).includes(t.red) || t.origen === 'competidor') continue
    const handle = limpiaHandle(t.autor)
    if (!handle) continue
    const valor = t.vistas ?? t.me_gusta ?? 0
    const k = `${red}|${handle}`
    if (!mejor.has(k) || mejor.get(k)!.valor < valor) mejor.set(k, { red, handle, valor })
  }
  for (const m of [...mejor.values()].sort((x, y) => y.valor - x.valor)) meter({ red: m.red, handle: m.handle, capa: 'mercado', fuente: 'tendencias' })
  return out
}

/** las fichas vivas de cuentas referentes del cliente (las del dueño marcadas: la sincronización no las toca) */
export async function cuentasReferentesVigentes(db: Db, clientId: string): Promise<{ cuentas: CuentaVigente[]; error?: string }> {
  const q = await db.from('cerebro_fichas').select('id, clase, atributo, origen, retirada_en, descartada, provenance_tag')
    .eq('client_id', clientId).eq('clase', CLASE_DE_CUENTA_REFERENTE).is('retirada_en', null).limit(500)
  if (q.error) return { cuentas: [], error: `cerebro_fichas: ${String(q.error.message ?? q.error)}` }
  const cuentas: CuentaVigente[] = []
  for (const f of lista(q.data)) {
    if (f.descartada === true) continue
    const datos = ((f.provenance_tag as Fila | null)?.datos ?? {}) as Fila
    // el atributo es la fuente de verdad de identidad: `cuenta:<red>:<handle>`
    const m = String(f.atributo ?? '').match(/^cuenta:([a-z]+):(.+)$/)
    if (!m || !(REDES_DE_LECTURA as readonly string[]).includes(m[1])) continue
    cuentas.push({
      ficha_id: String(f.id), red: m[1] as RedDeLectura, handle: m[2].toLowerCase(),
      capa: (txt(datos.capa) === 'mercado' ? 'mercado' : 'competencia'), fuente: (['alta', 'tendencias', 'dueno'] as const).find((x) => x === txt(datos.fuente)) ?? 'alta',
      del_dueno: txt(f.origen) === 'dueno' || txt(datos.fuente) === 'dueno',
    })
  }
  return { cuentas }
}

/**
 * La sincronización: mete lo propuesto que falta (reaparición → `version_de` a la ficha retirada) y retira CON MOTIVO lo que ya no se
 * justifica. Nunca borra; nunca toca una ficha del dueño. Devuelve el detalle para el resumen del paso.
 */
export async function sincronizarCuentasReferentes(a: { db: Db; clientId: string; cliente: { config?: unknown } | null; tendencias: Parameters<typeof propuestaDeCuentasReferentes>[0]['tendencias']; ahora: Date; nuevoId: () => string }): Promise<{ altas: number; bajas: number; total: number; errores: string[] }> {
  const errores: string[] = []
  const vig = await cuentasReferentesVigentes(a.db, a.clientId)
  if (vig.error) return { altas: 0, bajas: 0, total: 0, errores: [vig.error] }
  const propuesta = propuestaDeCuentasReferentes({ cliente: a.cliente, tendencias: a.tendencias })
  const vivas = new Map(vig.cuentas.map((c) => [llaveDe(c), c]))
  const propuestas = new Set(propuesta.map(llaveDe))
  const faltan = propuesta.filter((p) => !vivas.has(llaveDe(p)))
  const sobran = vig.cuentas.filter((c) => !c.del_dueno && !propuestas.has(llaveDe(c)))
  let altas = 0
  let bajas = 0
  const dia = a.ahora.toISOString().split('T')[0]
  if (faltan.length) {
    const ing = a.nuevoId()
    const wi = await a.db.from('cerebro_ingresos').insert({ id: ing, client_id: a.clientId, origen: 'tercero', fuente_ref: 'cuentas_referentes:sincronizacion', es_completa: false, huella: `${dia}:cuentas_referentes:${faltan.length}`, material: null, estado: 'fichado', workflow_id: null, workflow_execution_id: null })
    if (wi.error) return { altas: 0, bajas: 0, total: vig.cuentas.length, errores: [`cerebro_ingresos: ${wi.error.message}`] }
    for (const p of faltan) {
      // reaparición: si hubo una ficha retirada de esta misma cuenta, la nueva la versiona (historia encadenada, nunca borrada)
      const prev = await a.db.from('cerebro_fichas').select('id').eq('client_id', a.clientId).eq('clase', CLASE_DE_CUENTA_REFERENTE).eq('atributo', `cuenta:${p.red}:${p.handle}`).order('observado_en', { ascending: false }).limit(1)
      const vieja = lista(prev.data)[0] ?? null
      const w = await a.db.from('cerebro_fichas').insert({
        id: a.nuevoId(), client_id: a.clientId, ingreso_id: ing, ref: `cuenta_referente:${p.red}:${p.handle}`, clase: CLASE_DE_CUENTA_REFERENTE,
        atributo: `cuenta:${p.red}:${p.handle}`, titulo: `Cuenta referente · @${p.handle} (${p.red})`,
        que_es: `cuenta que el vigía lee por cuenta · capa ${p.capa} · fuente ${p.fuente}`,
        contenido: `@${p.handle} en ${p.red} · capa ${p.capa} (${p.capa === 'competencia' ? 'competidor del alta' : 'referente del mercado por rendimiento en tendencias'}) · fuente ${p.fuente}`,
        origen: 'tercero', propiedad: 'ajena', fecha_fuente: null, reconfirmado_en: a.ahora.toISOString(), plazo: null, vigente_hasta: null,
        version_de: vieja ? String(vieja.id) : null, huella: `cuenta:${p.red}:${p.handle}`, juzgado_por: 'regla', observado_en: a.ahora.toISOString(),
        sede: null, decision: vieja ? 'reemplaza' : 'suma', razon_de_decision: vieja ? 'la cuenta reaparece en la propuesta: versión nueva sobre la retirada' : 'entra a la lista de cuentas referentes',
        alcance: 'cliente', descartada: false, retirada_en: null, motivo_retirada: null,
        provenance_tag: { type: 'evidence', source: 'portero_cuentas_referentes', trust_level: 'untrusted', canal: 'lectura_por_cuenta', datos: { red: p.red, handle: p.handle, capa: p.capa, fuente: p.fuente } },
      })
      if (w.error) errores.push(`alta @${p.handle} (${p.red}): ${w.error.message}`)
      else altas++
    }
  }
  for (const c of sobran) {
    const w = await a.db.from('cerebro_fichas').update({ retirada_en: a.ahora.toISOString(), motivo_retirada: `salió de la lista el ${dia}: ya no está en el alta de competidores ni rinde entre las cuentas de tendencias (nunca se borra; si reaparece, se versiona)` }).eq('id', c.ficha_id).eq('client_id', a.clientId)
    if (w.error) errores.push(`baja @${c.handle} (${c.red}): ${w.error.message}`)
    else bajas++
  }
  return { altas, bajas, total: vig.cuentas.length + altas - bajas, errores }
}
