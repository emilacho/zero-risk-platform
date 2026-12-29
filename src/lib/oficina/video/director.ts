/**
 * M14 · EL DIRECTOR QUE REVISA ESCENA POR ESCENA · GO Lenovo (Emilio aprobó 29-nov 16:45Z; sale de los reels 18 y 20) · CC1.
 * Antes de unir, un agente con rol de director mira CADA clip suelto (sus cuadros de inicio, medio y final) contra su plano del guion y su lámina
 * aprobada (la imagen clave), en el orden del guion, y responde por plano «aprobado» o «rehacer» con el motivo.
 * JUZGA EL AGENTE, NO EL CÓDIGO: aquí no hay listas, reglas por rubro ni frases fijas. El código arma el pedido, lee el dictamen y decide QUÉ planos
 * se rehacen (solo los marcados, con motivo, y solo en la primera vuelta). Puro: sin red, sin base, sin ffmpeg. Genérico: cualquier cliente, cualquier rubro.
 */
import { MAX_IMAGENES } from '../../imagenes-del-pedido'
import type { Paso, Plantilla } from '../tipos'
import type { Plano } from './guion'
import { elegirImagenes, instantesPorPlano, type CuadroDelVideo, type ParteDelPlano } from './mirada'
import { TOPE_DEL_TEXTO_DEL_CLIP, type PedidoDePlano } from './planos'
import { efectoPorNombre, frenosDeLosEfectos, type EfectoDelPlano } from './efectos'
import { fichaLegiblePorId, fichasCitadas } from '../biblioteca-del-estudio'
import type { MedidasDelVideo } from './medidas'

export const ESQUEMA_DIRECTOR = 'director_planos.v1'
/** el paso de la plantilla que dirige (una sola clave: la conocen el orquestador y la plantilla) */
export const PASO_DIRIGIR_PLANOS = 'dirigir_planos'

// ───────────────────────── 30-nov · OK de Emilio (Lenovo 21:20Z) al orden del plan de las 15:18Z: generar → cuadros por clip → director → rehacer lo marcado (1 vez) → unir → la mirada
/** el paso que saca los cuadros de cada clip suelto (y el artefacto que deja) */
export const PASO_CUADROS_DE_LOS_CLIPS = 'cuadros_de_los_clips'
/** el artefacto del dictamen */
export const ARTEFACTO_DEL_DIRECTOR = 'director_planos'
/** el paso que rehace lo marcado y une: es un paso `video` (la misma máquina del brazo: lo pagado se reusa por su huella; solo lo marcado se vuelve a pedir) */
export const PASO_UNIR_DIRIGIDO = 'unir_dirigido'
/** quién dirige (DATO: se cambia aquí y en la migración). El director de la mesa: es quien sabe qué quería contar cada plano */
export const AGENTE_DEL_DIRECTOR = 'creative-director-mesa'

/** se enciende por dato (`limites.video.director: true`); apagado => el paso `video` une como hoy y los 3 pasos del director se saltan */
export const directorEncendido = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { director?: unknown }).director === true

const porUnir = { tipo: 'si_artefacto', artefacto: 'video', campo: 'por_unir', igual: true } as const
/**
 * los 3 pasos del director, que van justo después de `video`. Con tope 0: así, APAGADO, la cuenta del motor (lo requerido al abrir, lo que cuesta volver) es
 * la misma de hoy. Encenderlo es otra decisión de Emilio, con su costo: esa migración pone la llave y los topes del director y del rehacer.
 */
export function pasosDelDirector(): Paso[] {
  return [
    { clave: PASO_CUADROS_DE_LOS_CLIPS, tipo: 'codigo', quien: 'sala', funcion: PASO_CUADROS_DE_LOS_CLIPS, condicion: porUnir, entrada: ['video', 'guion'], salida_artefacto: PASO_CUADROS_DE_LOS_CLIPS, tope_usd: 0 },
    { clave: PASO_DIRIGIR_PLANOS, tipo: 'agente', quien: AGENTE_DEL_DIRECTOR, condicion: { tipo: 'si_artefacto', artefacto: PASO_CUADROS_DE_LOS_CLIPS, campo: 'hay_cuadros', igual: true }, entrada: [PASO_CUADROS_DE_LOS_CLIPS, 'guion'], salida_artefacto: ARTEFACTO_DEL_DIRECTOR, tope_usd: 0, salida: { esquema: ESQUEMA_DIRECTOR, reintento_formato: 1 } },
    { clave: PASO_UNIR_DIRIGIDO, tipo: 'codigo', quien: 'sala', funcion: 'video', condicion: porUnir, entrada: ['pedido_video', ARTEFACTO_DEL_DIRECTOR], salida_artefacto: 'video', tope_usd: 0 },
  ]
}

