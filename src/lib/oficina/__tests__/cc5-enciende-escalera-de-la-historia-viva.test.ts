/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 5 · ENCENDER LA ESCALERA DE LA HISTORIA en `video_mesa` (S4-03) · CC5 toma la fila de CC1 (Lenovo 03:16Z) ·
 * herramienta del director, grupo (b). La migración `202612310500` pone SOLO `limites.video.escalera_de_la_historia: true` (molde de la fila 2 de CC1, letra por letra).
 * Sin base: se lee el SQL y se simula sobre la FOTO de la fila viva (`fixtures/video-mesa-fila-viva-v24-2026-12-31-escalera-de-la-historia.json`, video_mesa v24 de 29 pasos, leída con GET el 31-dic a las 04:12Z, con la corrida única y el animatic y la serie por etapas ya puestos; 0 encargos vivos).
 * Vara de 3 eslabones en seco con esa plantilla viva (el motor entero: mesa en memoria, brazo y render falsos):
 *  (1) lo VE: la hoja del director lleva las líneas de la escalera en «## Estructura» y la lista de revisión del guion por capas;
 *  (2) lo USA: la escalera que declara la aprobada (niveles, en juego, la pregunta que abre y cierra, la tensión de cada plano) se guarda con el guion y la leen
 *      quienes revisan la pieza y la tarjeta del dueño (con la curva de tensión); la pieza cierra con su mp4;
 *  (3) lo OMITE: sin «Niveles:», se avisa y la pieza va sin escalera (en las propuestas no se vuelve a la mesa); apagada (la viva de hoy), como hoy. US$ 0 · sin red.
 * Gasto: ninguno. Los mismos turnos, imágenes y clips que con la llave apagada.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { contextoDeRevisorV, resumenDeCierreV, sondearVideos } from '../orquestador-video'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { ESCALERA_DE_LA_PIEZA, LISTA_DE_REVISION_DEL_GUION, escaleraEncendida } from '../video/escalera'
