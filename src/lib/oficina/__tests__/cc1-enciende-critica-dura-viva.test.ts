/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 8 · ENCENDER LA CRÍTICA DURA ANTES DE PAGAR en `video_mesa` (M9 «antes», #1419 de CC2) · CC1 (Lenovo 09:24Z).
 * La migración `202612310930` pone SOLO `limites.video.critica_dura: true` (molde de la fila 7, letra por letra, más la guarda del paso que la lee).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v28-2026-12-31-critica-dura.json`, video_mesa v28 de
 * 29 pasos, leída con GET el 31-dic a las 09:27Z; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: 3 propuestas, el dueño aprueba, mesa en memoria, brazo y render falsos):
 *  (1) lo VE: el revisor de las imágenes clave recibe la sección y el contrato de la crítica;
 *  (2) lo USA: con puntos, la pieza vuelve UNA vez a la mesa con la crítica en su aviso, el director rehace la hoja de la aprobada ANTES de pagar
 *      (el dueño no vuelve a aprobar), el video se filma UNA vez y la pieza cierra; a la segunda, sin lazo: la crítica va como ficha de SUGERENCIA;
 *  (3) lo OMITE: sin puntos, la pieza es la de hoy; apagada (la viva de hoy), lo que el revisor diga de más se descarta. US$ 0 · sin red.
 * Gasto: el mismo revisor; de más, solo la vuelta (a lo sumo una, la que el paso ya tiene) y solo si cabe en el tope del encargo.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { costoDeVolver, procesarValorV, sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Estado, Plantilla } from '../tipos'
import { CONTRATO_DE_LA_CRITICA, criticaDuraEncendida, PASO_REVISAR_IMAGENES_CLAVE, SECCION_DE_LA_CRITICA_DURA } from '../video/imagen-clave'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310930_oficina_video_mesa_enciende_critica_dura.sql')
const VUELTA = leer('reversas', '202612310930_oficina_video_mesa_enciende_critica_dura_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))?.[0] ?? ''

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v28-2026-12-31-critica-dura.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>

/** lo que hace el SET de la ida: `jsonb_set(limites, '{video,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL; sin esa forma, la fila no cambia */
function idaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{video,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
  if (!m) return f
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: { ...video(f), [m[1]]: JSON.parse(m[2]) } } }
}
/** lo que hace el SET de la reversa: `(g.limites->'video') - '<llave>'`; sin esa forma, la fila no cambia */
function vueltaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{video\}', \(g\.limites->'video'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(VUELTA))
  if (!m) return f
  const { [m[1]]: _fuera, ...resto } = video(f)
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: resto } }
}
const encendida = (): Fila => idaSimulada(viva())
const REVISAR = VIVA.pasos.find((p) => p.clave === PASO_REVISAR_IMAGENES_CLAVE)!

// ── lo que contesta el revisor: siempre coincide con la hoja; cambia solo la crítica
const COINCIDE = { coincide: true, por_plano: [1, 2, 3].map((plano) => ({ plano, coincide: true, correccion: '' })), para_la_mesa: '' }
const GRAVE = JSON.stringify({ ...COINCIDE, critica: [{ plano: 0, problema: 'arranque flojo: el primer segundo es una tabla quieta', que_hacer: 'abrir con las manos en movimiento', grave: true }] })
const LEVE = JSON.stringify({ ...COINCIDE, critica: [{ plano: 2, problema: 'toma un poco larga', que_hacer: 'cortar medio segundo', grave: false }] })
const LIMPIA = JSON.stringify({ ...COINCIDE, critica: [] })
const PUNTO_GRAVE = '- la pieza entera (grave, según el revisor): arranque flojo: el primer segundo es una tabla quieta → abrir con las manos en movimiento'

// ── el motor entero con la viva (la forma de las filas 2, 5 y 7) + un servicio de render falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const CAMBIA = ['la masa cruda sobre la tabla', 'el pan en el horno', 'el pan dorado sobre la mesa']
const CAMARAS = ['cámara fija', 'acercamiento lento', 'paneo a la derecha']
const PV = ['[0–4 s] the hands stretch the dough on the board', '[0–4 s] the oven door opens and the bread is inside', '[0–4 s] a hand sets the golden bread on the table']
const SUJETOS = ['la mano estira la masa · anticipa 0,5 · arranca 1 · frena 3', 'la puerta del horno se abre · anticipa 0 · arranca 0,5 · frena 2', 'la mano deja el pan en la mesa · anticipa 0,5 · arranca 1 · frena 3,5']
const LUCES = ['la ventana · desde la izquierda · la masa y las manos', 'el horno encendido · desde adentro · el pan', 'una lámpara de techo · desde arriba · la mesa']
const PLANO = (k: number) => [`## Plano ${k + 1} · ${k * 4}–${k * 4 + 4} s`, `Se ve: ${CAMBIA[k]}`, 'Producto: sí', `Movimiento: ${CAMARAS[k]}`, `Sujeto: ${SUJETOS[k]}`, `Punto de luz: ${LUCES[k]}`,
  `Texto en pantalla: ${CAMBIA[k]}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${CAMBIA[k]}, quieto`, `Prompt de video: ${PV[k]}`]
