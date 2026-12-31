/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 3 · ENCENDER LA SERIE POR ETAPAS en `video_mesa` (M10 b) · CC5 toma la fila de CC1 (Lenovo 03:16Z) ·
 * herramienta del director, grupo (b). La migración `202612310330` pone SOLO `limites.video.serie_por_etapas: true` (molde de la fila 2 de CC1, letra por letra).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v22-2026-12-31-serie-por-etapas.json`, video_mesa v22 de
 * 27 pasos, leída con GET el 31-dic a las 03:23Z, con las filas 17, 18, 20, 12, 1, 32, 2 y 9 ya puestas; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: mesa en memoria, generador de imágenes, brazo y render falsos):
 *  (1) lo VE: el director recibe «## Serie por etapas» y la línea «Etapa: k de N» en su hoja;
 *  (2) lo USA: con la serie completa en la aprobada, la imagen guía se dibuja UNA vez, va de referencia en la imagen clave de cada etapa, y cada clip
 *      lleva la etapa con el encuadre y la luz palabra por palabra; la pieza cierra con su mp4;
 *  (3) lo OMITE: sin la sección, nada de eso (ni guía ni etapas); apagada (la viva de hoy), como hoy aunque la hoja la traiga. US$ 0 · sin red.
 * Gasto: la guía es UNA imagen más, dentro del tope del paso; en final se reusa la del borrador (no se dibuja otra).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { SERIE_POR_ETAPAS, VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { PASO_IMAGENES_CLAVE } from '../video/imagen-clave'
import { idDeLaGuia, lineaDeLaEtapa, promptDeLaGuia, seriePorEtapasEncendida, type SerieDeEtapas } from '../video/serie'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310330_oficina_video_mesa_enciende_serie_por_etapas.sql')
const VUELTA = leer('reversas', '202612310330_oficina_video_mesa_enciende_serie_por_etapas_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v22-2026-12-31-serie-por-etapas.json'), 'utf8')) as Fila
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

// ── el motor entero con la viva (la forma de la prueba de la fila 2 de CC1) + un servicio de render falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const SERIE: SerieDeEtapas = { guia: { generar: 'the finished wooden bread board, drawn as a pencil outline' }, encuadre: 'cámara fija a la altura de la mesa, de frente', luz: 'luz de ventana de la mañana, desde la izquierda' }
const SECCION = ['## Serie por etapas', `Imagen guía: generar: ${SERIE.guia.generar}`, `Encuadre: ${SERIE.encuadre}`, `Luz: ${SERIE.luz}`]
const CAMBIA = ['la masa cruda sobre la tabla', 'el pan a medio hornear', 'el pan dorado y partido']
const PLANO = (n: number, t: string, se_ve: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...extra]
const PLANOS = (conEtapa: boolean) => CAMBIA.flatMap((c, k) => PLANO(k + 1, `${k * 4}–${k * 4 + 4} s`, c, conEtapa ? [`Etapa: ${k + 1} de 3 · ${c}`] : []))
/** la serie completa: la sección y una etapa en cada plano */
const CON_SERIE = [...SECCION, ...PLANOS(true)]
/** la misma pieza sin serie */
const SIN_SERIE = PLANOS(false)
const PROPUESTA = (k: number, cuerpo: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...cuerpo, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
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

type Pedido = { clave: string; prompt: string; segundos: number }
type PlanoIc = { n: number; prompt: string; foto_referencia_id: string | null }
type Ic = { propuestas?: Array<{ id: string; planos: PlanoIc[] }>; guias_de_serie?: Array<{ propuesta: string | null; url: string }> }
async function conLaViva(pl: Plantilla, p1: string[]) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { { const x = p.pedido as unknown as Record<string, unknown>; pedidos.push({ clave: p.pedido.clave, prompt: String(x.prompt ?? ''), segundos: Number(x.segundos) }) }; return enviar(p) } }
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, SIN_SERIE), PROPUESTA(3, SIN_SERIE), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const esGuia = (x: { prompt?: unknown }) => String(x.prompt).startsWith(SERIE.guia.generar!)
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const guiasAntes = M.llamadas.imagenCalidades.filter(esGuia).length
  const imagenesAntes = M.llamadas.imagenCalidades.length
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  return { ultima, integrar, pedidos, art, guias: M.llamadas.imagenCalidades.filter(esGuia), guiasAntes, imagenesAntes, imagenes: M.llamadas.imagenCalidades.length, ic: art(PASO_IMAGENES_CLAVE) as Ic | undefined }
}
const cerro = (r: Awaited<ReturnType<typeof conLaViva>>) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
const TITULO = SERIE_POR_ETAPAS[0]
const ENCUADRE = `Same framing in every stage (keep it identical): ${SERIE.encuadre}.`
const LUZ = `Same light in every stage (keep it identical): ${SERIE.luz}.`
const sinEtapas = (r: Awaited<ReturnType<typeof conLaViva>>) => {
  expect(r.guias).toHaveLength(0)
  expect(r.ic?.guias_de_serie).toBeUndefined()
  expect((r.ic?.propuestas ?? []).flatMap((x) => x.planos).some((q) => q.prompt.includes('Stage'))).toBe(false)
  expect(r.pedidos.length).toBeGreaterThan(0)
  for (const p of r.pedidos) expect(p.prompt, p.clave).not.toContain('Stage')
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v22, 27 pasos, activa, con el director, la unión dirigida y la corrida única, y sin la llave de la serie por etapas', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 22, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    const claves = VIVA.pasos.map((p) => p.clave)
    for (const k of ['dirigir_planos', 'unir_dirigido', 'pedido', 'video']) expect(claves, k).toContain(k)
    expect(video(VIVA).director).toBe(true)
    // la v22 ya trae la corrida única (fila 2) y el director que revisa las fichas (fila 9); pide 3 propuestas y tiene imágenes clave
    expect(video(VIVA).corrida_unica).toBe(true)
    expect(claves).toContain(PASO_IMAGENES_CLAVE)
    expect(video(VIVA).propuestas).toBe(3)
    expect('serie_por_etapas' in video(VIVA)).toBe(false)
  })
})

describe('202612310330 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `serie_por_etapas: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), serie_por_etapas: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,serie_por_etapas}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310330: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('serie_por_etapas')
    expect(seriePorEtapasEncendida(vuelta.limites)).toBe(false)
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
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310330[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'serie_por_etapas'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.video` objeto o con la llave ya puesta: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310330: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310330: video_mesa no tiene limites.video como objeto';\n  END IF;`,
      `  IF (SELECT limites->'video' ? 'serie_por_etapas' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310330: la llave serie_por_etapas ya existe; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})


describe('serie por etapas · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(seriePorEtapasEncendida(encendida().limites)).toBe(true)
    expect(seriePorEtapasEncendida(VIVA.limites)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(seriePorEtapasEncendida({ ...VIVA.limites, video: { ...video(VIVA), serie_por_etapas: v } }), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, cada hoja del director ofrece «## Serie por etapas» entera (guía, encuadre, luz y la línea de la etapa); apagada, ninguna', async () => {
    const on = await conLaViva(encendida(), CON_SERIE)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const t of on.integrar) for (const l of SERIE_POR_ETAPAS) expect(t, l.slice(0, 40)).toContain(l)
    const off = await conLaViva(VIVA, CON_SERIE)
    expect(off.integrar.length).toBeGreaterThan(0)
    for (const t of off.integrar) expect(t).not.toContain(TITULO)
  }, 120_000)
  it('🔴 (2)+(3) lo usa: la guía se dibuja UNA vez y va en cada etapa de P1; cada clip del video lleva su etapa con el encuadre y la luz; la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), CON_SERIE)
    // la guía: una sola vez, antes de aprobar (en el borrador), con el encuadre y la luz de toda la serie; en final se reusa
    expect(on.guias).toHaveLength(1)
    expect(on.guiasAntes).toBe(1)
    expect(on.guias[0].prompt).toBe(promptDeLaGuia(SERIE))
    expect(on.ic?.guias_de_serie?.map((x) => x.propuesta)).toEqual(['P1'])
    // la imagen clave de cada etapa de P1: la línea de la etapa y la guía de referencia; P2 y P3, como hoy
    const p1 = on.ic!.propuestas!.find((x) => x.id === 'P1')!
    expect(p1.planos).toHaveLength(3)
    for (const [k, q] of p1.planos.entries()) {
      expect(q.prompt, `plano ${q.n}`).toContain(lineaDeLaEtapa({ n: k + 1, de: 3, cambia: CAMBIA[k] }, SERIE))
      expect(q.foto_referencia_id, `plano ${q.n}`).toBe(idDeLaGuia('P1'))
    }
    for (const id of ['P2', 'P3']) expect(on.ic!.propuestas!.find((x) => x.id === id)!.planos.some((q) => q.prompt.includes('Stage')), id).toBe(false)
    // los clips del video de la aprobada: cada uno con su etapa (encuadre y luz palabra por palabra)
    expect(on.pedidos.length).toBeGreaterThan(0)
    for (const p of on.pedidos) { expect(p.prompt, p.clave).toContain(ENCUADRE); expect(p.prompt, p.clave).toContain(LUZ) }
    for (const [k, c] of CAMBIA.entries()) expect(on.pedidos.some((p) => p.prompt.includes(`Stage ${k + 1} of 3 of one series of the same subject: ${c}.`)), c).toBe(true)
    cerro(on)
  }, 120_000)
  it('🔴 el gasto: con la serie, UNA imagen más que la misma pieza sin serie (la guía, antes de aprobar), y en final no se dibuja otra', async () => {
    const on = await conLaViva(encendida(), CON_SERIE)
    const no = await conLaViva(encendida(), SIN_SERIE)
    expect(on.imagenesAntes - no.imagenesAntes).toBe(1)
    expect(on.imagenes - no.imagenes).toBe(1)
  }, 120_000)
  it('🔴 lo omite: encendida, sin la sección en ninguna propuesta, ni guía ni etapas, y la pieza cierra', async () => {
    const no = await conLaViva(encendida(), SIN_SERIE)
    sinEtapas(no)
    cerro(no)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma hoja CON la serie se pide como hoy (ni guía ni etapas), y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA, CON_SERIE)
    sinEtapas(off)
    cerro(off)
  }, 120_000)
})
