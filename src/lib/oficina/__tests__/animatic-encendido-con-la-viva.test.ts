/**
 * 30-dic · ORDEN de Emilio (B · grupo a) · LISTA de interruptores, fila 26 · ENCENDER EL ANIMATIC, en seco y con la plantilla VIVA
 * (video_mesa v13, 27 pasos, leída de la base en solo lectura el 30-dic: `fixtures/video-mesa-viva-v13-2026-12-30.json`).
 * Encender = `limites.video.animatic: true` + los pasos `animatic_sonido` (CC3, #1413) y `animatic` (CC5, #1409) justo antes de
 * `aprobar_propuestas`: la migración 202612302200 (ESCRITA, NO APLICADA) y su gemela en código, `conElSonidoDelAnimatic(conElPasoDelAnimatic(…))`.
 *  (1) LO VE: es un arreglo de base, no una herramienta que elija el director: el paso corre en cada pieza de video con propuestas.
 *  (2) LO LEE: el encargo entero con la viva encendida: las 3 propuestas → el sonido de cada una → su animatic (imágenes fijas unidas por el
 *      unidor propio, US$ 0) → la parada del dueño → aprueba → … → `cerrado`. Apagada (la viva de hoy), nada de eso.
 *  (3) CAMINO: la generada (la grabada no tiene propuestas con imágenes clave de este paso; la mixta no existe en el código).
 * Falta, y por eso la migración NO se aplica todavía: la tarjeta del dueño toma el video solo de `borrador_video` (apagado); la conexión que le
 * lleva el animatic es de CC5 («conexión (h)», `9a7e837`), sin publicar. Ensayo de la migración en un Postgres en memoria: 24/24,
 * raw/evidencia/2026-12-30-cc1-animatic-encendido/. US$ 0: mesa en memoria, brazo falso, sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirDecisionDelDueno } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { validarPlantilla } from '../plantilla'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Paso, Plantilla } from '../tipos'
import { AVISO_LOCUCION_APAGADA, conElSonidoDelAnimatic, FUNCION_SONIDO_DEL_ANIMATIC, PASO_SONIDO_DEL_ANIMATIC } from '../video/animatic-sonido'
import { ARTEFACTO_ANIMATIC, conElPasoDelAnimatic, FUNCION_ANIMATIC, pasoDelAnimatic } from '../video/paso-animatic'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-viva-v13-2026-12-30.json'), 'utf-8')) as Plantilla & { version: number }
/** la gemela en código de la migración: lo mismo que deja la base después de aplicarla */
const encendida = (pl: Plantilla & { version: number }) => ({
  ...pl,
  pasos: conElSonidoDelAnimatic(conElPasoDelAnimatic(pl.pasos)),
  limites: { ...pl.limites, video: { ...(pl.limites.video as Record<string, unknown>), animatic: true } },
  version: pl.version + 1,
})
const ENCENDIDA = encendida(VIVA)
const claves = (pasos: Paso[]) => pasos.map((p) => p.clave)

describe('la plantilla viva de la prueba', () => {
  it('es la de la base del 30-dic: video_mesa v13, 27 pasos, activa, clase video, y el animatic apagado y sin sus pasos', () => {
    expect(VIVA).toMatchObject({ familia: 'video_mesa', version: 13, activo: true, clase: 'video' })
    expect(VIVA.pasos).toHaveLength(27)
    expect('animatic' in (VIVA.limites.video as Record<string, unknown>)).toBe(false)
    expect(VIVA.pasos.filter((p) => p.funcion === FUNCION_ANIMATIC || p.funcion === FUNCION_SONIDO_DEL_ANIMATIC)).toEqual([])
  })
})

