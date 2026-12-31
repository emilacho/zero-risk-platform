/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 19 · ENCENDER «CADA EFECTO EN SU CUADRO, MIRANDO EL VIDEO ARMADO» (M6 A, #1424 de CC3) en `video_mesa` · CC5 (Lenovo 07:58Z).
 * La migración `202612310900` hace sobre la plantilla viva lo mismo que `conEfectosMirando(pl, 'creative-director-mesa')` del código: 5 pasos justo antes de
 * `cuadros_video`, las 2 reglas de quien coloca al final de las del director, el margen − 5 y `limites.video.efectos_mirando: true`, y además pone el tope de
 * cada paso del agente en US$ 0,10 (3 lotes = US$ 0,30 por pasada, el techo de CC3). **GASTA: no se aplica sin el «dale» de Emilio.**
 * Sin base: se leen del SQL los 5 pasos y las 2 reglas y se simulan sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v28-2026-12-31-efectos-mirando.json`,
 * video_mesa v28 de 29 pasos, leída con GET el 31-dic a las 08:59Z; 0 encargos vivos). Vara de 3 eslabones en seco con esa plantilla:
 *  (1) lo VE: el turno del director sale con las tiras como imágenes, su indicación y el tope del paso;
 *  (2) lo USA: por el motor de verdad, el director mueve el efecto y se pone UNA vez sobre el video terminado (solo sonido), en su golpe;
 *  (3) lo OMITE: sin respuesta, el efecto queda en el segundo de la hoja con su ficha y el encargo sigue; apagada (la viva de hoy), ni pasos ni turno. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { datos } from '../ayudas'
import { avanzar, pedidoDe, recibirResultado } from '../orquestador'
import { armarPedidoV, ejecutarCodigoV, procesarValorV, sinColocacionV } from '../orquestador-video'
import { siguientePaso, registrarPaso } from '../motor'
import { validarPlantilla } from '../plantilla'
import { coberturaDelTope } from '../topes-por-duracion'
import type { Puertos } from '../puertos'
import type { Estado, Plantilla } from '../tipos'
import {
  AGENTE_QUE_COLOCA_EN_LA_MESA, INDICACION_DE_LA_COLOCACION, PASO_PONER_EFECTOS, PASO_TIRAS_DE_EFECTOS, conEfectosMirando, efectosMirandoEncendido, efectosVanDespues, pasoDeColocar,
} from '../video/efectos-mirando'
import type { LockDelKit } from '../../voz/kit'
import { crearMemoria } from './memoria'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310900_oficina_video_mesa_enciende_efectos_mirando.sql')
const VUELTA = leer('reversas', '202612310900_oficina_video_mesa_enciende_efectos_mirando_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo t[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]
const sinComillas = (s: string) => s.replace(/''/g, "'")

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v28-2026-12-31-efectos-mirando.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>
const AG = AGENTE_QUE_COLOCA_EN_LA_MESA
const CLAVES = [PASO_TIRAS_DE_EFECTOS, pasoDeColocar(0), pasoDeColocar(1), pasoDeColocar(2), PASO_PONER_EFECTOS]
const TOPE = 0.1

/** los 5 pasos del SQL, con su desplazamiento (`e.o * 10 - k` junto a `cuadros_video`: k mayor = antes) */
function pasosDelSql(): Array<{ k: number; paso: Plantilla['pasos'][number] }> {
  const u = elUpdate(IDA)
  const r = [...u.matchAll(/SELECT '(\{[^\n]*\})'::jsonb,\n\s+e\.o \* 10 - (\d) FROM jsonb_array_elements\(t\.pasos\) WITH ORDINALITY AS e\(p, o\) WHERE e\.p->>'clave' = 'cuadros_video'/g)]
  return r.map((m) => ({ k: Number(m[2]), paso: JSON.parse(sinComillas(m[1])) }))
}
const reglasDelSql = () => JSON.parse(sinComillas(/indicaciones = jsonb_set\(t\.indicaciones, '\{creative-director-mesa\}', \(t\.indicaciones->'creative-director-mesa'\) \|\| '(\[[^\n]*\])'::jsonb\),/.exec(elUpdate(IDA))![1]))

/** lo que hace el SET de la ida, leído del SQL */
function idaSimulada(f: Fila): Fila {
  const u = elUpdate(IDA)
  expect(u).toContain(`limites = jsonb_set(jsonb_set(t.limites, '{margen}', to_jsonb((t.limites->>'margen')::numeric - 5)), '{video}', (t.limites->'video') || '{"efectos_mirando": true}'::jsonb),`)
  expect(u).toContain('version = t.version + 1')
  const nuevos = pasosDelSql().sort((a, b) => b.k - a.k).map((x) => x.paso)
  const pasos = f.pasos.flatMap((p) => (p.clave === 'cuadros_video' ? [...nuevos, p] : [p]))
  return { ...f, pasos, version: f.version + 1, indicaciones: { ...f.indicaciones, [AG]: [...f.indicaciones[AG], ...reglasDelSql()] },
    limites: { ...f.limites, margen: f.limites.margen - 5, video: { ...video(f), efectos_mirando: true } } }
}
const RE_CLAVES_FUERA = new RegExp(String.raw`WHERE coalesce\(e\.p->>'clave', ''\) NOT IN \(([^)]*)\)\),`)
const RE_REGLAS_FUERA = new RegExp(String.raw`WHERE coalesce\(r\.x->>'regla', ''\) NOT IN \((.*)\)\)\),\n`)
const RE_TEXTO_SQL = new RegExp(String.raw`'((?:[^']|'')*)'`, 'g')
/** lo que hace el SET de la reversa, leído del SQL */
function vueltaSimulada(f: Fila): Fila {
  const u = elUpdate(VUELTA)
  const mClaves = RE_CLAVES_FUERA.exec(u)
  const mReglas = RE_REGLAS_FUERA.exec(u)
  expect(mClaves, 'la reversa no dice qué pasos quita').not.toBeNull()
  expect(mReglas, 'la reversa no dice qué reglas quita').not.toBeNull()
  const fuera = mClaves![1].split(', ').map((x) => x.slice(1, -1))
  const reglas = Array.from(mReglas![1].matchAll(RE_TEXTO_SQL), (m) => sinComillas(m[1]))
  expect(u).toContain(`limites = jsonb_set(jsonb_set(t.limites, '{margen}', to_jsonb((t.limites->>'margen')::numeric + 5)), '{video}', (t.limites->'video') - 'efectos_mirando'),`)
  const { efectos_mirando: _f, ...resto } = video(f)
  void _f
  return { ...f, version: f.version + 1, pasos: f.pasos.filter((p) => !fuera.includes(p.clave)), indicaciones: { ...f.indicaciones, [AG]: f.indicaciones[AG].filter((r) => !reglas.includes(r.regla)) },
    limites: { ...f.limites, margen: f.limites.margen + 5, video: resto } }
}
const encendida = (): Fila => idaSimulada(viva())
/** lo que diría el código: `conEfectosMirando` sobre la viva, con la llave y el tope del agente que pone la migración */
const delCodigo = (): Plantilla => {
  const c = conEfectosMirando(viva(), AG)
  return { ...c, pasos: c.pasos.map((p) => (p.tipo === 'agente' && p.clave.startsWith('colocar_efectos_') ? { ...p, tope_usd: TOPE } : p)), limites: { ...c.limites, video: { ...video(c), efectos_mirando: true } } }
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v28, 29 pasos, activa, con sonido, `cuadros_video` y el director de la mesa, y sin la llave ni los pasos de los efectos mirando', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 28, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    expect(VIVA.limites.margen).toBe(1156)
    expect(video(VIVA).sonido).toBe(true)
    expect(video(VIVA).ultimo_cuadro_continua).toBe(true)
    expect(VIVA.pasos.filter((p) => p.clave === 'cuadros_video')).toHaveLength(1)
    expect(Array.isArray(VIVA.indicaciones[AG])).toBe(true)
    expect('efectos_mirando' in video(VIVA)).toBe(false)
    expect(VIVA.pasos.some((p) => CLAVES.includes(p.clave))).toBe(false)
    expect(efectosMirandoEncendido(VIVA)).toBe(false)
  })
})

