/**
 * M11 · «PEDIR CAMBIOS» POR DENTRO · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5. Parte 1: lo puro.
 * Emilio, 21:33Z (`RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO` :14): «se mantiene «Pedir cambios» en palabras (decisión 01-dic); el agente aplica el cambio
 * por dentro con el rearmar a US$ 0 sobre la línea de tiempo guardada (solo se paga interpretar); vista previa del cambio antes de aplicarlo».
 * Lenovo 22:30Z: generado Y grabado (en el grabado, rearmar = volver a cortar y componer con la lista editada) · tope de interpretar US$ 0,45.
 * El contrato con el tablero es el acordado por CC1 y CC4 el 16-dic (`CambioDelMontajista` / `CambioParaElTablero`, `video/montajista.ts`).
 *
 * Aquí: el pedido al editor (`tareaDelCambio`), la lectura de su respuesta (`leerCambio`) y el «qué cambió», calculado EN CÓDIGO al comparar la línea vieja con
 * la nueva (`queCambioDeLaLinea` y `queCambioDeLaLista`; nunca sale del texto del agente). JUZGA EL AGENTE: el camino y la línea nueva. El código verifica lo
 * exacto aparte (`revisarLineaEditada` / `verificarLista`). Puro: sin red, sin base. Genérico. APAGADO por plantilla (`limites.video.cambios_por_dentro`).
 */
import { ARTEFACTO_REARMADO as ARTEFACTO_REARMADO_DEL_MOTOR, estadoInicial, type Estado, type Paso, type Plantilla } from '../tipos'
import { clipLegible, leerListaDeCortes, type CaminoDelCambio, type ListaDeCortes, type MaterialDelClip } from './montajista'
import type { LineaDeLaPieza } from './motor-composicion'

export const cambiosPorDentroEncendidos = (pl: Pick<Plantilla, 'limites'> | undefined): boolean =>
  !!pl && ((pl.limites.video ?? {}) as { cambios_por_dentro?: unknown }).cambios_por_dentro === true

/**
 * 30-dic · S4-14 (9) · Emilio 22-dic: «vista previa 540p para "Pedir cambios"» (ORDEN 30-dic, C · CC2). Con `limites.video.vista_previa_540p` en `true`
 * (y los cambios por dentro encendidos), la versión que sale de un cambio se arma a 540p: es para mirarla antes de aplicarla. APAGADO salvo `true`.
 */
export const RESOLUCION_DE_LA_VISTA_PREVIA = '540p'
export const vistaPreviaA540pEncendida = (pl: Pick<Plantilla, 'limites'> | undefined): boolean =>
  cambiosPorDentroEncendidos(pl) && ((pl!.limites.video ?? {}) as { vista_previa_540p?: unknown }).vista_previa_540p === true
/** la marca que deja `aplicar_cambio` en el artefacto `rearmado` cuando esta versión es una vista previa a 540p */
export const CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA = 'resolucion_de_la_vista_previa'
/**
 * Puro. La resolución con la que se arma ESTA versión: la de la vista previa si el cambio la marcó; si no, la de la pieza (`deLaPieza`).
 * La leen todos los que arman el video (unir, componer, los efectos sobre el terminado y el grabado), así ninguno vuelve a leer la plantilla.
 */
export function resolucionDeLaVersion(e: Estado, deLaPieza: string): string {
  const r = e.artefactos?.[ARTEFACTO_REARMADO_DEL_MOTOR]?.datos as Record<string, unknown> | undefined
  return r?.[CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA] === RESOLUCION_DE_LA_VISTA_PREVIA ? RESOLUCION_DE_LA_VISTA_PREVIA : deLaPieza
}

/** la marca del `rearmado` de la versión FINAL (la que sale al aplicar una vista previa de 540p): su valor es el hitl de esa vista previa */
export const CAMPO_FINAL_DE_LA_VISTA_PREVIA = 'final_de_la_vista_previa'
/** desde qué paso se vuelve a armar la final: en el grabado `cortar_y_componer` (la lista ya está verificada); en el generado `video` */
export const pasoDeLaFinal = (pl: Pick<Plantilla, 'pasos'>): string | null =>
  pl.pasos.some((p) => p.clave === 'cortar_y_componer') ? 'cortar_y_componer' : pl.pasos.some((p) => p.clave === 'video') ? 'video' : null
