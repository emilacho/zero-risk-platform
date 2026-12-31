/**
 * 31-dic · ORDEN de Emilio 30-dic (B) · LISTA fila 31 · ENCENDER «LAS FRASES QUE SUENAN A IA, FUERA DEL VIDEO» (S4-05 c, #1410 de CC2) en el post y el carrusel ·
 * CC5 (Lenovo 07:58Z). La migración `202612310820` pone SOLO `limites.frases_de_ia.fuera_del_video: true` en las 4 plantillas que tienen los controles del copy:
 * post_img, post_mesa, carrusel_ig_v1 y carrusel_mesa (el kit queda fuera por código). Ninguna tiene hoy `frases_de_ia`: la ida crea el objeto con la llave sola.
 * Sin base: se lee el SQL y se simula sobre la FOTO de las 4 filas vivas (`fixtures/post-y-carrusel-filas-vivas-2026-12-31-frases-de-ia-fuera-del-video.json`,
 * GET del 31-dic a las 07:59Z: post_img v7, post_mesa v6, carrusel_ig_v1 v7 y carrusel_mesa v6, 0 encargos vivos). El ensayo con Postgres de verdad va aparte (pglite).
 * Vara de 3 eslabones en seco, con CADA plantilla viva por su camino real (motor y mesa en memoria, sin red, US$ 0):
 *  (1) lo VE: el control del copy recibe la lista vigente (encendida) o nada (la viva de hoy);
 *  (2) lo USA: el texto con frases de IA deja su ficha de SUGERENCIA en «texto» en el encargo, con la reescritura exacta cuando la hay; nunca bloquea y la pieza sigue;
 *  (3) lo OMITE: un texto limpio no deja ficha, y apagada (la viva de hoy) nada cambia. Gasto: código puro, el mismo costo con y sin la llave.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { datos } from '../ayudas'
import { frasesDeIA, frasesDeIAFueraDelVideo } from '../frases-de-ia'
import { ARTEFACTO_PROPUESTAS_IMAGEN } from '../mesa/propuestas-imagen'
import type { Tarjeta } from '../mesa/tipos'
import { abrirEncargo, recibirDecisionDelDueno, recibirResultado } from '../orquestador'
import { ejecutarCodigoL } from '../orquestador-laminas'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { estadoInicial, type Ficha, type Paso, type Plantilla } from '../tipos'
import { BUENOS_PROMPTS, CLIENTE, FICHAS_VACIAS, PARTE, PARTE_REAL, crearMemoria, correr, direccionGenerada, observacion, type Guion } from './memoria'
import { BRIEF_CARRUSEL, CITAS_COMPLETAS, LAMINAS_OK, jugar, parteCon, seccionesDeLaminas, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const IDA = leer('migrations', '202612310820_oficina_post_y_carrusel_enciende_frases_de_ia_fuera_del_video.sql')
const VUELTA = leer('reversas', '202612310820_oficina_post_y_carrusel_enciende_frases_de_ia_fuera_del_video_REVERSA.sql')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]

const FAMILIAS = ['post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa'] as const
type Familia = (typeof FAMILIAS)[number]
type Fila = Plantilla & { familia: string; version: number; activo: boolean; clase: string }
const VIVAS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'post-y-carrusel-filas-vivas-2026-12-31-frases-de-ia-fuera-del-video.json'), 'utf8')) as Record<Familia, Fila>
const viva = (f: Familia): Fila => structuredClone(VIVAS[f])
const lim = (f: Plantilla) => f.limites as Record<string, unknown>

/** lo que hace el SET de la ida: `jsonb_set(limites, '{frases_de_ia}', COALESCE(limites->'frases_de_ia', '{}') || '{"<llave>": <valor>}', true)` → la llave y el valor salen del SQL */
function idaSimulada(f: Fila): Fila {
  const m = /SET limites = jsonb_set\(g\.limites, '\{frases_de_ia\}', COALESCE\(g\.limites->'frases_de_ia', '\{\}'::jsonb\) \|\| '(\{[^']+\})'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(IDA))
  expect(m, 'el SET de la ida no tiene la forma esperada').not.toBeNull()
  const previo = (lim(f).frases_de_ia ?? {}) as Record<string, unknown>
  return { ...f, version: f.version + 1, limites: { ...f.limites, frases_de_ia: { ...previo, ...JSON.parse(m![1]) } } as Plantilla['limites'] }
}
/** lo que hace el SET de la reversa: quita la llave y, si `frases_de_ia` queda vacío, lo quita entero */
function vueltaSimulada(f: Fila): Fila {
  const u = elUpdate(VUELTA)
  const m = /SET limites = CASE WHEN \(g\.limites->'frases_de_ia'\) - '([a-z_]+)' = '\{\}'::jsonb THEN g\.limites - 'frases_de_ia'\n\s+ELSE jsonb_set\(g\.limites, '\{frases_de_ia\}', \(g\.limites->'frases_de_ia'\) - '([a-z_]+)'\) END,\n\s+version = g\.version \+ 1/.exec(u)
  expect(m, 'el SET de la reversa no tiene la forma esperada').not.toBeNull()
  expect(m![1]).toBe(m![2])
  const { [m![1]]: _fuera, ...resto } = (lim(f).frases_de_ia ?? {}) as Record<string, unknown>
  const { frases_de_ia: _todo, ...sin } = lim(f)
  return { ...f, version: f.version + 1, limites: (Object.keys(resto).length ? { ...sin, frases_de_ia: resto } : sin) as Plantilla['limites'] }
}
const encendida = (f: Familia): Fila => idaSimulada(viva(f))
const deIA = (fs: Ficha[]) => fs.filter((f) => /suenan a IA/.test(f.contra_que ?? ''))

