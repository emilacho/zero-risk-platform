/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 2 · ENCENDER LA CORRIDA ÚNICA en `video_mesa` (M10 a #1414, CC1) · herramienta del director, grupo (b) de
 * Lenovo 21:08Z. La migración `202612310115` pone SOLO `limites.video.corrida_unica: true`. Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva
 * (`fixtures/video-mesa-fila-viva-v20-2026-12-31-corrida-unica.json`, video_mesa v20 de 27 pasos, leída con GET el 31-dic a las 01:04Z, con las 17, 18, 20,
 * 12, 1 y 32 ya puestas; 0 encargos vivos). A diferencia de la prueba de M10 con la v13, esta viva ya trae el director y la unión dirigida encendidos.
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: el director recibe «Continúa: sí | no» en cada plano de su hoja;
 *  (2) lo USA: los planos de la aprobada que dicen «Continúa» llegan al brazo en UN pedido, con un tramo por plano, y el video entregado se arma de ese clip;
 *  (3) CAMINO: la pieza cierra con su mp4. Sin «Continúa» va un clip por plano (lo omite); apagada (la viva de hoy), como hoy. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { LINEA_DE_CONTINUIDAD_DE_LA_HOJA } from '../video/continuidad'
import { corridaUnicaEncendida } from '../video/corrida'
import { costoDelPedido, type Tarifas } from '@/lib/video/higgsfield'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310115_oficina_video_mesa_enciende_corrida_unica.sql')
const VUELTA = leer('reversas', '202612310115_oficina_video_mesa_enciende_corrida_unica_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v20-2026-12-31-corrida-unica.json'), 'utf8')) as Fila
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
const encendida = (): Fila => idaSimulada(viva())

// ── el motor entero con la viva (la forma de la prueba de M10 con la v13) + un servicio de render falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...extra]
const PROPUESTA = (k: number, cuerpo: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...cuerpo, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
/** la escena sigue: los planos 2 y 3 dicen «Continúa: sí» */
const QUE_CONTINUA = [...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan', ['Continúa: sí']), ...PLANO(3, '8–12 s', 'la mesa puesta', ['Continúa: sí'])]
/** solo el plano 2 continúa: la corrida es [1, 2] y el 3 va suelto */
const DOS_Y_UNO = [...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan', ['Continúa: sí']), ...PLANO(3, '8–12 s', 'la mesa puesta', ['Continúa: no'])]
const SUELTOS = [...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan'), ...PLANO(3, '8–12 s', 'la mesa puesta')]
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])

function servicioDeRender(): PuertoDeComposicionDeVideo {
  return {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
}

type Pedido = { clave: string; prompt: string; segundos: number; resolucion: string; relacion: string; modelo: string; videos: number }
async function conLaViva(pl: Plantilla, p1: string[]) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { { const x = p.pedido as unknown as Record<string, unknown>; pedidos.push({ clave: p.pedido.clave, prompt: String(x.prompt ?? ''), segundos: Number(x.segundos), resolucion: String(x.resolucion), relacion: String(x.relacion), modelo: String(x.modelo), videos: Array.isArray(x.videos) ? x.videos.length : 0 }) }; return enviar(p) } }
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, SUELTOS), PROPUESTA(3, SUELTOS), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  const enElVideo = ultima.cuerpo.video
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  const segundos = ((art('pedido_video')?.envio as { planos?: Array<{ segundos: number }> } | undefined)?.planos ?? []).map((p) => p.segundos)
  const delVideo = ((art('video')?.planos ?? []) as Array<{ n: number }>).map((p) => p.n)
  return { ultima, integrar, pedidos, segundos, delVideo, enElVideo, art }
}
/** las dos formas de tarifa del proveedor (`costoDelPedido`, src/lib/video/higgsfield.ts): por segundo y por mil tokens (tokens ∝ ancho × alto × segundos) */
const TARIFAS: Tarifas[] = [
  { unidad: 'segundo', por_mil_tokens: { '480p': 0.05, '720p': 0.1, '1080p': 0.2 }, con_video_entrada: { '480p': 0.07, '720p': 0.14, '1080p': 0.28 }, texto: '' },
  { unidad: 'mil_tokens', por_mil_tokens: { '480p': 0.0024, '720p': 0.0048, '1080p': 0.0096 }, con_video_entrada: { '480p': 0.0036, '720p': 0.0072, '1080p': 0.0144 }, texto: '' },
]
const costo = (t: Tarifas, ps: Pedido[]) => ps.reduce((s, p) => s + costoDelPedido(t, { resolucion: p.resolucion, relacion: p.relacion, segundos: p.segundos })!, 0)
const cerro = (r: Awaited<ReturnType<typeof conLaViva>>) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v20, 27 pasos, activa, con el director y la unión dirigida, y sin la llave de la corrida única', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 20, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    const claves = VIVA.pasos.map((p) => p.clave)
    for (const k of ['dirigir_planos', 'unir_dirigido', 'pedido', 'video']) expect(claves, k).toContain(k)
    expect(video(VIVA).director).toBe(true)
    // pide 3 propuestas: la hoja es la de varias propuestas (la de una sola, que también lleva «Continúa», la cubre `m10a-corrida-unica`)
    expect(video(VIVA).propuestas).toBe(3)
    expect('corrida_unica' in video(VIVA)).toBe(false)
  })
})