/**
 * Puro. El estado con el que arranca la versión FINAL de un cambio que se vio a 540p: lo de la vista previa ANTES del paso que arma el video
 * (el pedido del editor, lo aplicado, la lista), sin la marca de 540p y con la de la final; lo de ese paso en adelante se vuelve a producir. US$ 0.
 */
export function estadoParaLaFinal(pl: Pick<Plantilla, 'pasos'>, vista: Estado, deHitl: string): { ok: true; estado: Estado } | { ok: false; error: string } {
  const clave = pasoDeLaFinal(pl)
  const i = clave ? pl.pasos.findIndex((p) => p.clave === clave) : -1
  if (i < 0) return { ok: false, error: 'la familia no tiene paso que arme el video' }
  const re = vista.artefactos?.[ARTEFACTO_REARMADO_DEL_MOTOR]?.datos as Record<string, unknown> | undefined
  if (!re || re[CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA] !== RESOLUCION_DE_LA_VISTA_PREVIA) return { ok: false, error: 'esa versión no se armó a 540p' }
  const noSeHereda = new Set(pl.pasos.slice(i).map((p) => p.salida_artefacto))
  const artefactos: Estado['artefactos'] = {}
  for (const [k, v] of Object.entries(vista.artefactos ?? {})) if (!noSeHereda.has(k)) artefactos[k] = structuredClone(v)
  const pv = artefactos['pedido_video']
  if (pv) { const { envio: _viejo, ...sinEnvio } = pv.datos; artefactos['pedido_video'] = { ...pv, datos: sinEnvio } }
  const { [CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA]: _540, ...sinMarca } = re
  artefactos[ARTEFACTO_REARMADO_DEL_MOTOR] = { ...artefactos[ARTEFACTO_REARMADO_DEL_MOTOR], datos: { ...sinMarca, [CAMPO_FINAL_DE_LA_VISTA_PREVIA]: deHitl } }
  return { ok: true, estado: { ...estadoInicial(), ultimo: i - 1, pasos_ejecutados: i, artefactos } }
}

export const ESQUEMA_CAMBIO = 'cambio_montaje.v1'
/** Lenovo 22:30Z resp. 5: regla de Emilio (tope = 2–3× lo estimado); lo real medido el 16-dic fue 0,19 */
export const TOPE_DE_INTERPRETAR_USD = 0.45
export const CAMINOS_DEL_CAMBIO: readonly CaminoDelCambio[] = ['montaje', 'encargo', 'mesa']

/** la línea que el editor devuelve para el generado: solo lo que se puede tocar sin pagar (orden y corte de los clips ya pagados, textos y cierre) */
export interface LineaPropuesta {
  clips: Array<{ n: number; cortar_a_s: number }>
  textos: Array<{ desde: number; hasta: number; texto: string }>
  cierre: { titular: string; desde: number } | null
}

export type CambioLeido =
  | { ok: true; camino: 'montaje'; que_hace: string[]; linea?: LineaPropuesta; lista?: ListaDeCortes }
  | { ok: true; camino: 'encargo'; que_hace: string[]; encargo: { que: string; para_que: string } }
  | { ok: true; camino: 'mesa'; que_hace: string[]; motivo: string }
  | { ok: false; error: string }

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const objetos = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)) : [])
const r2 = (x: number) => Math.round(x * 100) / 100
const seg = (x: number) => String(r2(x)).replace('.', ',')

function leerLinea(v: unknown): LineaPropuesta | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const clips = objetos(o.clips).map((c) => ({ n: num(c.n), cortar_a_s: num(c.cortar_a_s) })).filter((c): c is { n: number; cortar_a_s: number } => c.n !== null && c.cortar_a_s !== null)
  const textos = objetos(o.textos).map((t) => ({ desde: num(t.desde), hasta: num(t.hasta), texto: txt(t.texto) })).filter((t): t is { desde: number; hasta: number; texto: string } => t.desde !== null && t.hasta !== null && !!t.texto)
  const c = o.cierre && typeof o.cierre === 'object' ? (o.cierre as Record<string, unknown>) : null
  const cierre = c && txt(c.titular) && num(c.desde) !== null ? { titular: txt(c.titular), desde: num(c.desde)! } : null
  return { clips, textos, cierre }
}

