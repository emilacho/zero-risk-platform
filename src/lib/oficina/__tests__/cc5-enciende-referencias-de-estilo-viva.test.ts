/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 6 · ENCENDER LAS REFERENCIAS DE ESTILO en `video_mesa` (S4-09 a) · CC5 toma la fila de CC1 (Lenovo 03:16Z) ·
 * herramienta del director, grupo (b). La migración `202612310600` pone SOLO `limites.imagen_clave.referencias_de_estilo: true` (molde de la fila 2 de CC1;
 * OJO: la llave va en `limites.imagen_clave`, no en `limites.video`, porque así la lee `referenciasDeEstiloEncendidas`).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v25-2026-12-31-referencias-de-estilo.json`, video_mesa v25 de 29 pasos, leída con GET el 31-dic
 * a las 05:44Z, con la corrida única, el animatic, la serie por etapas y la escalera de la historia ya puestos; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: «## Estilo» de la hoja del director ofrece «Referencias de estilo:» (fotos propias, solo piezas ilustradas o animadas);
 *  (2) lo USA: la aprobada en acuarela con 2 fotos propias: cada imagen clave lleva las 2 referencias detrás de las suyas, el prompt dice que son solo de estilo,
 *      nunca se pasa el máximo de fotos del generador y la pieza cierra con su mp4;
 *  (3) lo OMITE: con un estilo de foto no se usan y queda el aviso; sin «## Estilo», nada cambia; apagada (la viva de hoy), como hoy. US$ 0 · sin red.
 * Gasto: ninguno nuevo. Las mismas imágenes (número y calidad), los mismos turnos, los mismos clips y el mismo costo con la llave encendida o apagada.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_FOTOS_POR_IMAGEN } from '@/lib/imagen-sobre-foto'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { PASO_IMAGENES_CLAVE } from '../video/imagen-clave'
import { LINEA_DE_REFERENCIAS_DE_LA_HOJA, referenciasDeEstiloEncendidas } from '../video/referencias-de-estilo'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310600_oficina_video_mesa_enciende_referencias_de_estilo.sql')
const VUELTA = leer('reversas', '202612310600_oficina_video_mesa_enciende_referencias_de_estilo_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v25-2026-12-31-referencias-de-estilo.json'), 'utf8')) as Fila
const viva = (): Fila => structuredClone(VIVA)
const video = (f: Plantilla) => f.limites.video as Record<string, unknown>
/** la llave de esta fila vive en `limites.imagen_clave` */
const ic = (f: Plantilla) => (f.limites as Record<string, unknown>).imagen_clave as Record<string, unknown>

/** lo que hace el SET de la ida: `jsonb_set(limites, '{imagen_clave,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL */
function idaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{imagen_clave,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
  expect(m, 'el SET de la ida no tiene la forma esperada').not.toBeNull()
  return { ...f, version: f.version + 1, limites: { ...f.limites, imagen_clave: { ...ic(f), [m![1]]: JSON.parse(m![2]) } } }
}
/** lo que hace el SET de la reversa: `(g.limites->'imagen_clave') - '<llave>'` */
function vueltaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{imagen_clave\}', \(g\.limites->'imagen_clave'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(VUELTA))
  expect(m, 'el SET de la reversa no tiene la forma esperada').not.toBeNull()
  const { [m![1]]: _fuera, ...resto } = ic(f)
  return { ...f, version: f.version + 1, limites: { ...f.limites, imagen_clave: resto } }
}
const encendida = (): Fila => idaSimulada(viva())

