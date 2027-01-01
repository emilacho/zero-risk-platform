/**
 * 1-ene · ORDEN de Emilio (fila 28) · ENCENDER «LOS CAMBIOS POR DENTRO» (M11, #1403) en `video_mesa` · CC5.
 * La migración `202701012100` hace sobre la plantilla viva lo mismo que `conCambiosPorDentro(pl)` del código: `interpretar_cambio` y `aplicar_cambio`
 * justo antes de `video`, margen + 4, tope + 0,90 y `limites.video.cambios_por_dentro: true`. **GASTA (el editor, hasta US$ 0,90 por «Pedir cambios»):
 * no se aplica sin el «dale» de Emilio.**
 * Sin base: se leen del SQL los 2 pasos y se simulan sobre la FOTO de la fila viva (video_mesa v28, 29 pasos, leída el 31-dic; antes de aplicar hay que
 * volver a leerla, porque CC7 enciende hoy las filas 8, 19 y 21). Vara de 3 eslabones en seco por el orquestador de verdad con esa plantilla:
 *  (1) lo VE: «Pedir cambios» siembra el turno del editor (`interpretar_cambio`) en vez de abrir la mesa;
 *  (2) lo USA: un cambio de montaje se aplica sin gastar más y un cambio que rehace lo pagado cierra `cotizado`; su «Dale» va por la mesa;
 *  (3) lo OMITE: apagada (la viva de hoy), «Pedir cambios» abre la mesa como siempre. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { crearPuertos } from '../adaptadores'
import { TIPO_PIEZA_DE_OFICINA_BANDEJA } from '../cambios-del-dueno'
import { pedirCambios } from '../cambios'
import { decidirCotizacion } from '../cotizacion-del-cambio'
import { recibirResultado } from '../orquestador'
import { validarPlantilla } from '../plantilla'
import { siguientePaso } from '../motor'
import { PASOS_QUE_SALTA_EL_REARMADO, type Plantilla } from '../tipos'
import { cambiosPorDentroEncendidos, conCambiosPorDentro, PASO_APLICAR_CAMBIO, PASO_INTERPRETAR_CAMBIO, pasosDelCambio, TOPE_DE_INTERPRETAR_USD } from '../video/cambio'
import { DbFalsa } from './dbfalsa'
import { CLIENTE, PARTE, PARTE_REAL } from './memoria'
import { DIRECTORIO } from './mesa-memoria'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202701012100_oficina_video_mesa_enciende_cambios_por_dentro.sql')
const VUELTA = leer('reversas', '202701012100_oficina_video_mesa_enciende_cambios_por_dentro_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo t[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v28-2026-12-31-revision-de-cada-clip.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>

const RE_PASO = new RegExp(String.raw`SELECT '(\{[^\n]*\})'::jsonb,\n\s+e\.o \* 10 - (\d) FROM jsonb_array_elements\(t\.pasos\) WITH ORDINALITY AS e\(p, o\) WHERE e\.p->>'clave' = '([a-z_]+)'`, 'g')
/** los 2 pasos del SQL: cada uno con el paso ANTES del que va y cuánto antes (mayor = más lejos) */
const pasosDelSql = () => Array.from(elUpdate(IDA).matchAll(RE_PASO), (m) => ({ antes_de: m[3], k: Number(m[2]), paso: JSON.parse(m[1].replace(/''/g, "'")) as Plantilla['pasos'][number] }))

/** lo que hace el SET de la ida, leído del SQL */
function idaSimulada(f: Fila): Fila {
  const u = elUpdate(IDA)
  expect(u).toContain(`'{margen}', to_jsonb((t.limites->>'margen')::numeric + 4)),`)
  expect(u).toContain(`'{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric + 2 * 0.45, 4))),`)
  expect(u).toContain(`'{video}', (t.limites->'video') || '{"cambios_por_dentro": true}'::jsonb),`)
  const nuevos = pasosDelSql()
  const pasos = f.pasos.flatMap((p) => [...nuevos.filter((x) => x.antes_de === p.clave).sort((a, b) => b.k - a.k).map((x) => x.paso), p])
  return { ...f, pasos, version: f.version + 1, limites: { ...f.limites, margen: f.limites.margen + 4, tope_encargo_usd: +(f.limites.tope_encargo_usd + 2 * 0.45).toFixed(4), video: { ...video(f), cambios_por_dentro: true } } }
}
/** lo que hace el SET de la reversa, leído del SQL */
function vueltaSimulada(f: Fila): Fila {
  const u = elUpdate(VUELTA)
  expect(u).toContain(`NOT IN ('interpretar_cambio', 'aplicar_cambio')),`)
  expect(u).toContain(`'{margen}', to_jsonb((t.limites->>'margen')::numeric - 4)),`)
  expect(u).toContain(`'{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric - 2 * 0.45, 4))),`)
  expect(u).toContain(`'{video}', (t.limites->'video') - 'cambios_por_dentro'),`)
  const { cambios_por_dentro: _c, ...resto } = video(f)
  void _c
  return { ...f, pasos: f.pasos.filter((p) => p.clave !== PASO_INTERPRETAR_CAMBIO && p.clave !== PASO_APLICAR_CAMBIO), version: f.version + 1,
    limites: { ...f.limites, margen: f.limites.margen - 4, tope_encargo_usd: +(f.limites.tope_encargo_usd - 2 * 0.45).toFixed(4), video: resto } }
}
const ENCENDIDA = idaSimulada(viva())

