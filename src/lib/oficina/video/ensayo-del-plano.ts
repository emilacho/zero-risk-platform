/**
 * 01-dic · M16 C2 (CC3 · DALE de Emilio 07:50Z) · el paso `ensayo_3d`: dibuja el ensayo 3D gris de los planos que la mesa decidió ensayar.
 *  · La mesa escribe la escena en la hoja («Ensayo 3D»), el traductor la verifica (`leerEnsayoDelPlano`); aquí solo se DIBUJA lo ya verificado.
 *  · Se dibuja en el servicio de render propio (`render-html`, con three.js y GSAP): US$ 0. Todos los planos se piden de una vez y se recogen
 *    dentro de `PRESUPUESTO_DEL_ENSAYO_MS` (el turno tiene 800 s).
 *  · NUNCA frena la pieza: el plano que no se pudo dibujar sale sin ensayo, con una ficha de sugerencia que dice por qué.
 *  · Dibujar no es usar: el clip lleva el ensayo solo si el dueño eligió «ensayo 3D» al aprobar (`ensayosParaElClip`), porque el clip con
 *    video de referencia cuesta más.
 *  · En seco no se llama al servicio.
 * Se enciende con `limites.video.ensayo_3d` y el paso en la plantilla (`conEnsayoEncendido`, migración 202612101900 · 10-dic, encargo de Lenovo fila #11).
 */
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { Ficha, Paso, Plantilla } from '../tipos'
import type { Plano } from './guion'
import { aprobacionDe, ARTEFACTO_APROBACION, propuestasDe } from './aprobacion'
import { composicionDelEnsayo } from './ensayo-3d'
import type { VideoDeReferencia } from './video-de-referencia'

export const FUNCION_ENSAYO_3D = 'ensayo_3d'
export const ARTEFACTO_ENSAYOS = 'ensayos_3d'
/** cuánto del turno (800 s) se puede ir en dibujar los ensayos (5 s de ensayo tardan ~25 s en una PC; en Railway, de 2 a 4 veces más) */
export const PRESUPUESTO_DEL_ENSAYO_MS = 600_000
/** cada cuánto se pregunta al servicio si ya dibujó */
export const SONDEO_DEL_ENSAYO_MS = 5_000

/** lo que el pedido del clip dice del video gris (el texto lo arma `textoDelVideoDeReferencia`, de CC1) */
export const REFERENCIA_DEL_ENSAYO: VideoDeReferencia = {
  que_es: 'a grey 3D blocking previs',
  usos: ['camara', 'tiempos', 'encuadre', 'puesta', 'movimiento'],
  nunca_dibujar: ['its flat-coloured mannequins', 'its plain boxes and shapes', 'its grey floor and walls'],
}

export interface EnsayoDibujado { n: number; url: string; segundos: number; referencia: VideoDeReferencia }
export interface EnsayosDeLaPieza {
  ensayos: EnsayoDibujado[]
  /** los planos que la mesa quiso ensayar y no se pudieron dibujar, con el porqué */
  sin_dibujar: Array<{ n: number; porque: string }>
  ancho: number
  alto: number
  simulado?: true
}

/** las medidas del ensayo según la proporción de la pieza (borrador: 720 en el lado corto) */
export function medidasDelEnsayo(relacion: string | undefined): { ancho: number; alto: number } {
  switch (relacion) {
    case '16:9': return { ancho: 1280, alto: 720 }
    case '1:1': return { ancho: 720, alto: 720 }
    case '4:5': return { ancho: 720, alto: 900 }
    default: return { ancho: 720, alto: 1280 } // 9:16, la de los reels
  }
}