/**
 * la plantilla con los pasos del director justo después de `video` (sin `video`, o si ya los tiene, igual). El margen baja en 3: el freno del motor por pasos
 * (pasos de la plantilla + margen) queda IGUAL que hoy. Encender sube el margen con lo que gaste el director (es la otra migración).
 */
export function conDirector(pl: Plantilla): Plantilla {
  if (!pl.pasos.some((p) => p.clave === 'video') || pl.pasos.some((p) => p.clave === PASO_DIRIGIR_PLANOS)) return pl
  const nuevos = pasosDelDirector()
  return { ...pl, pasos: pl.pasos.flatMap((p) => (p.clave === 'video' ? [p, ...nuevos] : [p])), limites: { ...pl.limites, margen: pl.limites.margen - nuevos.length } }
}

// ───────────────────────── 01-dic · OK de Emilio (Lenovo 07:19Z): PRENDER EL DIRECTOR · la otra migración (202612010800)
/**
 * el tope del turno del director: UNA llamada con hasta `MAX_IMAGENES` (20) imágenes. OJO: este tope también CORTA la corrida (`max_budget_usd` = tope del paso,
 * orquestador.ts) y el director corre en Opus 5.5 (registro de agentes, 01-dic) con razonamiento al máximo: 20 imágenes + el pedido (~40 mil fichas de entrada × 4/M)
 * + el razonamiento y el dictamen (hasta ~40 mil de salida × 20/M) ≈ 1 en el peor caso. Los turnos reales de este agente (en Sonnet) llegaron a 1,2. Con 1,5 no se
 * corta a medias; lo real se mide en la primera pieza. Fijo: el pedido nunca pasa de 20 imágenes, dure lo que dure la pieza.
 */
export const TOPE_DEL_TURNO_DEL_DIRECTOR_USD = 1.5
/**
 * lo ESPERADO del director por video (sube `reserva_por_pieza_usd`; no es el peor caso, eso lo cubren los topes). Sin historia real (nunca corrió): el turno
 * (~0,25 con 20 imágenes) + rehacer UN plano de ~2 s a 720p (2 × 1,96 ≈ 3,92) ≈ 4,2. Con historia, manda el promedio real (`reservasDesdeLaHistoria`)
 */
export const RESERVA_POR_VIDEO_DEL_DIRECTOR_USD = 4.2

type PasoConUnidades = Paso & { tope_usd_por_segundo?: unknown; tope_usd_por_plano?: unknown }
/** suma lo del paso `video` (número o cifra por resolución) a lo que ya trae el encargo · pura */
const sumarCifras = (a: unknown, b: unknown): unknown => {
  if (b === undefined) return a
  if (typeof b === 'number') return typeof a === 'number' ? +(a + b).toFixed(4) : a === undefined ? b : null
  const mb = b as Record<string, unknown>
  if (a === undefined) return structuredClone(mb)
  const ma = a as Record<string, unknown>
  if (typeof a !== 'object' || a === null) return null
  const claves = Object.keys(mb)
  if (Object.keys(ma).length !== claves.length || !claves.every((k) => typeof ma[k] === 'number' && typeof mb[k] === 'number')) return null
  return Object.fromEntries(claves.map((k) => [k, +((ma[k] as number) + (mb[k] as number)).toFixed(4)]))
}

/**
 * la plantilla del video con el director ENCENDIDO · pura · se niega (lanza) si no está cableado (`conDirector`) o si ya está encendido.
 *  · `limites.video.director = true`.
 *  · `dirigir_planos` con su tope (`TOPE_DEL_TURNO_DEL_DIRECTOR_USD`).
 *  · `unir_dirigido` con EL MISMO tope que `video` (fijo, por segundo y por plano): el peor caso es que el director marque todos los planos y se rehagan todos, una vez
 *    (`VUELTAS_DEL_DIRECTOR`). Tiene que ser el mismo: los dos son pasos de función `video` y el cargador fija `tope_por_video_usd` con el último.
 *  · el tope del encargo sube lo mismo (lo fijo del director y del rehacer, y su parte por segundo): `coberturaDelTope` sigue cubriendo la pasada.
 *  · el margen sube 3 por cada pasada que puede repetir los 3 pasos (la primera + cada vuelta que vuelve a un paso ANTES de `video`, a su máximo).
 *  · `reserva_por_pieza_usd` sube lo esperado (si la plantilla la trae).
 */