describe('la gemela en código (lo que deja la migración)', () => {
  it('🔴 los 2 pasos, en orden, justo antes de aprobar las propuestas; lo demás igual; la llave en true; versión 14', () => {
    expect(ENCENDIDA.pasos).toHaveLength(29)
    const i = claves(ENCENDIDA.pasos).indexOf('aprobar_propuestas')
    expect(claves(ENCENDIDA.pasos).slice(i - 3, i + 1)).toEqual(['ensayo_3d_propuestas', FUNCION_SONIDO_DEL_ANIMATIC, FUNCION_ANIMATIC, 'aprobar_propuestas'])
    expect(ENCENDIDA.pasos.filter((p) => p.funcion !== FUNCION_ANIMATIC && p.funcion !== FUNCION_SONIDO_DEL_ANIMATIC)).toEqual(VIVA.pasos)
    expect(ENCENDIDA.pasos[i - 2]).toEqual(PASO_SONIDO_DEL_ANIMATIC)
    expect(ENCENDIDA.pasos[i - 1]).toEqual(pasoDelAnimatic())
    expect((ENCENDIDA.limites.video as Record<string, unknown>).animatic).toBe(true)
    expect(ENCENDIDA.version).toBe(14)
  })
  it('🔴 los 2 pasos no gastan (tope 0) y la plantilla encendida no trae errores nuevos', () => {
    expect([PASO_SONIDO_DEL_ANIMATIC.tope_usd, pasoDelAnimatic().tope_usd]).toEqual([0, 0])
    expect(validarPlantilla(ENCENDIDA)).toEqual(validarPlantilla(VIVA))
  })
})