/**
 * lo que el editor devolvió (ya pasó el esquema) → el cambio. Nada se inventa: cada camino exige lo suyo, o es un error visible (`falla` en el tablero).
 * `tipo` dice qué línea corresponde: `generado` → `linea` · `grabado` → `lista`.
 */
export function leerCambio(v: Record<string, unknown>, tipo: 'generado' | 'grabado'): CambioLeido {
  const camino = CAMINOS_DEL_CAMBIO.find((c) => c === v.camino)
  if (!camino) return { ok: false, error: 'el editor no dijo cómo atender el cambio (montaje, encargo o mesa)' }
  const que_hace = (Array.isArray(v.que_hace) ? v.que_hace : []).map(txt).filter(Boolean)
  if (!que_hace.length) return { ok: false, error: 'el editor no dijo qué hace' }
  if (camino === 'encargo') {
    const e = v.encargo && typeof v.encargo === 'object' ? (v.encargo as Record<string, unknown>) : {}
    if (!txt(e.que) || !txt(e.para_que)) return { ok: false, error: 'el editor propone un encargo sin decir qué hay que hacer y para qué' }
    return { ok: true, camino, que_hace, encargo: { que: txt(e.que), para_que: txt(e.para_que) } }
  }
  if (camino === 'mesa') {
    if (!txt(v.motivo)) return { ok: false, error: 'el editor pide una mesa sin decir por qué' }
    return { ok: true, camino, que_hace, motivo: txt(v.motivo) }
  }
  if (tipo === 'generado') {
    const linea = leerLinea(v.linea)
    if (!linea) return { ok: false, error: 'el editor dice que lo hace en el montaje pero no devolvió la línea nueva' }
    return { ok: true, camino, que_hace, linea }
  }
  if (!v.lista || typeof v.lista !== 'object') return { ok: false, error: 'el editor dice que lo hace en el montaje pero no devolvió la lista de cortes nueva' }
  return { ok: true, camino, que_hace, lista: leerListaDeCortes(v.lista as Record<string, unknown>) }
}

/** la línea propuesta con las direcciones de los clips pagados (para `revisarLineaEditada`: la dirección la pone el código, nunca el agente) */
export function lineaParaRevisar(original: LineaDeLaPieza, p: LineaPropuesta): Record<string, unknown> {
  const url = new Map(original.clips.map((c) => [c.n, c.url]))
  return { clips: p.clips.map((c) => ({ n: c.n, url: url.get(c.n) ?? null, cortar_a_s: c.cortar_a_s })), textos: p.textos, cierre: p.cierre }
}

const duracionLinea = (l: Pick<LineaDeLaPieza, 'clips'>) => r2(l.clips.reduce((s, c) => s + c.cortar_a_s, 0))

/** «qué cambió» del generado, comparando la línea compuesta con la nueva. Solo hechos: orden, cortes, quitados, textos, cierre y duración */
export function queCambioDeLaLinea(vieja: Pick<LineaDeLaPieza, 'clips' | 'textos' | 'cierre'>, nueva: Pick<LineaDeLaPieza, 'clips' | 'textos' | 'cierre'>): string[] {
  const sale: string[] = []
  const nuevos = new Map(nueva.clips.map((c) => [c.n, c]))
  for (const c of vieja.clips) if (!nuevos.has(c.n)) sale.push(`se quitó el plano ${c.n} (${seg(c.cortar_a_s)} s)`)
  const quedan = vieja.clips.filter((c) => nuevos.has(c.n)).map((c) => c.n)
  const ordenNuevo = nueva.clips.map((c) => c.n)
  if (quedan.join(',') !== ordenNuevo.join(',')) sale.push(`cambió el orden de los planos: ${ordenNuevo.join(', ')}`)
  for (const c of nueva.clips) {
    const antes = vieja.clips.find((x) => x.n === c.n)
    if (antes && r2(antes.cortar_a_s) !== r2(c.cortar_a_s)) sale.push(`plano ${c.n}: de ${seg(antes.cortar_a_s)} s a ${seg(c.cortar_a_s)} s`)
  }
  const textosViejos = new Set(vieja.textos.map((t) => t.texto))
  const textosNuevos = new Set(nueva.textos.map((t) => t.texto))
  for (const t of nueva.textos) if (!textosViejos.has(t.texto)) sale.push(`texto nuevo: «${t.texto}» (${seg(t.desde)}–${seg(t.hasta)} s)`)
  for (const t of vieja.textos) if (!textosNuevos.has(t.texto)) sale.push(`se quitó el texto «${t.texto}»`)
  const tv = vieja.cierre?.titular ?? null
  const tn = nueva.cierre?.titular ?? null
  if (tv !== tn) sale.push(tn === null ? 'se quitó el cierre' : tv === null ? `cierre nuevo: «${tn}»` : `cierre: de «${tv}» a «${tn}»`)
  const dv = duracionLinea(vieja)
  const dn = duracionLinea(nueva)
  if (dv !== dn) sale.push(`duración: de ${seg(dv)} s a ${seg(dn)} s`)
  return sale
}