export function conDirectorEncendido(pl: Plantilla): Plantilla {
  const i = pl.pasos.findIndex((p) => p.clave === 'video')
  const claves = pl.pasos.map((p) => p.clave)
  if (i < 0 || claves[i + 1] !== PASO_CUADROS_DE_LOS_CLIPS || claves[i + 2] !== PASO_DIRIGIR_PLANOS || claves[i + 3] !== PASO_UNIR_DIRIGIDO) {
    throw new Error(`la plantilla ${pl.familia} no tiene al director cableado justo después de «video»`)
  }
  if (directorEncendido(pl)) throw new Error(`la plantilla ${pl.familia} ya tiene al director encendido`)
  const video = pl.pasos[i] as PasoConUnidades
  const l = structuredClone(pl.limites) as Record<string, unknown>
  const porSegundo = sumarCifras(l.tope_encargo_usd_por_segundo, video.tope_usd_por_segundo)
  if (porSegundo === null) throw new Error(`la plantilla ${pl.familia}: el tope por segundo del encargo y el de «video» no se pueden sumar (distinta forma)`)
  if (video.tope_usd_por_plano !== undefined) throw new Error(`la plantilla ${pl.familia}: «video» tiene tope por plano y el encargo no tiene parte por plano para sumarlo`)
  const pasadas = 1 + pl.pasos.reduce((s, p, k) => {
    const destino = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1
    return s + (k > i && destino >= 0 && destino <= i ? Number(p.vuelve_a?.max) || 0 : 0)
  }, 0)
  const pasos = pl.pasos.map((p) => {
    if (p.clave === PASO_DIRIGIR_PLANOS) return { ...structuredClone(p), tope_usd: TOPE_DEL_TURNO_DEL_DIRECTOR_USD }
    if (p.clave !== PASO_UNIR_DIRIGIDO) return structuredClone(p)
    return {
      ...structuredClone(p),
      tope_usd: video.tope_usd,
      ...(video.tope_usd_por_segundo !== undefined ? { tope_usd_por_segundo: structuredClone(video.tope_usd_por_segundo) } : {}),
    } as Paso
  })
  return {
    ...structuredClone(pl),
    pasos,
    limites: {
      ...l,
      video: { ...(l.video as Record<string, unknown>), director: true },
      margen: Number(l.margen ?? 0) + pasosDelDirector().length * pasadas,
      tope_encargo_usd: +(Number(l.tope_encargo_usd ?? 0) + TOPE_DEL_TURNO_DEL_DIRECTOR_USD + (Number(video.tope_usd) || 0)).toFixed(4),
      ...(porSegundo !== undefined ? { tope_encargo_usd_por_segundo: porSegundo } : {}),
      ...(typeof l.reserva_por_pieza_usd === 'number' ? { reserva_por_pieza_usd: +(l.reserva_por_pieza_usd + RESERVA_POR_VIDEO_DEL_DIRECTOR_USD).toFixed(4) } : {}),
    } as unknown as Plantilla['limites'],
  }
}

/**
 * los planos que se envían al unir: los aprobados tal cual (su huella no cambia: se reusan pagados, US$ 0); los marcados «rehacer» llevan la nota del director
 * al final de su texto (huella nueva: se vuelven a pedir). No se rehace si no cabe el dinero (`cabe`), si ya fue la vuelta, o si la nota no entra en el texto del clip:
 * esos se unen como salieron y quedan anotados con el porqué, para la ficha. Puro.
 */