describe('202612310900 · la migración: lo mismo que el código, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la viva queda IGUAL a `conEfectosMirando` (+ la llave y el tope 0,10 del agente): 5 pasos antes de `cuadros_video`, 2 reglas, margen − 5; lo demás igual', () => {
    const e = encendida()
    const c = delCodigo()
    expect(e.pasos).toEqual(c.pasos)
    expect(e.indicaciones).toEqual(c.indicaciones)
    expect(e.limites).toEqual(c.limites)
    const i = e.pasos.findIndex((p) => p.clave === 'cuadros_video')
    expect(e.pasos.slice(i - 5, i).map((p) => p.clave)).toEqual(CLAVES)
    expect(e.pasos.length + e.limites.margen).toBe(VIVA.pasos.length + VIVA.limites.margen)
    expect(e.indicaciones[AG]).toEqual([...VIVA.indicaciones[AG], ...INDICACION_DE_LA_COLOCACION])
    expect({ ...e.indicaciones, [AG]: undefined }).toEqual({ ...VIVA.indicaciones, [AG]: undefined })
    expect(e.version).toBe(29)
    expect(e.activo).toBe(true)
  })
  it('🔴 el tope: cada paso del agente US$ 0,10 y los de código 0; la valla al abrir sube exactamente US$ 0,30 (una pasada con los 3 lotes) y el tope de hoy la cubre', () => {
    const e = encendida()
    expect(e.pasos.filter((p) => CLAVES.includes(p.clave)).map((p) => p.tope_usd)).toEqual([0, TOPE, TOPE, TOPE, 0])
    const tope = e.limites.tope_encargo_usd
    const sube = +(coberturaDelTope(e, tope).requerido - coberturaDelTope(viva(), tope).requerido).toFixed(6)
    expect(sube).toBe(0.3)
    expect(coberturaDelTope(viva(), tope).cubre).toBe(true)
    expect(coberturaDelTope(e, tope).cubre).toBe(true)
  })
  it('🔴 la plantilla encendida sigue válida (sin vueltas nuevas ni anidadas) y enciende con `=== true`', () => {
    expect(validarPlantilla(encendida())).toEqual(validarPlantilla(viva()))
    expect(efectosMirandoEncendido(encendida())).toBe(true)
    expect(efectosVanDespues(encendida(), true)).toBe(true)
    expect(efectosVanDespues(viva(), true)).toBe(false)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310900: la llave no quedó en true (booleano)';`)
  })
  it('🔴 la reversa devuelve la fila viva exacta (pasos, indicaciones y límites), version + 1', () => {
    const v = vueltaSimulada(encendida())
    expect(v.pasos).toEqual(VIVA.pasos)
    expect(v.indicaciones).toEqual(VIVA.indicaciones)
    expect(v.limites).toEqual(VIVA.limites)
    expect(v.version).toBe(30)
  })
  it('🔴 la guarda: CUALQUIER encargo vivo de la oficina (también el parado esperando al dueño), dentro del UPDATE, con la tabla bloqueada y la fila tomada; el conteo niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain(`SET LOCAL lock_timeout = '5s';\nLOCK TABLE public.oficina_encargos IN SHARE MODE;\nSELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;`)
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(` WHERE t.familia = 'video_mesa'\n   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));`)
      expect(elUpdate(sql)).not.toMatch(/e\.familia|esperando_dueno|aprobar_propuestas/)
      // 🟡 CC6 09:20Z (u6, v9): ni la ida ni la reversa tocan `activo` (la viva ya está activa: ponerla en true no cambiaría la foto)
      expect(elUpdate(sql)).not.toMatch(/\bactivo\b/)
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310900[^']*hay encargos de la oficina vivos[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toMatch(/IS DISTINCT FROM \(SELECT version \+ 1 FROM antes_r?202612310900\) THEN/)
      expect(s.trim().endsWith(`COMMIT;\nNOTIFY pgrst, 'reload schema';`)).toBe(true)
    }
  })
  it('🔴 la ida se niega, antes del UPDATE, con la llave ya puesta, un paso ya puesto, sin un único `cuadros_video`, sin la lista del director, con una regla repetida o sin margen', () => {
    const s = sinComentarios(IDA)
    const u = s.indexOf('UPDATE public.oficina_tipos_de_grupo t')
    for (const re of [/limites->'video' \? 'efectos_mirando'[^\n]*\) THEN\n {4}RAISE EXCEPTION '[^']*ya existe/, /p->>'clave' IN \('tiras_de_efectos', 'colocar_efectos_1', 'colocar_efectos_2', 'colocar_efectos_3', 'poner_efectos'\)\) > 0 THEN\n {4}RAISE/,
      /p->>'clave' = 'cuadros_video'\) IS DISTINCT FROM 1 THEN\n {4}RAISE/, /jsonb_typeof\(indicaciones->'creative-director-mesa'\)[^\n]*IS DISTINCT FROM 'array' THEN\n {4}RAISE/,
      /r->>'regla' IN \([^\n]*\)\) > 0 THEN\n {4}RAISE/, /\(limites->>'margen'\)::numeric FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) < 5 THEN\n {4}RAISE/]) {
      const m = re.exec(s)
      expect(m, String(re)).not.toBeNull()
      expect(m!.index).toBeLessThan(u)
    }
  })
})

