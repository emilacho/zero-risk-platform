/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 1 · ENCENDER EL PEDIDO «COMO EL VIDEO» en `video_mesa` (M1 #1394, CC1) · herramienta del director,
 * grupo (b) de Lenovo 21:08Z. La migración `202612310010` pone SOLO `limites.video.pedido_como_el_video: true`. Sin base: se lee el SQL y se simula sobre
 * la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v18-2026-12-31-pedido-como-el-video.json`, video_mesa v18 de 27 pasos, leída con GET el 30-dic
 * a las 23:05Z, con las 17, 18, 20 y 12 ya puestas; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero, con la forma de la prueba de la fila 12 de CC4: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: la hoja del director pide cada foto con su papel («úsala para: … · no copies: …») y «## Lo que no cambia» como obligatorio;
 *  (2) lo USA: la foto que el director escribió con su papel llega a la imagen clave como «úsala solo para X, no copies Y», y cada clip que recibe el
 *      brazo de video lleva su ficha técnica (proporción y 30 fps); la propuesta que no trae «## Lo que no cambia» queda con su aviso;
 *  (3) CAMINO: la pieza cierra con su mp4. El plano sin foto no recibe papel (lo omite); apagada (la viva de hoy), todo como hoy. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { LINEA_DE_FOTO_CON_PAPEL, TITULO_DE_LO_QUE_NO_CAMBIA_OBLIGATORIO, VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL } from '../video/imagen-clave'
import { pedidoComoElVideoEncendido } from '../video/planos'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310010_oficina_video_mesa_enciende_pedido_como_el_video.sql')
const VUELTA = leer('reversas', '202612310010_oficina_video_mesa_enciende_pedido_como_el_video_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v18-2026-12-31-pedido-como-el-video.json'), 'utf8')) as Fila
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

// ── el motor entero con la viva + un servicio de render falso; el brazo de video anota el texto de cada clip que recibe ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const FOTO = FOTOS[0].id
const PAPEL = `Foto: foto:${FOTO} (úsala para: el pan y su corteza · no copies: la bandeja ni el fondo)`
const FIJO = ['## Lo que no cambia', 'Lugar: una panadería de barrio · Luz: mañana lateral · Paleta: madera y blanco · Producto: ninguno · Regla general: física y peso reales']
const PLANO = (n: number, t: string, se_ve: string, foto: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', foto]
/** la propuesta k: el plano 1 con la foto y su papel; los otros, sin foto. `fijo`: si trae «## Lo que no cambia» */
const PROPUESTA = (k: number, fijo: boolean) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...(fijo ? FIJO : []),
  ...PLANO(1, '0–4 s', 'el pan sale del horno', PAPEL), ...PLANO(2, '4–8 s', 'una mano parte el pan', 'Foto: ninguna'), ...PLANO(3, '8–12 s', 'la mesa puesta', 'Foto: ninguna'),
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])

function servicioDeRender() {
  const R: PuertoDeComposicionDeVideo = {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  return R
}

async function conLaViva(pl: Plantilla) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const clips: string[] = []
  const enviar = b.v.enviar.bind(b.v)
  b.v.enviar = async (p) => { clips.push(String((p.pedido as { prompt?: unknown }).prompt ?? '')); return enviar(p) }
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') {
      if (t.tipo === 'integrar') integrar.push(t.task)
      return { texto: [PROPUESTA(1, true), PROPUESTA(2, false), PROPUESTA(3, true), ...CITAS].join(S) }
    }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const borradores = clips.length
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const estado = M.encargos.get(id)!.estado_del_motor
  const art = (clave: string) => (estado.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  type IC = { propuestas?: Array<{ id: string; planos: Array<{ n: number; prompt: string }> }>; planos?: Array<{ n: number; prompt: string }> }
  const clave = (a: string) => {
    const d = art(a) as IC | undefined
    return [...(d?.propuestas ?? []).flatMap((p) => p.planos.map((x) => ({ propuesta: p.id, ...x }))), ...(d?.planos ?? []).map((x) => ({ propuesta: 'final', ...x }))]
  }
  const avisos = ((art('propuestas_video')?.propuestas ?? []) as Array<{ id: string; guion: { avisos: string[] } }>).map((p) => ({ id: p.id, avisos: p.guion.avisos }))
  return { ultima, integrar, clipsFinales: clips.slice(borradores), clipsBorrador: clips.slice(0, borradores), clave, avisos, art }
}
const PAPEL_EN_LA_IMAGEN = 'is a reference of the client used only for el pan y su corteza. Do not copy la bandeja ni el fondo.'
const FICHA = /· 9:16 · 30 fps · one continuous take/
const FALTA_FIJO = 'Falta «## Lo que no cambia»'

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v18, 27 pasos, activa, con imagen clave antes y después de aprobar, y sin la llave del pedido como el video', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 18, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    const claves = VIVA.pasos.map((p) => p.clave)
    expect(claves.indexOf(PASO_IMAGENES_CLAVE)).toBeLessThan(claves.indexOf('aprobar_propuestas'))
    expect(claves.indexOf(PASO_IMAGENES_CLAVE_FINAL)).toBeGreaterThan(claves.indexOf('aprobar_propuestas'))
    expect('pedido_como_el_video' in video(VIVA)).toBe(false)
  })
})

describe('202612310010 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `pedido_como_el_video: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), pedido_como_el_video: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,pedido_como_el_video}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310010: la llave no quedó en true (booleano)'`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('pedido_como_el_video')
    expect(pedidoComoElVideoEncendido(vuelta)).toBe(false)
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
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'pedido_como_el_video'`)
  })
  it('🔴 la ida se niega con la llave ya puesta (no se pisa) o si limites.video no es objeto', () => {
    const s = sinComentarios(IDA)
    expect(s).toContain(`  IF (SELECT limites->'video' ? 'pedido_como_el_video' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310010: la llave pedido_como_el_video ya existe; no se pisa';`)
    expect(s).toContain(`(SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN`)
  })
})