describe('las 4 plantillas vivas de la prueba', () => {
  it('son las de la base (GET 31-dic 07:59Z): post_img v7, post_mesa v6, carrusel_ig_v1 v7 y carrusel_mesa v6, activas, con su paso de controles y sin `frases_de_ia`', () => {
    expect(Object.keys(VIVAS)).toEqual([...FAMILIAS])
    expect(FAMILIAS.map((f) => [f, VIVAS[f].familia, VIVAS[f].version, VIVAS[f].activo])).toEqual([['post_img', 'post_img', 7, true], ['post_mesa', 'post_mesa', 6, true], ['carrusel_ig_v1', 'carrusel_ig_v1', 7, true], ['carrusel_mesa', 'carrusel_mesa', 6, true]])
    expect(FAMILIAS.map((f) => VIVAS[f].clase)).toEqual(['post_img', 'post_img', 'carrusel', 'carrusel'])
    for (const f of ['post_img', 'post_mesa'] as const) expect(VIVAS[f].pasos.some((p) => p.funcion === 'chequeos'), f).toBe(true)
    for (const f of ['carrusel_ig_v1', 'carrusel_mesa'] as const) expect(VIVAS[f].pasos.some((p) => p.funcion === 'chequeos_laminas'), f).toBe(true)
    for (const f of FAMILIAS) expect('frases_de_ia' in VIVAS[f].limites, f).toBe(false)
  })
})