describe('CC5 · fila 28 · 1 · la foto viva y la migración contra su gemela en código', () => {
  it('la foto es video_mesa v28, 29 pasos, un solo `video`, sin `verificar_cortes` y con los cambios por dentro apagados', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 28, activo: true })
    expect(VIVA.pasos).toHaveLength(29)
    expect(VIVA.pasos.filter((p) => p.clave === 'video')).toHaveLength(1)
    expect(VIVA.pasos.some((p) => p.clave === 'verificar_cortes')).toBe(false)
    expect(cambiosPorDentroEncendidos(VIVA)).toBe(false)
  })
  it('🔴 los 2 pasos del SQL son IGUALES a `pasosDelCambio()` y van justo antes de `video`, en ese orden', () => {
    const s = pasosDelSql()
    expect(s.map((x) => x.antes_de)).toEqual(['video', 'video'])
    expect(s.sort((a, b) => b.k - a.k).map((x) => x.paso)).toEqual(pasosDelCambio())
  })
  it('🔴 la ida sobre la viva = `conCambiosPorDentro(viva)` (más la versión), y la plantilla no trae errores nuevos', () => {
    const { version: v1, ...ida } = ENCENDIDA
    const { version: v0, ...codigo } = conCambiosPorDentro(viva()) as Fila
    expect(ida).toEqual(codigo)
    expect([v0, v1]).toEqual([28, 29])
    const i = ENCENDIDA.pasos.findIndex((p) => p.clave === 'video')
    expect(ENCENDIDA.pasos.slice(i - 3, i + 1).map((p) => p.clave)).toEqual(['pedido', PASO_INTERPRETAR_CAMBIO, PASO_APLICAR_CAMBIO, 'video'])
    expect(ENCENDIDA.limites).toMatchObject({ margen: 1160, tope_encargo_usd: 48.15 })
    expect(cambiosPorDentroEncendidos(ENCENDIDA)).toBe(true)
    // el revisor de plantillas (solo lo usan las pruebas) marca lo mismo que en la gemela en código: `cambio_pedido` lo siembra «Pedir cambios» (no un paso),
    // `aplicar_cambio` lo enruta orquestador-video.ts y las vueltas de mirar_video y jefatura (a la mesa) «envuelven» la del cambio. Esas dos no pueden correr
    // en un cambio: aplicado → marca `rearmado` (el motor salta agentes y jefatura, prueba 2a); cotizado → cierra; falla sin vuelta → fallido
    expect(validarPlantilla(ENCENDIDA)).toEqual(validarPlantilla(conCambiosPorDentro(viva())))
    expect(validarPlantilla(ENCENDIDA).filter((x) => !validarPlantilla(VIVA).includes(x)).sort()).toEqual([
      'las vueltas de «aplicar_cambio» y «jefatura» se solapan o se anidan',
      'las vueltas de «aplicar_cambio» y «mirar_video» se solapan o se anidan',
      'paso «aplicar_cambio»: el artefacto «cambio_pedido» no lo produce ningún paso',
      'paso «aplicar_cambio»: función «aplicar_cambio» no registrada',
      'paso «interpretar_cambio»: el artefacto «cambio_pedido» no lo produce ningún paso',
    ])
  })
  it('🔴 el gasto nuevo es solo el editor: US$ 0,45 por llamada, la aplicación US$ 0 y una sola vuelta', () => {
    const [i, a] = pasosDelCambio()
    expect([i.tope_usd, a.tope_usd, a.vuelve_a?.max]).toEqual([TOPE_DE_INTERPRETAR_USD, 0, 1])
    expect(TOPE_DE_INTERPRETAR_USD).toBe(0.45)
  })
  it('🔴 la reversa deja la viva idéntica (salvo la versión, que sube otra vez)', () => {
    const { version, ...vuelta } = vueltaSimulada(ENCENDIDA)
    const { version: v0, ...antes } = viva()
    expect(vuelta).toEqual(antes)
    expect([v0, version]).toEqual([28, 30])
  })
  it('🔴 la ida y la reversa bloquean los encargos y se niegan con CUALQUIER encargo vivo (la guarda va dentro del UPDATE, sin filtro por familia)', () => {
    for (const s of [IDA, VUELTA]) {
      expect(s.indexOf('LOCK TABLE public.oficina_encargos IN SHARE MODE')).toBeGreaterThan(0)
      expect(s.indexOf('LOCK TABLE')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo t'))
      expect(elUpdate(s)).toMatch(/AND NOT EXISTS \(SELECT 1 FROM public\.oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)\);/)
    }
  })
})

