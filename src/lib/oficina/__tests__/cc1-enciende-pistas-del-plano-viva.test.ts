/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 7 · ENCENDER LAS PISTAS DEL PLANO en `video_mesa` (S4-01) · CC1 (ofrecida por CC5 a las 05:57Z) ·
 * herramienta del director, grupo (b). La migración `202612310620` pone SOLO `limites.video.pistas_del_plano: true` (molde de la fila 5 de CC5, letra por letra).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v26-2026-12-31-pistas-del-plano.json`, video_mesa v26 de
 * 29 pasos, leída con GET el 31-dic a las 06:22Z, con el director, la corrida única, el animatic, la serie por etapas, la escalera y las referencias de estilo ya puestos; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: cada plano de la hoja del director pide «Sujeto:» y «Punto de luz:», y la caja suma la guía de curvas por intención;
 *  (2) lo USA: el sujeto y el punto de luz de cada plano de la aprobada se guardan con el guion; cada clip se pide armado por columnas (sujeto, cámara, luz,
 *      cómo termina) y cada imagen clave lleva su punto de luz; la pieza cierra con su mp4;
 *  (3) lo OMITE: sin las pistas, se avisa y la pieza va como hoy (en las propuestas no se vuelve a la mesa); apagada (la viva de hoy), como hoy. US$ 0 · sin red.
 * Gasto: ninguno. Los mismos turnos, imágenes y clips (y sus segundos) que con la llave apagada.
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
import { guiaDeCurvasEnTexto } from '../video/curvas-por-intencion'
import { PASO_IMAGENES_CLAVE } from '../video/imagen-clave'
import { LINEAS_DE_PISTAS_DE_LA_HOJA, lineaDelPuntoDeLuz, lineaDelSujeto, pistasDelPlanoEncendidas, type MovimientoDelSujeto, type PuntoDeLuz } from '../video/pistas'
import { parametrosDelVideo } from '../video/propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310620_oficina_video_mesa_enciende_pistas_del_plano.sql')
const VUELTA = leer('reversas', '202612310620_oficina_video_mesa_enciende_pistas_del_plano_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v26-2026-12-31-pistas-del-plano.json'), 'utf8')) as Fila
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

// ── el motor entero con la viva (la forma de las filas 2 y 5) + un servicio de render falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const CAMBIA = ['la masa cruda sobre la tabla', 'el pan en el horno', 'el pan dorado sobre la mesa']
const CAMARAS = ['cámara fija', 'acercamiento lento', 'paneo a la derecha']
/** el «Prompt de video» que la hoja siempre pide: con las pistas, va debajo de las columnas como «Detail» */
const PV = ['[0–4 s] the hands stretch the dough on the board', '[0–4 s] the oven door opens and the bread is inside', '[0–4 s] a hand sets the golden bread on the table']
const SUJETOS = ['la mano estira la masa · anticipa 0,5 · arranca 1 · frena 3', 'la puerta del horno se abre · anticipa 0 · arranca 0,5 · frena 2', 'la mano deja el pan en la mesa · anticipa 0,5 · arranca 1 · frena 3,5']
const LUCES = ['la ventana · desde la izquierda · la masa y las manos', 'el horno encendido · desde adentro · el pan', 'una lámpara de techo · desde arriba · la mesa']
const SUJETO_LEIDO: MovimientoDelSujeto[] = [
  { que: 'la mano estira la masa', anticipa_s: 0.5, arranca_s: 1, frena_s: 3 },
  { que: 'la puerta del horno se abre', anticipa_s: 0, arranca_s: 0.5, frena_s: 2 },
  { que: 'la mano deja el pan en la mesa', anticipa_s: 0.5, arranca_s: 1, frena_s: 3.5 },
]
const LUZ_LEIDA: PuntoDeLuz[] = [
  { fuente: 'la ventana', desde: 'desde la izquierda', ilumina: 'la masa y las manos' },
  { fuente: 'el horno encendido', desde: 'desde adentro', ilumina: 'el pan' },
  { fuente: 'una lámpara de techo', desde: 'desde arriba', ilumina: 'la mesa' },
]
const PLANO = (k: number, pistas: boolean) => [`## Plano ${k + 1} · ${k * 4}–${k * 4 + 4} s`, `Se ve: ${CAMBIA[k]}`, 'Producto: sí', `Movimiento: ${CAMARAS[k]}`,
  ...(pistas ? [`Sujeto: ${SUJETOS[k]}`, `Punto de luz: ${LUCES[k]}`] : []), `Texto en pantalla: ${CAMBIA[k]}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${CAMBIA[k]}, quieto`, `Prompt de video: ${PV[k]}`]
