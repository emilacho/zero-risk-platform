/**
 * 30-dic · ORDEN de Emilio (B) · LISTA fila 20 · ENCENDER LA ENTRADA DEL TEXTO en `video_mesa` (#1378, CC4) · arreglo que no gasta, grupo (a) de Lenovo 21:08Z.
 * La migración `202612302140` pone SOLO `limites.video.entrada_del_texto: true`. Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva
 * (`fixtures/video-mesa-fila-viva-2026-12-30-entrada-del-texto.json`, video_mesa v13 de 27 pasos, leída con GET a las 21:07Z; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero como en la prueba de M10 de CC1: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: la plataforma lee la llave de la plantilla del encargo (es un arreglo, no una opción del director: no lleva ficha);
 *  (2) lo LEE: el paso de componer la toma al pedir el render y el pedido trae la entrada (opacidad y subida) de cada texto;
 *  (3) CAMINO: la pieza cierra con su mp4. Apagada (la viva de hoy), el pedido sale sin entradas. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { entradaDelTextoEncendida, sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612302140_oficina_video_mesa_enciende_entrada_del_texto.sql')
const VUELTA = leer('reversas', '202612302140_oficina_video_mesa_enciende_entrada_del_texto_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-2026-12-30-entrada-del-texto.json'), 'utf8')) as Fila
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
const ENCENDIDA = idaSimulada(viva())

// ── el motor entero con la viva (la forma de `conLaViva` de CC1, M10) + un servicio de render falso que guarda cada pedido ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string, texto?: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', ...(texto ? [`Texto en pantalla: ${texto}`] : []), 'Foto: ninguna']
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...PLANO(1, '0–4 s', 'el pan sale del horno', 'Pan del día'), ...PLANO(2, '4–8 s', 'una mano parte el pan'), ...PLANO(3, '8–12 s', 'la mesa puesta', 'Te esperamos'),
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

async function conLaViva(pl: Plantilla) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  const r = servicioDeRender()
  M.P.componerVideo = r.S
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const responder = (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) }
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
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  return { ultima, rendir: r.rendir, art }
}
const entradas = (p: PedidoDeVideoCompuesto | undefined) => (p?.animaciones ?? []).filter((x) => x.capa.startsWith('texto-')).map((x) => `${x.capa}:${x.propiedad}`)
const deCadaTexto = (n: number) => Array.from({ length: n }, (_, i) => [`texto-${i + 1}:opacidad`, `texto-${i + 1}:mover_y`]).flat()

describe('la plantilla viva de la prueba', () => {
  it('es la de la base del 30-dic: video_mesa v13, 27 pasos, activa, con componer y sin la llave de la entrada', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 13, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    expect(video(VIVA).componer).toBe(true)
    expect('entrada_del_texto' in video(VIVA)).toBe(false)
  })
})

describe('202612302140 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `entrada_del_texto: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(ENCENDIDA.limites.video).toEqual({ ...video(antes), entrada_del_texto: true })
    expect({ ...ENCENDIDA.limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(ENCENDIDA.pasos).toEqual(antes.pasos)
    expect(ENCENDIDA.indicaciones).toEqual(antes.indicaciones)
    expect(ENCENDIDA.activo).toBe(true)
    expect(ENCENDIDA.version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,entrada_del_texto}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612302140: la llave no quedó en true (booleano)'`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(ENCENDIDA)
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('entrada_del_texto')
    expect(entradaDelTextoEncendida(vuelta)).toBe(false)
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
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'entrada_del_texto'`)
  })
  it('🔴 la ida se niega sin componer o con la llave ya puesta (no se pisa); la viva cumple las dos', () => {
    const s = sinComentarios(IDA)
    expect(s).toContain(`(SELECT limites->'video'->'componer' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN`)
    expect(s).toContain(`(SELECT limites->'video' ? 'entrada_del_texto' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN`)
    expect(s).toContain(`(SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN`)
  })
})

describe('entrada del texto · los 3 eslabones con la plantilla viva', () => {
  it('🔴 (1) lo ve: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(entradaDelTextoEncendida(ENCENDIDA)).toBe(true)
    expect(entradaDelTextoEncendida(VIVA)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(entradaDelTextoEncendida({ ...VIVA, limites: { ...VIVA.limites, video: { ...video(VIVA), entrada_del_texto: v } } }), String(v)).toBe(false)
  })
  it('🔴 (2)+(3) encendida: el pedido del render trae la entrada de cada texto y la pieza cierra con su mp4', async () => {
    const on = await conLaViva(ENCENDIDA)
    expect(on.rendir.length).toBeGreaterThan(0)
    for (const p of on.rendir) {
      expect(p.textos.length, 'la pieza tiene textos').toBeGreaterThan(0)
      expect(entradas(p)).toEqual(deCadaTexto(p.textos.length))
    }
    expect(on.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect(((on.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
  }, 60_000)
  it('🔴 apagada (la viva de hoy): el mismo pedido sale sin entradas, con los mismos textos, y la pieza también cierra', async () => {
    const [on, off] = [await conLaViva(ENCENDIDA), await conLaViva(VIVA)]
    expect(off.rendir.length).toBe(on.rendir.length)
    for (const [i, p] of off.rendir.entries()) {
      expect(entradas(p)).toEqual([])
      expect(p.textos).toEqual(on.rendir[i].textos)
    }
    expect(off.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  }, 60_000)
})
