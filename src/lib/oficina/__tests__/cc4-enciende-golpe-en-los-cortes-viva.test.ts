/**
 * 31-dic · ORDEN de Emilio (B) · LISTA fila 32 · ENCENDER EL SONIDO DE LOS CORTES (whoosh) en `video_mesa` (#1436, CC4) · herramienta del director, grupo (b).
 * La migración `202612310130` pone SOLO `limites.video.golpe_en_los_cortes: true`. Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva
 * (`fixtures/video-mesa-fila-viva-2026-12-31-golpe-en-los-cortes.json`, video_mesa v19 de 27 pasos, leída con GET el 31-dic; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero, la forma de la prueba de la fila 12: mesa en memoria, brazo, kit y render falsos):
 *  (1) lo VE: el director recibe en su hoja «## Sonido de los cortes» con su ficha; describe, no manda: elige un papel o «no»;
 *  (2) lo LEE: el papel que eligió la propuesta aprobada llega a la unión, en el segundo 0 de cada plano que entra en un corte (4 s y 8 s);
 *  (3) CAMINO: con el director de la viva encendido (los clips sueltos pasan por él y se unen después), la pieza cierra con su mp4.
 *      Con «no» no suena; apagada (la viva de hoy), la hoja no lo ofrece y la unión va como hoy. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { SONIDO_DE_LOS_CORTES, golpeEnLosCortesEncendido } from '../video/golpe-del-corte'
import { directorEncendido } from '../video/director'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310130_oficina_video_mesa_enciende_golpe_en_los_cortes.sql')
const VUELTA = leer('reversas', '202612310130_oficina_video_mesa_enciende_golpe_en_los_cortes_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-2026-12-31-golpe-en-los-cortes.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>

/** lo que hace el SET de la ida: `jsonb_set(limites, '{video,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL */
function idaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{video,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
  expect(m, 'el SET de la ida no tiene la forma esperada').not.toBeNull()
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: { ...video(f), [m![1]]: JSON.parse(m![2]) } } }
}
/** lo que hace el SET de la reversa: `(g.limites->'video') - '<llave>'` */
function vueltaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{video\}', \(g\.limites->'video'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(VUELTA))
  expect(m, 'el SET de la reversa no tiene la forma esperada').not.toBeNull()
  const { [m![1]]: _fuera, ...resto } = video(f)
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: resto } }
}
/** la viva con la ida aplicada (se calcula dentro de cada prueba: si el SQL cambia de forma, cae la prueba con su nombre, no la carga del archivo) */
const encendida = (): Fila => idaSimulada(viva())