/** los ensayos que viajan con el clip: solo los dibujados, y solo si el dueño eligió «ensayo 3D» al aprobar (sin elección: no, porque encarece el clip) */
export function ensayosParaElClip(e: Encargo['estado_del_motor']): EnsayoDibujado[] | undefined {
  const a = aprobacionDe(e)
  if (!(a?.estado === 'aprobada' && a.ensayo_3d === true)) return undefined
  const d = datos(e, ARTEFACTO_ENSAYOS) as unknown as EnsayosDeLaPieza | undefined
  return d && Array.isArray(d.ensayos) && d.ensayos.length ? d.ensayos : undefined
}

/**
 * 10-dic · fila #11 del inventario · ENCENDER el ensayo 3D en una plantilla (gemela en código de la migración 202612101900):
 *  · `limites.video.ensayo_3d = true`: la mesa puede proponer un ensayo por plano y la propuesta ofrece «Ensayo 3D»;
 *  · el paso `ensayo_3d` justo ANTES del pedido de clips, y solo si el dueño lo eligió al aprobar (lo mismo que exige `ensayosParaElClip`);
 *  · tope 0 (se dibuja en `render-html`, US$ 0);
 *  · el margen sube lo que el paso puede repetirse: cada vuelta a un paso anterior desde uno posterior lo vuelve a correr.
 */
export const PASO_DEL_ENSAYO_3D: Paso = {
  clave: 'ensayo_3d',
  tipo: 'codigo',
  quien: 'sala',
  funcion: FUNCION_ENSAYO_3D,
  condicion: { tipo: 'si_artefacto', artefacto: ARTEFACTO_APROBACION, campo: 'ensayo_3d', igual: true },
  entrada: ['guion', 'encargo'],
  salida_artefacto: ARTEFACTO_ENSAYOS,
  tope_usd: 0,
}

export const ensayoEncendido = (pl: Pick<Plantilla, 'pasos' | 'limites'>): boolean =>
  ((pl.limites.video ?? {}) as { ensayo_3d?: unknown }).ensayo_3d === true && pl.pasos.some((p) => p.funcion === FUNCION_ENSAYO_3D)

export function conEnsayoEncendido(pl: Plantilla): Plantilla {
  const i = pl.pasos.findIndex((p) => p.funcion === 'pedido_de_video')
  if (i < 0) throw new Error(`la plantilla ${pl.familia} no tiene el pedido de clips («pedido_de_video»)`)
  if (pl.pasos.some((p) => p.funcion === FUNCION_ENSAYO_3D || p.clave === PASO_DEL_ENSAYO_3D.clave)) throw new Error(`la plantilla ${pl.familia} ya tiene el paso del ensayo 3D`)
  const video = (pl.limites.video ?? {}) as Record<string, unknown>
  if ('ensayo_3d' in video) throw new Error(`la plantilla ${pl.familia} ya tiene limites.video.ensayo_3d`)
  if (typeof pl.limites.margen !== 'number') throw new Error(`la plantilla ${pl.familia}: el margen no es un número`)
  const pasos = [...pl.pasos]
  pasos.splice(i, 0, structuredClone(PASO_DEL_ENSAYO_3D))
  return { ...pl, pasos, limites: { ...pl.limites, margen: pl.limites.margen + repeticionesDelPaso(pasos, i), video: { ...video, ensayo_3d: true } } as Plantilla['limites'] }
}

/** cuántas veces más puede correr el paso en la posición `i`: la suma de los `vuelve_a.max` de los pasos POSTERIORES que vuelven a él o a uno anterior */
function repeticionesDelPaso(pasos: Paso[], i: number): number {
  const claves = pasos.map((p) => p.clave)
  return pasos.reduce((s, p, k) => {
    const destino = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1
    return s + (k > i && destino >= 0 && destino <= i ? Number(p.vuelve_a?.max) || 0 : 0)
  }, 0)
}

type Salida = { res: { costo_usd: number; artefacto: Record<string, unknown>; fichas?: Ficha[]; reemplazar_fichas?: { origen: 'chequeo'; donde: string } } }