describe('la migración 202612302200 y su gemela en código (ensayada en un Postgres en memoria: 26/26)', () => {
  const NOMBRE = '202612302200_oficina_video_animatic_encendido'
  const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
  const sqlCrudo = fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8')
  const sql = sinComentarios(sqlCrudo)
  const rev = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const guarda = (cond: string, msg: string) => new RegExp(`${esc(cond)}[^;]*?THEN\\s*RAISE EXCEPTION '[^']*${esc(msg)}`)
  const ifsQueLanzan = (s: string) => ({ ifs: (s.match(/(?<!END )\bIF\b/g) ?? []).length, lanzan: (s.match(/(?<!END )\bIF\b[^;]*?THEN\s*RAISE EXCEPTION/g) ?? []).length })
  const TIPO = "FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')"
  /** CC6 21:38Z · molde de las filas 20 y 25: la tabla de encargos bloqueada ANTES del cambio y la condición de 0 vivos DENTRO del UPDATE, con `IF n <> 1` */
  const frenaConCeroVivos = (s: string) => {
    const lock = s.indexOf('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
    expect(s).toContain("SET LOCAL lock_timeout = '5s';")
    expect(lock).toBeGreaterThan(-1)
    expect(lock).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo t'))
    expect(s).toMatch(/WHERE t\.familia = 'video_mesa'\s+AND NOT EXISTS \(SELECT 1 FROM public\.oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)\);\s+GET DIAGNOSTICS n = ROW_COUNT;\s+IF n <> 1 THEN\s+RAISE EXCEPTION '[^']*hay encargos de la oficina vivos/)
  }

  it('🔴 dice en su cabecera que NO se aplica hasta la conexión de la tarjeta', () => {
    expect(sqlCrudo.split('\n')[0]).toContain('ESCRITA, NO APLICADA')
    expect(sqlCrudo).toContain('NO APLICAR hasta que esté publicada la conexión')
  })
  it('🔴 número único: ninguna otra migración usa 202612302200', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202612302200'))).toEqual([`${NOMBRE}.sql`])
  })
  it('🔴 los 2 pasos que inserta son IGUALES a los del código, en ese orden y justo antes de `aprobar_propuestas`', () => {
    const lits = [...sql.matchAll(/'(\{"clave": "animatic[^']*)'::jsonb/g)].map((m) => JSON.parse(m[1]))
    expect(lits).toEqual([PASO_SONIDO_DEL_ANIMATIC, pasoDelAnimatic()])
    expect(sql).toMatch(/e\.o \* 10 - 6 FROM [^;]*?WHERE e\.p->>'clave' = 'aprobar_propuestas'/)
    expect(sql).toMatch(/e\.o \* 10 - 3 FROM [^;]*?WHERE e\.p->>'clave' = 'aprobar_propuestas'/)
    expect(sql).toContain(`(t.limites->'video') || '{"animatic": true}'::jsonb`)
    expect(sql).toMatch(/version = t\.version \+ 1/)
  })
  it('🔴 las 7 guardas y los 6 post-chequeos LANZAN', () => {
    frenaConCeroVivos(sql)
    expect(sql).toMatch(guarda(`WHERE familia = 'video_mesa') IS DISTINCT FROM 1`, 'no hay exactamente una plantilla video_mesa'))
    expect(sql).toMatch(guarda("jsonb_typeof(limites->'video')", 'limites.video no es un objeto'))
    expect(sql).toMatch(guarda("limites->'video' ? 'animatic'", 'limites.video.animatic ya existe; no se pisa'))
    expect(sql).toMatch(guarda("p->>'funcion' IN ('animatic', 'animatic_sonido')) > 0", 'ya hay un paso del animatic'))
    expect(sql).toMatch(guarda("p->>'clave' = 'aprobar_propuestas') IS DISTINCT FROM 1", 'no hay exactamente un aprobar_propuestas'))
    expect(sql).toMatch(guarda('IS NOT TRUE', 'no hay imágenes clave antes de aprobar las propuestas'))
    expect(sql).toMatch(guarda(`limites->'video'->'animatic' ${TIPO} IS DISTINCT FROM 'true'::jsonb`, 'el animatic no quedó encendido'))
    expect(sql).toMatch(guarda("(limites->'video') - 'animatic')", 'limites cambió en algo más que video.animatic'))
    expect(sql).toMatch(guarda('(SELECT pasos FROM antes_202612302200)', 'cambiaron los demás pasos o las indicaciones'))
    expect(sql).toMatch(guarda('jsonb_array_length(pasos) + 2', 'no quedaron exactamente 2 pasos nuevos'))
    expect(sql).toMatch(guarda("->>'clave' = 'aprobar_propuestas' END)", 'los pasos del animatic no quedaron en orden'))
    expect(sql).toMatch(guarda(`SELECT version ${TIPO} IS DISTINCT FROM (SELECT version + 1 FROM antes_202612302200)`, 'la versión no subió exactamente 1'))
    expect(ifsQueLanzan(sql)).toEqual({ ifs: 13, lanzan: 13 })
    // el filtro de los demás pasos no pierde los pasos sin `funcion` (NULL NOT IN … es NULL)
    expect(sql).toContain(`coalesce(x.p->>'funcion', '') NOT IN ('animatic', 'animatic_sonido')`)
    expect(`${sql}\n${rev}`).not.toMatch(/(?<!coalesce\()[ex]\.p->>'funcion' NOT IN/)
  })
  it('🔴 un encargo parado esperando al dueño TAMBIÉN frena la ida y la reversa: el motor guarda la posición por número (CC6 21:38Z)', () => {
    // sin la excepción de noviembre (servía para topes, fijos al abrir): con 2 pasos más o menos, un encargo parado en `aprobar_propuestas` o después
    //   quedaría corrido 2 lugares y repetiría pasos ya hechos · el ensayo en pglite lo prueba de verdad (evidencia del vault)
    for (const s of [sql, rev]) {
      expect(s).not.toContain('oficina_turnos')
      expect(s).not.toMatch(/dueno/)
      expect(s.match(/public\.oficina_encargos e WHERE/g) ?? []).toHaveLength(1)
    }
  })
  it('🔴 la reversa: sus 3 guardas y sus 4 post-chequeos LANZAN; quita la llave y los 2 pasos; sube la versión 1', () => {
    frenaConCeroVivos(rev)
    expect(rev).toMatch(guarda(`WHERE familia = 'video_mesa') IS DISTINCT FROM 1`, 'no hay exactamente una plantilla video_mesa'))
    expect(rev).toMatch(guarda(`limites->'video'->'animatic' ${TIPO} IS DISTINCT FROM 'true'::jsonb`, 'el animatic no está encendido; nada que apagar'))
    expect(rev).toMatch(guarda("limites->'video' ? 'animatic'", 'el animatic no quedó apagado'))
    expect(rev).toMatch(guarda("IN ('animatic', 'animatic_sonido')) > 0", 'quedó un paso del animatic'))
    expect(rev).toMatch(guarda(`SELECT limites ${TIPO} IS DISTINCT FROM`, 'cambió algo más que el animatic'))
    expect(rev).toMatch(guarda('(SELECT version + 1 FROM antes_r202612302200)', 'la versión no subió exactamente 1'))
    expect(ifsQueLanzan(rev)).toEqual({ ifs: 7, lanzan: 7 })
    expect(rev).toContain(`(t.limites->'video') - 'animatic'`)
    expect(rev).toMatch(/version = t\.version \+ 1/)
  })
})