export function planosDirigidos(planos: PedidoDePlano[], d: DictamenDelDirector | null, vuelta: number, cabe: boolean): { planos: PedidoDePlano[]; rehechos: number[]; sin_rehacer: Array<{ n: number; porque: string }> } {
  const marcados = d ? planosARehacer(d, vuelta) : []
  const rehechos: number[] = []
  const sin_rehacer: Array<{ n: number; porque: string }> = []
  const salida = planos.map((p) => {
    if (!marcados.includes(p.n)) return p
    if (!cabe) { sin_rehacer.push({ n: p.n, porque: 'rehacerlo no cabe en el tope del encargo' }); return p }
    const motivo = d!.por_plano.find((x) => x.plano === p.n)?.motivo ?? ''
    const prompt = `${p.prompt}\n\n${notaDelDirector(motivo)}`
    if (prompt.length > TOPE_DEL_TEXTO_DEL_CLIP) { sin_rehacer.push({ n: p.n, porque: `la nota del director no entra en el texto del clip (${prompt.length} de ${TOPE_DEL_TEXTO_DEL_CLIP} caracteres)` }); return p }
    rehechos.push(p.n)
    return { ...p, prompt }
  })
  return { planos: salida, rehechos, sin_rehacer }
}
/** cuántas veces se rehace un plano marcado: una (tope central v1 de la Jefatura). A la segunda, se une el mejor clip y la ficha lo dice */
export const VUELTAS_DEL_DIRECTOR = 1

export type VeredictoDelDirector = 'aprobado' | 'rehacer'
export interface ClipParaElDirector {
  n: number
  /** los cuadros del clip suelto, en su orden */
  cuadros: Array<{ parte: ParteDelPlano; segundo: number; url: string }>
  /** la lámina aprobada del plano (su imagen clave); null si el plano salió desde su texto */
  lamina: string | null
  /** 21-dic · CC5 · las medidas de M9 de este clip (cuadro 0, saltos, audio); solo con `revision_de_cada_clip` encendida · null = ffmpeg no midió */
  medidas?: MedidasDelVideo | null
}
/** el juicio del director sobre UN efecto de un plano */
export interface JuicioDeEfecto { id: string; veredicto: 'bien' | 'quitar'; motivo: string }
export interface DictamenDelPlano { plano: number; veredicto: VeredictoDelDirector; motivo: string; /** 30-nov · solo los efectos que se le pidió juzgar en este plano */ efectos?: JuicioDeEfecto[] }

/**
 * 30-nov · suma de Emilio (17:15Z) y su DECISIÓN de 17:32Z: la mesa propone efectos por plano (catálogo de CC4, `video/efectos.ts`) y el director revisa
 * que estén bien usados. NO hay regla de «uno por plano», «nunca encimados» ni «siempre en corte»: si sobran o si uno estorba lo juzga el director y lo explica.
 * Los ÚNICOS límites duros (los mide el código de CC4, `revisarReglasDeEfectos`) son: el dato es real y no se inventa. Esas fichas quitan ESE efecto sin pasar por el agente.
 * El efecto se dibuja ENCIMA al componer: un efecto mal usado se QUITA (US$ 0); nunca rehace el clip.
 */
export interface EfectoPropuesto { plano: number; id: string; /** la ficha de uso legible del catálogo (`fichaDeUsoLegible`) */ ficha_de_uso: string }
/** una ficha EXACTA del código sobre un efecto (dato real / no inventar) */
export interface FichaDeEfecto { plano: number; id: string; regla: string; motivo: string }
export interface DictamenDelDirector {
  por_plano: DictamenDelPlano[]
  /** los planos a rehacer: marcados «rehacer» CON motivo */
  rehacer: number[]
  /** los efectos que el director pidió quitar, con motivo (los que el código ya quitó no están aquí) */
  quitar_efecto: Array<{ plano: number; id: string; motivo: string }>
  /** los planos del guion sin un dictamen que se pueda usar (sin veredicto, o «rehacer» sin motivo): no se rehacen a ciegas; la ficha los muestra */
  sin_veredicto: number[]
  para_la_ficha: string
  /** 30-nov · DALE de Emilio 20:05Z · lo que el director OBSERVA de la pieza entera (imágenes o texto, estilo y ritmo parejos, idea visual fuerte). Nunca decide nada */
  observaciones: string
}

/** los instantes de un clip suelto (de 0 a lo que dura): inicio y final un poco hacia adentro y el medio, con la misma regla que la mirada */
export function instantesDelClip(n: number, dura_s: number): Array<{ parte: ParteDelPlano; segundo: number }> {
  return instantesPorPlano([{ n, desde: 0, hasta: dura_s } as Plano], dura_s).map((x) => ({ parte: x.parte, segundo: x.segundo }))
}

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')