// ───────────────────────── por el MOTOR de verdad, con la plantilla viva encendida (el arnés de CC3, `efectos-mirando.test.ts`, en su forma de la mesa)
const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const LOCK: LockDelKit = {
  hit: { offset_ms: 40, level_db: -9, min_gap_ms: 300, tomas: ['hit_1.wav', 'hit_2.wav'] },
  pop: { offset_ms: 0, level_db: -3, min_gap_ms: 300, tomas: ['pop_1.wav'] },
}
const URLS = Object.fromEntries(['hit_1.wav', 'hit_2.wav', 'pop_1.wav'].map((x) => [x, `${ALM}/kit/${x}`]))
const PLANOS = [{ n: 1, sonido: [{ papel: 'hit' as const, en_s: 0.5, para: 'el cuchillo' }] }, { n: 2, sonido: [{ papel: 'pop' as const, en_s: 1 }] }]
const MUEVE = { efectos: [{ id: 'p1-0', accion: 'mover', cuadro: 'P1-I1-C7', golpe_s: 0.75, motivo: 'el cuchillo toca la tabla' }, { id: 'p2-0', accion: 'dejar', motivo: 'ya cae bien' }] }

function encMesa() {
  const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
  return {
    id: 'enc-1', client_id: 'cli-1', dry_run: false,
    estado_del_motor: {
      ultimo: -1, pasos_ejecutados: 20, gasto_usd: 0, fichas: [], vueltas: {},
      artefactos: {
        encargo: art({ brief: { texto: 'reel', red: 'instagram', formato: 'reel' }, F: {} }),
        video: art({ ok: true, video_url: `${ALM}/mesa/video-final.mp4`, compuesto: { compuesto: true }, aviso: null }),
        guion: art({ planos: PLANOS }),
        pedido_video: art({ envio: { n: 3, planos: [{ n: 2, cortar_a_s: 2.2 }, { n: 1, cortar_a_s: 1.2 }] } }),
      },
    } as unknown as Estado,
  }
}
interface Falsos { unidos: Array<Record<string, unknown>>; tiras: Array<Array<{ plano: number; k: number }>>; llamadas: Array<Record<string, unknown>> }
function puertos(): { P: Puertos; f: Falsos } {
  const f: Falsos = { unidos: [], tiras: [], llamadas: [] }
  const P = {
    ahora: () => new Date('2026-12-31T09:00:00Z'),
    descargar: async () => MP4,
    sacarTiras: async (_b: Buffer, ims: Array<{ plano: number; k: number }>) => { f.tiras.push(ims.map((x) => ({ plano: x.plano, k: x.k }))); return { duracion_s: 3.4, tiras: ims.map((x) => ({ plano: x.plano, k: x.k, bytes: Buffer.from('jpg') })) } },
    guardarArchivos: async (c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `${ALM}/${c}/${x.nombre}`])) }),
    video: {
      kitSonoro: async () => ({ ok: true, lock: LOCK, urls: URLS, carpeta: 'k', nuevo: false }),
      unir: async (p: Record<string, unknown>) => { f.unidos.push(p); return { ok: true as const, bytes: MP4 } },
    },
  } as unknown as Puertos
  return { P, f }
}
/** corre la plantilla desde `tiras_de_efectos` hasta `cuadros_video` con `siguientePaso` y `registrarPaso`; el director responde `agente()` (null = sin respuesta) */
async function correr(pl: Plantilla, agente: () => unknown | null) {
  const { P, f } = puertos()
  const enc = encMesa()
  const desde = pl.pasos.findIndex((p) => p.clave === PASO_TIRAS_DE_EFECTOS)
  let e: Estado = { ...enc.estado_del_motor, ultimo: (desde < 0 ? pl.pasos.findIndex((p) => p.clave === 'cuadros_video') : desde) - 1 }
  const corridos: string[] = []
  for (let guarda = 0; guarda < 20; guarda++) {
    const sig = siguientePaso(e, pl)
    if (sig.accion !== 'ejecutar' || sig.paso.clave === 'cuadros_video') break
    const paso = sig.paso
    corridos.push(paso.clave)
    let res
    if (paso.tipo === 'agente') {
      const p = armarPedidoV(paso, e)!
      f.llamadas.push(pedidoDe({ ...enc, estado_del_motor: e } as never, pl, paso, paso.quien, p, e) as unknown as Record<string, unknown>)
      const v = agente()
      res = v === null ? sinColocacionV(e, paso.clave, 'el agente no respondió (error_max_budget_usd)') : procesarValorV(paso, v as Record<string, unknown>, e, pl)!.res
    } else res = (await ejecutarCodigoV(P, { ...enc, estado_del_motor: e } as never, pl, paso)).res
    e = registrarPaso(e, pl, sig.indice, { ...res, ...(sig.vuelta ? { vuelta: sig.vuelta } : {}) })
  }
  return { e, f, corridos, video: datos(e, 'video') as Record<string, unknown>, fichas: e.fichas.filter((x) => x.donde === 'efectos' && x.estado === 'abierta') }
}
const enS = (u: Record<string, unknown>) => (u.mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)

