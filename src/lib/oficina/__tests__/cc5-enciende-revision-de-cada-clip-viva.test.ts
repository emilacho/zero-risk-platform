/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 21 · ENCENDER «LA REVISIÓN DE CADA CLIP APENAS SALE» (M8, #1395) en `video_mesa` · CC5 (Lenovo 10:10Z).
 * La migración `202612311030` hace sobre la plantilla viva lo mismo que `conRevisionDeCadaClip(pl)` del código: `revisar_cada_clip` tras `cuadros_de_los_clips`,
 * `cuadros_de_los_repetidos` y `revisar_los_repetidos` tras `unir_dirigido`, margen + 3 × pasadas, tope + 2 × 0,45 y `limites.video.revision_de_cada_clip: true`.
 * **GASTA (hasta US$ 0,90 por pasada en las 2 rondas, más el clip repetido por el camino de siempre): no se aplica sin el «dale» de Emilio.**
 * Sin base: se leen del SQL los 3 pasos y se simulan sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v28-2026-12-31-revision-de-cada-clip.json`,
 * video_mesa v28 de 29 pasos, leída con GET el 31-dic a las 08:59Z; 0 encargos vivos). Vara de 3 eslabones en seco por el MOTOR ENTERO con esa plantilla
 * (mesa en memoria, brazo, render y sacador de cuadros falsos), una pieza de 3 planos:
 *  (1) lo VE: la mirada recibe un turno con los cuadros y las láminas de los 3 clips;
 *  (2) lo USA: marca el 2 → `unir_dirigido` vuelve a pedir SOLO el 2 (el «rehacer» del director no manda) → la segunda ronda mira solo el 2 → la pieza cierra con su mp4;
 *  (3) lo OMITE: si todo pasa, no se repite nada ni hay segunda ronda; apagada (la viva de hoy), no hay turno de la mirada y el director manda como hoy. US$ 0 · sin red.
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
import { validarPlantilla } from '../plantilla'
import { coberturaDelTope } from '../topes-por-duracion'
import {
  AGENTE_QUE_REVISA_CADA_CLIP, conRevisionDeCadaClip, PASO_CUADROS_DE_LOS_REPETIDOS, PASO_REVISAR_CADA_CLIP, PASO_REVISAR_LOS_REPETIDOS, revisionDeCadaClipEncendida, TOPE_DE_UNA_RONDA_USD,
} from '../video/cada-clip'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612311030_oficina_video_mesa_enciende_revision_de_cada_clip.sql')
const VUELTA = leer('reversas', '202612311030_oficina_video_mesa_enciende_revision_de_cada_clip_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo t[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]
const sinComillas = (s: string) => s.replace(/''/g, "'")

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v28-2026-12-31-revision-de-cada-clip.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>
const CLAVES = [PASO_REVISAR_CADA_CLIP, PASO_CUADROS_DE_LOS_REPETIDOS, PASO_REVISAR_LOS_REPETIDOS]

const RE_PASO = new RegExp(String.raw`SELECT '(\{[^\n]*\})'::jsonb,\n\s+e\.o \* 10 \+ (\d) FROM jsonb_array_elements\(t\.pasos\) WITH ORDINALITY AS e\(p, o\) WHERE e\.p->>'clave' = '([a-z_]+)'`, 'g')
/** los 3 pasos del SQL: cada uno con el paso tras el que va y su desplazamiento (menor = antes) */
const pasosDelSql = () => Array.from(elUpdate(IDA).matchAll(RE_PASO), (m) => ({ tras: m[3], k: Number(m[2]), paso: JSON.parse(sinComillas(m[1])) as Plantilla['pasos'][number] }))
/** las pasadas, con la regla de `conRevisionDeCadaClip`: 1 + las vueltas de después de `video` que vuelven a `video` o antes */
const pasadas = (f: Plantilla) => {
  const cl = f.pasos.map((p) => p.clave)
  const v = cl.indexOf('video')
  return 1 + f.pasos.reduce((s, p, k) => s + (k > v && p.vuelve_a && cl.indexOf(p.vuelve_a.paso) >= 0 && cl.indexOf(p.vuelve_a.paso) <= v ? Number(p.vuelve_a.max) || 0 : 0), 0)
}

/** lo que hace el SET de la ida, leído del SQL */
function idaSimulada(f: Fila): Fila {
  const u = elUpdate(IDA)
  expect(u).toContain(`'{margen}', to_jsonb((t.limites->>'margen')::numeric + 3 * (1 + coalesce((SELECT sum(coalesce((x.p->'vuelve_a'->>'max')::numeric, 0))`)
  expect(u).toContain(`'{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric + 2 * 0.45, 4))),`)
  expect(u).toContain(`'{video}', (t.limites->'video') || '{"revision_de_cada_clip": true}'::jsonb),`)
  const nuevos = pasosDelSql()
  const pasos = f.pasos.flatMap((p) => [p, ...nuevos.filter((x) => x.tras === p.clave).sort((a, b) => a.k - b.k).map((x) => x.paso)])
  return { ...f, pasos, version: f.version + 1,
    limites: { ...f.limites, margen: f.limites.margen + 3 * pasadas(f), tope_encargo_usd: +(f.limites.tope_encargo_usd + 2 * 0.45).toFixed(4), video: { ...video(f), revision_de_cada_clip: true } } }
}
const RE_FUERA = new RegExp(String.raw`WHERE coalesce\(e\.p->>'clave', ''\) NOT IN \(([^)]*)\)\),`)
/** lo que hace el SET de la reversa, leído del SQL */
function vueltaSimulada(f: Fila): Fila {
  const u = elUpdate(VUELTA)
  const m = RE_FUERA.exec(u)
  expect(m, 'la reversa no dice qué pasos quita').not.toBeNull()
  const fuera = m![1].split(', ').map((x) => x.slice(1, -1))
  expect(u).toContain(`'{margen}', to_jsonb((t.limites->>'margen')::numeric - 3 * (1 + coalesce(`)
  expect(u).toContain(`'{tope_encargo_usd}', to_jsonb(round((t.limites->>'tope_encargo_usd')::numeric - 2 * 0.45, 4))),`)
  expect(u).toContain(`'{video}', (t.limites->'video') - 'revision_de_cada_clip'),`)
  const { revision_de_cada_clip: _f, ...resto } = video(f)
  void _f
  return { ...f, version: f.version + 1, pasos: f.pasos.filter((p) => !fuera.includes(p.clave)),
    limites: { ...f.limites, margen: f.limites.margen - 3 * pasadas(f), tope_encargo_usd: +(f.limites.tope_encargo_usd - 2 * 0.45).toFixed(4), video: resto } }
}
const encendida = (): Fila => idaSimulada(viva())

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v28, 29 pasos, activa, con el director encendido y cableado (cuadros → dirigir → unir), y sin la llave ni los pasos de la revisión', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 28, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    expect(VIVA.limites.margen).toBe(1156)
    expect(VIVA.limites.tope_encargo_usd).toBe(47.25)
    expect(video(VIVA).director).toBe(true)
    const cl = VIVA.pasos.map((p) => p.clave)
    const i = cl.indexOf('cuadros_de_los_clips')
    expect(cl.slice(i, i + 3)).toEqual(['cuadros_de_los_clips', 'dirigir_planos', 'unir_dirigido'])
    expect(cl.indexOf('video')).toBeLessThan(i)
    expect(pasadas(VIVA)).toBe(8)
    expect('revision_de_cada_clip' in video(VIVA)).toBe(false)
    expect(VIVA.pasos.some((p) => CLAVES.includes(p.clave))).toBe(false)
    expect(revisionDeCadaClipEncendida(VIVA)).toBe(false)
  })
})