describe('202612310820 · la migración: solo la llave en las 4, con reversa y la guarda de 0 vivos', () => {
  it('🔴 sobre cada fila viva: SOLO aparece `frases_de_ia: { fuera_del_video: true }`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    for (const f of FAMILIAS) {
      const antes = viva(f)
      const d = encendida(f)
      expect(d.limites, f).toEqual({ ...antes.limites, frases_de_ia: { fuera_del_video: true } })
      expect(d.pasos, f).toEqual(antes.pasos)
      expect(d.indicaciones, f).toEqual(antes.indicaciones)
      expect(d.activo, f).toBe(true)
      expect(d.version, f).toBe(antes.version + 1)
    }
  })
  it('🔴 el valor es el booleano `true` (el código enciende solo con `=== true`; "true" o 1 no encenderían) y se revisa en las 4 al final', () => {
    expect(elUpdate(IDA)).toContain(`|| '{"fuera_del_video": true}'::jsonb, true)`)
    expect(sinComentarios(IDA)).toContain(`AND limites->'frases_de_ia'->'fuera_del_video' = 'true'::jsonb) IS DISTINCT FROM 4 THEN\n    RAISE EXCEPTION '202612310820: la llave no quedó en true (booleano) en las 4 plantillas';\n  END IF;`)
  })
  it('🔴 si `frases_de_ia` ya existiera (con su lista), la ida lo conserva y la reversa también', () => {
    const conLista = { ...viva('post_img'), limites: { ...viva('post_img').limites, frases_de_ia: { sumar: ['a fin de cuentas'] } } as Plantilla['limites'] }
    expect(lim(idaSimulada(conLista)).frases_de_ia).toEqual({ sumar: ['a fin de cuentas'], fuera_del_video: true })
    expect(lim(vueltaSimulada(idaSimulada(conLista))).frases_de_ia).toEqual({ sumar: ['a fin de cuentas'] })
  })
  it('🔴 la reversa devuelve los límites de cada fila viva (sin `frases_de_ia`), sin tocar pasos', () => {
    for (const f of FAMILIAS) {
      const vuelta = vueltaSimulada(encendida(f))
      expect(vuelta.limites, f).toEqual(viva(f).limites)
      expect('frases_de_ia' in vuelta.limites, f).toBe(false)
      expect(vuelta.pasos, f).toEqual(viva(f).pasos)
      expect(frasesDeIAFueraDelVideo(lim(vuelta)), f).toBeNull()
    }
  })
  it('🔴 ninguna de las dos toca activo, pasos ni indicaciones, y las dos van SOLO a las 4 familias (el kit y el video quedan fuera)', () => {
    for (const sql of [IDA, VUELTA]) {
      const u = elUpdate(sql)
      expect(u).not.toMatch(/\bactivo\b/)
      expect(u).not.toMatch(/\bpasos\s*=/)
      expect(u).not.toMatch(/\bindicaciones\b/)
      expect(u).toContain(`WHERE g.familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')`)
      expect(sinComentarios(sql)).not.toMatch(/kit_|video_/)
    }
  })
  it('🔴 la guarda de 0 vivos de CADA familia va DENTRO del UPDATE, con la tabla de encargos bloqueada y el conteo de 4 filas que niega todo', () => {
    for (const sql of [IDA, VUELTA]) {
      const s = sinComentarios(sql)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = g.familia);`)
      expect(s).toMatch(/IF n <> 4 THEN\n {4}RAISE EXCEPTION '202612310820[^']*'[^;]*;\n {2}END IF;/)
      expect(s).toContain('COMMIT;')
    }
    expect(elUpdate(VUELTA)).toContain(`AND g.limites->'frases_de_ia' ? 'fuera_del_video'`)
  })
  it('🔴 la ida se niega sin una fila de cada familia, con `frases_de_ia` que no es objeto o con la llave ya puesta: cada guarda entera y antes del UPDATE', () => {
    const s = sinComentarios(IDA)
    const update = s.indexOf('UPDATE public.oficina_tipos_de_grupo')
    const EN = `familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')`
    for (const guarda of [
      `  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE ${EN}) IS DISTINCT FROM 4\n     OR (SELECT count(DISTINCT familia) FROM public.oficina_tipos_de_grupo WHERE ${EN}) IS DISTINCT FROM 4 THEN\n    RAISE EXCEPTION '202612310820: no hay exactamente una plantilla de cada una (post_img, post_mesa, carrusel_ig_v1, carrusel_mesa)';\n  END IF;`,
      `  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE ${EN}\n             AND limites ? 'frases_de_ia' AND jsonb_typeof(limites->'frases_de_ia') IS DISTINCT FROM 'object') THEN\n    RAISE EXCEPTION '202612310820: alguna plantilla tiene limites.frases_de_ia y no es un objeto';\n  END IF;`,
      `  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo WHERE ${EN}\n             AND limites->'frases_de_ia' ? 'fuera_del_video') THEN\n    RAISE EXCEPTION '202612310820: la llave fuera_del_video ya existe en alguna plantilla; no se pisa';\n  END IF;`,
    ]) {
      expect(s, guarda.slice(0, 60)).toContain(guarda)
      expect(s.indexOf(guarda), guarda.slice(0, 60)).toBeLessThan(update)
    }
  })
})