describe('202612310115 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `corrida_unica: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), corrida_unica: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,corrida_unica}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310115: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('corrida_unica')
    expect(corridaUnicaEncendida(vuelta.limites)).toBe(false)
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
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310115[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'corrida_unica'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.video` objeto o con la llave ya puesta: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310115: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310115: video_mesa no tiene limites.video como objeto';\n  END IF;`,
      `  IF (SELECT limites->'video' ? 'corrida_unica' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310115: la llave corrida_unica ya existe; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})

describe('corrida única · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(corridaUnicaEncendida(encendida().limites)).toBe(true)
    expect(corridaUnicaEncendida(VIVA.limites)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(corridaUnicaEncendida({ ...VIVA.limites, video: { ...video(VIVA), corrida_unica: v } }), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, cada hoja del director lleva «Continúa: sí | no»; apagada, ninguna', async () => {
    const on = await conLaViva(encendida(), QUE_CONTINUA)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const t of on.integrar) expect(t).toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
    const off = await conLaViva(VIVA, QUE_CONTINUA)
    for (const t of off.integrar) expect(t).not.toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
  }, 120_000)
  it('🔴 (2)+(3) lo usa: los 3 planos que siguen van en UN pedido de 12 s con un tramo por plano, el video se arma de ese clip y la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), QUE_CONTINUA)
    expect(on.enElVideo).toMatchObject({ planos: 1 })
    expect(on.pedidos).toHaveLength(1)
    expect(on.segundos).toEqual([12])
    for (const tramo of ['[0–4 s] el pan sale del horno', '[4–8 s] una mano parte el pan', '[8–12 s] la mesa puesta']) expect(on.pedidos[0].prompt, tramo).toContain(tramo)
    expect(on.delVideo).toEqual([1])
    cerro(on)
  }, 120_000)
  it('🔴 el precio: la corrida pide los mismos 12 s, con el mismo modelo, resolución y proporción que los 3 sueltos, y con las dos tarifas del proveedor cuesta lo mismo (salvo el redondeo a la diezmilésima)', async () => {
    const on = await conLaViva(encendida(), QUE_CONTINUA)
    const off = await conLaViva(VIVA, QUE_CONTINUA)
    expect(on.pedidos.map((p) => p.segundos)).toEqual([12])
    expect(off.pedidos.map((p) => p.segundos)).toEqual([4, 4, 4])
    const forma = (p: Pedido) => [p.modelo, p.resolucion, p.relacion, p.videos]
    for (const p of [...on.pedidos, ...off.pedidos]) expect(forma(p)).toEqual(forma(off.pedidos[0]))
    expect(off.pedidos[0].videos).toBe(0)
    for (const t of TARIFAS) {
      const junto = costo(t, on.pedidos), sueltos = costo(t, off.pedidos)
      expect(junto, t.unidad).toBeGreaterThan(0)
      // el mismo precio: la fórmula es lineal en los segundos; solo cambia el redondeo de cada pedido a la diezmilésima (con tokens, 12 s dan US$ 1,2442 y 3 × 4 s, 1,2441)
      expect(Math.abs(junto - sueltos), t.unidad).toBeLessThanOrEqual(0.0001 * off.pedidos.length)
    }
  }, 120_000)
  it('🔴 la corrida se corta donde la mesa dice «Continúa: no»: [1, 2] en un pedido de 8 s y el 3 suelto', async () => {
    const on = await conLaViva(encendida(), DOS_Y_UNO)
    expect(on.pedidos).toHaveLength(2)
    expect(on.segundos).toEqual([8, 4])
    expect(on.pedidos[0].prompt).toContain('[4–8 s] una mano parte el pan')
    expect(on.pedidos[1].prompt).not.toMatch(/\[\d+–\d+ s\]/)
    expect(on.delVideo).toEqual([1, 3])
    cerro(on)
  }, 120_000)
  it('🔴 lo omite: encendida, sin «Continúa» en ningún plano, va un clip por plano y la pieza cierra', async () => {
    const no = await conLaViva(encendida(), SUELTOS)
    expect(no.pedidos).toHaveLength(3)
    expect(no.segundos).toEqual([4, 4, 4])
    for (const p of no.pedidos) expect(p.prompt).not.toMatch(/\[\d+–\d+ s\]/)
    expect(no.delVideo).toEqual([1, 2, 3])
    cerro(no)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma hoja con «Continúa» va plano por plano, como hoy, y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA, QUE_CONTINUA)
    expect(off.pedidos).toHaveLength(3)
    expect(off.segundos).toEqual([4, 4, 4])
    expect(off.delVideo).toEqual([1, 2, 3])
    cerro(off)
  }, 120_000)
})