const llaveDelTramo = (c: { video_id: string; desde: number; hasta: number }) => `${c.video_id}@${r2(c.desde)}-${r2(c.hasta)}`
const duracionLista = (l: Pick<ListaDeCortes, 'linea'>) => r2(l.linea.reduce((s, c) => s + Math.max(0, c.hasta - c.desde), 0))

/** «qué cambió» del grabado, comparando la lista de cortes con la nueva: tramos quitados y nuevos, orden, gancho, cierre y duración */
export function queCambioDeLaLista(vieja: Pick<ListaDeCortes, 'linea' | 'gancho' | 'cierre'>, nueva: Pick<ListaDeCortes, 'linea' | 'gancho' | 'cierre'>): string[] {
  const sale: string[] = []
  const kv = vieja.linea.map(llaveDelTramo)
  const kn = nueva.linea.map(llaveDelTramo)
  for (const [i, c] of vieja.linea.entries()) if (!kn.includes(kv[i])) sale.push(`se quitó el tramo ${c.orden} (${c.video_id}, ${seg(c.desde)}–${seg(c.hasta)} s)${c.dice ? `: «${c.dice}»` : ''}`)
  for (const [i, c] of nueva.linea.entries()) if (!kv.includes(kn[i])) sale.push(`tramo nuevo ${c.orden} (${c.video_id}, ${seg(c.desde)}–${seg(c.hasta)} s)${c.dice ? `: «${c.dice}»` : ''}`)
  const comunesViejos = kv.filter((k) => kn.includes(k))
  const comunesNuevos = kn.filter((k) => kv.includes(k))
  if (comunesViejos.join('|') !== comunesNuevos.join('|')) sale.push('cambió el orden de los tramos que se quedan')
  const gv = vieja.gancho?.texto ?? null
  const gn = nueva.gancho?.texto ?? null
  if (gv !== gn) sale.push(gn === null ? 'se quitó el gancho' : gv === null ? `gancho nuevo: «${gn}»` : `gancho: de «${gv}» a «${gn}»`)
  const cv = vieja.cierre?.texto ?? null
  const cn = nueva.cierre?.texto ?? null
  if (cv !== cn) sale.push(cn === null ? 'se quitó el cierre' : cv === null ? `cierre nuevo: «${cn}»` : `cierre: de «${cv}» a «${cn}»`)
  const dv = duracionLista(vieja)
  const dn = duracionLista(nueva)
  if (dv !== dn) sale.push(`duración: de ${seg(dv)} s a ${seg(dn)} s`)
  return sale
}

const lineaLegible = (l: LineaDeLaPieza): string => [
  `- Clips ya pagados, en su orden (plano · segundos): ${l.clips.map((c) => `${c.n} · ${seg(c.cortar_a_s)} s`).join(' → ')} (total ${seg(duracionLinea(l))} s)`,
  l.textos.length ? `- Textos: ${l.textos.map((t) => `«${t.texto}» ${seg(t.desde)}–${seg(t.hasta)} s`).join(' · ')}` : '- Textos: ninguno',
  l.cierre ? `- Cierre: «${l.cierre.titular}» desde ${seg(l.cierre.desde)} s` : '- Cierre: ninguno',
].join('\n')

/**
 * el pedido al editor: el comentario de Emilio TAL CUAL, la línea vigente y (grabado) el material. Los caminos, sus límites y el formato.
 * Las reglas del oficio viven en su identidad (`video-editor.md`, «Cómo atiendes «Pedir cambios»»); aquí solo va lo de esta pieza.
 */