describe('la llave', () => {
  it('🔴 encendida, el control recibe la lista vigente en las 4; la viva de hoy, nada; y solo con `true` exacto', () => {
    for (const f of FAMILIAS) {
      expect(frasesDeIAFueraDelVideo(lim(encendida(f))), f).toEqual(frasesDeIA(lim(encendida(f))))
      expect(frasesDeIAFueraDelVideo(lim(encendida(f)))!.length, f).toBeGreaterThan(0)
      expect(frasesDeIAFueraDelVideo(lim(viva(f))), f).toBeNull()
      for (const v of ['true', 1, false, null]) expect(frasesDeIAFueraDelVideo({ ...lim(viva(f)), frases_de_ia: { fuera_del_video: v } }), `${f} ${String(v)}`).toBeNull()
    }
  })
})

// ── post_img por su camino de siempre (el motor en memoria, la forma de la prueba de #1410) ───────────────────────────
const PIE_CON_IA = 'La verdad es que, el ceviche sale a $7.00 hoy.'
const PIE_LIMPIO = 'El ceviche sale a $7.00 hoy.'
async function correrPostImg(pl: Plantilla, pie: string) {
  const indicesDe = (t: string) => [...t.matchAll(/índice (\d+)/g)].map((x) => Number(x[1]))
  const guion: Guion = {
    paquete: () => ({ texto: 'material del portero' }), direccion_visual: () => ({ texto: direccionGenerada() }), prompts: () => ({ texto: BUENOS_PROMPTS }),
    mirar: (_n, t) => ({ texto: observacion(indicesDe(t)) }), texto: () => ({ texto: JSON.stringify({ pie_de_foto: pie, hashtags: [] }) }), revision_jefe: () => ({ texto: FICHAS_VACIAS }),
  }
  const M = crearMemoria({ plantilla: structuredClone(pl) })
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: true, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  await correr(M, id, guion)
  const enc = M.encargos.get(id)!
  return { fichas: enc.estado_del_motor.fichas as Ficha[], estado: enc.estado, costo: enc.estado_del_motor.gasto_usd, pasos: enc.estado_del_motor.pasos_ejecutados }
}