describe('pedido como el video · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(pedidoComoElVideoEncendido(encendida())).toBe(true)
    expect(pedidoComoElVideoEncendido(VIVA)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(pedidoComoElVideoEncendido({ ...VIVA, limites: { ...VIVA.limites, video: { ...video(VIVA), pedido_como_el_video: v } } }), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, la hoja del director pide cada foto con su papel y «## Lo que no cambia» como obligatorio; apagada, la de hoy', async () => {
    const on = await conLaViva(encendida())
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const tarea of on.integrar) {
      expect(tarea).toContain(LINEA_DE_FOTO_CON_PAPEL)
      expect(tarea).toContain(TITULO_DE_LO_QUE_NO_CAMBIA_OBLIGATORIO)
    }
    const off = await conLaViva(VIVA)
    for (const tarea of off.integrar) {
      expect(tarea).not.toContain(LINEA_DE_FOTO_CON_PAPEL)
      expect(tarea).not.toContain(TITULO_DE_LO_QUE_NO_CAMBIA_OBLIGATORIO)
    }
  }, 120_000)
  it('🔴 (2)+(3) lo usa: la foto con su papel llega a la imagen clave como «úsala solo para…», cada clip final lleva su ficha técnica, y la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida())
    const p1 = on.clave(PASO_IMAGENES_CLAVE).filter((x) => x.n === 1)
    expect(p1.length).toBeGreaterThan(0)
    for (const x of p1) expect(x.prompt).toContain(PAPEL_EN_LA_IMAGEN)
    const final1 = on.clave(PASO_IMAGENES_CLAVE_FINAL).filter((x) => x.n === 1)
    expect(final1.length).toBeGreaterThan(0)
    for (const x of final1) expect(x.prompt).toContain(PAPEL_EN_LA_IMAGEN)
    expect(on.clipsFinales.length).toBeGreaterThan(0)
    for (const c of on.clipsFinales) expect(c).toMatch(FICHA)
    // en la viva el borrador está apagado (`limites.video.borrador` sin encender): los clips de borrador no salen y su lector lo prueba M1 (`m1-pedido-como-el-video-en-la-oficina`)
    expect(on.art('borrador_video')).toMatchObject({ omitido: 'apagado', propuestas: [] })
    expect(on.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect(((on.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
  }, 120_000)
  it('🔴 lo omite: el plano sin foto no recibe ningún papel, y solo la propuesta sin «## Lo que no cambia» queda con su aviso', async () => {
    const on = await conLaViva(encendida())
    const sinFoto = [...on.clave(PASO_IMAGENES_CLAVE), ...on.clave(PASO_IMAGENES_CLAVE_FINAL)].filter((x) => x.n !== 1)
    expect(sinFoto.length).toBeGreaterThan(0)
    for (const x of sinFoto) expect(x.prompt).not.toContain('used only for')
    expect(on.avisos.find((p) => p.id === 'P2')!.avisos).toContainEqual(expect.stringContaining(FALTA_FIJO))
    for (const id of ['P1', 'P3']) expect(on.avisos.find((p) => p.id === id)!.avisos.some((a) => a.includes(FALTA_FIJO)), id).toBe(false)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma hoja no lleva el papel a la imagen, los clips van sin la ficha nueva, no hay aviso, y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA)
    const todas = [...off.clave(PASO_IMAGENES_CLAVE), ...off.clave(PASO_IMAGENES_CLAVE_FINAL)]
    expect(todas.length).toBeGreaterThan(0)
    for (const x of todas) expect(x.prompt).not.toContain('used only for')
    expect(off.clipsFinales.length).toBeGreaterThan(0)
    for (const c of off.clipsFinales) expect(c).not.toContain('fps')
    for (const p of off.avisos) expect(p.avisos.some((a) => a.includes(FALTA_FIJO)), p.id).toBe(false)
    expect(off.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  }, 120_000)
})