// ───────────────────────── el encargo entero con la viva ─────────────────────────
const S = String.fromCharCode(10)
const CITAS = ['# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé']
const PLANO = (n: number, t: string, se_ve: string) => [`## Plano ${n} · ${t}`, `Se ve: ${se_ve}`, 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', `Termina en: ${se_ve}, quieto`]
const PLANOS = [...PLANO(1, '0–4 s', 'el pan sale del horno'), ...PLANO(2, '4–8 s', 'una mano parte el pan'), ...PLANO(3, '8–12 s', 'la mesa puesta')]
const PROPUESTA = (k: number) => [`# Propuesta ${k} · Camino ${k}`, `Concepto: camino ${k}`, 'Duración: 12 s · Red: instagram · Objetivo: que reserven la mesa', 'Por qué: se ve el pan',
  ...PLANOS, '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie del camino ${k}.`, '## Etiquetas', '#pan'].join(S)
const responder = (t: Turno) => {
  if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
  if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
  if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1), PROPUESTA(2), PROPUESTA(3), ...CITAS].join(S) }
  return { texto: `Respuesta de ${t.agente}.` }
}

type Union = { clips: Array<{ url: string; segundos: number; imagen?: true }> }
/** el motor entero con la plantilla dada, hasta la parada del dueño; devuelve cómo seguir hasta el final */
async function hastaLaParada(pl: Plantilla) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const uniones: Union[] = []
  const unir = b.v.unir!.bind(b.v)
  M.P.video = { ...b.v, async unir(p) { uniones.push({ clips: p.clips.map((c) => ({ ...c })) as Union['clips'] }); return unir(p) } }
  M.P.ultimoCuadro = async () => ({ ok: true as const, bytes: Buffer.from('jpg') })
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const parada = await jugar(M, id, a, responder, 150)
  expect(parada.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
  const art = (clave: string) => (M.encargos.get(id)!.estado_del_motor.artefactos as Record<string, { datos: unknown } | undefined>)[clave]?.datos as Record<string, unknown> | undefined
  const antesDeAprobar = uniones.length
  /** el dueño aprueba la 1 y el vigía da vueltas (cada 5 min de reloj falso) hasta que el encargo deja de esperar al brazo */
  const hastaElFinal = async () => {
    const d = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
    let r = (await jugar(M, id, d, responder, 150)).ultima
    for (let k = 1; k <= 12 && r.cuerpo.accion === 'esperar_brazo'; k++) {
      const t = r.cuerpo.turno as { n: number; paso: string }
      await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + k * 5 * 60_000))
      r = (await jugar(M, id, await avanzar(M.P, id), responder, 150)).ultima
    }
    return r
  }
  return { M, id, uniones, antesDeAprobar, art, hastaElFinal }
}