// ── post_mesa por la puerta real (post_img → post_mesa) y la mesa en memoria (la forma de s4-09) ────────────────────────
const tarjeta = (agente: string, rol: Tarjeta['rol'], pertinente_en: string[]): Tarjeta => ({ agente, rol, especialidad: agente, sabe_hacer: [], necesita: [], entrega: [], pertinente_en, activo: true, version: 1 })
const DIRECTORIO: Tarjeta[] = [
  tarjeta('creative-director-mesa', 'direccion', ['carrusel', 'kit', 'post']),
  tarjeta('design-image-prompt-engineer', 'miembro', ['carrusel:redacta_prompts', 'kit:redacta_prompts', 'post:redacta_prompts']),
  tarjeta('content-creator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('marketing_instagram_curator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('portero', 'portero', []),
]
const PROMPT = 'a freshly served ceviche on a wooden table, soft morning side light, close-up'
const piezaDelPost = (pie: string) => ['## Objetivo', 'Que vengan a probar el ceviche · Escríbenos', '## Concepto', 'El ceviche recién servido', '## Pieza', 'Título: El ceviche de hoy', 'Qué se ve: el ceviche sobre la mesa de madera, luz de la mañana', 'Imagen: generar: el ceviche servido sobre madera', '## Pie', pie, '## Etiquetas', '#ceviche'].join('\n')
const propuestaDelPost = (n: number, pie: string) => [`# Propuesta ${n} · Camino ${n}`, `Concepto: camino ${n}`, 'Red: instagram · Objetivo: que vengan a probar el ceviche', 'Por qué: el plato se vende solo', piezaDelPost(pie)].join('\n')
const ingeniero = () => [1, 2, 3].map((n) => `## P${n}-pieza\nPrompt: ${PROMPT}, take ${n}`).join('\n\n')
async function correrPostMesa(postImg: Plantilla, postMesa: Plantilla, pie: string) {
  const M = crearMemoria({ plantilla: structuredClone(postImg), config: { familias_activas: ['post_img', 'post_mesa'] }, parte: PARTE_REAL })
  const plantillas: Record<string, { plantilla: Plantilla; activo: boolean }> = { post_img: { plantilla: structuredClone(postImg), activo: true }, post_mesa: { plantilla: structuredClone(postMesa), activo: true } }
  M.P.almacen.leerPlantilla = async (f) => plantillas[f] ?? null
  const MS = crearMesaEnMemoria(DIRECTORIO)
  M.P.mesa = { ...MS }
  let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: true, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(r.cuerpo.encargo_id)
  for (let i = 0; i < 40 && r.cuerpo.accion === 'esperar'; i++) {
    const t = r.cuerpo.turno as { n: number; paso: string; agente: string }
    const tipo = t.paso.split(':')[1] ?? t.paso
    let texto = `(${t.agente}) aporte breve`
    const citas = MS.filas.filter((f) => f.encargo_id === id && f.tipo === 'aporta').map((f) => `A${f.n} usé: la luz de la mañana`).join('\n')
    if (tipo === 'integrar') texto = [...[1, 2, 3].map((n) => propuestaDelPost(n, pie)), '# Citas', citas].join('\n')
    if (tipo === 'redactar_prompts') texto = ingeniero()
    r = await recibirResultado(M.P, id, t.n, { texto, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
  }
  const fin = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: 'P1' })
  const enc = M.encargos.get(id)!
  return { fin, enc, familia: enc.familia, fichas: enc.estado_del_motor.fichas as Ficha[], costo: enc.estado_del_motor.gasto_usd, pasos: enc.estado_del_motor.pasos_ejecutados }
}

// ── carrusel_ig_v1: el paso de controles de su plantilla viva (ejecutarCodigoL, la forma de #1410) ──────────────────────
const LAMINA_CON_IA = 'Lo mejor: el patacón'
async function correrCarruselIg(pl: Plantilla, pie: string, titulo: string) {
  const paso = pl.pasos.find((p) => p.funcion === 'chequeos_laminas') as Paso
  const e = estadoInicial()
  const art = (d: Record<string, unknown>) => ({ datos: d, version: 1 }) as never
  e.artefactos = {
    encargo: art({ brief: { prohibido: [], texto: '' }, proporcion: '4:5', F: { fuentes: { palabras_prohibidas: [], telefonos: [], handles: [], precios: [], competidores: [], registro: 'tuteo' }, manual_texto: '', plan_texto: '' }, familia: 'carrusel', plataforma: 'instagram', elementos: [] }),
    copy_carrusel: art({ texto_base: 'Encebollado de la casa.', pie_de_foto: pie, hashtags: [] }),
    laminas_armadas: art({ slides: [{ headline: titulo }] }),
  }
  const M = crearMemoria()
  const s = await ejecutarCodigoL(M.P, { id: 'enc-1', client_id: CLIENTE, dry_run: true, estado_del_motor: e } as never, structuredClone(pl), paso)
  return { fichas: (s.res.fichas ?? []) as Ficha[], costo: s.res.costo_usd }
}

// ── carrusel_mesa por el motor entero con la mesa en memoria (la forma de la prueba viva de CC4) ──────────────────────
const propuestaDelCarrusel = (i: number, pie: string, titulo2: string) => [`# Propuesta ${i + 1} · Camino ${i + 1}`, `Concepto: camino ${i + 1} · Por qué: el plato se vende solo`, seccionesDeLaminas(LAMINAS_OK.map(([r, t, x, img], k) => [r, k === 0 ? `Título ${i + 1}` : k === 1 ? titulo2 : t, x, img])), '## Pie', pie, '## Etiquetas', '#plato #hoy'].join('\n')
async function correrCarruselMesa(pl: Plantilla, pie: string, titulo2: string) {
  const M = crearMemoria({ parte: parteCon(BRIEF_CARRUSEL), plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0100', dry_run: true, familia: 'carrusel_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const texto = [0, 1, 2].map((i) => propuestaDelCarrusel(i, pie, titulo2)).concat(CITAS_COMPLETAS).join('\n')
  await jugar(M, id, a, (t: Turno) => (t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto } : undefined))
  const props = (datos(M.encargos.get(id)!.estado_del_motor, ARTEFACTO_PROPUESTAS_IMAGEN)?.propuestas ?? []) as Array<{ id: string }>
  const fin = await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: props[0]?.id ?? 'P1' })
  const enc = M.encargos.get(id)!
  return { fin, enc, props, fichas: enc.estado_del_motor.fichas as Ficha[], costo: enc.estado_del_motor.gasto_usd, pasos: enc.estado_del_motor.pasos_ejecutados }
}