const PLANOS = [0, 1, 2].flatMap(PLANO)
const COLA = ['## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Pie del camino 1.', '## Etiquetas', '#pan']
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  '## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...PLANOS, ...COLA].join(S)
/** la hoja de UNA pieza (la aprobada) que el director reescribe cuando la crítica la devuelve a la mesa */
const HOJA_DE_LA_APROBADA = ['## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...PLANOS, ...COLA, ...CITAS].join(S)
/** el pedido del director en la vuelta: el guion de la aprobada, no las propuestas */
const PIDE_LA_HOJA = 'Tu respuesta ES el guion y nada más'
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
/** abre por la puerta real, juega la mesa, el dueño aprueba la P1 UNA vez y el brazo filma; `revision(k)` es lo que contesta el revisor la k-ésima vez */
async function conLaViva(pl: Plantilla, revision: (k: number) => string) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  const MS = crearMesaEnMemoria(TRAS_2012)
  M.P.mesa = MS
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { const x = p.pedido as unknown as Record<string, unknown>; pedidos.push({ clave: p.pedido.clave, prompt: String(x.prompt ?? ''), segundos: Number(x.segundos) }); return enviar(p) } }
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const revisiones: string[] = []
  const turnos: string[] = []
  let duenos = 0
  const responder = (t: Turno) => {
    turnos.push(t.tipo)
    if (t.paso === PASO_REVISAR_IMAGENES_CLAVE) { revisiones.push(t.task); return { texto: revision(revisiones.length - 1), costo_usd: 0.11 } }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') {
      if (t.tipo === 'integrar') integrar.push(t.task)
      return { texto: t.task.includes(PIDE_LA_HOJA) ? HOJA_DE_LA_APROBADA : [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) }
    }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  duenos++
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  // tras aprobar, la pieza llega al brazo sin volver a pedir al dueño (con o sin la vuelta de la crítica)
  if (ultima.cuerpo.accion === 'esperar_dueno') duenos++
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const enc = M.encargos.get(id)!
  const art = (clave: string) => (enc.estado_del_motor.artefactos as Record<string, { datos: unknown; version?: number } | undefined>)[clave]
  const avisos = MS.filas.filter((x) => x.encargo_id === id && x.tipo === 'devuelve' && x.de === 'oficina-creativa').map((x) => String(x.texto))
  const fichas = enc.estado_del_motor.fichas.filter((f) => f.donde === 'revision_imagen_clave')
  const imagenes = M.llamadas.imagenCalidades.length
  return { ultima, integrar, revisiones, turnos, duenos, art, avisos, fichas, pedidos, imagenes, gasto: enc.estado_del_motor.gasto_usd, vueltas: enc.estado_del_motor.vueltas ?? {} }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect((((r.art('entrega')?.datos as { nombres?: string[] } | undefined)?.nombres) ?? []).some((x) => x.endsWith('.mp4'))).toBe(true)
}
/** el video se filma UNA vez, con los 3 planos de la aprobada y sus segundos */
const unVideo = (r: Corrida) => {
  expect(r.pedidos.map((p) => p.segundos)).toEqual([4, 4, 4])
  r.pedidos.forEach((p, k) => expect(p.prompt, `plano ${k + 1}`).toContain(PV[k]))
}

/** la vuelta a la mesa tras la aprobación: primero el aviso de la aprobada (UN guion, sin «# Propuesta», sin volver al dueño), después el de la crítica */
const yaAprobada = (r: Corrida) => {
  expect(r.avisos).toHaveLength(2)
  expect(r.avisos[0]).toContain('El dueño YA APROBÓ la propuesta P1')
  expect(r.avisos[0]).toContain('Ya no se presentan propuestas ni se vuelve a pedir aprobación.')
  expect(r.avisos[1].startsWith('La crítica dura antes de pagar los clips')).toBe(true)
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v28, 29 pasos, activa, con la revisión de las imágenes clave (su vuelta UNA a la mesa y su tope) y sin la llave de la crítica', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 28, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    expect(REVISAR).toMatchObject({ tipo: 'agente', tope_usd: 0.5, salida: { esquema: 'revision_imagenes_clave.v1' }, vuelve_a: { paso: 'mesa', max: 1 } })
    expect(video(VIVA).propuestas).toBe(3)
    expect('critica_dura' in video(VIVA)).toBe(false)
  })
})