describe('por el motor · la viva ENCENDIDA (lo ve, lo usa)', () => {
  it('🔴 tiras → el director mueve → los efectos se ponen UNA vez sobre el video terminado (solo sonido), en golpe + adelanto; la llamada lleva el tope 0,10', async () => {
    const r = await correr(encendida(), () => MUEVE)
    expect(r.corridos).toEqual([PASO_TIRAS_DE_EFECTOS, pasoDeColocar(0), PASO_PONER_EFECTOS])
    expect(r.f.llamadas).toHaveLength(1)
    expect(r.f.llamadas[0]).toMatchObject({ agent_name: AG, esquema: 'colocacion_efectos.v1', max_budget_usd: TOPE })
    expect((r.f.llamadas[0].images as unknown[]).length).toBe(r.f.tiras[0].length)
    const ind = String((r.f.llamadas[0].extra as { indicacion_oficina: string }).indicacion_oficina)
    expect(ind).toContain(INDICACION_DE_LA_COLOCACION[0].regla)
    expect(ind).toContain(VIVA.indicaciones[AG][0].regla)
    expect(r.f.unidos).toHaveLength(1)
    expect(r.f.unidos[0]).toMatchObject({ clips: [{ url: `${ALM}/mesa/video-final.mp4`, segundos: 3.4 }], solo_sonido: true })
    expect(enS(r.f.unidos[0])).toEqual([0.79, 2.2])
    expect(String(r.video.video_url)).toMatch(/con-efectos-\d+\.mp4$/)
    expect(r.e.gasto_usd).toBe(0)
  })
})