describe('post_img (la viva) · los 3 eslabones por el motor', () => {
  it('🔴 (1)+(2) encendida: el pie con frases de IA deja UNA ficha de sugerencia en «texto», con la reescritura exacta; la pieza no se frena', async () => {
    const on = await correrPostImg(encendida('post_img'), PIE_CON_IA)
    const fs = deIA(on.fichas)
    expect(fs).toHaveLength(1)
    expect(fs[0]).toMatchObject({ origen: 'chequeo', donde: 'texto', gravedad: 'sugerencia' })
    expect(fs[0].que).toContain('el pie del post')
    expect(fs[0].propuesta).toContain(`«${PIE_LIMPIO}»`)
    // la llave no frena nada: lo que ya bloqueaba sin ella (la imagen y la entrega de este arnés) es lo mismo, y lo único nuevo es la ficha de IA
    const off = await correrPostImg(viva('post_img'), PIE_CON_IA)
    const sinIA = (x: Ficha[]) => x.filter((y) => !/suenan a IA/.test(y.contra_que ?? '')).map(({ id: _id, ...resto }) => resto)
    expect(sinIA(on.fichas)).toEqual(sinIA(off.fichas))
    expect(on.fichas.length).toBe(off.fichas.length + 1)
  }, 60_000)
  it('🔴 (3) la viva de hoy: ninguna ficha de IA con el mismo pie; y encendida con un pie limpio, tampoco; el costo es el mismo', async () => {
    const off = await correrPostImg(viva('post_img'), PIE_CON_IA)
    expect(deIA(off.fichas)).toEqual([])
    const limpio = await correrPostImg(encendida('post_img'), PIE_LIMPIO)
    expect(deIA(limpio.fichas)).toEqual([])
    const on = await correrPostImg(encendida('post_img'), PIE_CON_IA)
    expect(typeof on.costo).toBe('number')
    expect(on.costo).toBe(off.costo)
    expect(on.pasos).toBe(off.pasos)
    expect(on.estado).toBe(off.estado)
  }, 60_000)
})

describe('post_mesa (la viva, por la puerta real post_img → post_mesa) · los 3 eslabones por el motor', () => {
  it('🔴 (1)+(2) encendida: la pieza aprobada deja la ficha de IA del pie, sugerencia en «texto», con su propuesta exacta', async () => {
    const on = await correrPostMesa(encendida('post_img'), encendida('post_mesa'), PIE_CON_IA)
    expect(on.familia).toBe('post_mesa')
    const fs = deIA(on.fichas)
    expect(fs.length).toBeGreaterThan(0)
    expect(fs.every((f) => f.origen === 'chequeo' && f.donde === 'texto' && f.gravedad === 'sugerencia')).toBe(true)
    expect(fs.map((f) => f.que).join('\n')).toContain('el pie del post')
    // el texto que va sobre la imagen se chequea junto al pie (Mejora 5): la propuesta exacta trae el pie limpio y, debajo, el título de la imagen
    expect(fs.map((f) => f.propuesta).join('\n')).toContain(`«${PIE_LIMPIO}\nEl ceviche de hoy»`)
  }, 120_000)
  it('🔴 (3) la viva de hoy: ninguna ficha de IA; encendida con el pie limpio, tampoco; el mismo costo y el mismo estado', async () => {
    const off = await correrPostMesa(viva('post_img'), viva('post_mesa'), PIE_CON_IA)
    expect(off.familia).toBe('post_mesa')
    expect(deIA(off.fichas)).toEqual([])
    const limpio = await correrPostMesa(encendida('post_img'), encendida('post_mesa'), PIE_LIMPIO)
    expect(deIA(limpio.fichas)).toEqual([])
    const on = await correrPostMesa(encendida('post_img'), encendida('post_mesa'), PIE_CON_IA)
    expect(typeof on.costo).toBe('number')
    expect(on.costo).toBe(off.costo)
    expect(on.pasos).toBe(off.pasos)
    expect(on.enc.estado).toBe(off.enc.estado)
  }, 180_000)
  it('🔴 la llave que manda es la de post_mesa: con post_img encendida y post_mesa como hoy, no hay ficha de IA', async () => {
    const r = await correrPostMesa(encendida('post_img'), viva('post_mesa'), PIE_CON_IA)
    expect(r.familia).toBe('post_mesa')
    expect(deIA(r.fichas)).toEqual([])
  }, 120_000)
})