// ── el motor entero con la viva (la forma de la prueba de la fila 2 de CC1) + un servicio de render falso ──
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
/** dos fotos PROPIAS del cliente de práctica (las de la memoria) como referencias de estilo */
const [R1, R2] = [FOTOS[1].id, FOTOS[2].id]
const ESTILO = (clave: string, refs: string[]) => ['## Estilo', `Estilo: ${clave}`, ...(refs.length ? [`Referencias de estilo: ${refs.join(', ')}`] : [])]
const CAMBIA = ['la masa cruda sobre la tabla', 'el pan en el horno', 'el pan dorado sobre la mesa']
const PLANO = (n: number, t: string, se_ve: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`]
const PLANOS = CAMBIA.flatMap((c, k) => PLANO(k + 1, `${k * 4}–${k * 4 + 4} s`, c))
/** la pieza ilustrada (acuarela) con 2 referencias propias */
const CON_REFS = [...ESTILO('acuarela', [R1, R2]), ...PLANOS]
/** la misma, con un estilo de FOTO: las referencias no valen (aviso) */
const DE_FOTO = [...ESTILO('foto_natural', [R1, R2]), ...PLANOS]
/** la misma, sin «## Estilo» */
const SIN_ESTILO = [...PLANOS]
const PROPUESTA = (k: number, cuerpo: string[]) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...cuerpo, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const LINEA_ESTILO = 'only STYLE references of this piece'

function servicioDeRender(): PuertoDeComposicionDeVideo {
  return {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
}

async function conLaViva(pl: Plantilla, p1: string[]) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = servicioDeRender()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  const turnos: string[] = []
  const responder = (t: Turno) => {
    turnos.push(t.tipo)
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, SIN_ESTILO), PROPUESTA(3, SIN_ESTILO), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const borrador = M.llamadas.imagenCalidades.length
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  /** cada pedido de imagen: su primera foto, las otras y el prompt (en el orden en que salieron); `final` = las imágenes clave de la aprobada (después de aprobar) */
  const pedidos = M.llamadas.imagenCalidades.map((c, i) => ({ foto: M.llamadas.imagenFotos[i], otras: M.llamadas.imagenOtras[i] ?? [], prompt: String((c as { prompt?: unknown }).prompt ?? ''), final: i >= borrador }))
  const fichas = JSON.stringify(M.encargos.get(id)!.estado_del_motor)
  return { ultima, integrar, turnos, art, b, pedidos, fichas, costo: M.encargos.get(id)!.estado_del_motor.gasto_usd }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
/** las fotos de un pedido, en orden (la primera y las otras) */
const fotosDe = (p: Corrida['pedidos'][number]) => [p.foto, ...p.otras]
const sinReferencias = (r: Corrida) => {
  for (const p of r.pedidos) { expect(p.prompt).not.toContain(LINEA_ESTILO); expect(fotosDe(p).filter((x) => x === R1 || x === R2)).toEqual([]) }
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v25, 29 pasos, activa, con el director, la unión dirigida, la corrida única y el animatic, la serie por etapas y la escalera de la historia, con `imagen_clave` como objeto y sin la llave de las referencias de estilo', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 25, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    const claves = VIVA.pasos.map((p) => p.clave)
    for (const k of ['dirigir_planos', 'unir_dirigido', 'pedido', 'video']) expect(claves, k).toContain(k)
    expect(video(VIVA).director).toBe(true)
    // la v25 ya trae la corrida única (fila 2, la que agrupa los planos que continúan y caben en un clip), el animatic (fila 26) y la serie por etapas; pide 3 propuestas y tiene imágenes clave
    expect(video(VIVA).animatic).toBe(true)
    expect(video(VIVA).serie_por_etapas).toBe(true)
    expect(video(VIVA).escalera_de_la_historia).toBe(true)
    expect(video(VIVA).corrida_unica).toBe(true)
    expect(claves).toContain(PASO_IMAGENES_CLAVE)
    expect(video(VIVA).propuestas).toBe(3)
    expect(typeof ic(VIVA)).toBe('object')
    expect('referencias_de_estilo' in ic(VIVA)).toBe(false)
    expect('referencias_de_estilo' in video(VIVA)).toBe(false)
  })
})

describe('202612310600 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `imagen_clave.referencias_de_estilo: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(ic(encendida())).toEqual({ ...ic(antes), referencias_de_estilo: true })
    expect({ ...encendida().limites, imagen_clave: undefined }).toEqual({ ...antes.limites, imagen_clave: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{imagen_clave,referencias_de_estilo}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310600: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(ic(vuelta)).not.toHaveProperty('referencias_de_estilo')
    expect(referenciasDeEstiloEncendidas(vuelta.limites)).toBe(false)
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
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310600[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'imagen_clave' ? 'referencias_de_estilo'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.imagen_clave` objeto o con la llave ya puesta: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310600: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'imagen_clave') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310600: video_mesa no tiene limites.imagen_clave como objeto';\n  END IF;`,
      `  IF (SELECT limites->'imagen_clave' ? 'referencias_de_estilo' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310600: la llave referencias_de_estilo ya existe; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})



describe('las referencias de estilo · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende (en `limites.imagen_clave`); la viva de hoy, no; y solo con `true` exacto', () => {
    expect(referenciasDeEstiloEncendidas(encendida().limites)).toBe(true)
    expect(referenciasDeEstiloEncendidas(VIVA.limites)).toBe(false)
    const ic = (VIVA.limites as Record<string, unknown>).imagen_clave as Record<string, unknown>
    for (const v of ['true', 1, false, null]) expect(referenciasDeEstiloEncendidas({ ...VIVA.limites, imagen_clave: { ...ic, referencias_de_estilo: v } }), String(v)).toBe(false)
    // en `limites.video` no vale: el lector la busca en `imagen_clave`
    expect(referenciasDeEstiloEncendidas({ ...VIVA.limites, video: { ...video(VIVA), referencias_de_estilo: true } })).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, cada hoja del director ofrece «Referencias de estilo:» en «## Estilo»; apagada, no', async () => {
    const on = await conLaViva(encendida(), CON_REFS)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const t of on.integrar) expect(t).toContain(LINEA_DE_REFERENCIAS_DE_LA_HOJA)
    const off = await conLaViva(VIVA, CON_REFS)
    expect(off.integrar.length).toBeGreaterThan(0)
    for (const t of off.integrar) expect(t).not.toContain(LINEA_DE_REFERENCIAS_DE_LA_HOJA)
  }, 120_000)
  it('🔴 (2)+(3) lo usa: las imágenes clave de la aprobada (ilustrada, 2 fotos propias) llevan las 2 referencias, en su orden, y el prompt lo dice; la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), CON_REFS)
    const finales = on.pedidos.filter((p) => p.final)
    expect(finales.length).toBeGreaterThan(0)
    for (const p of finales) {
      expect(p.prompt).toContain(LINEA_ESTILO)
      // los planos dicen «Foto: ninguna»: la primera referencia abre el pedido y la segunda va detrás
      expect(fotosDe(p).slice(-2)).toEqual([R1, R2])
      expect(fotosDe(p).length).toBeLessThanOrEqual(MAX_FOTOS_POR_IMAGEN)
    }
    expect(JSON.stringify(on.art('guion') ?? {})).toContain(`"referencias":["${R1}","${R2}"]`)
    cerro(on)
  }, 120_000)
  it('🔴 el gasto: con las referencias, las mismas imágenes (mismo número, misma calidad), los mismos turnos y los mismos clips que con la llave apagada', async () => {
    const on = await conLaViva(encendida(), CON_REFS)
    const off = await conLaViva(VIVA, CON_REFS)
    expect(on.pedidos.length).toBe(off.pedidos.length)
    expect(on.turnos).toEqual(off.turnos)
    expect(on.b.reg.enviados.length).toBe(off.b.reg.enviados.length)
    expect(on.costo).toBe(off.costo)
  }, 120_000)
  it('🔴 lo omite: encendida, con un estilo de FOTO las referencias no se usan y queda el aviso; sin «## Estilo», nada cambia; las dos cierran', async () => {
    const foto = await conLaViva(encendida(), DE_FOTO)
    sinReferencias(foto)
    expect(foto.fichas).toContain('no es ilustrado ni animado: no se usan')
    cerro(foto)
    const sin = await conLaViva(encendida(), SIN_ESTILO)
    sinReferencias(sin)
    expect(sin.fichas).not.toContain('referencias de estilo de la hoja (S4-09)')
    cerro(sin)
  }, 180_000)
  it('🔴 apagada (la viva de hoy): la misma hoja CON referencias sale como hoy: ni referencias en los pedidos, ni línea de estilo, ni aviso, y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA, CON_REFS)
    sinReferencias(off)
    expect(off.fichas).not.toContain('referencias de estilo de la hoja (S4-09)')
    cerro(off)
  }, 120_000)
})