describe('202612311030 · la migración: lo mismo que el código, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la viva queda IGUAL a `conRevisionDeCadaClip` (pasos, indicaciones y límites): 3 pasos en su sitio, margen + 24, tope + 0,90; lo demás igual', () => {
    const e = encendida()
    const c = conRevisionDeCadaClip(viva())
    expect(e.pasos).toEqual(c.pasos)
    expect(e.indicaciones).toEqual(c.indicaciones)
    expect(e.limites).toEqual(c.limites)
    expect(e.indicaciones).toEqual(VIVA.indicaciones)
    const cl = e.pasos.map((p) => p.clave)
    const i = cl.indexOf('cuadros_de_los_clips')
    expect(cl.slice(i, i + 6)).toEqual(['cuadros_de_los_clips', PASO_REVISAR_CADA_CLIP, 'dirigir_planos', 'unir_dirigido', PASO_CUADROS_DE_LOS_REPETIDOS, PASO_REVISAR_LOS_REPETIDOS])
    expect(e.limites.margen).toBe(1180)
    expect(e.limites.tope_encargo_usd).toBe(48.15)
    expect(e.version).toBe(29)
    expect(e.activo).toBe(true)
  })
  it('🔴 el gasto: las 2 rondas de la mirada a US$ 0,45 cada una y los cuadros a 0; la valla al abrir sube exactamente US$ 0,90 y el tope nuevo la cubre', () => {
    const e = encendida()
    expect(e.pasos.filter((p) => CLAVES.includes(p.clave)).map((p) => [p.clave, p.quien, p.tope_usd])).toEqual([
      [PASO_REVISAR_CADA_CLIP, AGENTE_QUE_REVISA_CADA_CLIP, TOPE_DE_UNA_RONDA_USD], [PASO_CUADROS_DE_LOS_REPETIDOS, 'sala', 0], [PASO_REVISAR_LOS_REPETIDOS, AGENTE_QUE_REVISA_CADA_CLIP, TOPE_DE_UNA_RONDA_USD]])
    expect(TOPE_DE_UNA_RONDA_USD).toBe(0.45)
    const sube = +(coberturaDelTope(e, e.limites.tope_encargo_usd).requerido - coberturaDelTope(viva(), VIVA.limites.tope_encargo_usd).requerido).toFixed(6)
    expect(sube).toBe(0.9)
    expect(coberturaDelTope(e, e.limites.tope_encargo_usd).cubre).toBe(true)
    // el clip repetido no tiene tope nuevo: sale por el `unir_dirigido` de siempre (su tope por segundo y lo que le queda al encargo)
    expect(e.pasos.find((p) => p.clave === 'unir_dirigido')).toEqual(VIVA.pasos.find((p) => p.clave === 'unir_dirigido'))
  })
  it('🔴 la plantilla encendida sigue válida (sin vueltas nuevas) y enciende con `=== true`', () => {
    // el validador general no conoce las funciones de código del video (hoy ya avisa de `cuadros_de_los_clips`): suma SOLO el mismo aviso del paso nuevo, nada más
    const AVISO_NUEVO = 'paso «cuadros_de_los_repetidos»: función «cuadros_de_los_repetidos» no registrada'
    expect(validarPlantilla(encendida()).filter((x) => x === AVISO_NUEVO)).toHaveLength(1)
    expect(validarPlantilla(encendida()).filter((x) => x !== AVISO_NUEVO)).toEqual(validarPlantilla(viva()))
    expect(validarPlantilla(viva())[1]).toBe('paso «cuadros_de_los_clips»: función «cuadros_de_los_clips» no registrada')
    expect(encendida().pasos.filter((p) => CLAVES.includes(p.clave)).some((p) => p.vuelve_a)).toBe(false)
    expect(revisionDeCadaClipEncendida(encendida())).toBe(true)
    for (const v of ['true', 1, false, null]) expect(revisionDeCadaClipEncendida({ ...VIVA, limites: { ...VIVA.limites, video: { ...video(VIVA), revision_de_cada_clip: v } } }), String(v)).toBe(false)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612311030: la llave no quedó en true (booleano)';`)
  })
  it('🔴 la reversa devuelve la fila viva exacta (pasos, indicaciones y límites), version + 1', () => {
    const v = vueltaSimulada(encendida())
    expect(v.pasos).toEqual(VIVA.pasos)
    expect(v.indicaciones).toEqual(VIVA.indicaciones)
    expect(v.limites).toEqual(VIVA.limites)
    expect(v.version).toBe(30)
  })
  it('🔴 la guarda: CUALQUIER encargo vivo de la oficina (también el parado esperando al dueño), dentro del UPDATE, con la tabla bloqueada y la fila tomada; el conteo niega todo; ni activo ni indicaciones', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain(`SET LOCAL lock_timeout = '5s';\nLOCK TABLE public.oficina_encargos IN SHARE MODE;\nSELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;`)
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(` WHERE t.familia = 'video_mesa'\n   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));`)
      expect(elUpdate(sql)).not.toMatch(/e\.familia|esperando_dueno|aprobar_propuestas/)
      expect(elUpdate(sql)).not.toMatch(/\bactivo\b|\bindicaciones\b/)
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612311030[^']*hay encargos de la oficina vivos[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toMatch(/IS DISTINCT FROM \(SELECT version \+ 1 FROM antes_r?202612311030\) THEN/)
      expect(s.trim().endsWith(`COMMIT;\nNOTIFY pgrst, 'reload schema';`)).toBe(true)
    }
  })
  it('🔴 la ida se niega, antes del UPDATE, con la llave ya puesta, un paso ya puesto, el director apagado o sin cablear, o sin margen y tope numéricos', () => {
    const s = sinComentarios(IDA)
    const u = s.indexOf('UPDATE public.oficina_tipos_de_grupo t')
    for (const re of [/limites->'video' \? 'revision_de_cada_clip'[^\n]*\) THEN\n {4}RAISE EXCEPTION '[^']*ya existe/,
      /p->>'clave' IN \('revisar_cada_clip', 'cuadros_de_los_repetidos', 'revisar_los_repetidos'\)\) > 0 THEN\n {4}RAISE/,
      /limites->'video'->'director'[^\n]*IS DISTINCT FROM 'true'::jsonb THEN\n {4}RAISE/,
      /IS DISTINCT FROM 4 THEN\n {4}RAISE EXCEPTION '202612311030: no hay exactamente un video/,
      /RAISE EXCEPTION '202612311030: el director no está cableado/,
      /jsonb_typeof\(limites->'margen'\)[^\n]*IS DISTINCT FROM 'number' OR \(SELECT jsonb_typeof\(limites->'tope_encargo_usd'\)[^\n]*IS DISTINCT FROM 'number' THEN\n {4}RAISE/]) {
      const m = re.exec(s)
      expect(m, String(re)).not.toBeNull()
      expect(m!.index).toBeLessThan(u)
    }
  })
})

