/**
 * 30-dic · ORDEN de Emilio (B) · LISTA fila 12 · ENCENDER LOS EFECTOS ENCIMA en `video_mesa` (M4 #1391 y #1420, CC4) · herramienta del director, grupo (b) de
 * Lenovo 21:08Z. La migración `202612302345` pone SOLO `limites.video.efectos_encima: true`. Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva
 * (`fixtures/video-mesa-fila-viva-2026-12-30-efectos-encima.json`, video_mesa v15 de 27 pasos, leída con GET a las 22:35Z; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero, con la forma de la prueba de M10 de CC1: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: el director recibe la línea «Efecto:» en cada plano de la hoja y la biblioteca le dice que hay fichas de efectos; la ficha de cada uno
 *      (qué es, qué logra, cómo se ve, qué pide) la pide con `pedir_estudio`. Describe, no manda: elige un efecto o «ninguno»;
 *  (2) lo LEE: el efecto que eligió en la propuesta aprobada llega al pedido del render, en su segundo (el glitch, en el corte con el plano siguiente);
 *  (3) CAMINO: la pieza cierra con su mp4. Con «ninguno» no sale nada; apagada (la viva de hoy), no se dibuja y la pieza lo avisa. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { bibliotecaDelEstudio, respuestaDelEstudio } from '../biblioteca-del-estudio'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { efectosEncimaEncendidos, sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { EFECTOS_ENCIMA } from '../../../../packages/carousel-engine/src/efectos-encima'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612302345_oficina_video_mesa_enciende_efectos_encima.sql')
const VUELTA = leer('reversas', '202612302345_oficina_video_mesa_enciende_efectos_encima_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-2026-12-30-efectos-encima.json'), 'utf8')) as Fila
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

// ── el motor entero con la viva (la forma de `conLaViva` de CC1, M10) + un servicio de render falso que guarda cada pedido ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const LINEA_DE_EFECTO = 'Efecto: <nombre de un efecto de la biblioteca del estudio>'
const GLITCH = 'Efecto: Glitch en el corte'
const PLANO = (n: number, t: string, se_ve: string, efecto: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, efecto, 'Foto: ninguna']
/** la propuesta 1 lleva el efecto que el director eligió en su plano 1 (o «ninguno»); las otras dos, ninguno */
const PROPUESTA = (k: number, efecto1: string) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...PLANO(1, '0–4 s', 'el pan sale del horno', efecto1), ...PLANO(2, '4–8 s', 'una mano parte el pan', 'Efecto: ninguno'), ...PLANO(3, '8–12 s', 'la mesa puesta', 'Efecto: ninguno'),
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])

function servicioDeRender() {
  const rendir: PedidoDeVideoCompuesto[] = []
  const S: PuertoDeComposicionDeVideo = {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir(p) { rendir.push(p.pedido); return { ok: true, id: `r-${rendir.length}`, fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  return { S, rendir }
}

async function conLaViva(pl: Plantilla, efecto1: string) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  const r = servicioDeRender()
  M.P.componerVideo = r.S
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') {
      if (t.tipo === 'integrar') integrar.push(t.task)
      return { texto: [PROPUESTA(1, efecto1), PROPUESTA(2, 'Efecto: ninguno'), PROPUESTA(3, 'Efecto: ninguno'), ...CITAS].join(S) }
    }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  // el vigía da vueltas (cada 5 min de reloj falso) y el motor sigue hasta que deja de esperar al brazo
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const estado = M.encargos.get(id)!.estado_del_motor
  const art = (clave: string) => (estado.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  const planosDelGuion = ((art('propuestas_video')?.propuestas ?? []) as Array<{ guion: { planos: Array<{ n: number; efectos?: Array<{ id: string }> }> } }>)
    .map((p) => p.guion.planos.map((x) => (x.efectos ?? []).map((e) => e.id)))
  return { ultima, integrar, rendir: r.rendir, art, planosDelGuion, todo: JSON.stringify(estado) }
}
const encima = (p: PedidoDeVideoCompuesto | undefined) => ((p as { efectos_encima?: Array<{ id: string; desde: number; hasta: number }> } | undefined)?.efectos_encima ?? [])
/** el aviso de la pieza cuando el efecto encima no sale (`avisosDeLoQueNoSeDibuja`, video/avisos-de-efectos.ts) */
const NO_SE_DIBUJA = '«Glitch en el corte» está en el catálogo pero todavía no tiene dibujo: no sale en el video'

describe('la plantilla viva de la prueba', () => {
  it('es la de la base del 30-dic: video_mesa v15, 27 pasos, activa, con componer y sin la llave de los efectos encima', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 15, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    expect(video(VIVA).componer).toBe(true)
    expect('efectos_encima' in video(VIVA)).toBe(false)
  })
})

describe('202612302345 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `efectos_encima: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), efectos_encima: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,efectos_encima}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612302345: la llave no quedó en true (booleano)'`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('efectos_encima')
    expect(efectosEncimaEncendidos(vuelta)).toBe(false)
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
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'efectos_encima'`)
  })
  it('🔴 la ida se niega sin componer, con la llave ya puesta (no se pisa) o si limites.video no es objeto', () => {
    const s = sinComentarios(IDA)
    expect(s).toContain(`(SELECT limites->'video'->'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN`)
    expect(s).toContain(`(SELECT limites->'video' ? 'efectos_encima' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN`)
    expect(s).toContain(`(SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN`)
  })
})