describe('carrusel_ig_v1 (la viva) · el paso de controles de su plantilla', () => {
  it('🔴 (1)+(2) encendida: el pie y el texto de la lámina dejan sus fichas, sugerencia, con la propuesta exacta', async () => {
    const on = await correrCarruselIg(encendida('carrusel_ig_v1'), 'En definitiva, ven a probarlo.', LAMINA_CON_IA)
    const fs = deIA(on.fichas)
    const ques = fs.map((f) => f.que).join(' | ')
    expect(ques).toContain('el pie del carrusel')
    expect(ques).toContain(`el texto de lámina «${LAMINA_CON_IA}»`)
    expect(fs.map((f) => f.propuesta).join(' | ')).toContain('«Ven a probarlo.»')
    expect(fs.every((f) => f.gravedad === 'sugerencia' && f.donde === 'texto')).toBe(true)
    expect(on.costo).toBe(0)
  })
  it('🔴 (3) la viva de hoy: ninguna; encendida con textos limpios, ninguna', async () => {
    expect(deIA((await correrCarruselIg(viva('carrusel_ig_v1'), 'En definitiva, ven a probarlo.', LAMINA_CON_IA)).fichas)).toEqual([])
    expect(deIA((await correrCarruselIg(encendida('carrusel_ig_v1'), 'Ven a probarlo.', 'El patacón de la casa')).fichas)).toEqual([])
  })
})

describe('carrusel_mesa (la viva) · los 3 eslabones por el motor con la mesa', () => {
  it('🔴 (1)+(2) encendida: la pieza aprobada deja las fichas de IA del pie y de la lámina, sugerencia en «texto»', async () => {
    const on = await correrCarruselMesa(encendida('carrusel_mesa'), 'En definitiva, ven a probarlo.', LAMINA_CON_IA)
    expect(on.props.length).toBe(3)
    const fs = deIA(on.fichas)
    const ques = fs.map((f) => f.que).join(' | ')
    expect(ques).toContain('el pie del carrusel')
    expect(ques).toContain(`«${LAMINA_CON_IA}»`)
    expect(fs.map((f) => f.propuesta).join(' | ')).toContain('«Ven a probarlo.»')
    expect(fs.every((f) => f.origen === 'chequeo' && f.donde === 'texto' && f.gravedad === 'sugerencia')).toBe(true)
  }, 120_000)
  it('🔴 (3) la viva de hoy: ninguna ficha de IA; encendida con textos limpios, ninguna; el mismo costo y el mismo estado', async () => {
    const off = await correrCarruselMesa(viva('carrusel_mesa'), 'En definitiva, ven a probarlo.', LAMINA_CON_IA)
    expect(deIA(off.fichas)).toEqual([])
    const limpio = await correrCarruselMesa(encendida('carrusel_mesa'), 'Ven a probarlo.', 'El patacón de la casa')
    expect(deIA(limpio.fichas)).toEqual([])
    const on = await correrCarruselMesa(encendida('carrusel_mesa'), 'En definitiva, ven a probarlo.', LAMINA_CON_IA)
    expect(typeof on.costo).toBe('number')
    expect(on.costo).toBe(off.costo)
    expect(on.pasos).toBe(off.pasos)
    expect(on.enc.estado).toBe(off.enc.estado)
  }, 180_000)
})
