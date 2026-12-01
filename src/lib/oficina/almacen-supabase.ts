/**
 * EL ALMACÉN REAL de la oficina sobre Supabase (las 9 tablas de la migración 202610090100, SIN aplicar todavía). Recibe el cliente de base por parámetro (así se prueba con una base falsa).
 * Falla CERRADO: si no puede leer la config, la oficina se considera APAGADA. Un error de lectura se lanza (nunca se lee como «vacío»); un duplicado esperado (23505) no es error.
 */
import { aplicarTopesPorDuracion } from './topes-por-duracion'
import { gruposHermanos } from './mesa/con-mesa'
import type { FilaDeFormato } from './entrega'
import type { Almacen, Cambios, Encargo, NuevoEncargo, TurnoRegistrado } from './puertos'
import { CONFIG_APAGADA, type ConfigDeOficina } from './sobre'
import { COLUMNAS_DE_CONFIG, configDesdeLaFila, TABLA_DE_CONFIG } from './gasto-de-encargos'
import { decidirReapertura, rastroDe, type RastroDeEncargo } from './reapertura'
import { esIntentoFallidoDeCambios } from './cambios-del-dueno'
import { estadoInicial, type Plantilla } from './tipos'

export type Db = { from(tabla: string): any }
type Fila = Record<string, unknown>
const DUPLICADO = '23505'
/** la campaña pedida no existe en cadena_campanas (violación de FK) */
const SIN_CAMPANA = '23503'

function ok<T>(r: { data: T; error: { message: string; code?: string } | null }, que: string): T {
  if (r.error) throw new Error(`${que}: ${r.error.message}`)
  return r.data
}
/** 19-nov · la campaña de la fila del calendario que originó la pieza (`sala_ref.fila.id`) · una lectura que falla o no encuentra = null: nunca frena el encargo */
export async function campanaDeLaFila(db: { from: (t: string) => any }, salaRef: Record<string, unknown> | null | undefined): Promise<string | null> {
  const fila = salaRef && typeof salaRef.fila === 'object' && salaRef.fila ? (salaRef.fila as Record<string, unknown>).id : null
  if (typeof fila !== 'string' || !fila) return null
  try {
    const r = await db.from('cadena_calendario_filas').select('campana_id').eq('id', fila).maybeSingle()
    return !r.error && typeof r.data?.campana_id === 'string' ? r.data.campana_id : null
  } catch { return null }
}

const aEncargo = (f: Fila): Encargo => ({
  id: String(f.id), client_id: String(f.client_id), ...(typeof f.campana_id === 'string' ? { campana_id: f.campana_id } : {}), parte_id: String(f.parte_id), brief_id: String(f.brief_id), tipo_de_grupo: String(f.tipo_de_grupo), familia: String(f.familia),
  version_encargo: Number(f.version_encargo ?? 1), estado: f.estado as Encargo['estado'],
  estado_del_motor: (f.estado_del_motor && typeof f.estado_del_motor === 'object' && Object.keys(f.estado_del_motor as object).length ? f.estado_del_motor : estadoInicial()) as Encargo['estado_del_motor'],
  con_desacuerdo: f.con_desacuerdo === true, imagen_generada: f.imagen_generada === true, tope_usd: Number(f.tope_usd ?? 10), gasto_usd: Number(f.gasto_usd ?? 0),
  dry_run: f.dry_run === true, prueba: f.prueba === true, sala_ref: (f.sala_ref as Record<string, unknown> | null) ?? null,
  salida_output_id: (f.salida_output_id as string | null) ?? null, hitl_queue_id: (f.hitl_queue_id as string | null) ?? null,
})