describe('efectos encima · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(efectosEncimaEncendidos(encendida())).toBe(true)
    expect(efectosEncimaEncendidos(VIVA)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(efectosEncimaEncendidos({ ...VIVA, limites: { ...VIVA.limites, video: { ...video(VIVA), efectos_encima: v } } }), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: el director recibe la línea «Efecto:» en su hoja y la biblioteca con las fichas de efectos; la ficha la pide con `pedir_estudio`', async () => {
    const on = await conLaViva(encendida(), GLITCH)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const tarea of on.integrar) {
      expect(tarea).toContain(LINEA_DE_EFECTO)
      expect(tarea).toMatch(/- `efecto` · efecto: \d+ fichas/)
    }
    // cada efecto que se dibuja encima tiene su ficha en la biblioteca que recibe esta mesa, y `pedir_estudio` la entrega entera
    const bib = bibliotecaDelEstudio([], video(encendida()).estilos as never)
    for (const id of EFECTOS_ENCIMA) expect(bib.some((f) => f.id === id && f.clase === 'efecto'), id).toBe(true)
    const r = respuestaDelEstudio({ ids: ['glitch_en_el_corte'] }, bib)
    expect(r.ok).toBe(true)
    expect(r.ok && r.texto).toContain('Glitch en el corte')
    expect(r.ok && r.texto).toMatch(/golpe digital entre dos planos/)
  }, 60_000)
  it('🔴 (2)+(3) lo usa: el glitch que eligió en el plano 1 de la aprobada va en el pedido del render, en el corte con el plano 2, y la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), GLITCH)
    expect(on.planosDelGuion[0][0]).toEqual(['glitch_en_el_corte'])
    expect(on.rendir.length).toBeGreaterThan(0)
    for (const p of on.rendir) {
      const e = encima(p)
      expect(e.map((x) => x.id)).toEqual(['glitch_en_el_corte'])
      // el corte con el plano 2 es a los 4 s: el glitch va de 0,2 s antes a 0,2 s después
      expect([e[0].desde, e[0].hasta]).toEqual([3.8, 4.2])
    }
    expect(on.todo).not.toContain(NO_SE_DIBUJA)
    expect(on.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect(((on.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
  }, 60_000)
  it('🔴 lo omite: con «Efecto: ninguno» en todos los planos, encendida, no sale ningún efecto encima ni aviso, y la pieza cierra', async () => {
    const no = await conLaViva(encendida(), 'Efecto: ninguno')
    expect(no.planosDelGuion[0][0]).toEqual([])
    expect(no.rendir.length).toBeGreaterThan(0)
    for (const p of no.rendir) expect(encima(p)).toEqual([])
    expect(no.todo).not.toContain(NO_SE_DIBUJA)
    expect(no.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  }, 60_000)
  it('🔴 apagada (la viva de hoy): el mismo glitch NO se dibuja, la pieza lo avisa con el plano y el nombre, y también cierra', async () => {
    const off = await conLaViva(VIVA, GLITCH)
    expect(off.planosDelGuion[0][0]).toEqual(['glitch_en_el_corte'])
    expect(off.rendir.length).toBeGreaterThan(0)
    for (const p of off.rendir) expect(encima(p)).toEqual([])
    expect(off.todo).toContain(`plano 1: ${NO_SE_DIBUJA}`)
    expect(off.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  }, 60_000)
})
