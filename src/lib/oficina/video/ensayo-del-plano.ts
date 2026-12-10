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
import { aprobacionDe, ARTEFACTO_APROBACION } from './aprobacion'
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
  const claves = pasos.map((p) => p.clave)
  const repeticiones = pasos.reduce((s, p, k) => {
    const destino = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1
    return s + (k > i && destino >= 0 && destino <= i ? Number(p.vuelve_a?.max) || 0 : 0)
  }, 0)
  return { ...pl, pasos, limites: { ...pl.limites, margen: pl.limites.margen + repeticiones, video: { ...video, ensayo_3d: true } } as Plantilla['limites'] }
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
  const S = P.ensayo3d
  const hasta = reloj() + PRESUPUESTO_DEL_ENSAYO_MS
  const sin: Array<{ n: number; porque: string }> = []
  // 1 · se piden todos de una vez (el servicio los dibuja en fila)
  const pedidos: Array<{ p: Plano; id: string; segundos: number }> = []
  for (const p of planos) {
    const segundos = p.hasta - p.desde
    if (!(segundos > 0)) { sin.push({ n: p.n, porque: 'el plano no dura nada' }); continue }
    let html: string, librerias: Array<'three' | 'gsap'>
    try { ({ html, librerias } = composicionDelEnsayo(p.ensayo!, segundos, ancho, alto)) } catch (x) { sin.push({ n: p.n, porque: `no se pudo armar la escena (${x instanceof Error ? x.message : String(x)})` }); continue }
    const r = await S.rendir({ html, ancho, alto, segundos, librerias })
    if (r.ok) pedidos.push({ p, id: r.id, segundos })
    else sin.push({ n: p.n, porque: `el servicio de render no aceptó el pedido (${r.error})` })
  }
  // 2 · se recogen dentro del presupuesto; lo que no llega a tiempo sale sin ensayo
  const listos: Array<{ p: Plano; id: string; segundos: number }> = []
  let pendientes = pedidos
  for (;;) {
    const siguen: typeof pendientes = []
    for (const x of pendientes) {
      const st = await S.render(x.id)
      if (!st.ok) { if (st.reintentar) siguen.push(x); else sin.push({ n: x.p.n, porque: `el servicio de render no contestó (${st.error})` }); continue }
      if (st.estado === 'listo') listos.push(x)
      else if (st.estado === 'fallido') sin.push({ n: x.p.n, porque: `el dibujo falló (${st.error ?? 'sin detalle'})` })
      else siguen.push(x)
    }
    pendientes = siguen
    if (!pendientes.length) break
    if (reloj() + SONDEO_DEL_ENSAYO_MS > hasta) { for (const x of pendientes) sin.push({ n: x.p.n, porque: 'no terminó de dibujarse a tiempo' }); break }
    await esperar(SONDEO_DEL_ENSAYO_MS)
  }
  // 3 · se bajan y se guardan en el almacén de la oficina
  const bajados: Array<{ p: Plano; segundos: number; mp4: Buffer }> = []
  for (const x of listos) {
    const b = await S.bajar(x.id)
    if (b.ok) bajados.push({ p: x.p, segundos: x.segundos, mp4: b.mp4 })
    else sin.push({ n: x.p.n, porque: `no se pudo bajar el video (${b.error})` })
  }
  const nombre = (n: number) => `ensayo-plano-${n}.mp4`
  const ensayos: EnsayoDibujado[] = []
  if (bajados.length) {
    const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/ensayo-${e.pasos_ejecutados}`, bajados.map((x) => ({ nombre: nombre(x.p.n), bytes: x.mp4, tipo: 'video/mp4' })))
    for (const x of bajados) {
      const url = gu.ok ? gu.urls[nombre(x.p.n)] : undefined
      if (url) ensayos.push({ n: x.p.n, url, segundos: x.segundos, referencia: REFERENCIA_DEL_ENSAYO })
      else sin.push({ n: x.p.n, porque: gu.ok ? 'el almacén no devolvió la dirección del video' : `no se pudo guardar el video (${gu.error})` })
    }
  }
  ensayos.sort((a, b) => a.n - b.n)
  sin.sort((a, b) => a.n - b.n)
  return fin({ ensayos, sin_dibujar: sin, ancho, alto })
}
