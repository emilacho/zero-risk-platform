/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 11 · ENCENDER LA PRUEBA DE ESTILOS en `video_mesa` (M3, #1398 de CC2) · CC1 (Lenovo 10:10Z).
 * La migración `202612311020` pone SOLO `limites.imagen_clave.prueba_de_estilos: {encendido: true, cuantos: 3}` (molde de la fila 8, más la guarda del paso que la lee).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v28-2026-12-31-critica-dura.json`, video_mesa v28 de
 * 29 pasos; el GET de solo lectura del 31-dic 10:2xZ dio la misma fila).
 * Vara en seco con esa plantilla viva (el motor entero: 3 propuestas con su estilo, el dueño aprueba, mesa en memoria, brazo y render falsos):
 *  (1) se DIBUJA: en el borrador, el plano 1 de la P1 en los 3 estilos (misma escena, capa distinta, calidad del borrador) y la tarjeta del dueño los trae;
 *  (2) lo USA: el dueño aprueba la P1 con OTRO estilo → las imágenes clave finales llevan esa capa; con el mismo estilo, las de hoy;
 *  (3) apagada (la viva de hoy): ni prueba ni pedidos de más, y el estilo que mande el dueño se ignora. US$ 0 · sin red.
 * FALTA LA PANTALLA (fuera de esta entrega): el tablero no muestra la prueba todavía. La migración no se aplica sin ella.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { propuestasDeLaDecision } from '@/lib/direccion/decisiones-propuestas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { CALIDAD_DE_IMAGEN_CLAVE, PASO_REVISAR_IMAGENES_CLAVE } from '../video/imagen-clave'
import { configDeLaPruebaDeEstilos } from '../video/prueba-de-estilos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612311020_oficina_video_mesa_enciende_prueba_de_estilos.sql')
const VUELTA = leer('reversas', '202612311020_oficina_video_mesa_enciende_prueba_de_estilos_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))?.[0] ?? ''

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v28-2026-12-31-critica-dura.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const ic = (f: Plantilla) => f.limites.imagen_clave as unknown as Record<string, unknown>
const lim = (f: Plantilla) => f.limites as unknown as Record<string, unknown>

/** lo que hace el SET de la ida: `jsonb_set(limites, '{imagen_clave,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL; sin esa forma, la fila no cambia */
function idaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{imagen_clave,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
  if (!m) return f
  return { ...f, version: f.version + 1, limites: { ...f.limites, imagen_clave: { ...ic(f), [m[1]]: JSON.parse(m[2]) } } as never }
}
/** lo que hace el SET de la reversa: `(g.limites->'imagen_clave') - '<llave>'`; sin esa forma, la fila no cambia */
function vueltaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{imagen_clave\}', \(g\.limites->'imagen_clave'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(VUELTA))
  if (!m) return f
  const { [m[1]]: _fuera, ...resto } = ic(f)
  return { ...f, version: f.version + 1, limites: { ...f.limites, imagen_clave: resto } as never }
}
const encendida = (): Fila => idaSimulada(viva())

// ── el motor entero con la viva (la forma de la fila 8) + un servicio de render falso ──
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
/** la mesa pone un estilo distinto por propuesta (lo que la prueba compara) */
const ESTILOS = ['cine', 'documental', 'foto_producto']
const COLA = (k: number) => ['## Estilo', `Estilo: ${ESTILOS[k - 1]}`, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan']
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  '## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...PLANOS, ...COLA(k)].join(S)
const COINCIDE = JSON.stringify({ coincide: true, por_plano: [1, 2, 3].map((plano) => ({ plano, coincide: true, correccion: '' })), para_la_mesa: '' })
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const receta = (clave: string) => CATALOGO_DE_ESTILOS.find((x) => x.clave === clave)!.receta.trim()
const CAPA = 'Style layer:'

function servicioDeRender(): PuertoDeComposicionDeVideo {
  return {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
}

/** abre por la puerta real, juega la mesa hasta el dueño (la tarjeta y los pedidos del borrador), el dueño aprueba la P1 (con `estilo` o sin él) y el brazo filma */
async function conLaViva(pl: Plantilla, estilo?: string) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const responder = (t: Turno) => {
    if (t.paso === PASO_REVISAR_IMAGENES_CLAVE) return { texto: COINCIDE, costo_usd: 0.11 }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const motor = () => M.encargos.get(id)!.estado_del_motor
  const tarjeta = propuestasDeLaDecision({ id, brief_id: 'F1-S1-ig-r1' }, motor() as never, pl.pasos as never)!
  const borrador = M.llamadas.imagenCalidades.map((x) => ({ prompt: x.prompt, quality: x.quality }))
  const gastoAlDueno = motor().gasto_usd
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', ...(estilo ? { estilo } : {}) } as never)
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const finales = M.llamadas.imagenCalidades.slice(borrador.length).map((x) => ({ prompt: x.prompt, quality: x.quality }))
  const datosIC = motor().artefactos.imagenes_clave?.datos as unknown as { prueba_de_estilos?: { costo_usd: number; versiones: unknown[] } } | undefined
  const fichas = motor().fichas.filter((f) => f.donde === 'imagen_clave' && /prueba de estilos/.test(String(f.que)))
  return { ultima, tarjeta, borrador, finales, gastoAlDueno, gasto: motor().gasto_usd, prueba: datosIC?.prueba_de_estilos, fichas, aprobacion: motor().artefactos.aprobacion_propuestas?.datos }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
const deLaPrueba = (r: Corrida) => r.borrador.filter((x) => x.prompt.includes(CAPA))

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v28, 29 pasos, activa, con UN paso imagenes_clave (el que lee la llave), el catálogo de estilos por omisión y sin la llave', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 28, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    expect(VIVA.pasos.filter((p) => p.clave === 'imagenes_clave' && (p as unknown as { funcion?: string }).funcion === 'imagenes_clave')).toHaveLength(1)
    expect((lim(VIVA).video as Record<string, unknown>).propuestas).toBe(3)
    expect((lim(VIVA).video as Record<string, unknown>).estilos).toBeUndefined()
    expect('prueba_de_estilos' in ic(VIVA)).toBe(false)
    expect(configDeLaPruebaDeEstilos(lim(VIVA)).encendido).toBe(false)
  })
})

