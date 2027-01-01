/**
 * 16-nov · Sprint 2 · S2-1 parte B (CC1) · la fuente «Propuestas» de `GET /api/direccion/decisiones`: los encargos de video parados en la aprobación del dueño.
 * La marca es un turno del dueño abierto (lo lee la oficina: `oficina/video/propuestas-pendientes.ts`; sin tabla nueva). Contrato: ADENDA 1, 2 y 3 de
 * `2026-11-16-RESPUESTA-CC1-a-CC2-CC3-CC5-sprint2-hoja-fase-y-propuestas.md` (la tarjeta de CC5).
 *  · `imagen_url` / `imagenes` por plano salen de `imagenes_clave.propuestas[i].planos[n]` (CC2); `video_url` de `borrador_video.propuestas[i]` (CC3). Lo que todavía no existe va `null` / `[]`.
 *  · `costo.borrador_usd` = lo que declaran esos dos artefactos para la propuesta (null si ninguno lo dice). `costo.final_usd` = la cotización GRATIS del final de esa propuesta (Sprint 3 · M7: `borrador_video.cotizacion_final`, suma de sus planos en `dry_run`); null si no se cotizó o no se pudo: no se adivina.
 * Pura: arma lo que muestra la tarjeta con el estado del motor del encargo.
 */
import { esObjeto, texto, type Fila } from './comun'
import { FUNCION_APROBAR_PROPUESTAS, quedanVueltas } from '../oficina/video/aprobacion'
import type { Paso, Plantilla } from '../oficina/tipos'
import { ARTEFACTO_PROPUESTAS_IMAGEN, type ClaseDeImagen } from '../oficina/mesa/propuestas-imagen'
import { efectoPorNombre } from '../oficina/video/efectos'
import { CALIDADES_DEL_VIDEO, FORMATOS_DE_LA_PIEZA } from '../oficina/video/propuestas'
import { calidadesQueNoAlcanzan } from '../oficina/video/calidad-que-alcanza'
import { ARTEFACTO_ANIMATIC } from '../oficina/video/paso-animatic'
export const TITULO_PROPUESTAS = 'Propuestas del video: elige una'
export const PARA_QUE_PROPUESTAS = 'Eliges el video antes de fabricarlo: la propuesta que apruebes es la que se produce en calidad final, sin otra parada.'
export const PARA_QUE_CORTO_PROPUESTAS = 'elegir el video'
export const DESTRABA_PROPUESTAS = 'Al aprobar se fabrica la propuesta elegida (imagen final, clips y lo demás) dentro del tope del encargo. Si pides cambios, la mesa corrige y vuelve a presentar.'
export const DESTRABA_CORTO_PROPUESTAS = 'fabricar el video'
/** «Decisivo» de la tarjeta (pedido de CC5 en su ADENDA 1 de campos) */
export const CRITICOS_PROPUESTAS = ['Solo lo que apruebes se fabrica, en máxima calidad']
/** 17-nov · propuestas también en IMAGEN (contrato CC5 v1 §2): los textos de la decisión cuando la pieza es imagen (kit · carrusel · foto) */
export const TITULO_PROPUESTAS_IMAGEN = 'Propuestas de la pieza: elige una'
export const PARA_QUE_PROPUESTAS_IMAGEN = 'Eliges la pieza antes de fabricarla: la propuesta que apruebes es la que se produce en calidad final, sin otra parada.'
export const PARA_QUE_CORTO_PROPUESTAS_IMAGEN = 'elegir la pieza'
export const DESTRABA_PROPUESTAS_IMAGEN = 'Al aprobar se fabrica la propuesta elegida en calidad final dentro del tope del encargo. Si pides cambios, la mesa corrige y vuelve a presentar.'
export const DESTRABA_CORTO_PROPUESTAS_IMAGEN = 'fabricar la pieza'
export const COSTO_NOTA_PROPUESTAS = 'aprobar fabrica la elegida dentro del tope ya fijado del encargo; pedir cambios vuelve a correr la mesa y los borradores dentro del mismo tope'