/** lo que el agente devolvió (ya pasó el esquema) → el dictamen. Nada se inventa: un plano sin dictamen usable no se rehace */
export function leerDirector(v: Record<string, unknown>, planos: number[], /** los efectos que el agente juzgó (propuestos y sin ficha del código) */ aJuzgar: Array<Pick<EfectoPropuesto, 'plano' | 'id'>> = []): DictamenDelDirector {
  const vistos = new Map<number, DictamenDelPlano>()
  for (const x of Array.isArray(v.por_plano) ? v.por_plano : []) {
    if (!x || typeof x !== 'object') continue
    const r = x as Record<string, unknown>
    const plano = Number(r.plano)
    const veredicto = r.veredicto === 'aprobado' || r.veredicto === 'rehacer' ? r.veredicto : null
    if (!Number.isInteger(plano) || !planos.includes(plano) || !veredicto || vistos.has(plano)) continue
    // solo los efectos de ESTE plano que se le pidió juzgar; un id repetido vale el primero
    const suyos = new Map<string, JuicioDeEfecto>()
    for (const e of Array.isArray(r.efectos) ? r.efectos : []) {
      if (!e || typeof e !== 'object') continue
      const q = e as Record<string, unknown>
      const id = txt(q.id)
      const ver = q.veredicto === 'bien' || q.veredicto === 'quitar' ? q.veredicto : null
      if (!id || !ver || suyos.has(id) || !aJuzgar.some((a) => a.plano === plano && a.id === id)) continue
      suyos.set(id, { id, veredicto: ver, motivo: txt(q.motivo) })
    }
    vistos.set(plano, { plano, veredicto, motivo: txt(r.motivo), ...(suyos.size ? { efectos: [...suyos.values()] } : {}) })
  }
  const por_plano = planos.filter((n) => vistos.has(n)).map((n) => vistos.get(n)!)
  const rehacer = por_plano.filter((d) => d.veredicto === 'rehacer' && d.motivo).map((d) => d.plano)
  const quitar_efecto = por_plano.flatMap((d) => (d.efectos ?? []).filter((e) => e.veredicto === 'quitar' && e.motivo).map((e) => ({ plano: d.plano, id: e.id, motivo: e.motivo })))
  const sin_veredicto = planos.filter((n) => !vistos.has(n) || (vistos.get(n)!.veredicto === 'rehacer' && !vistos.get(n)!.motivo))
  return { por_plano, rehacer, quitar_efecto, sin_veredicto, para_la_ficha: txt(v.para_la_ficha), observaciones: txt(v.observaciones) }
}

/**
 * los efectos que quedan para componer: los propuestos, menos los que el código quitó por una regla exacta y menos los que el director pidió quitar con motivo.
 * Un «quitar» sin motivo no quita (no se decide a ciegas). Cada quitado lleva su motivo para la ficha. Puro.
 */
export function efectosQueQuedan(propuestos: EfectoPropuesto[], fichas: FichaDeEfecto[], d: DictamenDelDirector): { quedan: EfectoPropuesto[]; quitados: Array<{ plano: number; id: string; por: 'codigo' | 'director'; motivo: string }> } {
  const quitados: Array<{ plano: number; id: string; por: 'codigo' | 'director'; motivo: string }> = []
  const quedan: EfectoPropuesto[] = []
  for (const e of propuestos) {
    const f = fichasDe(fichas, e)
    if (f.length) { quitados.push({ plano: e.plano, id: e.id, por: 'codigo', motivo: f.map((x) => x.motivo).join(' · ') }); continue }
    const q = d.quitar_efecto.find((x) => x.plano === e.plano && x.id === e.id)
    if (q) { quitados.push({ plano: e.plano, id: e.id, por: 'director', motivo: q.motivo }); continue }
    quedan.push(e)
  }
  return { quedan, quitados }
}

const fichasDe = (fichas: FichaDeEfecto[], e: Pick<EfectoPropuesto, 'plano' | 'id'>) => fichas.filter((x) => x.plano === e.plano && x.id === e.id)

/** los efectos que juzga el agente: los propuestos que el código no quitó ya (por dato real / no inventar) */
export const efectosParaElDirector = (propuestos: EfectoPropuesto[], fichas: FichaDeEfecto[]): EfectoPropuesto[] =>
  propuestos.filter((e) => !fichasDe(fichas, e).length)