// ── el motor entero con la viva + brazo que une (y guarda lo que recibe), kit sonoro y render falsos ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Foto: ninguna']
/** la propuesta 1 lleva lo que el director eligió para los cortes (o nada); las otras dos, «No» */
const PROPUESTA = (k: number, cortes: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...cortes, ...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan'), ...PLANO(3, '8–12 s', 'la mesa puesta'),
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
const CORTES = (que: string) => ['## Sonido de los cortes', que]
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const KIT = async () => ({ ok: true, lock: { 'whoosh.short': { offset_ms: 0, level_db: -3, min_gap_ms: 300, tomas: ['whoosh_1.wav'] }, 'whoosh.long': { offset_ms: 0, level_db: -3, min_gap_ms: 300, tomas: ['whoosh_largo_1.wav'] } }, urls: { 'whoosh_1.wav': 'https://x/kit/whoosh_1.wav', 'whoosh_largo_1.wav': 'https://x/kit/whoosh_largo_1.wav' }, carpeta: 'k', nuevo: false })

function servicioDeRender() {
  const rendir: unknown[] = []
  const R: PuertoDeComposicionDeVideo = {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir(p) { rendir.push(p.pedido); return { ok: true, id: `r-${rendir.length}`, fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  return { R, rendir }
}

type AlUnidor = { mezcla?: { efectos: Array<{ url: string; en_s: number }> } }
/** `apagarAntesDeUnir`: la plantilla se vuelve la viva de hoy (apagada) cuando la propuesta ya está aprobada, antes de que el vigía una (la reversa a mitad del encargo) */
async function conLaViva(pl: Plantilla, cortes1: string[], apagarAntesDeUnir = false) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const alUnidor: AlUnidor[] = []
  const unir0 = b.v.unir!.bind(b.v)
  b.v = { ...b.v, unir: async (p: never) => { alUnidor.push(p); return unir0(p) }, kitSonoro: KIT } as never
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  const r = servicioDeRender()
  M.P.componerVideo = r.R
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') {
      if (t.tipo === 'integrar') integrar.push(t.task)
      return { texto: [PROPUESTA(1, cortes1), PROPUESTA(2, CORTES('No')), PROPUESTA(3, CORTES('No')), ...CITAS].join(S) }
    }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  if (apagarAntesDeUnir) M.plantilla!.plantilla = viva()
  // el vigía da vueltas (cada 5 min de reloj falso) y el motor sigue hasta que deja de esperar al brazo
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const estado = M.encargos.get(id)!.estado_del_motor
  const art = (clave: string) => (estado.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  const golpes = ((art('propuestas_video')?.propuestas ?? []) as Array<{ guion: { golpe_del_corte?: string } }>).map((p) => p.guion.golpe_del_corte ?? null)
  return { ultima, integrar, alUnidor, rendir: r.rendir, art, golpes }
}
/** los efectos de la ÚLTIMA unión (la que arma la pieza): [toma, segundo] */
const efectos = (u: AlUnidor[]) => (u.at(-1)?.mezcla?.efectos ?? []).map((e) => [e.url.split('/').at(-1), e.en_s])

describe('la plantilla viva de la prueba', () => {
  it('es la de la base del 31-dic: video_mesa v19, 27 pasos, activa, con sonido y el director encendidos, y sin la llave del golpe', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 19, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    expect(video(VIVA).sonido).toBe(true)
    expect(directorEncendido(VIVA)).toBe(true)
    expect('golpe_en_los_cortes' in video(VIVA)).toBe(false)
  })
})

describe('202612310130 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `golpe_en_los_cortes: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), golpe_en_los_cortes: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,golpe_en_los_cortes}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310130: la llave no quedó en true (booleano)'`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('golpe_en_los_cortes')
    expect(golpeEnLosCortesEncendido(vuelta)).toBe(false)
  })
  it('🔴 ninguna de las dos toca activo, pasos ni indicaciones', () => {
    for (const sql of [IDA, VUELTA]) {
      const u = elUpdate(sql)
      expect(u).not.toMatch(/\bactivo\b/)
      expect(u).not.toMatch(/\bpasos\s*=/)
      expect(u).not.toMatch(/\bindicaciones\b/)
    }
  })
  it('🔴 la guarda de 0 vivos de video_mesa va DENTRO del UPDATE, con la tabla de encargos bloqueada y el conteo de filas que niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(`WHERE g.familia = 'video_mesa'`)
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');`)
      expect(s).toMatch(/IF n <> 1 THEN\s+RAISE EXCEPTION/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'golpe_en_los_cortes'`)
  })
  it('🔴 la ida se niega sin sonido, con la llave ya puesta (no se pisa) o si limites.video no es objeto', () => {
    // (CC5 y CC7 en la certificación) la línea ENTERA del IF y su RAISE: un «IF false AND (…)» deja el texto de la condición, pero no niega nada
    const s = sinComentarios(IDA)
    expect(s).toContain(`\n  IF (SELECT limites->'video'->'sonido' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310130: video_mesa no tiene sonido encendido; el golpe de los cortes no sonaría';\n  END IF;`)
    expect(s).toContain(`\n  IF (SELECT limites->'video' ? 'golpe_en_los_cortes' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310130: la llave golpe_en_los_cortes ya existe; no se pisa';\n  END IF;`)
    expect(s).toContain(`\n  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310130: video_mesa no tiene limites.video como objeto';\n  END IF;`)
    // y las guardas van ANTES del UPDATE (en el mismo BEGIN)
    expect(s.indexOf(`'202612310130: la llave golpe_en_los_cortes ya existe; no se pisa'`)).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
  })
})