/** en imagen (contrato §2) cada lámina viaja como un plano: `desde`/`hasta`/`producto`/`dice` van null y `foto_propia` dice si es la foto del cliente */
export interface PlanoDeLaTarjeta { n: number; desde: number | null; hasta: number | null; foto_propia?: boolean | null; /** 26-nov · de dónde salió la imagen, en palabras de la tarjeta («imagen de tu web», «cuadro de tu video», «foto propia», «imagen generada»); null = sin imagen */ origen_de_la_foto?: string | null; rol: string | null; dice: string | null; se_ve: string; texto_en_pantalla: string | null; producto: boolean | null; imagen_url: string | null; imagenes: string[]; /** 1-dic · Sprint 3 · M7 (boceto aprobado por Emilio 08:05Z) · los efectos con nombre del plano (video), con el nombre del catálogo y su dato; solo video */ efectos?: EfectoDeLaTarjeta[] }
/** un efecto del plano como lo lee el dueño: su id, el nombre del catálogo y el dato que muestra (null = no muestra dato) */
export interface EfectoDeLaTarjeta { id: string; nombre: string; dato: string | null }
/** lo que la mesa no escribió va `null` (nunca 0 ni texto vacío: la tarjeta lo muestra con guion rojo · pedido de CC5) */
export interface PropuestaDeLaTarjeta { id: string; nombre: string; concepto: string | null; segundos: number | null; red: string | null; objetivo: string | null; por_que: string | null; video_url: string | null; costo: { borrador_usd: number | null; final_usd: number | null } | null; planos: PlanoDeLaTarjeta[]; /** 01-dic · M16 C2 · los planos que la mesa propone ensayar en 3D y el aviso de costo (la tarjeta ofrece «Ensayo 3D» solo si está) */ ensayo?: EnsayoDeLaTarjeta; /** 22-dic · «3D desde foto» · los objetos que van en 3D desde la foto real y su costo de lista (mostrarlo en la tarjeta es pantalla: va boceto a Emilio primero) */ modelo_3d?: Modelo3dDeLaTarjeta; /** 23-dic · conexión (h) · M7 · el animatic de la propuesta (imágenes fijas con la voz); solo si el paso `animatic` lo armó para ella */ animatic?: AnimaticDeLaTarjeta }
/** el animatic como lo muestra la pantalla: el mp4 (null si no salió, y entonces `error` dice por qué), lo que dura y cuántos cuadros */
export interface AnimaticDeLaTarjeta { url: string | null; segundos: number | null; cuadros: number | null; error: string | null }
export interface EnsayoDeLaTarjeta { planos: number[]; segundos: number | null; costo_de_lista_usd: number | null; aviso: string; /** 21-dic · M16 (C) · CC4 · el video gris de cada plano, dibujado antes de aprobar (`ensayos_3d_propuestas`) · sin él, no va */ videos?: Array<{ n: number; url: string }> }
export interface Modelo3dDeLaTarjeta { objetos: Array<{ objeto: string; planos: number[] }>; costo_de_lista_usd: number | null; aviso: string }
export interface TextoDeLaPublicacion { texto_base: string | null; pie_de_foto: string | null; hashtags: string[]; llamado: string | null }
/** `familia`/`clase` solo en imagen (ausente = video, como hasta hoy); `texto_de_la_publicacion` por propuesta solo en imagen */
/** 22-dic · (c) · lo que la pantalla ofrece elegir al aprobar (boceto de Emilio 20:52Z). Solo con `limites.video.calidad_en_la_propuesta: true`: sin él, la
 *  pantalla no muestra los botones (no se ofrece lo que la plataforma ignoraría) */
export interface EleccionDeCalidad { calidades: string[]; formatos: string[]; /** Lenovo 00:32Z · las que el tope de esta pieza no cubre (el botón lo muestra) */ no_alcanzan: string[] }
export function eleccionDeCalidad(plantilla: { familia?: unknown; pasos?: unknown; limites?: unknown } | null | undefined, enc?: { tope_usd?: unknown; sala_ref?: unknown; estado_del_motor?: unknown }): { elige_calidad?: EleccionDeCalidad } {
  const limites = plantilla?.limites
  const v = esObjeto(limites) && esObjeto(limites.video) ? limites.video : null
  if (v?.calidad_en_la_propuesta !== true) return {}
  const calidades = [...CALIDADES_DEL_VIDEO]
  // sin plantilla o sin tope legibles no se adivina: ninguna se ofrece como segura
  const tope = Number(enc?.tope_usd)
  const cruda = Array.isArray(plantilla?.pasos) ? ({ familia: String(plantilla.familia ?? ''), pasos: plantilla.pasos, limites } as unknown as Plantilla) : null
  const no_alcanzan = cruda && Number.isFinite(tope) && tope > 0
    ? calidadesQueNoAlcanzan(cruda, { tope_usd: tope, sala_ref: esObjeto(enc?.sala_ref) ? enc.sala_ref : null, estado_del_motor: esObjeto(enc?.estado_del_motor) ? (enc.estado_del_motor as never) : null }, calidades)
    : calidades
  // 1-ene · fila 27 (CC2) · las redes: mientras el recorte a cada red (S4-14 e de CC4) no esté en main, la pieza sale SOLO en la proporción del encargo,
  //   así que solo esa se ofrece (no se ofrece lo que la plataforma ignoraría). Sin proporción legible, o con una que no es red de la pieza (16:9, 4:3…), no se adivina:
  //   `formatos` va vacío. La calidad se ofrece igual: se filma en la elegida en cualquier proporción (🟡 de CC6 20:40Z)
  const formatos = redesQueSeFabrican(esObjeto(enc?.estado_del_motor) ? enc.estado_del_motor : null)
  return { elige_calidad: { calidades, formatos, no_alcanzan } }
}
/** 1-ene · fila 27 · las redes que la plataforma fabrica HOY para el encargo: la proporción que guardó `abrir_video` (artefacto `encargo`), si es una red de la pieza.
 *  Cuando exista el recorte a cada red, aquí se suman las otras de `FORMATOS_DE_LA_PIEZA` */
