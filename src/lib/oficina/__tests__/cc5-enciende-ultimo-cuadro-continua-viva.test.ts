/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 4 · ENCENDER «EL ÚLTIMO CUADRO CONTINÚA» en `video_mesa` (M10 c) · CC5 toma la fila de CC1 (Lenovo 03:16Z) ·
 * herramienta del director, grupo (b). La migración `202612310640` pone SOLO `limites.video.ultimo_cuadro_continua: true` (molde de la fila 2 de CC1, letra por letra).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v27-2026-12-31-ultimo-cuadro-continua.json`, video_mesa v27 de 29 pasos, leída con GET el 31-dic a las 07:03Z, con la corrida única y el animatic y la serie por etapas ya puestos; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: mesa en memoria, brazo, render y sacador del último cuadro falsos):
 *  (1) lo VE: la hoja del director lleva «Continúa: sí | no» (hoy ya la trae la corrida única; sigue igual);
 *  (2) lo USA: con la corrida única encendida, el plano que abre una toma nueva y continúa es el que va aparte (el del ensayo 3D, ver el arnés): el 2 lleva
 *      ensayo 3D y el 3 dice «Continúa: sí»: el 3 espera al 2 y arranca de su último cuadro REAL; se unen los 3 y la pieza cierra con su mp4;
 *  (3) lo OMITE: sin «Continúa: sí», todos juntos como hoy; apagada (la viva de hoy), los 3 salen juntos y nadie espera. US$ 0 · sin red.
 * Respaldo: si el cuadro no sale, el plano sale igual con su cuadro de siempre y el aviso queda en el video. Gasto: los mismos clips y el mismo costo; solo el orden.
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
import { LINEA_DE_CONTINUIDAD_DE_LA_HOJA, ultimoCuadroContinuaEncendido } from '../video/continuidad'
import { PASO_IMAGENES_CLAVE } from '../video/imagen-clave'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310640_oficina_video_mesa_enciende_ultimo_cuadro_continua.sql')
const VUELTA = leer('reversas', '202612310640_oficina_video_mesa_enciende_ultimo_cuadro_continua_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v27-2026-12-31-ultimo-cuadro-continua.json'), 'utf8')) as Fila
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

// ── el motor entero con la viva (la forma de la prueba de la fila 2 de CC1) + un servicio de render falso + un sacador del último cuadro falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string, continua?: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...(continua ? [`Continúa: ${continua}`] : []), ...extra]
/** la escena del ensayo 3D del plano 2 (la forma de `m16-c2-ensayo-en-la-hoja`), en UNA línea */
const ESCENA = JSON.stringify({ figuras: [{ es: 'la panadera', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } }], objetos: [{ es: 'la mesa', forma: 'caja', en: { x: 0, y: 4 }, ancho_m: 1.2, fondo_m: 0.8, alto_m: 0.75 }], camara: { desde: { x: 0, y: -2, z: 1.6 }, hasta: { x: 0, y: 0, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } })
/**
 * con la corrida única (encendida en la viva), los planos que continúan y caben en un clip ya van en UNA toma; toda pieza que la viva puede pedir cabe en un
 * clip (el pedido entero se valida contra lo que admite el modelo por clip). Lo que abre una toma nueva que CONTINÚA es un plano aparte: el del ensayo 3D
 * (su video de referencia es de ese plano). Aquí el 2 lleva ensayo 3D y el 3 dice «Continúa: sí»: el 3 abre su toma y es el que arranca del último cuadro del 2.
 */
const QUE_CONTINUA = [...PLANO(1, '0–4 s', 'la masa cruda sobre la tabla'), ...PLANO(2, '4–8 s', 'la panadera amasa la masa', 'no', [`Ensayo 3D: ${ESCENA}`]), ...PLANO(3, '8–12 s', 'el pan sale dorado del horno', 'sí')]
/** la misma pieza con cortes: ningún plano continúa */
const CON_CORTES = [...PLANO(1, '0–4 s', 'la masa cruda sobre la tabla'), ...PLANO(2, '4–8 s', 'la panadera amasa la masa', 'no', [`Ensayo 3D: ${ESCENA}`]), ...PLANO(3, '8–12 s', 'el pan sale dorado del horno', 'no')]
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

type Pedido = { clave: string; fotos: string[]; tope_usd: number; costo: number }
async function conLaViva(pl: Plantilla, p1: string[], o: { ultimoCuadro?: 'ok' | 'falla' } = {}) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: Pedido[] = []
  const enviar = b.v.enviar.bind(b.v)
  M.P.video = { ...b.v, async enviar(p) { const r = await enviar(p); pedidos.push({ clave: p.pedido.clave, fotos: [...(p.pedido.fotos ?? [])], tope_usd: p.tope_usd, costo: Number((r as { costo_estimado_usd?: number }).costo_estimado_usd ?? 0) }); return r } }
  M.P.componerVideo = servicioDeRender()
  M.P.ensayo3d = { rendir: async () => ({ ok: true, id: 'e3d-1' }), render: async () => ({ ok: true, estado: 'listo', error: null, segundos_de_render: 9 }), bajar: async () => ({ ok: true, mp4: MP4 }) } as never
  const cuadros: Array<number | null> = []
  M.P.ultimoCuadro = async (_bytes, hasta_s) => { cuadros.push(hasta_s); return o.ultimoCuadro === 'falla' ? { ok: false as const, causa: 'ffmpeg no está' } : { ok: true as const, bytes: Buffer.from('jpg') } }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, CON_CORTES), PROPUESTA(3, CON_CORTES), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  // el dueño aprueba P1 con «ensayo 3D» (el botón de la aprobación): así el plano 2 sale con su ensayo y va aparte de la corrida
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1', ensayo_3d: true })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  const primera = structuredClone(ultima.cuerpo)
  const enElPrimerEnvio = pedidos.length
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  return { M, id, ultima, primera, enElPrimerEnvio, integrar, pedidos, cuadros, art, b, todo: () => JSON.stringify(M.encargos.get(id)!.estado_del_motor) }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
const deContinuidad = (r: Corrida) => r.pedidos.filter((p) => p.fotos.some((f) => f.includes('/continuidad/')))
const AVISO_DEL_RESPALDO = /no se pudo usar el último cuadro/

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v27, 29 pasos, activa, con el director, la unión dirigida, la corrida única, el animatic, la serie por etapas y las filas 5, 6 y 7, y sin la llave del último cuadro continúa', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 27, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    const claves = VIVA.pasos.map((p) => p.clave)
    for (const k of ['dirigir_planos', 'unir_dirigido', 'pedido', 'video']) expect(claves, k).toContain(k)
    expect(video(VIVA).director).toBe(true)
    // la v27 ya trae la corrida única (fila 2, la que agrupa los planos que continúan y caben en un clip), el animatic (fila 26) y la serie por etapas; pide 3 propuestas y tiene imágenes clave
    expect(video(VIVA).animatic).toBe(true)
    expect(video(VIVA).serie_por_etapas).toBe(true)
    expect(video(VIVA).corrida_unica).toBe(true)
    expect(claves).toContain(PASO_IMAGENES_CLAVE)
    expect(video(VIVA).propuestas).toBe(3)
    // y las filas 5 (escalera de la historia), 6 (referencias de estilo, en `imagen_clave`) y 7 (pistas del plano), encendidas antes que esta
    expect(video(VIVA).escalera_de_la_historia).toBe(true)
    expect(((VIVA.limites as Record<string, unknown>).imagen_clave as Record<string, unknown>).referencias_de_estilo).toBe(true)
    expect(video(VIVA).pistas_del_plano).toBe(true)
    expect('ultimo_cuadro_continua' in video(VIVA)).toBe(false)
  })
})

describe('202612310640 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `ultimo_cuadro_continua: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), ultimo_cuadro_continua: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,ultimo_cuadro_continua}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310640: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('ultimo_cuadro_continua')
    expect(ultimoCuadroContinuaEncendido(vuelta.limites)).toBe(false)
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
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310640[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'ultimo_cuadro_continua'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.video` objeto o con la llave ya puesta: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310640: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310640: video_mesa no tiene limites.video como objeto';\n  END IF;`,
      `  IF (SELECT limites->'video' ? 'ultimo_cuadro_continua' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310640: la llave ultimo_cuadro_continua ya existe; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})



describe('el último cuadro continúa · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(ultimoCuadroContinuaEncendido(encendida().limites)).toBe(true)
    expect(ultimoCuadroContinuaEncendido(VIVA.limites)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(ultimoCuadroContinuaEncendido({ ...VIVA.limites, video: { ...video(VIVA), ultimo_cuadro_continua: v } }), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, cada hoja del director lleva la línea «Continúa» (en la viva de hoy ya la trae la corrida única, y sigue igual)', async () => {
    const on = await conLaViva(encendida(), QUE_CONTINUA)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const t of on.integrar) expect(t).toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
    const off = await conLaViva(VIVA, QUE_CONTINUA)
    for (const t of off.integrar) expect(t).toContain(LINEA_DE_CONTINUIDAD_DE_LA_HOJA)
  }, 120_000)
  it('🔴 (2)+(3) lo usa: el 1 y el 2 (el del ensayo 3D, aparte de la corrida) salen; el 3 espera al 2 y arranca de su último cuadro REAL; se unen los 3 y la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), QUE_CONTINUA)
    // primer envío: el 1 y el 2; el 3 espera al 2
    expect(on.enElPrimerEnvio).toBe(2)
    expect(on.primera).toMatchObject({ video: { esperan_al_anterior: [3] } })
    // el 3 salió después, con el cuadro sacado del clip del 2 (p3-desde-p2), guardado en la carpeta de continuidad del encargo
    expect(on.pedidos).toHaveLength(3)
    expect(on.pedidos[2].fotos).toEqual([expect.stringMatching(new RegExp(`/oficina/${CLIENTE}/${on.id}/continuidad/p3-desde-p2-[0-9]+[.]jpg$`))])
    expect(on.cuadros).toHaveLength(1)
    // con la viva hay más de una unión (la del director, la de los subtítulos y la composición): la última une los 3 planos, y el 3 es el clip que arrancó del cuadro
    expect(on.b.reg.uniones).toBeGreaterThan(0)
    expect(on.b.reg.unidos.at(-1)).toHaveLength(3)
    expect(on.todo()).not.toMatch(AVISO_DEL_RESPALDO)
    cerro(on)
  }, 120_000)
  it('🔴 el respaldo: si el último cuadro no sale, el 3 sale igual con su cuadro de siempre, el aviso queda en el video y la pieza cierra', async () => {
    const r = await conLaViva(encendida(), QUE_CONTINUA, { ultimoCuadro: 'falla' })
    expect(r.cuadros).toHaveLength(1)
    expect(r.pedidos).toHaveLength(3)
    expect(deContinuidad(r)).toHaveLength(0)
    expect(r.todo()).toMatch(AVISO_DEL_RESPALDO)
    cerro(r)
  }, 120_000)
  it('🔴 el gasto: los mismos clips y el mismo costo que con la llave apagada; solo cambia el orden (ningún clip más, ningún tope nuevo)', async () => {
    const on = await conLaViva(encendida(), QUE_CONTINUA)
    const off = await conLaViva(VIVA, QUE_CONTINUA)
    expect(on.pedidos.map((p) => p.clave).sort()).toEqual(off.pedidos.map((p) => p.clave).sort())
    const suma = (r: Corrida) => +r.pedidos.reduce((s, p) => s + p.costo, 0).toFixed(4)
    expect(suma(on)).toBe(suma(off))
  }, 120_000)
  it('🔴 lo omite: encendida, una pieza con cortes (ningún «Continúa: sí») sale como hoy: todos juntos, sin cuadro de continuidad, y cierra', async () => {
    const r = await conLaViva(encendida(), CON_CORTES)
    expect(r.enElPrimerEnvio).toBe(r.pedidos.length)
    expect(r.pedidos.length).toBe(3)
    expect(r.cuadros).toHaveLength(0)
    expect(deContinuidad(r)).toHaveLength(0)
    cerro(r)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma pieza QUE CONTINÚA sale como hoy: los 3 juntos, nadie espera, ningún cuadro de continuidad, y cierra', async () => {
    const off = await conLaViva(VIVA, QUE_CONTINUA)
    expect(off.enElPrimerEnvio).toBe(3)
    expect(off.pedidos).toHaveLength(3)
    expect(off.primera).not.toMatchObject({ video: { esperan_al_anterior: expect.anything() } })
    expect(off.cuadros).toHaveLength(0)
    expect(deContinuidad(off)).toHaveLength(0)
    cerro(off)
  }, 120_000)
})