/**
 * 01-dic · LENOVO 08:33Z · OPCIÓN A: el director recibe los efectos que la mesa pidió en cada plano, con su ficha ENTERA de la biblioteca (`fichaLegiblePorId`),
 * y las fichas EXACTAS del código que NO necesitan los hechos del cliente (`frenosDeLosEfectos` de CC4): fuera del catálogo, espera a M12, o muestra un dato
 * del material y el plano no lo trae. Lo que sí necesitaría leer los hechos (que la cifra esté en el material, o que haya datos de la cuenta) NO se frena aquí:
 * va al director como «sin verificar: no lo apruebes sin la cifra a la vista». La opción B (leer `hechosDelNegocio`, que toca la lectura del cerebro) espera a
 * Cerebro. Puro: sin red, sin base.
 */
/**
 * 21-dic · SPRINT IMPLEMENTAR · M17 (CC2) · Emilio 21:38Z (literal): «el director revisa TODAS las fichas elegidas (no solo efectos)».
 * APAGADO salvo `limites.video.director_revisa_fichas: true`: con él apagado, el pedido del director es idéntico al de hoy.
 */
export const directorRevisaLasFichas = (pl: Pick<Plantilla, 'limites'> | null | undefined): boolean =>
  ((pl?.limites?.video ?? {}) as { director_revisa_fichas?: unknown }).director_revisa_fichas === true

/** una ficha de la biblioteca que eligió la mesa, entera (lo que el director lee para juzgar si está bien usada) */
export interface FichaElegida { id: string; ficha: string }

/**
 * las fichas de la biblioteca que la mesa citó en el texto de la propuesta aprobada (su «Por qué» y su hoja), en orden y sin repetir, menos los efectos
 * (esos ya van con su sección propia). Una cita que ya no está en la biblioteca no va (no se adivina). Puro.
 */
export function fichasElegidasDeLaPieza(texto: string, efectos: readonly string[], o: { citadas?: (t: string) => string[]; fichaPorId?: (id: string) => string | null } = {}): FichaElegida[] {
  const citadas = (o.citadas ?? ((t: string) => fichasCitadas(t)))(texto ?? '')
  const porId = o.fichaPorId ?? ((id: string) => fichaLegiblePorId(id))
  return citadas.filter((id) => !efectos.includes(id)).flatMap((id) => { const ficha = porId(id); return ficha ? [{ id, ficha }] : [] })
}

export const SIN_VERIFICAR = 'SIN VERIFICAR: nadie comprobó todavía que este dato esté en el material del cliente; no lo apruebes sin la cifra a la vista'
export function efectosDeLosPlanos(
  planos: ReadonlyArray<{ n: number; efectos?: ReadonlyArray<EfectoDelPlano> }>,
  fichaPorId: (id: string) => string | null = (id) => fichaLegiblePorId(id),
): { propuestos: EfectoPropuesto[]; fichas: FichaDeEfecto[] } {
  // sin hechos y dando por hecho que hay datos de la cuenta: así solo quedan los frenos que no dependen del material del cliente
  const sinHechos = frenosDeLosEfectos(planos, { hechos: [], hay_datos_de_la_cuenta: true })
  const propuestos: EfectoPropuesto[] = []
  const fichas: FichaDeEfecto[] = []
  for (const p of [...planos].sort((a, b) => a.n - b.n)) {
    for (const e of p.efectos ?? []) {
      const r = efectoPorNombre(e.id)
      const dato = (e.dato ?? '').trim()
      const fuente = r?.dato?.fuente
      // lo que solo se puede comprobar contra los hechos: la cifra del material que el plano sí trae, y todo dato de la cuenta del cliente.
      //   Va SIN VERIFICAR y no se frena (la falta del dato en el plano sí se frena: eso no necesita hechos)
      const delMaterial = fuente === 'material' && !!dato
      const porVerificar = delMaterial || fuente === 'cuenta_del_cliente'
      for (const f of sinHechos) {
        if (f.plano !== p.n || f.efecto !== e.id) continue
        if (delMaterial && f.regla === 'dato_no_real') continue
        fichas.push({ plano: p.n, id: e.id, regla: f.regla, motivo: f.motivo })
      }
      const ficha = fichaPorId(e.id) ?? (r ? `«${r.nombre}»: ${r.receta}` : `«${e.id}» (sin ficha en la biblioteca)`)
      const muestra = dato ? `Dato que muestra: «${dato}»` : `Muestra ${r?.dato?.que ?? 'un dato'}`
      const lineaDato = porVerificar
        ? `\n${muestra} (${fuente === 'material' ? 'del material del cliente' : 'de la cuenta del cliente'}) · ${SIN_VERIFICAR}.`
        : dato ? `\n${muestra}.` : ''
      propuestos.push({ plano: p.n, id: e.id, ficha_de_uso: `${ficha}${lineaDato}` })
    }
  }
  return { propuestos, fichas }
}

