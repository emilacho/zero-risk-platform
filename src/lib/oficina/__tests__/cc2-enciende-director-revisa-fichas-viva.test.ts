/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 9 · ENCENDER «EL DIRECTOR LEE LAS FICHAS» en `video_mesa` (M17 #1393, CC2; publicada 31-dic 01:51Z) ·
 * herramienta del director que no gasta. La migración `202612310205` pone SOLO `limites.video.director_revisa_fichas: true`. Sin base: se lee el SQL y se
 * simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v21-2026-12-31-director-revisa-fichas.json`, video_mesa v21 de 27 pasos, leída con
 * GET el 31-dic a las 01:54Z, con el director encendido; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero, con la forma de la prueba de la fila 1 de CC1: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: la mesa cita fichas de la biblioteca del estudio en la propuesta (la biblioteca ya está en cada turno de la mesa);
 *  (2) lo LEE: el turno del director (`dirigir_planos`) trae la ficha ENTERA de cada ficha citada en la propuesta APROBADA, sin repetir los efectos;
 *  (3) CAMINO: la pieza cierra con su mp4. Si el dueño aprueba la propuesta que no cita fichas, el turno no trae la sección (lo omite);
 *      apagada (la viva de hoy), el turno del director es el de hoy. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { bibliotecaDelEstudio, fichaLegiblePorId } from '../biblioteca-del-estudio'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { directorEncendido, directorRevisaLasFichas, PASO_DIRIGIR_PLANOS } from '../video/director'
import { parametrosDelVideo } from '../video/propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310205_oficina_video_mesa_enciende_director_revisa_fichas.sql')
const VUELTA = leer('reversas', '202612310205_oficina_video_mesa_enciende_director_revisa_fichas_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v21-2026-12-31-director-revisa-fichas.json'), 'utf8')) as Fila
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

// ── el motor entero con la viva + un servicio de render falso; se anota el pedido de cada turno del director ──
const S = String.fromCharCode(10)
const SECCION = '## Las fichas de la biblioteca que eligió la mesa'
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
/** las fichas que cita la propuesta 1 (de la biblioteca del estudio de siempre) y un efecto que la mesa pide en un plano (va en su sección, no en esta) */
const CITADAS = ['motion_de_producto', 'reto_con_numero']
const EFECTO = 'corte_de_navaja'
const POR_QUE = (k: number) => (k === 1 ? `Por qué: el producto entra como \`${CITADAS[0]}\`, el arranque es un \`${CITADAS[1]}\` y el corte va con \`${EFECTO}\`.` : 'Por qué: se ve el pan.')
const FIJO = ['## Lo que no cambia', 'Lugar: una panadería de barrio · Luz: mañana lateral · Paleta: madera y blanco · Producto: ninguno · Regla general: física y peso reales']
const PLANO = (n: number, t: string, se_ve: string, efecto: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, `Efecto: ${efecto}`, 'Foto: ninguna']
/** la propuesta k: la 1 cita dos fichas en su «Por qué» y pide un efecto en el plano 2; la 2 no cita nada */
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', POR_QUE(k),
  ...FIJO,
  ...PLANO(1, '0–4 s', 'el pan sale del horno', 'ninguno'), ...PLANO(2, '4–8 s', 'una mano parte el pan', k === 1 ? EFECTO : 'ninguno'), ...PLANO(3, '8–12 s', 'la mesa puesta', 'ninguno'),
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

async function conLaViva(pl: Plantilla, aprueba: 'P1' | 'P2') {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = servicioDeRender()
  // el director mira los cuadros de cada clip (sin cuadros, su paso se salta): se sacan del mp4 falso, como en la prueba de M17
  M.P.sacarCuadros = async (_b, planos) => ({ duracion_s: 4, cuadros: [0, 2, 4].map((seg) => ({ plano: planos[0].n, segundo: seg, bytes: Buffer.from('jpg') })) })
  M.P.descargar = async () => MP4
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const director: string[] = []
  const mesa: string[] = []
  const responder = (t: Turno) => {
    if (t.paso === PASO_DIRIGIR_PLANOS) director.push(t.task)
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') { mesa.push(t.task); return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` } }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { mesa.push(t.task); return { texto: [PROPUESTA(1), PROPUESTA(2), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: aprueba })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const estado = M.encargos.get(id)!.estado_del_motor
  const entrega = (estado.artefactos as Record<string, { datos: unknown } | undefined>).entrega?.datos as { nombres?: string[] } | undefined
  return { ultima, director, mesa, mp4: (entrega?.nombres ?? []).some((x) => x.endsWith('.mp4')) }
}
/** la sección de las fichas en un pedido del director: desde su título hasta el título `## ` que sigue (las fichas no llevan títulos propios) */
const seccion = (t: string) => {
  const i = t.indexOf(SECCION)
  if (i < 0) return ''
  const fin = t.indexOf('\n## ', i + SECCION.length)
  return fin < 0 ? t.slice(i) : t.slice(i, fin + 1)
}
const bib = () => bibliotecaDelEstudio([], parametrosDelVideo(VIVA).estilos)

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v21, 27 pasos, activa, con el director encendido y sin la llave de las fichas', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 21, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    expect(VIVA.pasos.map((p) => p.clave)).toContain(PASO_DIRIGIR_PLANOS)
    expect(directorEncendido(VIVA)).toBe(true)
    expect('director_revisa_fichas' in video(VIVA)).toBe(false)
  })
  it('las fichas que cita la prueba están en la biblioteca que ve la mesa con esta plantilla', () => {
    for (const id of [...CITADAS, EFECTO]) expect(fichaLegiblePorId(id, bib()), id).toBeTruthy()
  })
})