export async function pasoDelEnsayo3d(P: Puertos, enc: Encargo, o: { reloj?: () => number; esperar?: (ms: number) => Promise<void> } = {}): Promise<Salida> {
  const reloj = o.reloj ?? Date.now
  const esperar = o.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const e = enc.estado_del_motor
  const g = datos(e, 'guion') as unknown as { planos?: Plano[] } | undefined
  const planos = (Array.isArray(g?.planos) ? g.planos : []).filter((p) => p.ensayo)
  const pedido = datos(e, 'pedido_video')?.pedido as { relacion?: string } | undefined
  // 10-dic · en la plantilla el paso va ANTES del pedido de clips: en la primera pasada no hay `pedido_video`, así que manda la proporción del encargo
  const proporcion = datos(e, 'encargo')?.proporcion
  const { ancho, alto } = medidasDelEnsayo(pedido?.relacion ?? (typeof proporcion === 'string' ? proporcion : undefined))
  const fin = (d: EnsayosDeLaPieza): Salida => {
    const fichas = d.sin_dibujar.length
      ? [fichaNueva(`ensayo-sin-dibujar-${e.pasos_ejecutados}`, 'chequeo', 'ensayo_3d', 'sugerencia', `${d.sin_dibujar.length === 1 ? 'un plano sale' : `${d.sin_dibujar.length} planos salen`} sin ensayo 3D: ${d.sin_dibujar.map((x) => `plano ${x.n} (${x.porque})`).join('; ')}`, 'el ensayo 3D de la hoja', 'revisar el servicio de render o pedir otra vuelta')]
      : []
    return { res: { costo_usd: 0, artefacto: d as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: 'ensayo_3d' }, ...(fichas.length ? { fichas } : {}) } }
  }
  const todosSin = (porque: string): Salida => fin({ ensayos: [], sin_dibujar: planos.map((p) => ({ n: p.n, porque })), ancho, alto })
  if (!planos.length) return fin({ ensayos: [], sin_dibujar: [], ancho, alto })
  if (enc.dry_run) return fin({ ensayos: [], sin_dibujar: [], ancho, alto, simulado: true })
  if (!P.ensayo3d) return todosSin('el servicio de render no está conectado en este entorno')
  const d = await dibujarEnsayos(P.ensayo3d, P, enc, planos.map((p) => ({ clave: '', p })), ancho, alto, `ensayo-${e.pasos_ejecutados}`, (x) => `ensayo-plano-${x.p.n}.mp4`, reloj, esperar)
  return fin({ ensayos: d.ensayos.map((x) => x.ensayo), sin_dibujar: d.sin.map(({ n, porque }) => ({ n, porque })), ancho, alto })
}

/** 21-dic · M16 (C) · CC4 · una escena por dibujar: `clave` = '' en la pieza aprobada, el id de la propuesta («P1») antes de aprobar */
interface PorDibujar { clave: string; p: Plano }

/**
 * 21-dic · M16 (C) · CC4 · el dibujo de varias escenas en el servicio de render: se piden todas de una vez, se recogen dentro de `PRESUPUESTO_DEL_ENSAYO_MS`,
 * se bajan y se guardan en `oficina/<cliente>/<encargo>/<carpeta>/<nombre>`. Lo que no sale, sale con su porqué. Es el bucle de `pasoDelEnsayo3d` (01-dic, CC3)
 * sacado tal cual para que el gris de las propuestas use el MISMO camino. Nunca lanza.
 */