// ───── el motor de verdad con la plantilla viva encendida (y apagada)
const HITL = '22222222-2222-4222-8222-222222222222'
const ENC = '33333333-3333-4333-8333-333333333333'
const LINEA = { version: 1, relacion: '9:16', resolucion: '720p', clips: [{ n: 1, url: 'https://b.test/1.mp4', cortar_a_s: 4 }, { n: 2, url: 'https://b.test/2.mp4', cortar_a_s: 4 }], textos: [], cierre: null, subtitulos: null }
const art = (datos: Record<string, unknown>) => ({ version: 1, version_consumida: 1, datos })
const mundo = (pl: Fila) => new DbFalsa()
  .semilla('clients', [{ id: CLIENTE, name: 'C', config: {} }])
  .semilla('client_brand_books', [{ client_id: CLIENTE, version: 1, voice_description: 'Tutea siempre', forbidden_words: [] }])
  .semilla('client_social_images', [])
  .semilla('client_historical_outputs', [{ id: PARTE, client_id: CLIENTE, output_type: 'campaign_brief_pack', content: PARTE_REAL }])
  .semilla('oficina_directorio', DIRECTORIO as never)
  .semilla('oficina_mesa_aportes', [])
  .semilla('oficina_config', [{ id: 1, estado: 'encendida', familias_activas: ['video_mesa'], clientes_ensayo: [] }])
  .semilla('oficina_tipos_de_grupo', [{ tipo: 'video', familia: pl.familia, clase: pl.clase, pasos: pl.pasos, indicaciones: pl.indicaciones, limites: pl.limites, activo: true, version: pl.version }])
  .semilla('hitl_queue', [{ id: HITL, type: TIPO_PIEZA_DE_OFICINA_BANDEJA, status: 'pending', client_id: CLIENTE, metadata: { parte_id: PARTE, brief_id: 'BRF-0003' } }])
  .semilla('oficina_encargos', [{ id: ENC, hitl_queue_id: HITL, client_id: CLIENTE, parte_id: PARTE, brief_id: 'BRF-0003', tipo_de_grupo: 'video', familia: pl.familia, version_encargo: 1, estado: 'cerrado', gasto_usd: 2, tope_usd: 3, dry_run: false, sala_ref: { _journey_id: 'j1' },
    estado_del_motor: { ultimo: pl.pasos.length - 1, pasos_ejecutados: pl.pasos.length, gasto_usd: 2, vueltas: {}, fichas: [], artefactos: { encargo: art({ brief: { texto: 'reel del encocado', red: 'instagram', formato: 'reel' } }), video: art({ compuesto: { compuesto: true, linea: LINEA } }) } } }])
/** Slack de mentira y el brazo de video que solo COTIZA (US$ 0 reales) */
function puertos(db: DbFalsa) {
  const f = (async (url: string) => new Response(String(url).includes('slack.com') ? JSON.stringify({ ok: true, ts: 't1' }) : '{}', { status: String(url).includes('slack.com') ? 200 : 404 })) as typeof fetch
  const P = crearPuertos(db as never, { baseUrl: 'https://app.test', internalKey: 'k', slackToken: 'xoxb-falso', slackCanalAlertas: 'C-ALERTAS', slackCanalHilo: 'C-OFICINA' } as never, f)
  return { ...P, video: { ...(P.video ?? {}), async cotizar() { return { ok: true, costo_estimado_usd: 0.5 } } } } as typeof P
}
const pedido = { hitl_id: HITL, comentario: 'El plato primero', laminas: [], reviewer: 'emilio' }