/** los planos que se rehacen en esta vuelta (0 = la primera): solo los marcados con motivo, y nunca después del tope */
export const planosARehacer = (d: DictamenDelDirector, vuelta: number): number[] => (vuelta < VUELTAS_DEL_DIRECTOR ? [...d.rehacer] : [])

/** la nota que se suma al pedido del clip que se rehace: corrige lo que dijo el director y conserva lo demás */
export const notaDelDirector = (motivo: string): string => `Director's note for this retake (fix this and keep everything else as asked): ${motivo.trim()}`

/**
 * el pedido al director: por plano, en el orden del guion, su lámina aprobada y los cuadros del clip suelto; el plano del guion con su rol.
 * El agente decide; el pedido no le da reglas de rubro.
 */
export function tareaDelDirector(o: {
  planos: Plano[]; clips: ClipParaElDirector[]; red: string; formato: string; contrato: string; vuelta: number; errorDeFormato?: string; max?: number
  /** 30-nov · los efectos que propuso la mesa y lo que el código ya midió (ausentes = el pedido de siempre) */
  efectos?: EfectoPropuesto[]; fichas_de_efectos?: FichaDeEfecto[]
  /** 21-dic · M17 · las demás fichas que eligió la mesa (estilo, estructura, gancho, cámara, transición…); ausentes = el pedido de siempre */
  fichas_elegidas?: FichaElegida[]
}): { task: string; images: string[] } {
  const efectos = [...(o.efectos ?? [])].sort((a, b) => a.plano - b.plano)
  const fichas = o.fichas_de_efectos ?? []
  const juzga = [...new Set(efectosParaElDirector(efectos, fichas).map((e) => e.plano))]
  const efectosTxt = efectos.map((e) => {
    const f = fichasDe(fichas, e)
    return f.length
      ? `- Plano ${e.plano} · efecto «${e.id}»: YA QUITADO (${f.map((x) => x.motivo).join(' · ')}). No lo juzgues.`
      : `- Plano ${e.plano} · efecto «${e.id}»: ${e.ficha_de_uso}`
  }).join('\n')
  const orden = [...o.planos].sort((a, b) => a.n - b.n)
  const cuadros: CuadroDelVideo[] = o.clips.flatMap((c) => c.cuadros.map((x) => ({ plano: c.n, segundo: x.segundo, url: x.url, parte: x.parte })))
  const claveDe = new Map(o.clips.filter((c) => c.lamina).map((c) => [c.n, c.lamina as string]))
  const max = Math.max(1, o.max ?? MAX_IMAGENES)
  const { planos: elegidos, recortados } = elegirImagenes(cuadros, claveDe, max)
  const imagenes: string[] = []
  const lineas: string[] = []
  for (const e of [...elegidos].sort((a, b) => a.n - b.n)) {
    if (e.clave) { imagenes.push(e.clave); lineas.push(`- imagen ${imagenes.length}: LÁMINA APROBADA del plano ${e.n} (lo que el clip tiene que contar)`) }
    for (const c of e.cuadros) { imagenes.push(c.url); lineas.push(`- imagen ${imagenes.length}: clip del plano ${c.plano}${c.parte ? ` (${c.parte})` : ''}, segundo ${c.segundo} del clip`) }
  }
  if (recortados.length) lineas.push(`(el pedido admite ${max} imágenes: en los planos ${recortados.join(', ')} no van todas las suyas; juzga lo que ves)`)
  const planosTxt = orden.map((p) => `- Plano ${p.n} (${p.desde}–${p.hasta} s)${p.rol ? ` · rol: ${p.rol}` : ''}${p.dice ? ` · tenía que decir: ${p.dice}` : ''}: ${p.se_ve}${p.movimiento ? ` · cámara: ${p.movimiento}` : ''}`).join('\n')
  const task = [
    `## La pieza\nUn video corto para ${o.red} (${o.formato}). Cada plano ya se filmó como un clip suelto; todavía NO se unieron. Eres el director: nada se une sin tu dictamen.${o.vuelta > 0 ? ' Esta es la segunda mirada: los planos que pediste rehacer ya se rehicieron con tu nota.' : ''}`,
    `## Los planos del guion (en orden)\n${planosTxt || '- (sin planos)'}`,
    `## Las imágenes que te muestro (por plano: su lámina aprobada si la hubo y los cuadros de inicio, medio y final de su clip)\n${lineas.join('\n') || '- (ninguna)'}`,
    '## Tu trabajo\nRevisa los planos EN ORDEN, uno por uno, como un director antes del montaje: termina el plano 1 antes de mirar el 2. Para cada uno decide tú si el clip cuenta lo que pide su plano y lo que muestra su lámina (el sujeto, el producto, el encuadre, la acción y cómo termina), y si deja al siguiente donde lo necesita. Responde «aprobado», o «rehacer» con el motivo concreto que el creador pueda corregir en el pedido del clip (qué está mal y cómo debe verse). Un plano que ya cuenta lo suyo se aprueba aunque se pudiera pulir: no pidas rehacer por gusto.',
    // 30-nov · DALE de Emilio 20:05Z (manual del equipo de video de una marca de relojes, sección 63): criterios para OBSERVAR, no reglas; no deciden nada
    '## Lo que observas de la pieza entera (no decide nada: ni aprueba, ni rechaza, ni rehace)\nCuando aplique, dilo en `observaciones`: si la pieza cuenta con imágenes o se apoya en texto; si el estilo y el ritmo son parejos de principio a fin (si chocan, puedes sugerir partirla en dos piezas); y si la idea visual tiene una analogía o una imagen fuerte. Si nada de esto aplica, déjalo vacío.',
    ...(efectos.length ? [`## Los efectos que propuso la mesa (se dibujan ENCIMA del clip al componer; no están en los cuadros)\n${efectosTxt}${juzga.length ? `\nEn los planos ${juzga.join(', ')}, decide tú, efecto por efecto, si está bien usado para lo que cuenta ese plano según su ficha de uso, y si en el plano hay efectos de más o uno estorba a otro (no hay un número fijo: lo juzgas tú y lo explicas). Responde en \`efectos\` cada uno con \`"bien"\` o \`"quitar"\` y su motivo. Quitar un efecto NO rehace el clip: el veredicto del clip es aparte.` : ''}`] : []),
    ...(o.fichas_elegidas?.length ? [`## Las fichas de la biblioteca que eligió la mesa (además de los efectos)\nLa mesa eligió estas fichas para la pieza y dijo por qué en su propuesta. La ficha describe, no ordena. Revisa ficha por ficha si está bien usada en los planos donde se ve. Si alguna está mal usada o no se nota, dilo en \`observaciones\` con su id y el plano. Una ficha sola no es motivo para rehacer un plano: eso lo decides por lo que cuenta el plano.\n\n${o.fichas_elegidas.map((f) => f.ficha).join('\n\n')}`] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
  return { task, images: imagenes }
}

/** lo que la ficha y la jefatura leen: el dictamen por plano, legible */
export function dictamenLegible(d: DictamenDelDirector, vuelta: number): string {
  return [
    `Dictamen del director${vuelta > 0 ? ' (segunda mirada)' : ''}: ${d.rehacer.length ? `rehacer ${d.rehacer.map((n) => `plano ${n}`).join(', ')}` : 'todos los planos aprobados'}.`,
    ...d.por_plano.map((x) => `- plano ${x.plano}: ${x.veredicto}${x.motivo ? ` · ${x.motivo}` : ''}${(x.efectos ?? []).map((e) => ` · efecto «${e.id}»: ${e.veredicto}${e.motivo ? ` (${e.motivo})` : ''}`).join('')}`),
    ...(d.sin_veredicto.length ? [`- sin dictamen usable: ${d.sin_veredicto.map((n) => `plano ${n}`).join(', ')}`] : []),
    ...(d.para_la_ficha ? [`Nota del director: ${d.para_la_ficha}`] : []),
    ...(d.observaciones ? [`Lo que observa de la pieza entera: ${d.observaciones}`] : []),
  ].join('\n')
}
