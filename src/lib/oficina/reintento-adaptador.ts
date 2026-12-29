/**
 * Los puertos REALES del reintento sistémico de piezas (`@/lib/cadena/reintento-piezas`): lo que el reintento lee de la base y el aviso a #oficina-creativa.
 * Lo llama el vigía de la oficina (cada 10 min, `POST /api/oficina/vigia`): ese reloj ya existe y está vivo, así que el reintento no necesita un flujo nuevo en n8n.
 * Las tablas `cadena_*` se leen SOLO por el almacén de la cadena (`almacenDeSupabase` de la cadena): aquí no se nombran.
 */
import { almacenDeSupabase as almacenDeLaCadena } from '@/lib/cadena/almacen-supabase'
import { decidirTopeDelParte, sobresDeProducir } from '@/lib/cadena/autoproducir'
import { avisoDeGastoIlegible, avisoDelTope, cierreDelTope, type DecisionDelTope } from '@/lib/cadena/tope-de-campana'
import { reintentarPiezas, CLAVE_INTERRUPTOR, CLAVE_LIBRETA, type Libreta, type ParteParaReintento, type PuertosDeReintento, type ResultadoDelReintento } from '@/lib/cadena/reintento-piezas'
import type { Db } from './almacen-supabase'
import { identidadVisualDelCliente, previueloDeLaminas } from './identidad-visual'
import { claseDe, dibujaLaminas } from './clase'
import { almacenDeSupabase as almacenDeLaOficina } from './almacen-supabase'
import { bloqueaElReintento, rastroDe, type RastroDeEncargo } from './reapertura'

type Fila = Record<string, unknown>
const CANAL_DEL_HILO = 'C0C7XUKNCLS'
const fallo = (que: string, e: { message?: string } | null): never => { throw new Error(`reintento de piezas · ${que}: ${e?.message ?? 'error de la base'}`) }

/** 29-dic · B3 · las columnas del rastro de un encargo: las suyas y, del JSON del motor, SOLO las dos claves que lee `rastroDe` (`reapertura.ts`) */
export const COLUMNAS_DEL_RASTRO = 'brief_id,tipo_de_grupo,estado,gasto_usd,version_encargo,motor_pasos_ejecutados:estado_del_motor->pasos_ejecutados,motor_fallo:estado_del_motor->fallo'
/** la fila con su `estado_del_motor` rearmado con esas dos claves: `rastroDe` la lee igual que antes */
export function conMotorDelRastro(f: Fila): Fila {
  const { motor_pasos_ejecutados, motor_fallo, ...resto } = f
  return { ...resto, estado_del_motor: { pasos_ejecutados: motor_pasos_ejecutados ?? undefined, fallo: motor_fallo ?? undefined } }
}