describe('fila 26 · el animatic encendido con la viva · los 3 eslabones', () => {
  it('🔴 (2) lo lee: antes de la parada del dueño, cada una de las 3 propuestas tiene su sonido y su animatic, armado por el unidor con sus imágenes fijas, a US$ 0', async () => {
    const on = await hastaLaParada(ENCENDIDA)
    const sonido = on.art(FUNCION_SONIDO_DEL_ANIMATIC)!
    const props = sonido.propuestas as Array<{ id: string; segundos: number; planos: Array<{ n: number }>; avisos: string[] }>
    expect(props.map((p) => p.id)).toEqual(['P1', 'P2', 'P3'])
    for (const p of props) {
      expect(p.segundos).toBe(12)
      expect(p.planos.map((x) => x.n)).toEqual([1, 2, 3])
      // la locución sigue apagada en la viva: el animatic sale mudo y lo dice
      expect(p.avisos).toContain(AVISO_LOCUCION_APAGADA)
    }
    const an = on.art(ARTEFACTO_ANIMATIC)!
    expect(an).toMatchObject({ fase: 'borrador', costo_usd: 0 })
    expect(an.omitido).toBeUndefined()
    const ans = an.propuestas as Array<{ id: string; url: string | null; costo_usd: number; segundos: number; cuadros: number; error?: string }>
    expect(ans.map((p) => p.id)).toEqual(['P1', 'P2', 'P3'])
    for (const p of ans) {
      expect(p.error).toBeUndefined()
      expect(p.url).toMatch(new RegExp(`/oficina/${CLIENTE}/${on.id}/animatic-${p.id}-[0-9]+[.]mp4$`))
      expect(p).toMatchObject({ costo_usd: 0, segundos: 12 })
      expect(p.cuadros).toBeGreaterThan(0)
    }
    // una unión por propuesta, toda de imágenes fijas que suman los 12 s
    expect(on.antesDeAprobar).toBe(3)
    for (const u of on.uniones.slice(0, 3)) {
      expect(u.clips.every((c) => c.imagen === true)).toBe(true)
      expect(u.clips.reduce((s, c) => s + c.segundos, 0)).toBeCloseTo(12, 5)
    }
  })
  it('🔴 (2) y el encargo sigue entero: el dueño aprueba, se generan los clips y cierra con el mp4 entregado', async () => {
    const on = await hastaLaParada(ENCENDIDA)
    const fin = await on.hastaElFinal()
    expect(fin.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    expect((on.art('entrega')!.nombres as string[]).some((x) => x.endsWith('.mp4'))).toBe(true)
    expect((on.art('video')!.planos as Array<{ n: number }>).map((p) => p.n)).toEqual([1, 2, 3])
  })
  it('🔴 apagada (la viva de hoy): no hay sonido ni animatic, y no se une nada antes de la parada', async () => {
    const off = await hastaLaParada(VIVA)
    expect(off.art(FUNCION_SONIDO_DEL_ANIMATIC)).toBeUndefined()
    expect(off.art(ARTEFACTO_ANIMATIC)).toBeUndefined()
    expect(off.antesDeAprobar).toBe(0)
  })
  it('🔴 la llave sola, sin los 2 pasos (una migración a medias): no aparece nada; por eso la migración pone las dos cosas juntas', async () => {
    const soloLlave = { ...VIVA, limites: { ...VIVA.limites, video: { ...(VIVA.limites.video as Record<string, unknown>), animatic: true } } }
    const r = await hastaLaParada(soloLlave)
    expect(r.art(ARTEFACTO_ANIMATIC)).toBeUndefined()
    expect(r.antesDeAprobar).toBe(0)
  })
  it('🔴 los 2 pasos sin la llave: pasan de largo («apagado») sin unir nada', async () => {
    const soloPasos = { ...VIVA, pasos: ENCENDIDA.pasos }
    const r = await hastaLaParada(soloPasos)
    expect(r.art(ARTEFACTO_ANIMATIC)).toMatchObject({ omitido: 'apagado', propuestas: [] })
    expect(r.art(FUNCION_SONIDO_DEL_ANIMATIC)).toMatchObject({ omitido: 'apagado', propuestas: [] })
    expect(r.antesDeAprobar).toBe(0)
  })
})