describe('CC5 · fila 28 · 2 · vara de 3 eslabones en seco con la viva encendida', () => {
  it('🔴 (1) LO VE: «Pedir cambios» siembra el turno del editor y la pieza de hoy sigue pendiente', async () => {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const r = await pedirCambios(db as never, P, pedido)
    expect(r.status).toBe(200)
    expect(r.cuerpo).toMatchObject({ por_dentro: true })
    expect((r.cuerpo.turno as { paso: string }).paso).toBe(PASO_INTERPRETAR_CAMBIO)
    expect(db.tablas['hitl_queue'].find((h) => h.id === HITL)?.status).toBe('pending')
  })
  it('🔴 (2a) LO USA · montaje: el editor corta un clip y el cambio se aplica sin cotizar (el motor sigue a `video`)', async () => {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const r = await pedirCambios(db as never, P, pedido)
    const t = r.cuerpo.turno as { n: number }
    const sal = await recibirResultado(P, String(r.cuerpo.encargo_id), t.n, { texto: JSON.stringify({ camino: 'montaje', que_hace: ['corto el primer clip'], linea: { clips: [{ n: 1, cortar_a_s: 3 }], textos: [] } }), costo_usd: 0.19 } as never)
    expect(sal.cuerpo).not.toMatchObject({ estado: 'cotizado' })
    const e = db.tablas['oficina_encargos'].find((x) => x.id === r.cuerpo.encargo_id)!
    expect((e.estado_del_motor as { artefactos: Record<string, { datos: { aplicado?: unknown } }> }).artefactos.cambio.datos.aplicado).toBe(true)
    // y queda la marca de rearmado: el motor ya no corre agentes ni la jefatura, así que mirar_video y jefatura no pueden volver a la mesa (gasto sin «Dale»)
    const em = e.estado_del_motor as Parameters<typeof siguientePaso>[0]
    expect(em.artefactos.rearmado?.datos).toMatchObject({ cambio: true })
    const sig = siguientePaso(em, ENCENDIDA)
    const quedan = ENCENDIDA.pasos.slice(em.ultimo + 1)
    expect(quedan.some((p) => p.clave === 'mirar_video')).toBe(true)
    expect(sig.accion === 'ejecutar' ? ['agente', 'jefatura'].includes(sig.paso.tipo) : false).toBe(false)
    const rearmadoSalta = quedan.filter((p) => p.clave === 'mirar_video' || p.clave === 'jefatura').map((p) => p.tipo)
    expect(rearmadoSalta.every((x) => PASOS_QUE_SALTA_EL_REARMADO.has(x))).toBe(true)
  })
  it('🔴 (2b) LO USA · rehacer lo pagado: cierra `cotizado` sin gastar más; el «Dale» abre la mesa una vez, sin volver al editor', async () => {
    const db = mundo(ENCENDIDA); const P = puertos(db)
    const r = await pedirCambios(db as never, P, pedido)
    const t = r.cuerpo.turno as { n: number }
    const sal = await recibirResultado(P, String(r.cuerpo.encargo_id), t.n, { texto: JSON.stringify({ camino: 'mesa', que_hace: ['otra historia'], motivo: 'pide otra idea' }), costo_usd: 0.19 } as never)
    expect(sal.cuerpo).toMatchObject({ estado: 'cotizado' })
    const d = await decidirCotizacion(db as never, P, { encargo_id: String(r.cuerpo.encargo_id), accion: 'dale', reviewer: 'emilio' })
    expect(d.status).toBe(200)
    expect((d.cuerpo.turno as { paso: string }).paso).toMatch(/^mesa:/)
    expect(db.tablas['hitl_queue'].find((h) => h.id === HITL)?.status).toBe('edited')
  })
  it('🔴 (3) LO OMITE: con la viva de hoy (apagada), «Pedir cambios» abre la mesa como siempre y no hay turno del editor', async () => {
    const db = mundo(viva()); const P = puertos(db)
    const r = await pedirCambios(db as never, P, pedido)
    expect(r.status).toBe(200)
    expect(r.cuerpo.por_dentro).toBeUndefined()
    expect((r.cuerpo.turno as { paso: string }).paso).toMatch(/^mesa:/)
    expect((db.tablas['oficina_turnos'] ?? []).some((x) => x.paso === PASO_INTERPRETAR_CAMBIO)).toBe(false)
  })
})