describe('por el motor · lo OMITE', () => {
  it('🔴 sin respuesta del director: el encargo sigue y los efectos quedan en el segundo de la hoja, con la ficha que lo dice', async () => {
    const r = await correr(encendida(), () => null)
    expect(r.corridos).toEqual([PASO_TIRAS_DE_EFECTOS, pasoDeColocar(0), PASO_PONER_EFECTOS])
    expect(enS(r.f.unidos[0])).toEqual([0.54, 2.2])
    expect(r.fichas.find((x) => String(x.que).includes('pedido 1: no se pudo usar'))).toBeTruthy()
  })
  it('🔴 la viva de hoy (apagada): ni tiras, ni turno del director, ni segunda unión', async () => {
    const r = await correr(viva(), () => MUEVE)
    expect(r.corridos).toEqual([])
    expect(r.f.llamadas).toEqual([])
    expect(r.f.unidos).toEqual([])
  })
})

describe('por el orquestador · el turno sale de la viva encendida', () => {
  it('🔴 `avanzar` saca el turno de `colocar_efectos_1` con las tiras y la indicación; la respuesta buena cierra el paso sin caer el encargo', async () => {
    const pl = encendida()
    const recortada: Plantilla = { ...pl, pasos: pl.pasos.slice(0, pl.pasos.findIndex((p) => p.clave === PASO_PONER_EFECTOS) + 1) }
    const M = crearMemoria({ plantilla: recortada })
    const { P, f } = puertos()
    Object.assign(M.P, { descargar: P.descargar, sacarTiras: P.sacarTiras, video: P.video, guardarArchivos: P.guardarArchivos })
    const base = encMesa()
    const ini = recortada.pasos.findIndex((p) => p.clave === PASO_TIRAS_DE_EFECTOS) - 1
    const enc = { ...base, parte_id: 'parte-1', brief_id: 'b-1', tipo_de_grupo: 'video', familia: recortada.familia, version_encargo: 1, estado: 'en_paso', con_desacuerdo: false, imagen_generada: false, tope_usd: recortada.limites.tope_encargo_usd, gasto_usd: 0, prueba: false, sala_ref: null, salida_output_id: null, hitl_queue_id: null,
      estado_del_motor: { ...base.estado_del_motor, ultimo: ini, pasos_ejecutados: ini + 1 } }
    M.encargos.set(enc.id, enc as never)
    const a = await avanzar(M.P, enc.id)
    expect(a.cuerpo.accion).toBe('esperar')
    const t = a.cuerpo.turno as { n: number; paso: string; pedido: { images: unknown[]; max_budget_usd: number; extra: { indicacion_oficina: string } } }
    expect(t.paso).toBe(pasoDeColocar(0))
    expect(t.pedido.images).toHaveLength(f.tiras[0].length)
    expect(t.pedido.max_budget_usd).toBe(TOPE)
    expect(t.pedido.extra.indicacion_oficina).toContain(INDICACION_DE_LA_COLOCACION[1].regla)
    await recibirResultado(M.P, enc.id, t.n, { texto: JSON.stringify(MUEVE), workflow_execution_id: 'ex-1', costo_usd: 0 })
    expect(M.encargos.get(enc.id)!.estado).not.toBe('fallido')
    expect(enS(f.unidos[0])).toEqual([0.79, 2.2])
  })
})