export function redesQueSeFabrican(motor: Fila | null): string[] {
  const p = motor ? datosDe(motor, 'encargo')?.proporcion : undefined
  return typeof p === 'string' && (FORMATOS_DE_LA_PIEZA as readonly string[]).includes(p) ? [p] : []
}
export interface PropuestasDeLaDecision { /** 22-dic · (c) */ elige_calidad?: EleccionDeCalidad; encargo_id: string; brief_id: string; ronda: number; quedan_vueltas: number; avisos: string[]; lista: Array<PropuestaDeLaTarjeta & { texto_de_la_publicacion?: TextoDeLaPublicacion | null }>; familia?: 'imagen'; clase?: ClaseDeImagen; /** 21-dic · M3 · la prueba de estilos (solo si hay 2 o más versiones con imagen) */ prueba_de_estilos?: PruebaDeEstilosDeLaTarjeta }
/** 21-dic · M3 · el mismo plano en 2–3 estilos, como lo ve el dueño: cada versión con su estilo, de qué propuesta viene (null = la completó el catálogo) y su imagen */
export interface PruebaDeEstilosDeLaTarjeta { propuesta: string; plano: number; versiones: Array<{ clave: string; nombre: string; propuesta: string | null; imagen_url: string }> }

/** 21-dic · M3 · la prueba de estilos que dejó `imagenes_clave` (`video/prueba-de-estilos.ts`), revisada: solo las versiones con imagen y estilo; con menos de 2 no hay nada que comparar y no va */
export function pruebaDeEstilosDeLaTarjeta(x: unknown): { prueba_de_estilos?: PruebaDeEstilosDeLaTarjeta } {
  if (!esObjeto(x) || typeof x.propuesta !== 'string' || !/^P\d{1,2}$/.test(x.propuesta) || typeof x.plano !== 'number' || !Number.isInteger(x.plano) || x.plano < 1) return {}
  const versiones = lista(x.versiones).flatMap((v) => {
    const u = url(v.url), clave = texto(v.clave), nombre = texto(v.nombre)
    return u && clave && nombre ? [{ clave, nombre, propuesta: typeof v.propuesta === 'string' && /^P\d{1,2}$/.test(v.propuesta) ? v.propuesta : null, imagen_url: u }] : []
  })
  return versiones.length >= 2 ? { prueba_de_estilos: { propuesta: x.propuesta, plano: x.plano, versiones } } : {}
}

/** 01-dic · M16 C2 · el ensayo que guardó el traductor de propuestas (`ensayoDeLaPropuesta`), revisado: sin planos o sin aviso, no va */
function ensayoDeLaTarjeta(x: unknown, /** 21-dic · M16 (C) · CC4 · lo que dibujó `ensayo_3d_propuestas` para ESTA propuesta */ dibujado?: Fila | null): { ensayo?: EnsayoDeLaTarjeta } {
  if (!esObjeto(x)) return {}
  const planos = (Array.isArray(x.planos) ? x.planos : []).filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0)
  const aviso = typeof x.aviso === 'string' && x.aviso.trim() ? x.aviso.trim() : null
  if (!planos.length || !aviso) return {}
  const noNeg = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null)
  // los videos: de un plano con ensayo, con dirección https, uno por plano
  const videos = lista(dibujado?.ensayos).flatMap((y) => { const n = Number(y.n), u = url(y.url); return u && planos.includes(n) ? [{ n, url: u }] : [] }).filter((y, k, a) => a.findIndex((z) => z.n === y.n) === k).sort((a, b) => a.n - b.n)
  return { ensayo: { planos, segundos: noNeg(x.segundos), costo_de_lista_usd: noNeg(x.costo_de_lista_usd), aviso, ...(videos.length ? { videos } : {}) } }
}