// ───────────────────────── por el MOTOR ENTERO con la viva (el arnés de la fila 4) + un sacador de cuadros falso
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, 'Continúa: no']
const TRES = [...PLANO(1, '0–4 s', 'la masa cruda sobre la tabla'), ...PLANO(2, '4–8 s', 'la panadera amasa la masa'), ...PLANO(3, '8–12 s', 'el pan sale dorado del horno')]
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...TRES, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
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
type Ronda = Array<{ clip: number; veredicto: 'pasa' | 'volver_a_generar' | 'revision_humana'; motivo: string }>
const TODO_PASA: Ronda = [1, 2, 3].map((clip) => ({ clip, veredicto: 'pasa', motivo: '' }))
const EL_2_SE_REPITE: Ronda = [{ clip: 1, veredicto: 'pasa', motivo: '' }, { clip: 2, veredicto: 'volver_a_generar', motivo: 'la mano no amasa: la masa queda quieta' }, { clip: 3, veredicto: 'pasa', motivo: '' }]
/** el director quiere rehacer el 3: con la revisión encendida NO manda (manda la mirada); apagada, sí */
const DIRECTOR = { por_plano: [1, 2, 3].map((plano) => ({ plano, veredicto: plano === 3 ? 'rehacer' : 'aprobado', motivo: plano === 3 ? 'el director quería rehacer el 3' : '' })), para_la_ficha: '', observaciones: '' }