async function dibujarEnsayos(S: NonNullable<Puertos['ensayo3d']>, P: Puertos, enc: Encargo, planos: PorDibujar[], ancho: number, alto: number, carpeta: string, nombre: (x: PorDibujar) => string, reloj: () => number, esperar: (ms: number) => Promise<void>):
  Promise<{ ensayos: Array<{ clave: string; ensayo: EnsayoDibujado }>; sin: Array<{ clave: string; n: number; porque: string }> }> {
  const hasta = reloj() + PRESUPUESTO_DEL_ENSAYO_MS
  const sin: Array<{ clave: string; n: number; porque: string }> = []
  // 1 · se piden todos de una vez (el servicio los dibuja en fila)
  const pedidos: Array<{ x: PorDibujar; id: string; segundos: number }> = []
  for (const x of planos) {
    const { p } = x
    const segundos = p.hasta - p.desde
    if (!(segundos > 0)) { sin.push({ clave: x.clave, n: p.n, porque: 'el plano no dura nada' }); continue }
    let html: string, librerias: Array<'three' | 'gsap'>
    try { ({ html, librerias } = composicionDelEnsayo(p.ensayo!, segundos, ancho, alto)) } catch (err) { sin.push({ clave: x.clave, n: p.n, porque: `no se pudo armar la escena (${err instanceof Error ? err.message : String(err)})` }); continue }
    const r = await S.rendir({ html, ancho, alto, segundos, librerias })
    if (r.ok) pedidos.push({ x, id: r.id, segundos })
    else sin.push({ clave: x.clave, n: p.n, porque: `el servicio de render no aceptó el pedido (${r.error})` })
  }
  // 2 · se recogen dentro del presupuesto; lo que no llega a tiempo sale sin ensayo
  const listos: typeof pedidos = []
  let pendientes = pedidos
  for (;;) {
    const siguen: typeof pendientes = []
    for (const y of pendientes) {
      const st = await S.render(y.id)
      if (!st.ok) { if (st.reintentar) siguen.push(y); else sin.push({ clave: y.x.clave, n: y.x.p.n, porque: `el servicio de render no contestó (${st.error})` }); continue }
      if (st.estado === 'listo') listos.push(y)
      else if (st.estado === 'fallido') sin.push({ clave: y.x.clave, n: y.x.p.n, porque: `el dibujo falló (${st.error ?? 'sin detalle'})` })
      else siguen.push(y)
    }
    pendientes = siguen
    if (!pendientes.length) break
    if (reloj() + SONDEO_DEL_ENSAYO_MS > hasta) { for (const y of pendientes) sin.push({ clave: y.x.clave, n: y.x.p.n, porque: 'no terminó de dibujarse a tiempo' }); break }
    await esperar(SONDEO_DEL_ENSAYO_MS)
  }
  // 3 · se bajan y se guardan en el almacén de la oficina
  const bajados: Array<{ x: PorDibujar; segundos: number; mp4: Buffer }> = []
  for (const y of listos) {
    const b = await S.bajar(y.id)
    if (b.ok) bajados.push({ x: y.x, segundos: y.segundos, mp4: b.mp4 })
    else sin.push({ clave: y.x.clave, n: y.x.p.n, porque: `no se pudo bajar el video (${b.error})` })
  }
  const ensayos: Array<{ clave: string; ensayo: EnsayoDibujado }> = []
  if (bajados.length) {
    const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/${carpeta}`, bajados.map((y) => ({ nombre: nombre(y.x), bytes: y.mp4, tipo: 'video/mp4' })))
    for (const y of bajados) {
      const url = gu.ok ? gu.urls[nombre(y.x)] : undefined
      if (url) ensayos.push({ clave: y.x.clave, ensayo: { n: y.x.p.n, url, segundos: y.segundos, referencia: REFERENCIA_DEL_ENSAYO } })
      else sin.push({ clave: y.x.clave, n: y.x.p.n, porque: gu.ok ? 'el almacén no devolvió la dirección del video' : `no se pudo guardar el video (${gu.error})` })
    }
  }
  ensayos.sort((a, b) => a.ensayo.n - b.ensayo.n)
  sin.sort((a, b) => a.n - b.n)
  return { ensayos, sin }
}

/**
 * 21-dic · M16 (C) · CC4 · decisión de Emilio 21-dic (M16): «el dueño ve el gris en la propuesta» · visto de Lenovo 00:12Z: el gris se dibuja ANTES de aprobar,
 * en los planos que lo traen, APAGADO. El paso `ensayo_3d_propuestas` (después de `borrador_video`, antes de `aprobar_propuestas`) dibuja el gris de CADA propuesta
 * con el mismo camino que `pasoDelEnsayo3d` (US$ 0). Lo lee la tarjeta del dueño (`direccion/decisiones-propuestas.ts` → `ensayo.videos`).
 *  · Solo con `limites.video.ensayo_en_la_propuesta === true` (y el paso en la plantilla: `conEnsayoEnLaPropuesta`); apagado, pasa de largo sin llamar a nada.
 *  · Solo en la fase de propuestas: con la propuesta ya aprobada pasa de largo (como `borrador_video`).
 *  · Nunca frena: el plano que no se dibuja va sin gris y con su porqué (ficha de sugerencia). En seco no se llama al servicio.
 */
export const FUNCION_ENSAYO_3D_PROPUESTAS = 'ensayo_3d_propuestas'
export const ARTEFACTO_ENSAYOS_PROPUESTAS = 'ensayos_3d_propuestas'

export interface EnsayosDeLasPropuestas {
  propuestas: Array<{ id: string; ensayos: Array<{ n: number; url: string; segundos: number }>; sin_dibujar: Array<{ n: number; porque: string }> }>
  ancho: number
  alto: number
  /** el paso pasó de largo sin dibujar: por qué */
  omitido?: 'apagado' | 'ya_aprobada' | 'sin_ensayos'
  simulado?: true
}

export const ensayoEnLaPropuestaEncendido = (limites: Record<string, unknown> | null | undefined): boolean =>
  ((limites?.video ?? {}) as { ensayo_en_la_propuesta?: unknown }).ensayo_en_la_propuesta === true

export const PASO_DEL_ENSAYO_3D_PROPUESTAS: Paso = {
  clave: 'ensayo_3d_propuestas',
  tipo: 'codigo',
  quien: 'sala',
  funcion: FUNCION_ENSAYO_3D_PROPUESTAS,
  condicion: { tipo: 'siempre' },
  entrada: ['propuestas_video'],
  salida_artefacto: ARTEFACTO_ENSAYOS_PROPUESTAS,
  tope_usd: 0,
}

/**
 * ENCENDER el gris en la propuesta (gemela en código de la migración): el paso justo ANTES de `aprobar_propuestas` y `limites.video.ensayo_en_la_propuesta = true`.
 * Pide el ensayo 3D ya encendido (sin él la mesa no escribe escenas) y una parada del dueño; dos veces, o con la clave ya escrita, es un error (no se pisa nada).
 * El margen sube lo que el paso puede repetirse (la misma regla que `conEnsayoEncendido`).
 */
export function conEnsayoEnLaPropuesta(pl: Plantilla): Plantilla {
  if (!ensayoEncendido(pl)) throw new Error(`la plantilla ${pl.familia} no tiene el ensayo 3D encendido`)
  const i = pl.pasos.findIndex((p) => p.funcion === 'aprobar_propuestas')
  if (i < 0) throw new Error(`la plantilla ${pl.familia} no tiene la parada del dueño («aprobar_propuestas»)`)
  if (pl.pasos.some((p) => p.funcion === FUNCION_ENSAYO_3D_PROPUESTAS || p.clave === PASO_DEL_ENSAYO_3D_PROPUESTAS.clave)) throw new Error(`la plantilla ${pl.familia} ya tiene el gris en la propuesta`)
  const video = (pl.limites.video ?? {}) as Record<string, unknown>
  if ('ensayo_en_la_propuesta' in video) throw new Error(`la plantilla ${pl.familia} ya tiene limites.video.ensayo_en_la_propuesta`)
  if (typeof pl.limites.margen !== 'number') throw new Error(`la plantilla ${pl.familia}: el margen no es un número`)
  const pasos = [...pl.pasos]
  pasos.splice(i, 0, structuredClone(PASO_DEL_ENSAYO_3D_PROPUESTAS))
  // el margen sube lo que el paso puede repetirse (la parada del dueño, y lo que venga después, vuelven a la mesa: el gris se vuelve a dibujar en cada ronda)
  return { ...pl, pasos, limites: { ...pl.limites, margen: pl.limites.margen + repeticionesDelPaso(pasos, i), video: { ...video, ensayo_en_la_propuesta: true } } as Plantilla['limites'] }
}

export async function pasoDelEnsayo3dDeLasPropuestas(P: Puertos, enc: Encargo, limites: Record<string, unknown> | null | undefined, o: { reloj?: () => number; esperar?: (ms: number) => Promise<void> } = {}): Promise<Salida> {
  const reloj = o.reloj ?? Date.now
  const esperar = o.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const e = enc.estado_del_motor
  const proporcion = datos(e, 'encargo')?.proporcion
  const { ancho, alto } = medidasDelEnsayo(typeof proporcion === 'string' ? proporcion : undefined)
  const salida = (d: EnsayosDeLasPropuestas): Salida => {
    const sin = d.propuestas.flatMap((x) => x.sin_dibujar.map((s) => `${x.id} plano ${s.n} (${s.porque})`))
    const fichas = sin.length ? [fichaNueva(`ensayo-propuestas-sin-dibujar-${e.pasos_ejecutados}`, 'chequeo', 'ensayo_3d_propuestas', 'sugerencia', `${sin.length === 1 ? 'un plano de las propuestas sale' : `${sin.length} planos de las propuestas salen`} sin el gris en la tarjeta: ${sin.join('; ')}`)] : []
    return { res: { costo_usd: 0, artefacto: d as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: 'ensayo_3d_propuestas' }, ...(fichas.length ? { fichas } : {}) } }
  }
  const omitido = (porque: NonNullable<EnsayosDeLasPropuestas['omitido']>) => salida({ propuestas: [], ancho, alto, omitido: porque })
  if (!ensayoEnLaPropuestaEncendido(limites)) return omitido('apagado')
  if (aprobacionDe(e)?.estado === 'aprobada') return omitido('ya_aprobada')
  const props = (propuestasDe(e)?.propuestas ?? []).map((x) => ({ id: x.id, planos: (Array.isArray(x.guion?.planos) ? x.guion.planos : []).filter((p) => p.ensayo) }))
  const conEnsayo = props.filter((x) => x.planos.length)
  if (!conEnsayo.length) return omitido('sin_ensayos')
  const vacias = (porque: string | null): EnsayosDeLasPropuestas => ({ propuestas: conEnsayo.map((x) => ({ id: x.id, ensayos: [], sin_dibujar: porque === null ? [] : x.planos.map((p) => ({ n: p.n, porque })) })), ancho, alto })
  if (enc.dry_run) return salida({ ...vacias(null), simulado: true })
  if (!P.ensayo3d) return salida(vacias('el servicio de render no está conectado en este entorno'))
  const d = await dibujarEnsayos(P.ensayo3d, P, enc, conEnsayo.flatMap((x) => x.planos.map((p) => ({ clave: x.id, p }))), ancho, alto, `ensayo-propuestas-${e.pasos_ejecutados}`, (x) => `ensayo-${x.clave}-plano-${x.p.n}.mp4`, reloj, esperar)
  return salida({
    propuestas: conEnsayo.map((x) => ({
      id: x.id,
      ensayos: d.ensayos.filter((y) => y.clave === x.id).map(({ ensayo }) => ({ n: ensayo.n, url: ensayo.url, segundos: ensayo.segundos })),
      sin_dibujar: d.sin.filter((y) => y.clave === x.id).map(({ n, porque }) => ({ n, porque })),
    })),
    ancho, alto,
  })
}