/** 22-dic · «3D desde foto» · el costo del 3D que guardó el traductor de propuestas (`modelo3dDeLaPropuesta`), revisado: sin objetos o sin aviso, no va */
export function modelo3dDeLaTarjeta(x: unknown): { modelo_3d?: Modelo3dDeLaTarjeta } {
  if (!esObjeto(x)) return {}
  const objetos = (Array.isArray(x.objetos) ? x.objetos : []).flatMap((o) => {
    if (!esObjeto(o) || typeof o.objeto !== 'string' || !o.objeto.trim()) return []
    const planos = (Array.isArray(o.planos) ? o.planos : []).filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0)
    return planos.length ? [{ objeto: o.objeto.trim(), planos }] : []
  })
  const aviso = typeof x.aviso === 'string' && x.aviso.trim() ? x.aviso.trim() : null
  if (!objetos.length || !aviso) return {}
  const costo = typeof x.costo_de_lista_usd === 'number' && Number.isFinite(x.costo_de_lista_usd) && x.costo_de_lista_usd >= 0 ? x.costo_de_lista_usd : null
  return { modelo_3d: { objetos, costo_de_lista_usd: costo, aviso } }
}

/** 23-dic · conexión (h) · el animatic de UNA propuesta, por su id (el paso siempre lo pone). Sin artefacto o sin fila de esa propuesta (apagado deja la lista vacía): no va */
function animaticDeLaTarjeta(ani: Fila | null, id: string): { animatic?: AnimaticDeLaTarjeta } {
  const a = lista(ani?.propuestas).find((f) => f.id === id)
  if (!a) return {}
  const u = url(a.url)
  const n = (v: unknown) => (u ? positivo(v) : null)
  return { animatic: { url: u, segundos: n(a.segundos), cuadros: n(a.cuadros), error: u ? null : texto(a.error) ?? 'el animatic no salió' } }
}