const CON_PISTAS = [0, 1, 2].flatMap((k) => PLANO(k, true))
/** la misma pieza sin «Sujeto:» ni «Punto de luz:» (la mesa no las escribió): con la llave, se avisa y la pieza va como hoy */
const SIN_PISTAS = [0, 1, 2].flatMap((k) => PLANO(k, false))
const PROPUESTA = (k: number, cuerpo: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  '## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...cuerpo, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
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
async function conLaViva(pl: Plantilla, p1: string[]) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { const x = p.pedido as unknown as Record<string, unknown>; pedidos.push({ clave: p.pedido.clave, prompt: String(x.prompt ?? ''), segundos: Number(x.segundos) }); return enviar(p) } }
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const turnos: string[] = []
  const responder = (t: Turno) => {
    turnos.push(t.tipo)
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, SIN_PISTAS), PROPUESTA(3, SIN_PISTAS), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  /** las imágenes clave que se pidieron (las 3 del plano final de la aprobada; las de las propuestas no llevan prompt de plano) */
  const imagenes = M.llamadas.imagenCalidades.map((x) => String((x as { prompt?: unknown }).prompt ?? ''))
  return { ultima, integrar, turnos, art, pedidos, imagenes }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
const planosDelGuion = (r: Corrida) => ((r.art('guion') as { planos?: Array<{ sujeto?: unknown; punto_de_luz?: unknown }> } | undefined)?.planos ?? [])
const sinPistas = (r: Corrida) => {
  expect(planosDelGuion(r).length).toBe(3)
  for (const p of planosDelGuion(r)) { expect(p.sujeto).toBeUndefined(); expect(p.punto_de_luz).toBeUndefined() }
  for (const p of r.pedidos) { expect(p.prompt).not.toContain('Subject motion:'); expect(p.prompt).not.toContain('Single light source:'); expect(p.prompt).not.toContain('Detail: ') }
  // el clip sale de su «Prompt de video», como hoy
  r.pedidos.forEach((p, k) => expect(p.prompt, `plano ${k + 1}`).toContain(PV[k]))
  for (const t of r.imagenes) expect(t).not.toContain('Single light source:')
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v26, 29 pasos, activa, con el director, la unión dirigida, la corrida única, el animatic, la serie por etapas, la escalera y las referencias de estilo, y sin la llave de las pistas', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 26, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    const claves = VIVA.pasos.map((p) => p.clave)
    for (const k of ['dirigir_planos', 'unir_dirigido', 'pedido', 'video', PASO_IMAGENES_CLAVE]) expect(claves, k).toContain(k)
    for (const k of ['director', 'corrida_unica', 'animatic', 'serie_por_etapas', 'escalera_de_la_historia']) expect(video(VIVA)[k], k).toBe(true)
    // pide 3 propuestas: la hoja es la de varias (la de una sola, que también pide las pistas, la cubre `s4-01-pistas-del-plano`)
    expect(video(VIVA).propuestas).toBe(3)
    // la fila 6 puso su llave en `limites.imagen_clave`, no en `limites.video`
    expect((VIVA.limites.imagen_clave as Record<string, unknown>).referencias_de_estilo).toBe(true)
    expect('pistas_del_plano' in video(VIVA)).toBe(false)
  })
})