export function puertosDeReintento(db: Db, env: { slackToken?: string; canalHilo?: string }, ahora: () => Date = () => new Date()): PuertosDeReintento {
  const cadena = almacenDeLaCadena()
  const oficina = almacenDeLaOficina(db)
  return {
    ahora,
    async interruptor() { return (await cadena.leerConfig(CLAVE_INTERRUPTOR)) === true },
    async cadenaEncendida() { return (await cadena.leerConfig('estado_cadena')) === 'encendida' },
    async campanas() {
      const activas = await cadena.campanasActivas()
      return activas.filter((c) => c.autoproducir === true && c.seco !== true).map((c) => ({ id: c.id, client_id: c.client_id, sala_ref: c.sala_ref ?? null, zona_horaria: c.zona_horaria ?? null }))
    },
    async partes(c): Promise<ParteParaReintento[]> {
      const r = (await db.from('client_historical_outputs').select('id,created_at,provenance_tag').eq('client_id', c.client_id).eq('output_type', 'campaign_brief_pack').like('provenance_tag->>lote_key', `${c.id}:%`).order('created_at', { ascending: false }).limit(200)) as { data: Fila[] | null; error: { message: string } | null }
      if (r.error) fallo('leer los partes', r.error)
      return (r.data ?? []).flatMap((f) => {
        const t = f.provenance_tag && typeof f.provenance_tag === 'object' && !Array.isArray(f.provenance_tag) ? (f.provenance_tag as Record<string, unknown>) : {}
        if (t.seco === true) return []
        const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)
        const lista = Array.isArray(t.familias_por_brief) ? (t.familias_por_brief as Array<Record<string, unknown>>) : []
        return [{ id: String(f.id), creado_en: String(f.created_at), valido: t.valido === true, briefs: lista.map((b) => ({ brief_id: texto(b?.brief_id), fila_id: texto(b?.fila_id), familia: texto(b?.familia) })) }]
      })
    },
    async briefsConEncargo(parteId) {
      // 29-dic · B3 (DALE «optimizar base y tráfico») · del motor solo lo que lee `rastroDe`: `pasos_ejecutados` y `fallo` (la marca de corte nuestro).
      // Antes viajaba el JSON entero (≈ 96 KB por encargo, hasta 509 KB) en cada vuelta del vigía, 2 veces cada 2 min. Las filas se rearman con la forma de siempre.
      const r = (await db.from('oficina_encargos').select(COLUMNAS_DEL_RASTRO).eq('parte_id', parteId).eq('dry_run', false)) as { data: Fila[] | null; error: { message: string } | null }
      if (r.error) fallo('leer los encargos', r.error)
      // un `fallido` recuperable (sin gasto, con intentos por usar) NO cuenta como «llegó»: la puerta lo reabre como la versión siguiente (`reapertura.ts`)
      // 11-nov · regla (b) · los intentos se cuentan sobre las versiones del MISMO brief y grupo (una cortada por causa nuestra no cuenta) · el mismo conteo que la puerta
      const filas = (r.data ?? []).map(conMotorDelRastro)
      const grupo = (f: Fila) => `${String(f.brief_id)}|${String(f.tipo_de_grupo)}`
      const hermanos = new Map<string, RastroDeEncargo[]>()
      for (const f of filas) hermanos.set(grupo(f), [...(hermanos.get(grupo(f)) ?? []), rastroDe(f)])
      return new Set(filas.filter((f) => bloqueaElReintento(rastroDe(f), hermanos.get(grupo(f)) ?? [])).map((f) => String(f.brief_id)))
    },
    async configOficina() { return oficina.leerConfig() },
    async plantillaActiva(familia) { const p = await oficina.leerPlantilla(familia); return !!p && p.activo === true },
    async cuando(campanaId) {
      const m = new Map<string, { fecha: string; hora: string | null }>()
      try { for (const f of await cadena.filas(campanaId, Math.max(1, await cadena.ultimaVersionDeCalendario(campanaId)))) if (f.fecha) m.set(f.id, { fecha: f.fecha, hora: f.hora ?? null }) } catch { /* sin filas legibles: los sobres salen sin fecha */ }
      return m
    },
    frenoDeGasto: (clientId) => cadena.frenoDeGasto(clientId),
    // 11-nov · GO Lenovo 03:02Z · el tope de la campaña con LA MISMA función que la vía normal (`decidirTopeDelParte`), sobre TODOS los briefs del parte, y el MISMO aviso al buzón
    async topeDeCampana(c, parte, o) {
      const firma = { origen: 'cadena/reintento-de-piezas · tope de campaña', workflow_id: null, workflow_execution_id: null }
      const campana = await cadena.campana(c.id)
      if (!campana) throw new Error('la campaña no existe')
      let filas: Awaited<ReturnType<typeof cadena.filas>> | null = null
      const cuando = new Map<string, { fecha: string; hora: string | null }>()
      try { filas = await cadena.filas(c.id, Math.max(1, await cadena.ultimaVersionDeCalendario(c.id))); for (const f of filas) if (f.fecha) cuando.set(f.id, { fecha: f.fecha, hora: f.hora ?? null }) } catch { filas = null }
      const { sobres } = sobresDeProducir({ id: parte.id, client_id: c.client_id, valido: true, briefs: parte.briefs }, { dry_run: false, cuando })
      let d: DecisionDelTope
      try { d = await decidirTopeDelParte(cadena, campana, parte.id, sobres, filas, cuando, { cuestan: o.cuestan, enCamino: o.enCamino, ahora: ahora() }) } catch (e) {
        if (o.avisar) await cadena.avisarAlBuzon({ ...avisoDeGastoIlegible(campana, e instanceof Error ? e.message : String(e)), ...firma }).catch(() => null)
        throw e
      }
      if (o.avisar) { const cierre = cierreDelTope(campana, d); await cadena.cerrarEnElBuzon(cierre.prefijo, cierre.salvo, cierre.nota).catch(() => null) }
      if (o.avisar && d.tipo !== 'cabe') await cadena.avisarAlBuzon({ ...avisoDelTope(campana, d), ...firma }).catch(() => null)
      const usd = (n: number) => `US$ ${n.toFixed(2)}`
      const motivo = d.tipo === 'sin_tope' ? 'la campaña no tiene tope de gasto' : d.tipo === 'corta' ? `no cabe en el tope de la campaña (${usd(d.tope)} · gastado ${usd(d.gastado)} · comprometido ${usd(d.comprometido)})` : null
      return { sueltan: new Set(d.tipo === 'sin_tope' ? [] : d.sueltan), motivo }
    },
    async previueloDeLaminas(clientId, familia) {
      // fila #19 · si dibuja láminas lo dice la clase de su plantilla (dato), no el nombre; una plantilla ilegible no bloquea (la puerta la vuelve a leer y decide)
      const pl = await oficina.leerPlantilla(familia).catch(() => null)
      if (!dibujaLaminas(claseDe(pl?.plantilla))) return { ok: true }
      // las mismas lecturas que el pre-vuelo de la puerta (`fuentes`): la ficha y el manual vigente; una lectura que falla NO bloquea (la puerta la vuelve a leer y decide)
      const cl = (await db.from('clients').select('id,slug,logo_url,brand_colors,brand_fonts,config').eq('id', clientId).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
      const mb = (await db.from('client_brand_books').select('*').eq('client_id', clientId).order('version', { ascending: false }).limit(1)) as { data: Fila[] | null; error: { message: string } | null }
      if (cl.error || mb.error || !cl.data?.[0] || !mb.data?.[0]) return { ok: true }
      const cliente = cl.data[0]
      const config = (cliente.config ?? {}) as { apify?: { own_handles?: Record<string, string> } }
      const handles = Object.values(config.apify?.own_handles ?? {}).filter(Boolean).map((h) => (String(h).startsWith('@') ? String(h) : `@${h}`))
      const falta = previueloDeLaminas({ marca: identidadVisualDelCliente(mb.data[0], cliente, handles).marca, slug: typeof cliente.slug === 'string' && cliente.slug ? cliente.slug : null })
      return falta ? { ok: false, motivo: falta.error } : { ok: true }
    },
    emitirSobre: (sobre) => cadena.emitirSobre(sobre),
    async leerLibreta() {
      const v = await cadena.leerConfig(CLAVE_LIBRETA)
      return v && typeof v === 'object' && !Array.isArray(v) ? (v as Libreta) : {}
    },
    async escribirLibreta(l) { await cadena.escribirConfig(CLAVE_LIBRETA, l) },
    async avisar(texto) {
      if (!env.slackToken) return
      try {
        await fetch('https://slack.com/api/chat.postMessage', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8', authorization: `Bearer ${env.slackToken}` }, body: JSON.stringify({ channel: env.canalHilo ?? CANAL_DEL_HILO, text: texto }) })
      } catch { /* un fallo de Slack nunca frena la pasada */ }
    },
  }
}

/** lo que corre dentro del vigía de la oficina: NUNCA lanza (un fallo del reintento no frena el vencimiento de la bandeja ni los pasos muertos) */
export async function reintentoDeLaCadena(db: Db, env: { slackToken?: string; canalHilo?: string }, o: { ejecutar: boolean }, ahora?: () => Date): Promise<ResultadoDelReintento | { accion: 'error'; detalle: string }> {
  try { return await reintentarPiezas(puertosDeReintento(db, env, ahora), o) } catch (e) { return { accion: 'error', detalle: e instanceof Error ? e.message : String(e) } }
}