const lista = (x: unknown): Fila[] => (Array.isArray(x) ? x.filter(esObjeto) : [])
const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const positivo = (x: unknown): number | null => { const n = num(x); return n !== null && n > 0 ? n : null }
const url = (x: unknown): string | null => (typeof x === 'string' && /^https?:\/\//i.test(x.trim()) ? x.trim() : null)
const datosDe = (motor: Fila, tipo: string): Fila | null => { const a = esObjeto(motor.artefactos) ? motor.artefactos[tipo] : null; return esObjeto(a) && esObjeto(a.datos) ? a.datos : null }
/** la propuesta de un artefacto por su id («P1»…); si el artefacto no trae ids, por su lugar */
/** los efectos que guardó el guion del plano (`{ id, dato? }`), con el nombre del catálogo · uno que ya no está en el catálogo no se muestra (no se adivina) */
export const efectosDeLaTarjeta = (x: unknown): EfectoDeLaTarjeta[] =>
  lista(x).flatMap((e) => { const r = typeof e.id === 'string' ? efectoPorNombre(e.id) : null; return r && r.id === e.id ? [{ id: r.id, nombre: r.nombre, dato: texto(e.dato) }] : [] })
const deLaPropuesta = (filas: Fila[], id: string, i: number): Fila | null => filas.find((f) => f.id === id) ?? (filas.every((f) => f.id === undefined) ? filas[i] ?? null : null)

/** arma lo que muestra la tarjeta. Pura: recibe el estado del motor y los pasos de la plantilla */
export function propuestasDeLaDecision(enc: { id: string; brief_id: string }, motor: Fila, pasos: Fila[] | null, /** 22-dic · (c) · la plantilla cruda y el encargo (tope, duración) para saber qué calidad alcanza */ calidad?: { familia?: unknown; limites?: unknown; tope_usd?: unknown; sala_ref?: unknown }): PropuestasDeLaDecision | null {
  const pv = datosDe(motor, 'propuestas_video')
  const props = lista(pv?.propuestas)
  if (!pv || !props.length) return propuestasDeImagenDeLaDecision(enc, motor, pasos)
  const ik = lista(datosDe(motor, 'imagenes_clave')?.propuestas)
  const bvd = datosDe(motor, 'borrador_video')
  const bv = lista(bvd?.propuestas)
  // 21-dic · M16 (C) · CC4 · el gris de cada propuesta, si se dibujó antes de aprobar
  const eg = lista(datosDe(motor, 'ensayos_3d_propuestas')?.propuestas)
  // M7 · la cotización del final, por propuesta
  const cf = lista(esObjeto(bvd?.cotizacion_final) ? bvd.cotizacion_final.propuestas : null)
  const ani = datosDe(motor, ARTEFACTO_ANIMATIC)
  const paso = pasos?.find((p) => p.tipo === 'codigo' && p.funcion === FUNCION_APROBAR_PROPUESTAS)
  // corrección de CC6: la MISMA regla que el motor (`quedanVueltas`): sin `vuelve_a` o sin plantilla legible, 0 (la tarjeta no ofrece «Pedir cambios» que terminaría en 409 `sin_vueltas`)
  const vueltas = esObjeto(motor.vueltas) ? (motor.vueltas as Record<string, number>) : {}
  const quedan = quedanVueltas({ vueltas }, paso as unknown as Pick<Paso, 'clave' | 'vuelve_a'> | undefined)
  const listaT = props.map((p, i): PropuestaDeLaTarjeta => {
    const id = String(p.id ?? `P${i + 1}`)
    const img = deLaPropuesta(ik, id, i), vid = deLaPropuesta(bv, id, i), fin = cf.find((x) => x.id === id) ?? null
    const planosImg = lista(img?.planos)
    const g = esObjeto(p.guion) ? p.guion : {}
    const planos = lista(g.planos).map((pl): PlanoDeLaTarjeta => {
      const n = Number(pl.n)
      const pi = planosImg.find((x) => Number(x.n) === n) ?? null
      const imagenes = (Array.isArray(pi?.imagenes) ? pi.imagenes : []).map(url).filter((u): u is string => !!u)
      const primera = url(pi?.url) ?? imagenes[0] ?? null
      return { n, desde: Number(pl.desde), hasta: Number(pl.hasta), rol: texto(pl.rol), dice: texto(pl.dice), se_ve: String(pl.se_ve ?? ''), texto_en_pantalla: texto(pl.texto_en_pantalla), producto: typeof pl.producto === 'boolean' ? pl.producto : null, imagen_url: primera, imagenes: imagenes.length ? imagenes : primera ? [primera] : [], efectos: efectosDeLaTarjeta(pl.efectos) }
    })
    const ci = num(img?.costo_usd), cv = num(vid?.costo_usd)
    const borrador = ci === null && cv === null ? null : Math.round(((ci ?? 0) + (cv ?? 0)) * 10000) / 10000
    return { id, nombre: texto(p.nombre) ?? id, concepto: texto(p.concepto), segundos: positivo(p.segundos) ?? positivo(g.segundos), red: texto(p.red), objetivo: texto(p.objetivo), por_que: texto(p.por_que), video_url: url(vid?.url), costo: { borrador_usd: borrador, final_usd: num(fin?.final_usd) }, planos, ...ensayoDeLaTarjeta(p.ensayo, deLaPropuesta(eg, id, i)), ...modelo3dDeLaTarjeta(p.modelo_3d), ...animaticDeLaTarjeta(ani, id) }
  })
  const avisos = (Array.isArray(pv.avisos) ? pv.avisos : []).filter((a): a is string => typeof a === 'string')
  return { encargo_id: enc.id, brief_id: enc.brief_id, ronda: num(pv.ronda) ?? 1, quedan_vueltas: quedan, avisos, lista: listaT, ...pruebaDeEstilosDeLaTarjeta(datosDe(motor, 'imagenes_clave')?.prueba_de_estilos), ...(calidad ? eleccionDeCalidad({ familia: calidad.familia, pasos, limites: calidad.limites }, { tope_usd: calidad.tope_usd, sala_ref: calidad.sala_ref, estado_del_motor: motor }) : {}) }
}

const CLASES: readonly ClaseDeImagen[] = ['kit', 'carrusel', 'post_img']
/** las vueltas que le quedan al dueño: la MISMA regla que el motor (`quedanVueltas` · corrección de CC6 en video) */
function vueltasQueQuedan(motor: Fila, pasos: Fila[] | null): number {
  const paso = pasos?.find((p) => p.tipo === 'codigo' && p.funcion === FUNCION_APROBAR_PROPUESTAS)
  const vueltas = esObjeto(motor.vueltas) ? (motor.vueltas as Record<string, number>) : {}
  return quedanVueltas({ vueltas }, paso as unknown as Pick<Paso, 'clave' | 'vuelve_a'> | undefined)
}

/**
 * 17-nov · propuestas también en IMAGEN (contrato CC5 v1 §2): la tarjeta con `propuestas_imagen` (el motor) y `borrador_imagen` (las láminas en borrador).
 * Cada lámina viaja como un plano (`desde`/`hasta`/`producto`/`dice` null); `texto_en_pantalla` = eyebrow, headline, body y cta sin vacíos, unidos con salto;
 * `imagenes` = [png_url] si existe, si no [imagen_url], si no []; `foto_propia` = la foto es del cliente. Lo que no existe va null: nada se inventa.
 */
/** 26-nov · GO Lenovo 15:23Z (punto 4) · la fuente que dejó la mesa (foto propia) o «imagen generada»; una foto real vieja sin fuente dice «foto propia» */
const origenDeLaFoto = (foto: Record<string, unknown> | null): string | null => {
  if (!foto) return null
  // 29-nov · GO Lenovo · la imagen clave sobre una foto propia lo dice («imagen clave sobre imagen de tu web»)
  if (foto.origen === 'generada') return typeof foto.fuente === 'string' && foto.fuente.trim() ? foto.fuente.trim() : 'imagen generada'
  return foto.origen === 'real' ? (typeof foto.fuente === 'string' && foto.fuente.trim() ? foto.fuente.trim() : 'foto propia') : null
}

export function propuestasDeImagenDeLaDecision(enc: { id: string; brief_id: string }, motor: Fila, pasos: Fila[] | null): PropuestasDeLaDecision | null {
  const pi = datosDe(motor, ARTEFACTO_PROPUESTAS_IMAGEN)
  const props = lista(pi?.propuestas)
  if (!pi || !props.length) return null
  const bi = lista(datosDe(motor, 'borrador_imagen')?.propuestas)
  const clase = CLASES.includes(pi.clase as ClaseDeImagen) ? (pi.clase as ClaseDeImagen) : undefined
  const listaT = props.map((p, i) => {
    const id = String(p.id ?? `P${i + 1}`)
    const b = deLaPropuesta(bi, id, i)
    const laminasB = lista(b?.laminas)
    const planos = lista(p.laminas).map((l): PlanoDeLaTarjeta => {
      const n = Number(l.n)
      const lb = laminasB.find((x) => Number(x.n) === n) ?? null
      const png = url(lb?.png_url), img = url(lb?.imagen_url)
      const imagenes = png ? [png] : img ? [img] : []
      const textos = ['eyebrow', 'headline', 'body', 'cta'].map((k) => texto(l[k])).filter((x): x is string => !!x)
      const foto = esObjeto(l.foto) ? l.foto : null
      return { n, desde: null, hasta: null, foto_propia: foto ? foto.origen === 'real' : null, origen_de_la_foto: origenDeLaFoto(foto), rol: texto(l.rol), dice: null, se_ve: String(l.se_ve ?? ''), texto_en_pantalla: textos.length ? textos.join('\n') : null, producto: null, imagen_url: imagenes[0] ?? null, imagenes }
    })
    const c = esObjeto(p.copy) ? p.copy : null
    const hashtags = Array.isArray(c?.hashtags) ? c.hashtags.filter((x): x is string => typeof x === 'string' && !!x.trim()) : []
    const publicacion: TextoDeLaPublicacion | null = c ? { texto_base: texto(c.texto_base), pie_de_foto: texto(c.pie_de_foto), hashtags, llamado: texto(c.llamado) } : null
    return { id, nombre: texto(p.nombre) ?? id, concepto: texto(p.concepto), segundos: null, red: texto(p.red), objetivo: texto(p.objetivo), por_que: texto(p.por_que), video_url: null, costo: { borrador_usd: num(b?.costo_usd), final_usd: null }, planos, texto_de_la_publicacion: publicacion }
  })
  const avisos = (Array.isArray(pi.avisos) ? pi.avisos : []).filter((a): a is string => typeof a === 'string')
  return { encargo_id: enc.id, brief_id: enc.brief_id, ronda: num(pi.ronda) ?? 1, quedan_vueltas: vueltasQueQuedan(motor, pasos), avisos, lista: listaT, familia: 'imagen', ...(clase ? { clase } : {}) }
}