export function tareaDelCambio(o: {
  pedido: string; red: string; formato: string; contrato: string
  linea?: LineaDeLaPieza; lista?: ListaDeCortes; material?: MaterialDelClip[]; devolucion?: string; errorDeFormato?: string
  /** 23-dic · conexión (c)+(f) · M12 dentro del cambio (grabado, con `reglas_del_editor`): las marcas de cada clip y la sección «segmento por segmento» */
  reglas?: { marcas: (m: MaterialDelClip) => string; seccion: string }
}): string {
  const grabado = !!o.lista
  return [
    `## Lo que pidió el dueño (tal cual)\n«${o.pedido.trim()}»`,
    `## La pieza de hoy\nUn ${o.formato} para ${o.red}.`,
    grabado
      ? `## La lista de cortes vigente\n${JSON.stringify(o.lista)}`
      : `## La línea de tiempo vigente\n${o.linea ? lineaLegible(o.linea) : '(no hay línea guardada)'}`,
    ...(grabado && o.material?.length ? [`## El material grabado (${o.material.length} clips)\n${o.material.map((m) => clipLegible(m, o.reglas?.marcas)).join('\n\n')}`] : []),
    [
      '## Tu trabajo',
      'Decide cómo atender el pedido y responde con UNO de estos caminos:',
      grabado
        ? '- `montaje`: lo resuelves con el material que ya existe. Devuelve la lista de cortes NUEVA y entera en `lista` (mismo formato que la vigente). Cuesta US$ 0: no se genera nada.'
        : '- `montaje`: lo resuelves con los clips ya pagados (reordenar, acortar o quitar; nunca alargar ni agregar uno nuevo) y con los textos y el cierre. Devuelve la línea NUEVA y entera en `linea`. Cuesta US$ 0.',
      '- `encargo`: hace falta algo que no existe (una toma, un plano). Di qué y para qué en `encargo`; se cotiza y el dueño decide antes de gastar.',
      '- `mesa`: el pedido cambia la idea de la pieza. Di por qué en `motivo`; se cotiza y el dueño decide antes de gastar.',
      'En `que_hace`, una línea por cosa que haces o propones. No pongas costos: los pone el sistema.',
    ].join('\n'),
    ...(grabado && o.reglas ? [o.reglas.seccion] : []),
    ...(o.devolucion ? [o.devolucion] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
}

// ───────────────────────── parte 2 · los pasos y la siembra (camino MONTAJE; encargo/mesa esperan la respuesta de Lenovo, pregunta 2)
export const PASO_INTERPRETAR_CAMBIO = 'interpretar_cambio'
export const PASO_APLICAR_CAMBIO = 'aplicar_cambio'
/** lo que siembra «Pedir cambios»: el pedido de Emilio, de qué versión sale y lo vigente (la línea compuesta o la lista de cortes) */
export const ARTEFACTO_CAMBIO_PEDIDO = 'cambio_pedido'
/** lo que respondió el editor (leído) y lo que hizo el código con eso */
export const ARTEFACTO_CAMBIO = 'cambio'
export const AGENTE_DEL_CAMBIO = 'video-editor'

export interface CambioPedido {
  hay: true
  pedido: string
  desde_encargo: string
  /** la pieza de la bandeja de la que sale (la que sigue pendiente mientras el cambio es vista previa) */
  desde_hitl?: string
  tipo: 'generado' | 'grabado'
  linea_vigente?: LineaDeLaPieza
  lista_vigente?: ListaDeCortes
}

const hayCambio = { tipo: 'si_artefacto', artefacto: ARTEFACTO_CAMBIO_PEDIDO, campo: 'hay', igual: true } as const
const sinAplicar = { tipo: 'si_artefacto', artefacto: ARTEFACTO_CAMBIO, campo: 'aplicado', igual: false } as const

/** los 2 pasos. En un encargo de siempre no corren (no hay `cambio_pedido`) */
export function pasosDelCambio(): Paso[] {
  return [
    { clave: PASO_INTERPRETAR_CAMBIO, tipo: 'agente', quien: AGENTE_DEL_CAMBIO, condicion: hayCambio, entrada: [ARTEFACTO_CAMBIO_PEDIDO], salida_artefacto: ARTEFACTO_CAMBIO, salida: { esquema: ESQUEMA_CAMBIO, reintento_formato: 1 }, tope_usd: TOPE_DE_INTERPRETAR_USD } as Paso,
    // lo exacto: lo que no pasa vuelve UNA vez al editor con los errores (después, falla visible)
    { clave: PASO_APLICAR_CAMBIO, tipo: 'codigo', quien: 'sala', funcion: PASO_APLICAR_CAMBIO, condicion: hayCambio, entrada: [ARTEFACTO_CAMBIO, ARTEFACTO_CAMBIO_PEDIDO], salida_artefacto: ARTEFACTO_CAMBIO, tope_usd: 0, vuelve_a: { paso: PASO_INTERPRETAR_CAMBIO, max: 1, si: sinAplicar } } as Paso,
  ]
}

/** dónde entran: en el grabado, antes de `verificar_cortes`; en el generado, antes de `video` (lo que vuelve a componer con lo pagado) */
export const pasoAntesDelCual = (pl: Pick<Plantilla, 'pasos'>): string | null =>
  pl.pasos.some((p) => p.clave === 'verificar_cortes') ? 'verificar_cortes' : pl.pasos.some((p) => p.clave === 'video') ? 'video' : null

/** ENCENDER (lo usa la migración, decisión de Emilio): los 2 pasos en su sitio y la llave. Margen +4 (los 2 y su vuelta), tope del encargo + interpretar y su vuelta */
export function conCambiosPorDentro(pl: Plantilla): Plantilla {
  if (cambiosPorDentroEncendidos(pl) || pl.pasos.some((p) => p.clave === PASO_INTERPRETAR_CAMBIO)) throw new Error(`la plantilla ${pl.familia} ya tiene los cambios por dentro`)
  const antes = pasoAntesDelCual(pl)
  if (!antes) throw new Error(`la plantilla ${pl.familia} no tiene video que rearmar`)
  const l = structuredClone(pl.limites) as Record<string, unknown>
  return {
    ...structuredClone(pl),
    pasos: pl.pasos.flatMap((p) => (p.clave === antes ? [...pasosDelCambio(), structuredClone(p)] : [structuredClone(p)])),
    limites: {
      ...l,
      video: { ...(l.video as Record<string, unknown>), cambios_por_dentro: true },
      margen: Number(l.margen ?? 0) + 4,
      tope_encargo_usd: +(Number(l.tope_encargo_usd ?? 0) + 2 * TOPE_DE_INTERPRETAR_USD).toFixed(4),
    } as unknown as Plantilla['limites'],
  }
}

/** la línea que guardó la composición (como `lineaGuardada` de rearmar.ts; copiada para no importar el orquestador) */
const lineaCompuesta = (e: Estado): LineaDeLaPieza | null => {
  const c = e.artefactos?.video?.datos?.compuesto as { compuesto?: boolean; linea?: LineaDeLaPieza } | undefined
  return c && c.compuesto === true && c.linea ? c.linea : null
}

/**
 * Puro. El estado con el que arranca la versión del cambio: hereda lo de ANTES de los pasos del cambio (lo de después se vuelve a producir), siembra el pedido con
 * lo vigente y arranca en `interpretar_cambio`. Sin línea guardada (generado) o sin lista (grabado) no hay cómo hacerlo por dentro: error con su razón.
 */
export function estadoParaElCambio(pl: Pick<Plantilla, 'pasos'>, anterior: Estado, o: { pedido: string; desde_encargo: string; desde_hitl?: string }): { ok: true; estado: Estado } | { ok: false; error: string } {
  const i = pl.pasos.findIndex((p) => p.clave === PASO_INTERPRETAR_CAMBIO)
  if (i < 0) return { ok: false, error: 'la familia no tiene los pasos del cambio por dentro' }
  const grabado = pl.pasos.some((p) => p.clave === 'verificar_cortes')
  const sembrado: CambioPedido = { hay: true, pedido: o.pedido.trim(), desde_encargo: o.desde_encargo, ...(o.desde_hitl ? { desde_hitl: o.desde_hitl } : {}), tipo: grabado ? 'grabado' : 'generado' }
  if (grabado) {
    const l = anterior.artefactos?.lista_de_cortes?.datos as Record<string, unknown> | undefined
    if (!l || !Array.isArray(l.linea) || !l.linea.length) return { ok: false, error: 'la pieza no guardó su lista de cortes' }
    sembrado.lista_vigente = leerListaDeCortes(l)
  } else {
    const linea = lineaCompuesta(anterior)
    if (!linea) return { ok: false, error: 'la pieza no guardó su línea de tiempo' }
    sembrado.linea_vigente = linea
  }
  const noSeHereda = new Set(pl.pasos.filter((_p, k) => k >= i).map((p) => p.salida_artefacto))
  const artefactos: Estado['artefactos'] = {}
  // la marca de rearmado de una versión anterior NO viaja: con ella el motor saltaría al editor (los pasos de agente) · el cambio anterior tampoco
  noSeHereda.add(ARTEFACTO_REARMADO_DEL_MOTOR).add(ARTEFACTO_CAMBIO).add(ARTEFACTO_CAMBIO_PEDIDO)
  for (const [k, v] of Object.entries(anterior.artefactos ?? {})) if (!noSeHereda.has(k)) artefactos[k] = structuredClone(v)
  // el envío viejo (con su composición) no viaja: el paso `video` registra el del rearmado (como rearmar.ts)
  const pv = artefactos['pedido_video']
  if (pv) {
    const { envio: _viejo, ...sinEnvio } = pv.datos
    void _viejo
    artefactos['pedido_video'] = { ...pv, datos: sinEnvio }
  }
  artefactos[ARTEFACTO_CAMBIO_PEDIDO] = { version: 1, version_consumida: 0, datos: sembrado as unknown as Record<string, unknown> }
  return { ok: true, estado: { ...estadoInicial(), ultimo: i - 1, pasos_ejecutados: i, artefactos } }
}

export type CambioAplicado =
  | { aplicado: true; camino: 'montaje'; que_hace: string[]; que_cambio: string[]; rearmado: Record<string, unknown>; lista?: ListaDeCortes; avisos: string[] }
  | { aplicado: false; errores: string[]; camino?: CaminoDelCambio }

/**
 * Puro. Lo exacto de la respuesta: en montaje, la línea nueva pasa `revisarLineaEditada` (generado) o `verificarLista` (grabado). Pasa → el artefacto `rearmado`
 * (con él el motor salta agentes y jefatura y vuelve a componer con lo pagado, US$ 0) y «qué cambió» en código. No pasa → los errores (vuelven UNA vez al editor).
 * `revisar` y `verificar` entran por parámetro: así este módulo no depende de quien compone.
 */
export function aplicarElCambio(c: CambioLeido, s: CambioPedido, h: {
  revisar: (original: LineaDeLaPieza, editada: unknown) => { ok: true; linea: LineaDeLaPieza; avisos: string[] } | { ok: false; errores: string[] }
  verificar: (l: ListaDeCortes) => { errores: string[]; avisos: string[] }
}): CambioAplicado {
  if (!c.ok) return { aplicado: false, errores: [c.error] }
  if (c.camino !== 'montaje') return { aplicado: false, camino: c.camino, errores: [`el editor propone ${c.camino === 'encargo' ? 'un encargo' : 'una mesa'}: hace falta cotizar antes de gastar`] }
  if (s.tipo === 'generado') {
    if (!s.linea_vigente || !c.linea) return { aplicado: false, errores: ['falta la línea vigente o la nueva'] }
    const r = h.revisar(s.linea_vigente, lineaParaRevisar(s.linea_vigente, c.linea))
    if (!r.ok) return { aplicado: false, errores: r.errores }
    return { aplicado: true, camino: 'montaje', que_hace: c.que_hace, que_cambio: queCambioDeLaLinea(s.linea_vigente, r.linea), rearmado: { linea: r.linea, desde_encargo: s.desde_encargo, cambio: true }, avisos: r.avisos }
  }
  if (!s.lista_vigente || !c.lista) return { aplicado: false, errores: ['falta la lista vigente o la nueva'] }
  const v = h.verificar(c.lista)
  if (v.errores.length) return { aplicado: false, errores: v.errores }
  return { aplicado: true, camino: 'montaje', que_hace: c.que_hace, que_cambio: queCambioDeLaLista(s.lista_vigente, c.lista), rearmado: { desde_encargo: s.desde_encargo, cambio: true }, lista: c.lista, avisos: v.avisos }
}

// ───────────────────────── parte 3 · vista previa y cotizado (Lenovo 22-dic 01:15Z: (1) ✅ la pieza de hoy sigue pendiente; (2) ✅ estado `cotizado`)
/** lo que lleva la pieza nueva en la bandeja: es una VISTA PREVIA de la pieza `de_hitl` (que sigue pendiente) hasta que el dueño la aplique o la descarte */
export interface VistaPreviaDelCambio { de_hitl: string; de_encargo: string; pedido: string; que_hace: string[]; que_cambio: string[]; /** 30-dic · S4-14 (9) · solo si se armó a 540p */ resolucion?: '540p' }

/** puro: la marca de vista previa, solo si el cambio se aplicó por dentro y sabe de qué pieza de la bandeja sale */
export function vistaPreviaDelCambio(e: Estado): VistaPreviaDelCambio | null {
  const s = e.artefactos?.[ARTEFACTO_CAMBIO_PEDIDO]?.datos as unknown as CambioPedido | undefined
  const c = e.artefactos?.[ARTEFACTO_CAMBIO]?.datos as { aplicado?: unknown; que_hace?: unknown; que_cambio?: unknown } | undefined
  if (!s?.hay || !s.desde_hitl || c?.aplicado !== true) return null
  // 30-dic · S4-14 (9) · la versión FINAL (la de la resolución de la pieza, tras aplicar la de 540p) llega como pieza de siempre: retira a las anteriores
  if ((e.artefactos?.[ARTEFACTO_REARMADO_DEL_MOTOR]?.datos as Record<string, unknown> | undefined)?.[CAMPO_FINAL_DE_LA_VISTA_PREVIA]) return null
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  return { de_hitl: s.desde_hitl, de_encargo: s.desde_encargo, pedido: s.pedido, que_hace: lista(c.que_hace), que_cambio: lista(c.que_cambio), ...(resolucionDeLaVersion(e, '') === RESOLUCION_DE_LA_VISTA_PREVIA ? { resolucion: RESOLUCION_DE_LA_VISTA_PREVIA } : {}) }
}
export const PREFIJO_DE_LA_VISTA_PREVIA = '👁️ VISTA PREVIA DEL CAMBIO · '

/** lo que queda en un encargo `cotizado`: el editor propone un encargo o una mesa; nada se gasta hasta el «Dale» del dueño. El tope es el de la familia (no es un estimado) */
export interface CambioCotizado { camino: 'encargo' | 'mesa'; que_hace: string[]; encargo?: { que: string; para_que: string }; motivo?: string; tope_usd: number; pedido: string; desde_hitl: string | null }
/**
 * 23-dic · conexión (e) · lo que le llega al dueño en el hilo de la pieza cuando su cambio queda cotizado: qué propone el editor, el tope y que nada se gasta sin él.
 * Puro. Sin cotización legible, null (no se avisa nada inventado).
 */
export function avisoDeLaCotizacion(c: unknown): string | null {
  if (!c || typeof c !== 'object') return null
  const k = c as Partial<CambioCotizado>
  if (k.camino !== 'encargo' && k.camino !== 'mesa') return null
  const txt = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
  const que = k.camino === 'encargo'
    ? `grabar o generar algo que no existe: ${txt(k.encargo?.que) || '(sin detalle)'}${txt(k.encargo?.para_que) ? ` (para ${txt(k.encargo?.para_que)})` : ''}`
    : `volver a la mesa creativa: ${txt(k.motivo) || '(sin motivo)'}`
  const hace = (Array.isArray(k.que_hace) ? k.que_hace : []).map(txt).filter(Boolean)
  const tope = Number(k.tope_usd)
  return [
    `💬 Tu cambio «${txt(k.pedido)}» no se puede hacer con lo que ya está pagado. El editor propone ${que}.`,
    ...(hace.length ? [`Lo que haría: ${hace.join(' · ')}.`] : []),
    `Tope de gasto: US$ ${Number.isFinite(tope) ? tope.toFixed(2) : '?'}. La pieza de hoy sigue pendiente en la bandeja y no se gasta nada hasta que lo decidas.`,
    // 1-ene · fila 28 · cómo se contesta (`POST /api/oficina/cambios/cotizacion`)
    'Con «Dale», la mesa lo rehace con tu pedido; con «No», la pieza queda como está.',
  ].join('\n')
}

export function cotizacionDelCambio(c: CambioLeido, s: CambioPedido, tope_usd: number): CambioCotizado | null {
  if (!c.ok || c.camino === 'montaje') return null
  return { camino: c.camino, que_hace: c.que_hace, ...(c.camino === 'encargo' ? { encargo: c.encargo } : { motivo: c.motivo }), tope_usd, pedido: s.pedido, desde_hitl: s.desde_hitl ?? null }
}