import { PASO_IMAGENES_CLAVE } from '../video/imagen-clave'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310500_oficina_video_mesa_enciende_escalera_de_la_historia.sql')
const VUELTA = leer('reversas', '202612310500_oficina_video_mesa_enciende_escalera_de_la_historia_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-v24-2026-12-31-escalera-de-la-historia.json'), 'utf8')) as Fila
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
const EN_JUEGO = 'En juego: para quien llega tarde a casa · se ahorra la cena fría'
const PREGUNTA = 'Pregunta: «¿llega el pan caliente a la mesa?» · abre en plano 1 · cierra en plano 3'
const NIVELES = 'Niveles: hechos, gancho, en juego, arco, claridad'
/** la escalera completa (con arco): niveles, en juego, la pregunta que abre y cierra, y la tensión de cada plano */
const ESTRUCTURA = (extra: string[]) => ['## Estructura', 'Bloques: Gancho 0–4 s · Problema 4–8 s · Solución 8–12 s', ...extra]
const TENSIONES = ['sube', 'se mantiene', 'se suelta']
const CAMBIA = ['la masa cruda sobre la tabla', 'el pan en el horno', 'el pan dorado sobre la mesa']
const PLANO = (n: number, t: string, se_ve: string, extra: string[] = []) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', `Texto en pantalla: ${se_ve}`, 'Efecto: ninguno', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`, ...extra]
/** con el sello (siempre) los 5 declarados son los 6: hace falta un «Rol: giro» en el cuerpo (el 2) */
const ROLES = ['captar', 'giro', 'conclusion']
const PLANOS = (conEscalera: boolean) => CAMBIA.flatMap((c, k) => PLANO(k + 1, `${k * 4}–${k * 4 + 4} s`, c, conEscalera ? [`Rol: ${ROLES[k]}`, `Tensión: ${TENSIONES[k]}`] : []))
const CON_ESCALERA = [...ESTRUCTURA([NIVELES, EN_JUEGO, PREGUNTA]), ...PLANOS(true)]
/** la misma pieza con «## Estructura» pero sin «Niveles:» (la mesa no la escribió): con la llave, se avisa y va sin escalera */
const SIN_ESCALERA = [...ESTRUCTURA([]), ...PLANOS(false)]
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
  const tareas: string[] = []
  const responder = (t: Turno) => {
    turnos.push(t.tipo)
    tareas.push(t.task)
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { if (t.tipo === 'integrar') integrar.push(t.task); return { texto: [PROPUESTA(1, p1), PROPUESTA(2, SIN_ESCALERA), PROPUESTA(3, SIN_ESCALERA), ...CITAS].join(S) } }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const antes = await jugar(M, id, a, responder, 150)
  expect(antes.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const tareasAntes = tareas.length
  const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  let ultima = (await jugar(M, id, d, responder, 150)).ultima
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: 'video' } })
  for (let k = 1; k <= 12 && ultima.cuerpo.accion === 'esperar_brazo'; k++) {
    const t = ultima.cuerpo.turno as { n: number; paso: string }
    await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
    ultima = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
  }
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  /** la tarjeta del dueño: el guion legible del resumen del cierre (`resumenDeCierreV`, lo que `cerrar` manda a la salida y a la bandeja). En seco el mp4 falso
   *  mide 1024×1024 y la regla dura del formato lo frena antes de salir, por eso se lee el resumen con la misma función que usa el cierre */
  const tarjeta = () => { const enc = M.encargos.get(id)!; return String(resumenDeCierreV(enc, enc.estado_del_motor, pl)?.contenido.guion ?? '') }
  /** lo que reciben quienes revisan la pieza: la pieza que arma `contextoDeRevisorV` para la revisión (en seco ese puerto no está configurado, por eso se lee con su
   *  misma función) y el guion del paquete de entrega (`empaquetar`, `*_guion.md`, lo que guarda el motor) */
  const revisores = () => { const enc = M.encargos.get(id)!; return [contextoDeRevisorV(pl, enc.estado_del_motor).pieza, ...Object.entries(M.llamadas.contenidos).filter(([k]) => k.endsWith('_guion.md')).map(([, v]) => String(v))] }
  return { ultima, integrar, turnos, art, b, tarjeta, revisores, nGuionMd: Object.keys(M.llamadas.contenidos).filter((k) => k.endsWith('_guion.md')).length, despues: tareas.slice(tareasAntes), imagenes: M.llamadas.imagenCalidades.length }
}
type Corrida = Awaited<ReturnType<typeof conLaViva>>
const cerro = (r: Corrida) => {
  expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
  expect(((r.art('entrega')?.nombres ?? []) as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
}
const LINEA_NIVELES = 'Niveles de la escalera: hechos, gancho, en juego, arco, claridad, sello'
const LINEA_EN_JUEGO = 'En juego: para quien llega tarde a casa · se ahorra la cena fría'
const LINEA_PREGUNTA = 'Pregunta: «¿llega el pan caliente a la mesa?» (abre en el plano 1, se cierra en el plano 3)'
const LINEA_CURVA = 'Curva de tensión: 1 ↑ · 2 → · 3 ↓'
const sinEscalera = (r: Corrida) => {
  expect((r.art('guion') as { escalera?: unknown } | undefined)?.escalera).toBeUndefined()
  expect(r.tarjeta()).not.toContain('Niveles de la escalera')
  expect(r.tarjeta()).not.toContain('Curva de tensión')
  for (const t of r.revisores()) { expect(t).not.toContain('Niveles de la escalera'); expect(t).not.toContain('Curva de tensión') }
}

describe('la plantilla viva de la prueba', () => {
  it('es la de la base: video_mesa v24, 29 pasos, activa, con el director, la unión dirigida, la corrida única y el animatic y la serie por etapas, y sin la llave de la escalera de la historia', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 24, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(29)
    const claves = VIVA.pasos.map((p) => p.clave)
    for (const k of ['dirigir_planos', 'unir_dirigido', 'pedido', 'video']) expect(claves, k).toContain(k)
    expect(video(VIVA).director).toBe(true)
    // la v24 ya trae la corrida única (fila 2, la que agrupa los planos que continúan y caben en un clip), el animatic (fila 26) y la serie por etapas; pide 3 propuestas y tiene imágenes clave
    expect(video(VIVA).animatic).toBe(true)
    expect(video(VIVA).serie_por_etapas).toBe(true)
    expect(video(VIVA).corrida_unica).toBe(true)
    expect(claves).toContain(PASO_IMAGENES_CLAVE)
    expect(video(VIVA).propuestas).toBe(3)
    expect('escalera_de_la_historia' in video(VIVA)).toBe(false)
  })
})

describe('202612310500 · la migración: solo la llave, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre la fila viva: SOLO aparece `escalera_de_la_historia: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    const antes = viva()
    expect(encendida().limites.video).toEqual({ ...video(antes), escalera_de_la_historia: true })
    expect({ ...encendida().limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect(encendida().pasos).toEqual(antes.pasos)
    expect(encendida().indicaciones).toEqual(antes.indicaciones)
    expect(encendida().activo).toBe(true)
    expect(encendida().version).toBe(antes.version + 1)
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían)', () => {
    expect(elUpdate(IDA)).toContain(`'{video,escalera_de_la_historia}', 'true'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`IS DISTINCT FROM 'true'::jsonb THEN\n    RAISE EXCEPTION '202612310500: la llave no quedó en true (booleano)';\n  END IF;`)
  })
  it('🔴 la reversa devuelve los límites de la fila viva (sin la llave), sin tocar pasos', () => {
    const vuelta = vueltaSimulada(encendida())
    expect(vuelta.limites).toEqual(viva().limites)
    expect(vuelta.pasos).toEqual(viva().pasos)
    expect(video(vuelta)).not.toHaveProperty('escalera_de_la_historia')
    expect(escaleraEncendida(vuelta.limites)).toBe(false)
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
      expect(s).toMatch(/IF n <> 1 THEN\n {4}RAISE EXCEPTION '202612310500[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'video' ? 'escalera_de_la_historia'`)
  })
  it('🔴 la ida se niega con dos plantillas, sin `limites.video` objeto o con la llave ya puesta: cada guarda entera (IF, RAISE, END IF) y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN\n    RAISE EXCEPTION '202612310500: no hay exactamente una plantilla video_mesa';\n  END IF;`,
      `  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN\n    RAISE EXCEPTION '202612310500: video_mesa no tiene limites.video como objeto';\n  END IF;`,
      `  IF (SELECT limites->'video' ? 'escalera_de_la_historia' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN\n    RAISE EXCEPTION '202612310500: la llave escalera_de_la_historia ya existe; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})



describe('la escalera de la historia · los 3 eslabones con la plantilla viva', () => {
  it('🔴 la llave: la viva encendida la enciende; la viva de hoy, no; y solo con `true` exacto', () => {
    expect(escaleraEncendida(encendida().limites)).toBe(true)
    expect(escaleraEncendida(VIVA.limites)).toBe(false)
    for (const v of ['true', 1, false, null]) expect(escaleraEncendida({ ...VIVA.limites, video: { ...video(VIVA), escalera_de_la_historia: v } }), String(v)).toBe(false)
  })
  it('🔴 (1) lo ve: encendida, cada hoja del director lleva las líneas de la escalera y la lista de revisión por capas; apagada, ninguna', async () => {
    const on = await conLaViva(encendida(), CON_ESCALERA)
    expect(on.integrar.length).toBeGreaterThan(0)
    for (const t of on.integrar) { for (const l of ESCALERA_DE_LA_PIEZA) expect(t, l.slice(0, 40)).toContain(l); expect(t).toContain(LISTA_DE_REVISION_DEL_GUION) }
    const off = await conLaViva(VIVA, CON_ESCALERA)
    expect(off.integrar.length).toBeGreaterThan(0)
    for (const t of off.integrar) { expect(t).not.toContain(ESCALERA_DE_LA_PIEZA[0]); expect(t).not.toContain(LISTA_DE_REVISION_DEL_GUION) }
  }, 120_000)
  it('🔴 (2)+(3) lo usa: la escalera de la aprobada se guarda con el guion, la leen los que revisan la pieza y la tarjeta del dueño (niveles, en juego, la pregunta y la curva); la pieza cierra con su mp4', async () => {
    const on = await conLaViva(encendida(), CON_ESCALERA)
    const g = on.art('guion') as { escalera?: unknown; planos?: Array<{ tension?: string }> } | undefined
    expect(g?.escalera).toEqual({ niveles: ['hechos', 'gancho', 'en_juego', 'arco', 'claridad', 'sello'], en_juego: { para: 'quien llega tarde a casa', gana_o_pierde: 'se ahorra la cena fría' }, pregunta: { texto: '¿llega el pan caliente a la mesa?', abre: 1, cierra: 3 } })
    expect(g?.planos?.map((p) => p.tension)).toEqual(['sube', 'se_mantiene', 'se_suelta'])
    // la tarjeta del dueño
    for (const l of [LINEA_NIVELES, LINEA_EN_JUEGO, LINEA_PREGUNTA, LINEA_CURVA]) expect(on.tarjeta(), l).toContain(l)
    // quienes revisan la pieza: cada pedido al revisor externo y el guion del paquete de entrega
    expect(on.revisores()[0]).toContain('## Guion del video')
    expect(on.nGuionMd).toBeGreaterThan(0)
    for (const t of on.revisores()) for (const l of [LINEA_NIVELES, LINEA_CURVA]) expect(t, l).toContain(l)
    cerro(on)
  }, 120_000)
  it('🔴 el gasto: con la escalera, los mismos turnos de la mesa, las mismas imágenes y los mismos clips que con la llave apagada (no suma rondas)', async () => {
    const on = await conLaViva(encendida(), CON_ESCALERA)
    const off = await conLaViva(VIVA, CON_ESCALERA)
    expect(on.turnos).toEqual(off.turnos)
    expect(on.imagenes).toBe(off.imagenes)
    expect(on.b.reg.enviados.length).toBe(off.b.reg.enviados.length)
  }, 120_000)
  it('🔴 lo omite: encendida, si la aprobada no declara «Niveles:», se avisa, la pieza va sin escalera (no vuelve a la mesa) y cierra', async () => {
    const no = await conLaViva(encendida(), SIN_ESCALERA)
    sinEscalera(no)
    expect(JSON.stringify(no.art('guion') ?? {})).toContain('la pieza va sin escalera')
    cerro(no)
  }, 120_000)
  it('🔴 apagada (la viva de hoy): la misma hoja CON la escalera se lee como hoy: ni escalera, ni tensión, ni aviso, y la pieza también cierra', async () => {
    const off = await conLaViva(VIVA, CON_ESCALERA)
    sinEscalera(off)
    expect(((off.art('guion') as { planos?: Array<{ tension?: string }> } | undefined)?.planos ?? []).some((p) => p.tension)).toBe(false)
    expect(JSON.stringify(off.art('guion') ?? {})).not.toContain('escalera:')
    cerro(off)
  }, 120_000)
})