describe('202612310620 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `pistas_del_plano: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), pistas_del_plano: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,pistas_del_plano}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310620: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('pistas_del_plano')
    expect(pistasDelPlanoEncendidas(vuelta.limites)).toBe(false)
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
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310620[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'pistas_del_plano'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.video` objeto o con la llave ya puesta: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310620: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310620: video_mesa no tiene limites.video como objeto';\n  END IF;`,
      `  IF (SELECT limites->'video' ? 'pistas_del_plano' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310620: la llave pistas_del_plano ya existe; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})

describe('las pistas del plano · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende (interruptor y parámetros); la viva de hoy, no; y solo con `true` exacto', () => {
    expect(pistasDelPlanoEncendidas(encendida().limites)).toBe(true)
    expect(parametrosDelVideo(encendida()).pistas_del_plano).toBe(true)
    expect(pistasDelPlanoEncendidas(VIVA.limites)).toBe(false)
    expect(parametrosDelVideo(VIVA).pistas_del_plano).toBeUndefined()
    for (const v of ['true', 1, false, null]) {
      const l = { ...VIVA.limites, video: { ...video(VIVA), pistas_del_plano: v } }
      expect(pistasDelPlanoEncendidas(l), String(v)).toBe(false)
      expect(parametrosDelVideo({ limites: l }).pistas_del_plano, String(v)).toBeUndefined()
    }
  })
  it('🔴 (1) lo ve: encendida, cada hoja del director pide «Sujeto:» y «Punto de luz:» y lleva la guía de curvas; apagada, nada de eso', async () => {
    const on = await conLaViva(encendida(), CON_PISTAS)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const t of on.integrar) { for (const l of LINEAS_DE_PISTAS_DE_LA_HOJA) expect(t, l.slice(0, 30)).toContain(l); expect(t).toContain(guiaDeCurvasEnTexto()) }
    const off = await conLaViva(VIVA, CON_PISTAS)
    expect(off.integrar.length).toBeGreaterThan(0)
    for (const t of off.integrar) { for (const l of LINEAS_DE_PISTAS_DE_LA_HOJA) expect(t).not.toContain(l); expect(t).not.toContain(guiaDeCurvasEnTexto()) }
  }, 120_000)
  it('🔴 (2)+(3) lo usa: el sujeto y la luz de cada plano se guardan con el guion; cada clip sale por columnas (sujeto, cámara, luz, cómo termina) y cada imagen clave lleva su luz; la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), CON_PISTAS)
    const planos = planosDelGuion(on)
    expect(planos.map((p) => p.sujeto)).toEqual(SUJETO_LEIDO)
    expect(planos.map((p) => p.punto_de_luz)).toEqual(LUZ_LEIDA)
    // un clip por plano (sin «Continúa» no hay corrida), cada uno con SUS columnas
    expect(on.pedidos.length).toBe(3)
    on.pedidos.forEach((p, k) => {
      expect(p.prompt, `plano ${k + 1}`).toContain(lineaDelSujeto(SUJETO_LEIDO[k]))
      expect(p.prompt, `plano ${k + 1}`).toContain(`Camera: ${CAMARAS[k]}.`)
      expect(p.prompt, `plano ${k + 1}`).toContain(lineaDelPuntoDeLuz(LUZ_LEIDA[k]))
      expect(p.prompt, `plano ${k + 1}`).toContain(`Ends on: ${CAMBIA[k]}, quieto.`)
      // lo libre de la hoja va debajo, como detalle (el clip arranca de su imagen clave: `promptDelClip`)
      expect(p.prompt, `plano ${k + 1}`).toContain(`Detail: ${PV[k]}`)
      expect(p.prompt.indexOf(lineaDelSujeto(SUJETO_LEIDO[k])), `plano ${k + 1}`).toBeLessThan(p.prompt.indexOf(`Detail: ${PV[k]}`))
      for (const j of [0, 1, 2].filter((j) => j !== k)) expect(p.prompt, `plano ${k + 1} sin la luz del ${j + 1}`).not.toContain(lineaDelPuntoDeLuz(LUZ_LEIDA[j]))
    })
    // cada imagen clave lleva la luz de SU plano o ninguna (las propuestas 2 y 3 no traen pistas); las de la aprobada, en cada tanda, su luz
    const luzDe = (t: string) => LUZ_LEIDA.findIndex((l) => t.includes(lineaDelPuntoDeLuz(l)))
    const plano = (t: string) => Number(/^Key frame for shot (\d+) of 3/.exec(t)?.[1] ?? 0) - 1
    for (const t of on.imagenes) { expect(plano(t), t.slice(0, 40)).toBeGreaterThanOrEqual(0); if (luzDe(t) >= 0) expect(luzDe(t), t.slice(0, 40)).toBe(plano(t)) }
    const conLuz = on.imagenes.filter((t) => luzDe(t) >= 0)
    // 21 imágenes: 2 tandas de las 3 propuestas × 3 planos, más la final de la aprobada; con luz, las 9 de la propuesta 1 (3 por tanda); sin luz, las 12 de la 2 y la 3
    expect(on.imagenes).toHaveLength(21)
    expect(conLuz).toHaveLength(9)
    for (const k of [0, 1, 2]) expect(conLuz.filter((t) => luzDe(t) === k), `luz ${k + 1}`).toHaveLength(3)
    // la imagen clave final de la aprobada (la última tanda, de la que arranca cada clip): plano por plano, su luz
    expect(on.imagenes.slice(-3).map(luzDe)).toEqual([0, 1, 2])
    cerro(on)
  }, 120_000)
  it('🔴 el gasto: con las pistas, los mismos turnos de la mesa, las mismas imágenes y los mismos clips con sus segundos que con la llave apagada', async () => {
    const on = await conLaViva(encendida(), CON_PISTAS)
    const off = await conLaViva(VIVA, CON_PISTAS)
    expect(on.turnos).toEqual(off.turnos)
    expect(on.imagenes.length).toBe(off.imagenes.length)
    expect(on.pedidos.map((p) => p.segundos)).toEqual(off.pedidos.map((p) => p.segundos))
    expect(on.pedidos.map((p) => p.segundos)).toEqual([4, 4, 4])
  }, 120_000)
  it('🔴 lo omite: encendida, si la aprobada no trae «Sujeto:» ni «Punto de luz:», se avisa, la pieza va como hoy (no vuelve a la mesa) y cierra', async () => {
    const no = await conLaViva(encendida(), SIN_PISTAS)
    sinPistas(no)
    const g = JSON.stringify(no.art('guion') ?? {})
    expect(g).toContain('pistas del plano: los planos 1, 2, 3 no dicen «Sujeto:»')
    expect(g).toContain('pistas del plano: los planos 1, 2, 3 no dicen «Punto de luz:»')
    expect(no.pedidos.length).toBe(3)
    cerro(no)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma hoja CON las pistas se lee como hoy: ni sujeto, ni luz, ni columnas, ni aviso, y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA, CON_PISTAS)
    sinPistas(off)
    expect(JSON.stringify(off.art('guion') ?? {})).not.toContain('pistas del plano:')
    cerro(off)
  }, 120_000)
})