describe('sonido de los cortes · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(golpeEnLosCortesEncendido(encendida())).toBe(true)
    expect(golpeEnLosCortesEncendido(VIVA)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(golpeEnLosCortesEncendido({ ...VIVA, limites: { ...VIVA.limites, video: { ...video(VIVA), golpe_en_los_cortes: v } } }), String(v)).toBe(false)
  })
  it('🔴 (1)+(2)+(3) encendida y la P1 eligió whoosh.short: la mesa recibe la sección con su ficha, el guion lo guarda, la unión lo pone en 4 s y 8 s, y la pieza cierra con mp4', async () => {
    const on = await conLaViva(encendida(), CORTES('Sí: whoosh.short'))
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const tarea of on.integrar) for (const l of SONIDO_DE_LOS_CORTES) expect(tarea).toContain(l)
    expect(on.golpes).toEqual(['whoosh.short', null, null])
    expect(on.alUnidor.length).toBeGreaterThan(0)
    expect(efectos(on.alUnidor)).toEqual([['whoosh_1.wav', 4], ['whoosh_1.wav', 8]])
    expect(on.ultima.cuerpo.accion).toBe('cerrado')
    expect(on.rendir.length).toBeGreaterThan(0)
    expect(JSON.stringify(on.art('video'))).toMatch(/\.mp4/)
  })
  it('🔴 encendida y la P1 eligió whoosh.long: suena el largo, en los mismos cortes', async () => {
    const on = await conLaViva(encendida(), CORTES('Sí: whoosh.long'))
    expect(efectos(on.alUnidor)).toEqual([['whoosh_largo_1.wav', 4], ['whoosh_largo_1.wav', 8]])
    expect(on.ultima.cuerpo.accion).toBe('cerrado')
  })
  it('🔴 encendida y la P1 dijo «no» (o no escribió la sección): no suena nada y la pieza cierra igual', async () => {
    for (const cortes of [CORTES('No'), []]) {
      const r = await conLaViva(encendida(), cortes)
      expect(r.golpes[0], JSON.stringify(cortes)).toBeNull()
      expect(efectos(r.alUnidor), JSON.stringify(cortes)).toEqual([])
      expect(r.ultima.cuerpo.accion).toBe('cerrado')
    }
  })
  it('🔴 la reversa a mitad del encargo: la propuesta aprobada eligió whoosh.short, la plantilla se apaga antes de unir → la unión va sin golpe y la pieza cierra', async () => {
    const r = await conLaViva(encendida(), CORTES('Sí: whoosh.short'), true)
    expect(r.golpes[0]).toBe('whoosh.short')
    expect(r.alUnidor.length).toBeGreaterThan(0)
    expect(efectos(r.alUnidor)).toEqual([])
    expect(r.ultima.cuerpo.accion).toBe('cerrado')
  })
  it('🔴 apagada (la viva de hoy): la hoja no lo ofrece y, aunque la propuesta traiga la sección, la unión va como hoy', async () => {
    const off = await conLaViva(viva(), CORTES('Sí: whoosh.short'))
    expect(off.integrar.length).toBeGreaterThan(0)
    for (const tarea of off.integrar) expect(tarea).not.toContain(SONIDO_DE_LOS_CORTES[2])
    expect(off.golpes).toEqual([null, null, null])
    expect(efectos(off.alUnidor)).toEqual([])
    expect(off.ultima.cuerpo.accion).toBe('cerrado')
  })
})