describe('202612310930 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `critica_dura: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), critica_dura: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,critica_dura}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310930: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(vuelta.version).toBe(viva().version + 2)
    expect(criticaDuraEncendida(vuelta.limites as unknown as Record<string, unknown>)).toBe(false)
  })
  it('🔴 ninguna de las dos toca activo, pasos, indicaciones ni el tope', () => {
    for (const sql of [IDA, VUELTA]) {
      const u = elUpdate(sql)
      expect(u.length).toBeGreaterThan(0)
      expect(u).not.toMatch(/\bactivo\b/)
      expect(u).not.toMatch(/\bpasos\s*=/)
      expect(u).not.toMatch(/\bindicaciones\b/)
      expect(u).not.toMatch(/tope_encargo_usd/)
    }
  })
  it('🔴 la guarda de 0 vivos de video_mesa va DENTRO del UPDATE, con la tabla de encargos bloqueada y el conteo de filas que niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      // la fila de video_mesa también queda tomada hasta el COMMIT (🟡 de CC4, s12)
      const fila = `SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;`
      expect(s).toContain(fila)
      expect(s.indexOf(fila)).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(`WHERE g.familia = 'video_mesa'`)
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');`)
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310930[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'critica_dura'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.video` objeto, con la llave ya puesta o sin el paso que la lee: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310930: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310930: video_mesa no tiene limites.video como objeto';\n  END IF;`,
      `  IF (SELECT limites->'video' ? 'critica_dura' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310930: la llave critica_dura ya existe; no se pisa';\n  END IF;`,
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'revisar_imagenes_clave') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310930: video_mesa no tiene exactamente un paso revisar_imagenes_clave (sin él la llave no la lee nadie)';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})

describe('la crítica dura · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(criticaDuraEncendida(encendida().limites as unknown as Record<string, unknown>)).toBe(true)
    expect(criticaDuraEncendida(VIVA.limites as unknown as Record<string, unknown>)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(criticaDuraEncendida({ ...VIVA.limites, video: { ...video(VIVA), critica_dura: v } } as unknown as Record<string, unknown>), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, el revisor recibe la sección y el contrato de la crítica; apagada, el pedido de hoy', async () => {
    const on = await conLaViva(encendida(), () => LIMPIA)
    expect(on.revisiones).toHaveLength(1)
    expect(on.revisiones[0]).toContain(SECCION_DE_LA_CRITICA_DURA)
    expect(on.revisiones[0]).toContain(CONTRATO_DE_LA_CRITICA)
    const off = await conLaViva(VIVA, () => LIMPIA)
    expect(off.revisiones).toHaveLength(1)
    expect(off.revisiones[0]).toContain('## Tu trabajo')
    expect(off.revisiones[0]).not.toContain(SECCION_DE_LA_CRITICA_DURA)
    expect(off.revisiones[0]).not.toContain(CONTRATO_DE_LA_CRITICA)
  }, 120_000)
  it('🔴 (2) lo usa: con un punto grave, vuelve UNA vez a la mesa con la crítica, el director rehace la hoja de la aprobada ANTES de pagar, el dueño aprueba UNA vez, se filma UNA vez y cierra', async () => {
    const on = await conLaViva(encendida(), (k) => (k === 0 ? GRAVE : LIMPIA))
    expect(on.revisiones).toHaveLength(2)
    // la vuelta lleva dos avisos: el que le recuerda a la mesa que el dueño YA aprobó la P1 (un guion, sin propuestas) y el de la crítica
    yaAprobada(on)
    expect(on.avisos[1]).toContain(PUNTO_GRAVE)
    // el director la LEE en su turno de la vuelta, que le pide la hoja de UNA pieza (no las propuestas otra vez)
    const deLaVuelta = on.integrar.filter((t) => t.includes(PIDE_LA_HOJA))
    expect(deLaVuelta.length).toBeGreaterThan(0)
    for (const t of deLaVuelta) expect(t).toContain(PUNTO_GRAVE)
    expect(on.integrar.filter((t) => !t.includes(PIDE_LA_HOJA)).every((t) => !t.includes(PUNTO_GRAVE))).toBe(true)
    expect(on.art('guion')?.version).toBe(2)
    expect(on.vueltas[PASO_REVISAR_IMAGENES_CLAVE]).toBe(1)
    expect(on.duenos).toBe(1)
    unVideo(on)
    expect(on.fichas.filter((f) => String(f.que).includes('la crítica dura'))).toHaveLength(0)
    cerro(on)
  }, 120_000)
  it('🔴 (2) leve también llega al director (D9): vuelve una vez y se filma una vez', async () => {
    const on = await conLaViva(encendida(), (k) => (k === 0 ? LEVE : LIMPIA))
    yaAprobada(on)
    expect(on.avisos[1]).toContain('- plano 2: toma un poco larga → cortar medio segundo')
    expect(on.vueltas[PASO_REVISAR_IMAGENES_CLAVE]).toBe(1)
    unVideo(on)
    cerro(on)
  }, 120_000)
  it('🔴 sin lazo: grave las dos veces, a la segunda sigue al video con la crítica como ficha de SUGERENCIA (nunca bloquea) y cierra', async () => {
    const on = await conLaViva(encendida(), () => GRAVE)
    expect(on.revisiones).toHaveLength(2)
    yaAprobada(on)
    expect(on.vueltas[PASO_REVISAR_IMAGENES_CLAVE]).toBe(1)
    const f = on.fichas.filter((x) => String(x.que).includes('la crítica dura antes de pagar los clips'))
    expect(f).toHaveLength(1)
    expect(f[0]).toMatchObject({ gravedad: 'sugerencia' })
    expect(f[0].que).toContain('ya volvió una vez a la mesa')
    unVideo(on)
    cerro(on)
  }, 120_000)
  it('🔴 sin lugar en el tope: con la viva encendida, si la vuelta no cabe no vuelve y deja la ficha de SUGERENCIA que dice por qué', () => {
    const pl = encendida()
    const estado = (gasto: number) => ({ ultimo: 1, pasos_ejecutados: 5, gasto_usd: gasto, vueltas: {}, fichas: [], artefactos: {} }) as unknown as Estado
    const cabe = procesarValorV(REVISAR, JSON.parse(GRAVE), estado(3), pl)!
    expect(cabe.res.artefacto).toMatchObject({ vuelve_a_la_mesa: true })
    const sinLugar = procesarValorV(REVISAR, JSON.parse(GRAVE), estado(pl.limites.tope_encargo_usd - costoDeVolver(pl, REVISAR) + 0.01), pl)!
    expect(sinLugar.res.artefacto).toMatchObject({ vuelve_a_la_mesa: false })
    expect(sinLugar.res.fichas).toHaveLength(1)
    expect(sinLugar.res.fichas![0].que).toContain('no volvió a la mesa: rehacer la hoja y sus imágenes no cabe en el tope del encargo')
  })
  it('🔴 el gasto: sin puntos, los mismos turnos, imágenes, clips y gasto que apagada; con puntos, de más solo la vuelta, por debajo de lo que reserva `costoDeVolver`', async () => {
    const off = await conLaViva(VIVA, () => LIMPIA)
    const limpia = await conLaViva(encendida(), () => LIMPIA)
    expect(limpia.turnos).toEqual(off.turnos)
    expect(limpia.imagenes).toBe(off.imagenes)
    expect(limpia.pedidos.map((p) => p.segundos)).toEqual(off.pedidos.map((p) => p.segundos))
    expect(limpia.gasto).toBeCloseTo(off.gasto, 6)
    const conVuelta = await conLaViva(encendida(), (k) => (k === 0 ? GRAVE : LIMPIA))
    expect(conVuelta.pedidos.map((p) => p.segundos)).toEqual(off.pedidos.map((p) => p.segundos))
    expect(conVuelta.gasto).toBeGreaterThan(off.gasto)
    expect(conVuelta.gasto - off.gasto).toBeLessThanOrEqual(costoDeVolver(encendida(), REVISAR))
  }, 120_000)
  it('🔴 apagada (la viva de hoy): aunque el revisor mande la crítica grave, no vuelve, no deja ficha, el artefacto no la guarda y la pieza cierra como hoy', async () => {
    const off = await conLaViva(VIVA, () => GRAVE)
    expect(off.revisiones).toHaveLength(1)
    expect(off.avisos).toHaveLength(0)
    expect(off.vueltas[PASO_REVISAR_IMAGENES_CLAVE] ?? 0).toBe(0)
    expect(off.art('revision_imagenes_clave')?.datos).not.toHaveProperty('critica')
    expect(off.fichas.filter((f) => String(f.que).includes('la crítica dura'))).toHaveLength(0)
    unVideo(off)
    cerro(off)
  }, 120_000)
})