describe('202612310205 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `director_revisa_fichas: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), director_revisa_fichas: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,director_revisa_fichas}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310205: la llave no quedó en true (booleano)'`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('director_revisa_fichas')
    expect(directorRevisaLasFichas(vuelta)).toBe(false)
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
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'director_revisa_fichas'`)
  })
  it('🔴 la ida se niega con la llave ya puesta (no se pisa), si limites.video no es objeto, o si el director no está encendido', () => {
    const s = sinComentarios(IDA)
    expect(s).toContain(`  IF (SELECT limites->'video' ? 'director_revisa_fichas' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310205: la llave director_revisa_fichas ya existe; no se pisa';`)
    expect(s).toContain(`  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310205: video_mesa no tiene limites.video como objeto';`)
    expect(s).toContain(`  IF (SELECT limites->'video'->'director' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310205: el director no está encendido en video_mesa; sin él nadie lee las fichas';`)
    // las guardas van ANTES del UPDATE
    expect(s.indexOf('no se pisa')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
    expect(s.indexOf('nadie lee las fichas')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
  })
})

describe('el director lee las fichas · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(directorRevisaLasFichas(encendida())).toBe(true)
    expect(directorRevisaLasFichas(VIVA)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(directorRevisaLasFichas({ ...VIVA, limites: { ...VIVA.limites, video: { ...video(VIVA), director_revisa_fichas: v } } }), String(v)).toBe(false)
  })
  it('🔴 (1)+(2)+(3) encendida y aprobada la propuesta que cita fichas: la mesa ve la biblioteca, el director recibe cada ficha citada ENTERA (sin el efecto, que va en su sección) y la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), 'P1')
    // (1) la biblioteca del estudio está en lo que lee la mesa (de ahí cita)
    expect(on.mesa.length).toBeGreaterThan(0)
    expect(on.mesa.some((t) => CITADAS.every((id) => t.includes(id)))).toBe(true)
    // (2) el turno del director trae la sección con cada ficha entera
    expect(on.director.length).toBeGreaterThan(0)
    for (const t of on.director) {
      const sec = seccion(t)
      expect(sec).not.toBe('')
      for (const id of CITADAS) expect(sec).toContain(fichaLegiblePorId(id, bib())!)
      expect(sec).not.toContain(fichaLegiblePorId(EFECTO, bib())!.split('\n')[0])
    }
    // (3) la pieza cierra
    expect(on.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect(on.mp4).toBe(true)
  }, 120_000)
  it('🔴 lo omite: encendida, si el dueño aprueba la propuesta que no cita fichas, el turno del director no trae la sección, y la pieza también cierra', async () => {
    const on = await conLaViva(encendida(), 'P2')
    expect(on.director.length).toBeGreaterThan(0)
    for (const t of on.director) expect(t).not.toContain(SECCION)
    expect(on.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect(on.mp4).toBe(true)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma propuesta citada, el turno del director sin la sección (el de hoy), y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA, 'P1')
    expect(off.director.length).toBeGreaterThan(0)
    for (const t of off.director) {
      expect(t).not.toContain(SECCION)
      expect(t).toContain('## Formato de tu respuesta')
    }
    expect(off.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect(off.mp4).toBe(true)
  }, 120_000)
  it('🔴 encendida, el pedido del director es el de apagada MÁS la sección: nada más cambia', async () => {
    const on = await conLaViva(encendida(), 'P1')
    const off = await conLaViva(VIVA, 'P1')
    expect(on.director.length).toBe(off.director.length)
    on.director.forEach((t, i) => {
      const sec = seccion(t)
      expect(t.replace(sec, '')).toBe(off.director[i])
    })
  }, 240_000)
})