async function conLaViva(pl: Plantilla, o: { primera: Ronda; segunda?: Ronda }) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: string[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { pedidos.push(p.pedido.clave); return enviar(p) } }
  M.P.componerVideo = servicioDeRender()
  M.P.ensayo3d = { rendir: async () => ({ ok: true, id: 'e3d-1' }), render: async () => ({ ok: true, estado: 'listo', error: null, segundos_de_render: 9 }), bajar: async () => ({ ok: true, mp4: MP4 }) } as never
  const sacados: number[][] = []
  M.P.descargar = async () => MP4
  M.P.sacarCuadros = async (_b, planos) => { sacados.push(planos.map((p) => p.n)); return { duracion_s: 4, cuadros: [0, 2, 4].map((seg) => ({ plano: planos[0].n, segundo: seg, bytes: Buffer.from('jpg') })) } }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const revisiones: Turno[] = []
  const responder = (t: Turno) => {
    if (t.paso === PASO_REVISAR_CADA_CLIP) { revisiones.push(t); return { texto: JSON.stringify({ por_clip: o.primera }) } }
    if (t.paso === PASO_REVISAR_LOS_REPETIDOS) { revisiones.push(t); return { texto: JSON.stringify({ por_clip: o.segunda ?? [] }) } }
    if (t.paso === 'dirigir_planos') return { texto: JSON.stringify(DIRECTOR) }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let r = await jugar(M, id, d, responder, 150)
  const turnos = [...antes.turnos, ...r.turnos]
  let ultima = r.ultima
  for (let k = 1; k <= 20 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    r = await jugar(M, id, await avanzar(M.P, id), responder, 150)
    turnos.push(...r.turnos)
    ultima = r.ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  return { M, id, ultima, turnos, revisiones, pedidos, sacados, art, b, fichas: M.encargos.get(id)!.estado_del_motor.fichas }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
const repetidos = (r: Corrida) => r.pedidos.slice(3)

const POS = (clave: string) => `(SELECT x.o FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND x.p->>'clave' = '${clave}')`
/** el cableado que lee la ida: dirigir justo tras los cuadros, unir justo tras dirigir (+2) y video antes de los cuadros */
const CABLEADO = (s: string) => {
  const m = new RegExp(String.raw`  IF ([^
]*)
     OR ([^
]*)
     OR ([^
]*) THEN
    RAISE EXCEPTION '202612311030: el director no está cableado`).exec(s)
  expect(m, 'la ida no trae el chequeo del cableado').not.toBeNull()
  return [m![1], m![2], m![3]]
}
const cableadoSimulado = (f: Plantilla): boolean => {
  const o = (k: string) => f.pasos.findIndex((p) => p.clave === k) + 1
  return o('dirigir_planos') === o('cuadros_de_los_clips') + 1 && o('unir_dirigido') === o('cuadros_de_los_clips') + 2 && o('video') < o('cuadros_de_los_clips')
}
describe('202612311030 · el cableado del director, rama por rama (🟡 de CC4: unir separado de dirigir)', () => {
  it('🔴 la ida mira las 3 condiciones, exactas: dirigir = cuadros + 1, unir = cuadros + 2 y video antes de los cuadros', () => {
    expect(CABLEADO(sinComentarios(IDA))).toEqual([
      `${POS('dirigir_planos')} IS DISTINCT FROM ${POS('cuadros_de_los_clips')} + 1`,
      `${POS('unir_dirigido')} IS DISTINCT FROM ${POS('cuadros_de_los_clips')} + 2`,
      `${POS('video')} >= ${POS('cuadros_de_los_clips')}`])
  })
  it('🔴 con esa regla: la viva pasa; un paso entre dirigir y unir, uno entre cuadros y dirigir, unir antes que dirigir o video tras los cuadros se niegan', () => {
    expect(cableadoSimulado(VIVA)).toBe(true)
    const con = (fn: (ps: Plantilla['pasos']) => void) => { const v = viva(); fn(v.pasos); return v }
    const tras = (k: string) => (ps: Plantilla['pasos']) => { ps.splice(ps.findIndex((p) => p.clave === k) + 1, 0, { clave: 'otro' } as never) }
    expect(cableadoSimulado(con(tras('dirigir_planos'))), 'unir separado de dirigir').toBe(false)
    expect(cableadoSimulado(con(tras('cuadros_de_los_clips'))), 'algo entre cuadros y dirigir').toBe(false)
    expect(cableadoSimulado(con((ps) => { const i = ps.findIndex((p) => p.clave === 'dirigir_planos'); [ps[i], ps[i + 1]] = [ps[i + 1], ps[i]] })), 'unir antes que dirigir').toBe(false)
    expect(cableadoSimulado(con((ps) => { const [v] = ps.splice(ps.findIndex((p) => p.clave === 'video'), 1); ps.push(v) })), 'video tras los cuadros').toBe(false)
  })
})

describe('la revisión de cada clip · los 3 eslabones con la plantilla viva (el motor entero)', () => {
  it('🔴 (1) lo ve: encendida, la mirada recibe UN turno con los cuadros y las láminas de los 3 clips', async () => {
    const r = await conLaViva(encendida(), { primera: TODO_PASA })
    expect(r.pedidos).toHaveLength(3)
    expect(r.revisiones.map((t) => t.paso)).toEqual([PASO_REVISAR_CADA_CLIP])
    expect(r.revisiones[0].agente).toBe(AGENTE_QUE_REVISA_CADA_CLIP)
    expect((r.revisiones[0].images ?? []).length).toBeGreaterThanOrEqual(9)
    expect(r.art('revision_clips')).toMatchObject({ volver_a_generar: [], revision_humana: [], hay_repetidos: false })
  }, 180_000)
  it('🔴 (2) lo usa: marca el 2 → se vuelve a pedir SOLO el 2 (el «rehacer» del 3 del director no manda) → la segunda ronda mira solo el 2 → pasa → la pieza cierra con su mp4', async () => {
    const r = await conLaViva(encendida(), { primera: EL_2_SE_REPITE, segunda: [{ clip: 2, veredicto: 'pasa', motivo: '' }] })
    expect(r.art('revision_clips')).toMatchObject({ volver_a_generar: [2], hay_repetidos: true })
    expect(repetidos(r)).toHaveLength(1)
    expect(repetidos(r)[0]).toMatch(/2/)
    expect((r.art('video') as { director?: { rehechos?: number[] } }).director?.rehechos).toEqual([2])
    // los cuadros de cada clip salen de a uno: en la primera ronda los 3; en la segunda, SOLO el 2 (la última llamada es la del video entero, `cuadros_video`)
    const deUnClip = r.sacados.filter((x) => x.length === 1).map((x) => x[0])
    expect(deUnClip).toEqual([1, 2, 3, 2])
    expect(r.revisiones.map((t) => t.paso)).toEqual([PASO_REVISAR_CADA_CLIP, PASO_REVISAR_LOS_REPETIDOS])
    expect(r.revisiones[1].task).toMatch(/SEGUNDA revisión/)
    expect(r.art('revision_de_los_repetidos')).toMatchObject({ volver_a_generar: [], revision_humana: [] })
    expect(r.fichas.some((f) => f.donde === 'revision_de_clips' && f.estado === 'abierta' && f.gravedad === 'bloquea')).toBe(false)
    cerro(r)
  }, 180_000)
  it('🔴 a la segunda sigue sin pasar: no se repite otra vez (tope 1 por clip); queda para una persona, con la ficha que BLOQUEA, y la pieza no se cae', async () => {
    const r = await conLaViva(encendida(), { primera: EL_2_SE_REPITE, segunda: [{ clip: 2, veredicto: 'volver_a_generar', motivo: 'sigue quieta' }] })
    expect(repetidos(r)).toHaveLength(1)
    expect(r.art('revision_de_los_repetidos')).toMatchObject({ volver_a_generar: [], revision_humana: [2] })
    const f = r.fichas.find((x) => x.donde === 'revision_de_clips' && x.gravedad === 'bloquea')
    expect(String(f?.que)).toContain('el clip 2 necesita revisión humana')
    expect(M_estado(r)).not.toBe('fallido')
  }, 180_000)
  it('🔴 (3) lo omite: encendida y todo pasa → nada se repite (ni el 3 que pedía el director), no hay segunda ronda ni ficha, y cierra', async () => {
    const r = await conLaViva(encendida(), { primera: TODO_PASA })
    expect(repetidos(r)).toEqual([])
    expect(r.art(PASO_CUADROS_DE_LOS_REPETIDOS)).toBeUndefined()
    expect(r.art('revision_de_los_repetidos')).toBeUndefined()
    expect(r.fichas.some((f) => f.donde === 'revision_de_clips')).toBe(false)
    cerro(r)
  }, 180_000)
  it('🔴 apagada (la viva de hoy): ningún turno de la mirada por clip; el director manda como hoy (rehace el 3) y cierra', async () => {
    const r = await conLaViva(viva(), { primera: EL_2_SE_REPITE })
    expect(r.revisiones).toEqual([])
    expect(r.turnos.some((t) => CLAVES.includes(t.paso))).toBe(false)
    expect(repetidos(r)).toHaveLength(1)
    expect(repetidos(r)[0]).toMatch(/3/)
    cerro(r)
  }, 180_000)
})
const M_estado = (r: Corrida) => r.M.encargos.get(r.id)!.estado