export function almacenDeSupabase(db: Db): Almacen {
  return {
    async leerConfig(): Promise<ConfigDeOficina> {
      // 11-nov · tabla, columnas y normalización compartidas con el freno de la cadena (`gasto-de-encargos.ts`): la misma config para los dos
      const r = await db.from(TABLA_DE_CONFIG).select(COLUMNAS_DE_CONFIG).eq('id', 1).maybeSingle()
      if (r.error || !r.data) return CONFIG_APAGADA // sin config legible, apagada
      return configDesdeLaFila(r.data as Fila)
    },
    async leerPlantilla(familia) {
      const d = ok(await db.from('oficina_tipos_de_grupo').select('tipo,familia,clase,pasos,indicaciones,limites,activo').eq('familia', familia).limit(1), 'leer la plantilla') as Fila[] | null
      const f = d?.[0]
      if (!f) return null
      const plantilla: Plantilla = { tipo: String(f.tipo), familia: String(f.familia), ...(typeof f.clase === 'string' ? { clase: f.clase } : {}), pasos: f.pasos as Plantilla['pasos'], indicaciones: (f.indicaciones ?? {}) as Plantilla['indicaciones'], limites: f.limites as Plantilla['limites'] }
      // 17-nov · T7a · los topes que crecen con la pieza se calculan AL CARGAR (para la pieza más larga): el motor ve números. Dato inválido → la plantilla no se activa
      const t = aplicarTopesPorDuracion(plantilla)
      return { plantilla: t.plantilla, activo: f.activo === true && t.errores.length === 0, cruda: plantilla }
    },
    async leerFormato(red, formato): Promise<FilaDeFormato | null> {
      const d = ok(await db.from('oficina_entrega_formatos').select('*').eq('red', red).eq('formato', formato).limit(1), 'leer el formato de entrega') as Fila[] | null
      const f = d?.[0]
      if (!f) return null
      return { red: String(f.red), formato: String(f.formato), ancho: Number(f.ancho), alto: Number(f.alto), tipos_archivo: f.tipos_archivo as string[], peso_max_mb: Number(f.peso_max_mb), n_min: Number(f.n_min), n_max: Number(f.n_max), texto_max: Number(f.texto_max), hashtags_max: Number(f.hashtags_max), pasos_publicacion: (f.pasos_publicacion as string[]) ?? [], verificado: f.verificado === true }
    },
    async crearEncargo(n: NuevoEncargo) {
      // 21-oct · si ya hay encargos del brief: el de mayor versión manda; un `fallido` recuperable se reabre como la versión siguiente (sin tocar la fila vieja), tope 3
      // 17-nov · la misma pieza por la línea de siempre o por su versión con mesa cuenta como UNA (`gruposHermanos`): nunca se abre dos veces
      const previos = await db.from('oficina_encargos').select('*').eq('parte_id', n.parte_id).eq('brief_id', n.brief_id).in('tipo_de_grupo', gruposHermanos(n.tipo_de_grupo)).order('version_encargo', { ascending: false }).limit(20)
      if (previos.error) return { ok: false as const, error: previos.error.message }
      // 29-oct · un ENSAYO (dry_run) nunca ocupa el lugar de una pieza real: la pieza real se mide solo contra encargos reales (reabrir, tope de versiones) y toma el número libre siguiente al del ensayo
      const todos = (previos.data as Fila[] | null) ?? []
      const mayor = todos[0]
      const ultimo = n.dry_run ? mayor : todos.find((x) => x.dry_run !== true)
      let version = !n.dry_run && mayor ? Number(mayor.version_encargo ?? 1) + 1 : 1
      let salaRef = n.sala_ref
      if (n.cambios_del_dueno) {
        // 29-oct · el dueño devolvió una pieza CERRADA: versión siguiente, fuera del tope de 3 versiones (su límite propio son 5 rondas, lo vigila quien llama); jamás sobre un encargo vivo, fallido o de ensayo
        // un intento anterior que murió al abrir (ver `esIntentoFallidoDeCambios`) no ocupa el lugar de la pieza cerrada: se mide contra la última real que no sea uno de ellos
        const vigente = todos.find((x) => x.dry_run !== true && !esIntentoFallidoDeCambios(x))
        if (!vigente || (vigente.estado !== 'cerrado' && vigente.estado !== 'cerrado_por_tope')) return { ok: false as const, error: 'cambios_del_dueno: no hay una pieza real cerrada que devolver' }
        version = Number(mayor?.version_encargo ?? 1) + 1
        salaRef = { ...(n.sala_ref ?? {}), cambios_del_dueno: n.cambios_del_dueno }
      } else if (n.re_revision) {
        // 30-oct · re-revisar: solo la ÚLTIMA versión real, y cerrada; la versión siguiente queda fuera del tope de 3 (no es un intento de la mesa). Si una re-revisión sigue viva, la última ya no está cerrada y esta no abre.
        const vigente = todos.find((x) => x.dry_run !== true && !esIntentoFallidoDeCambios(x))
        if (!vigente || vigente.id !== n.re_revision.desde_encargo || (vigente.estado !== 'cerrado' && vigente.estado !== 'cerrado_por_tope')) return { ok: false as const, error: 're_revision: la pieza no es la última versión real cerrada del brief' }
        version = Number(mayor?.version_encargo ?? 1) + 1
        salaRef = { ...(n.sala_ref ?? {}), re_revision: n.re_revision }
      } else if (n.rearmado) {
        // 29-nov · M11a · rearmar: la misma regla que la re-revisión (solo la ÚLTIMA versión real, y cerrada; fuera del tope de 3)
        const vigente = todos.find((x) => x.dry_run !== true && !esIntentoFallidoDeCambios(x))
        if (!vigente || vigente.id !== n.rearmado.desde_encargo || (vigente.estado !== 'cerrado' && vigente.estado !== 'cerrado_por_tope')) return { ok: false as const, error: 'rearmado: la pieza no es la última versión real cerrada del brief' }
        version = Number(mayor?.version_encargo ?? 1) + 1
        salaRef = { ...(n.sala_ref ?? {}), rearmado: n.rearmado }
      } else if (ultimo) {
        // 11-nov · regla (b) · el tope cuenta INTENTOS sobre las versiones reales del brief (una cortada por causa nuestra no cuenta), con el único conteo de `reapertura.ts`
        const d = decidirReapertura(rastroDe(ultimo), todos.filter((x) => x.dry_run !== true).map(rastroDe), n.reabrir_causa)
        if (d.accion === 'devolver') return { ok: true as const, encargo: aEncargo(ultimo), nuevo: false }
        version = n.dry_run ? d.version : Math.max(d.version, Number(mayor?.version_encargo ?? 1) + 1)
        if (d.por_causa) salaRef = { ...(n.sala_ref ?? {}), reapertura: { causa_corregida: d.por_causa, desde_version: Number(ultimo.version_encargo ?? 1), estado_anterior: String(ultimo.estado), gasto_anterior_usd: Number(ultimo.gasto_usd ?? 0) } }
      }
      // 19-nov · VARIAS CAMPAÑAS · de qué campaña es: la del sobre · si no viene, la de la versión anterior del mismo brief · si tampoco, la de su fila del calendario
      const campana = n.campana_id ?? (typeof mayor?.campana_id === 'string' ? mayor.campana_id : null) ?? (await campanaDeLaFila(db, salaRef))
      const fila = { client_id: n.client_id, ...(campana ? { campana_id: campana } : {}), parte_id: n.parte_id, brief_id: n.brief_id, tipo_de_grupo: n.tipo_de_grupo, familia: n.familia, version_encargo: version, estado: 'abierto', estado_del_motor: n.estado_del_motor, tope_usd: n.tope_usd, dry_run: n.dry_run, prueba: n.prueba, sala_ref: salaRef }
      let r = await db.from('oficina_encargos').insert(fila).select('*').single()
      // 19-nov · 🟡 de CC7 en #1245: la campaña es una ETIQUETA, nunca frena una pieza · si la campaña no existe (FK, 23503) el encargo nace igual, sin campaña
      if (r.error?.code === SIN_CAMPANA && campana) {
        const { campana_id: _sin, ...sinCampana } = fila as Record<string, unknown>
        r = await db.from('oficina_encargos').insert(sinCampana).select('*').single()
      }
      if (!r.error) return { ok: true as const, encargo: aEncargo(r.data as Fila), nuevo: true }
      if (r.error.code === DUPLICADO) {
        const e = await db.from('oficina_encargos').select('*').eq('parte_id', n.parte_id).eq('brief_id', n.brief_id).eq('tipo_de_grupo', n.tipo_de_grupo).eq('version_encargo', version).limit(1)
        const f = (e.data as Fila[] | null)?.[0]
        if (f) return { ok: true as const, encargo: aEncargo(f), nuevo: false }
      }
      return { ok: false as const, error: r.error.message }
    },
    // 11-nov · regla (b) · las versiones REALES del mismo brief y grupo (para el aviso del tope y el del techo de cortadas al cerrar fallido)
    async hermanosDe(enc): Promise<RastroDeEncargo[]> {
      const d = ok(await db.from('oficina_encargos').select('estado,gasto_usd,version_encargo,estado_del_motor').eq('parte_id', enc.parte_id).eq('brief_id', enc.brief_id).in('tipo_de_grupo', gruposHermanos(enc.tipo_de_grupo)).eq('dry_run', false).order('version_encargo', { ascending: false }).limit(50), 'leer las versiones del brief') as Fila[] | null
      return (d ?? []).map(rastroDe)
    },
    async leerEncargo(id) {
      const d = ok(await db.from('oficina_encargos').select('*').eq('id', id).limit(1), 'leer el encargo') as Fila[] | null
      return d?.[0] ? aEncargo(d[0]) : null
    },
    async turnoAbierto(encargoId): Promise<TurnoRegistrado | null> {
      const d = ok(await db.from('oficina_turnos').select('n,paso,tipo,agente,estado,dispatch_key,cost_usd').eq('encargo_id', encargoId).eq('estado', 'corriendo').order('n', { ascending: false }).limit(1), 'leer el paso abierto') as Fila[] | null
      const f = d?.[0]
      return f ? { n: Number(f.n), paso: String(f.paso), tipo: String(f.tipo), agente: (f.agente as string | null) ?? null, estado: 'corriendo', dispatch_key: (f.dispatch_key as string | null) ?? null, cost_usd: Number(f.cost_usd ?? 0) } : null
    },
    async acusarTurno(encargoId, n, ejecucion) {
      // condicional en la base: solo gana quien lo toma mientras el turno sigue corriendo y sin dueño
      const u = await db.from('oficina_turnos').update({ workflow_execution_id: ejecucion }).eq('encargo_id', encargoId).eq('n', n).eq('estado', 'corriendo').is('workflow_execution_id', null).select('id')
      if (u.error) throw new Error(`acusar el paso: ${u.error.message}`)
      if (((u.data as Fila[] | null) ?? []).length > 0) return 'tomado' as const
      const t = ok(await db.from('oficina_turnos').select('estado').eq('encargo_id', encargoId).eq('n', n).limit(1), 'leer el paso acusado') as Fila[] | null
      return t?.[0]?.estado === 'corriendo' ? ('ya_tomado' as const) : ('no_abierto' as const)
    },
    async guardar(c: Cambios) {
      const patch: Fila = { estado_del_motor: c.estado_del_motor, gasto_usd: c.gasto_usd }
      if (c.estado) { patch.estado = c.estado; if (c.estado === 'cerrado' || c.estado === 'cerrado_por_tope' || c.estado === 'fallido') patch.cerrado_en = new Date().toISOString() }
      if (c.con_desacuerdo !== undefined) patch.con_desacuerdo = c.con_desacuerdo
      if (c.imagen_generada !== undefined) patch.imagen_generada = c.imagen_generada
      if (c.salida_output_id !== undefined) patch.salida_output_id = c.salida_output_id
      if (c.hitl_queue_id !== undefined) patch.hitl_queue_id = c.hitl_queue_id
      ok(await db.from('oficina_encargos').update(patch).eq('id', c.encargo_id), 'actualizar el encargo')
      let turnoId: number | null = null
      if (c.turno) {
        const t = c.turno
        const fila = { encargo_id: c.encargo_id, n: t.n, paso: t.paso, tipo: t.tipo, agente: t.agente, estado: t.estado, dispatch_key: t.dispatch_key, workflow_execution_id: t.workflow_execution_id ?? null, cost_usd: t.cost_usd, tokens_in: t.tokens_in ?? null, tokens_out: t.tokens_out ?? null, error: t.error ?? null, ...(t.estado === 'corriendo' ? { inicio: new Date().toISOString() } : { fin: new Date().toISOString() }) }
        const r = await db.from('oficina_turnos').upsert(fila, { onConflict: 'encargo_id,n' }).select('id').single()
        turnoId = r.error ? null : Number((r.data as Fila).id)
        if (r.error) throw new Error(`guardar el paso: ${r.error.message}`)
      }
      if (c.artefacto) {
        const a = c.artefacto
        const r = await db.from('oficina_artefactos').insert({ encargo_id: c.encargo_id, turno_id: turnoId, tipo: a.tipo, version: a.version, contenido: a.contenido, sha256: a.sha256, autor: a.autor })
        if (r.error && r.error.code !== DUPLICADO) throw new Error(`guardar el artefacto: ${r.error.message}`)
      }
      if (c.fichas?.length) {
        const filas = c.fichas.map((f) => ({ encargo_id: c.encargo_id, ficha_id: f.id, turno_id: turnoId, origen: f.origen, donde: f.donde, gravedad: f.gravedad, que: f.que ?? null, contra_que: f.contra_que ?? null, propuesta: f.propuesta ?? null, estado: f.estado, razon: f.razon ?? null }))
        ok(await db.from('oficina_fichas').upsert(filas, { onConflict: 'encargo_id,ficha_id' }), 'guardar las fichas')
      }
      for (const g of c.gastos ?? []) {
        const r = await db.from('oficina_gastos').insert({ encargo_id: c.encargo_id, turno_id: turnoId, concepto: g.concepto, ref_tabla: g.ref_tabla, ref_id: g.ref_id, cost_usd: g.cost_usd, base: g.base })
        if (r.error && r.error.code !== DUPLICADO) throw new Error(`guardar el gasto: ${r.error.message}`) // una imagen/invocación ya sumada no se suma otra vez
      }
      for (const u of c.usos_de_fotos ?? []) {
        const enc = ok(await db.from('oficina_encargos').select('client_id').eq('id', c.encargo_id).limit(1), 'leer el cliente del encargo') as Fila[] | null
        const r = await db.from('oficina_uso_de_fotos').insert({ client_id: enc?.[0]?.client_id, foto_id: u.foto_id, encargo_id: c.encargo_id, rol: u.rol })
        if (r.error && r.error.code !== DUPLICADO) throw new Error(`guardar el uso de la foto: ${r.error.message}`)
      }
    },
    async anotarGastoDeCopia({ encargo_id, gasto }) {
      // 1 · la fila del gasto: el índice único (ref_tabla, ref_id) hace que la MISMA ejecución reenviada no se sume dos veces
      const g = await db.from('oficina_gastos').insert({ encargo_id, turno_id: null, concepto: gasto.concepto, ref_tabla: gasto.ref_tabla, ref_id: gasto.ref_id, cost_usd: gasto.cost_usd, base: gasto.base })
      if (g.error?.code === DUPLICADO) return 'ya_estaba' as const
      if (g.error) throw new Error(`anotar el gasto de la copia: ${g.error.message}`)
      // 2 · la suma del encargo, CONDICIONAL al gasto que se leyó (si otro la cambió entre medio, se relee y se reintenta; hasta 3 veces)
      for (let i = 0; i < 3; i++) {
        const d = ok(await db.from('oficina_encargos').select('gasto_usd,estado_del_motor').eq('id', encargo_id).limit(1), 'leer el gasto del encargo') as Fila[] | null
        const f = d?.[0]
        if (!f) throw new Error(`anotar el gasto de la copia: encargo ${encargo_id} inexistente`)
        const motor = (f.estado_del_motor ?? {}) as Record<string, unknown>
        const total = +(Number(motor.gasto_usd ?? f.gasto_usd ?? 0) + gasto.cost_usd).toFixed(6)
        const u = await db.from('oficina_encargos').update({ gasto_usd: total, estado_del_motor: { ...motor, gasto_usd: total } }).eq('id', encargo_id).eq('gasto_usd', f.gasto_usd as number).select('id')
        if (u.error) throw new Error(`sumar el gasto de la copia: ${u.error.message}`)
        if (((u.data as Fila[] | null) ?? []).length > 0) return 'anotado' as const
      }
      throw new Error('sumar el gasto de la copia: el encargo cambió tres veces seguidas mientras se sumaba (la fila del gasto ya quedó anotada)')
    },
  }
}