describe('202612311020 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `imagen_clave.prueba_de_estilos`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(ic(encendida())).toEqual({ ...ic(antes), prueba_de_estilos: { encendido: true, cuantos: 3 } })
    expect({ ...encendida().limites, imagen_clave: undefined }).toEqual({ ...antes.limites, imagen_clave: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor enciende con el booleano `true` y pide 3 estilos (el código enciende solo con `=== true`; "true" no encendería)', () => {
    expect(elUpdate(IDA)).toContain(`'{imagen_clave,prueba_de_estilos}', '{"encendido": true, "cuantos": 3}'::jsonb, true)`)
    expect(configDeLaPruebaDeEstilos(lim(encendida()))).toEqual({ encendido: true, cuantos: 3 })
    for (const v of ['true', 1, false, null]) expect(configDeLaPruebaDeEstilos({ ...lim(VIVA), imagen_clave: { ...ic(VIVA), prueba_de_estilos: { encendido: v } } }).encendido, String(v)).toBe(false)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM '{"encendido": true, "cuantos": 3}'::jsonb THEN\n    RAISE EXCEPTION '202612311020: la llave no quedó como {"encendido": true, "cuantos": 3}';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(vuelta.version).toBe(viva().version + 2)
    expect(configDeLaPruebaDeEstilos(lim(vuelta)).encendido).toBe(false)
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
  it('🔴 la guarda de 0 vivos de video_mesa va DENTRO del UPDATE, con la tabla de encargos y la fila tomadas y el conteo de filas que niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      const fila = `SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;`
      expect(s).toContain(fila)
      expect(s.indexOf(fila)).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(`WHERE g.familia = 'video_mesa'`)
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');`)
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612311020[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'imagen_clave' ? 'prueba_de_estilos'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.imagen_clave` objeto, con la llave ya puesta o sin el paso que la lee: cada guarda entera y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612311020: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'imagen_clave') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612311020: video_mesa no tiene limites.imagen_clave como objeto';\n  END IF;`,
      `  IF (SELECT limites->'imagen_clave' ? 'prueba_de_estilos' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612311020: la llave prueba_de_estilos ya existe; no se pisa';\n  END IF;`,
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'imagenes_clave' AND p->>'funcion' = 'imagenes_clave') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612311020: video_mesa no tiene exactamente un paso imagenes_clave (sin él la llave no la lee nadie)';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})

describe('la prueba de estilos · el motor entero con la plantilla viva', () => {
  it('🔴 SE DIBUJA: en el borrador, el plano 1 de la P1 en los 3 estilos de las propuestas (misma escena, la capa de cada uno, calidad del borrador) y la tarjeta del dueño los trae', async () => {
    const r = await conLaViva(encendida())
    const prueba = deLaPrueba(r)
    expect(prueba.map((x) => /Style layer: (.*)/.exec(x.prompt)?.[1])).toEqual(ESTILOS.map(receta))
    expect(prueba.every((x) => x.quality === CALIDAD_DE_IMAGEN_CLAVE.borrador.quality)).toBe(true)
    expect(new Set(prueba.map((x) => /Scene: (.*)/.exec(x.prompt)?.[1])).size).toBe(1)
    expect(/Scene: (.*)/.exec(prueba[0].prompt)?.[1]).toBe(CAMBIA[0])
    const pe = r.tarjeta.prueba_de_estilos!
    expect(pe).toMatchObject({ propuesta: 'P1', plano: 1 })
    expect(pe.versiones.map((v) => [v.clave, v.propuesta])).toEqual([['cine', 'P1'], ['documental', 'P2'], ['foto_producto', 'P3']])
    expect(pe.versiones.every((v) => /^https:\/\//.test(v.imagen_url))).toBe(true)
    expect(r.fichas).toEqual([])
    cerro(r)
  })
  it('🔴 LO USA: aprueba la P1 (cine) eligiendo DOCUMENTAL → cada imagen clave final lleva la capa de documental, sin la de cine; la pieza cierra', async () => {
    const r = await conLaViva(encendida(), 'documental')
    expect(r.aprobacion).toMatchObject({ estado: 'aprobada', propuesta_id: 'P1', estilo: 'documental' })
    const finales = r.finales.filter((x) => x.quality === CALIDAD_DE_IMAGEN_CLAVE.final.quality)
    expect(finales).toHaveLength(3)
    for (const x of finales) {
      expect(x.prompt).toContain(`${CAPA} ${receta('documental')}`)
      expect(x.prompt).not.toContain(receta('cine'))
    }
    cerro(r)
  })
  it('🔴 con el MISMO estilo de su propuesta, las imágenes finales son las de sin elegir (sin capa nueva)', async () => {
    const igual = await conLaViva(encendida(), 'cine')
    const sin = await conLaViva(encendida())
    expect(igual.finales).toEqual(sin.finales)
    expect(igual.finales.some((x) => x.prompt.includes(CAPA))).toBe(false)
  })
  it('🔴 APAGADA (la viva de hoy): sin prueba en la tarjeta ni pedidos de más, y el estilo que mande el dueño se ignora', async () => {
    const r = await conLaViva(viva(), 'documental')
    expect(r.tarjeta.prueba_de_estilos).toBeUndefined()
    expect(deLaPrueba(r)).toEqual([])
    expect(r.prueba).toBeUndefined()
    expect(r.finales.some((x) => x.prompt.includes(CAPA))).toBe(false)
    expect(r.finales).toEqual((await conLaViva(viva())).finales)
    cerro(r)
  })
  it('🔴 LO QUE CUESTA: encendida pide exactamente 3 imágenes de borrador de más que apagada; su costo es lo que suma la prueba y el gasto al llegar al dueño sube solo en eso', async () => {
    const on = await conLaViva(encendida())
    const off = await conLaViva(viva())
    expect(on.borrador.length - off.borrador.length).toBe(3)
    expect(on.borrador.filter((x) => !x.prompt.includes(CAPA))).toEqual(off.borrador)
    expect(on.prueba!.versiones).toHaveLength(3)
    expect(on.prueba!.costo_usd).toBeCloseTo(3 * 0.014, 6)
    expect(on.gastoAlDueno - off.gastoAlDueno).toBeCloseTo(on.prueba!.costo_usd, 6)
    // después del dueño, sin elegir otro estilo, lo mismo que apagada
    expect(on.finales).toEqual(off.finales)
  })
  it('🔴 SIN LUGAR EN EL TOPE del paso: con el tope justo para las imágenes de las propuestas, la prueba no pide ninguna, deja una ficha por estilo y la tarjeta va sin la comparación; la pieza cierra igual', async () => {
    const off = await conLaViva(viva())
    const n = off.borrador.length
    const justa = encendida()
    // el tope del paso, fijo: las imágenes de las propuestas caben, una más no (sin la parte por segundo)
    justa.pasos = justa.pasos.map((p) => { if (p.clave !== 'imagenes_clave') return p; const { tope_usd_por_segundo: _fuera, ...resto } = p; return { ...resto, tope_usd: +(n * 0.014 + 0.007).toFixed(4) } })
    const r = await conLaViva(justa)
    expect(r.borrador).toEqual(off.borrador)
    expect(r.prueba!.versiones.map((v) => (v as { url: unknown }).url)).toEqual([null, null, null])
    expect(r.prueba!.costo_usd).toBe(0)
    expect(r.fichas.map((f) => String(f.que))).toEqual(ESTILOS.map((k) => expect.stringContaining(`la prueba de estilos quedó sin «${CATALOGO_DE_ESTILOS.find((x) => x.clave === k)!.nombre}»: no cabía otra imagen en el tope del paso`)))
    expect(r.tarjeta.prueba_de_estilos).toBeUndefined()
    cerro(r)
  })
})
