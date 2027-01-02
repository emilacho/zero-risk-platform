/**
 * 22-dic · «3D desde foto» con camino en la oficina (ENCARGO de Lenovo · aprobado por Emilio 08:30 Zúrich · respuestas (1)–(4) de Lenovo 19:40Z) · entrega 1.
 * El paso `modelo_3d`: hace el modelo 3D del producto REAL que la mesa pidió por plano («Modelo 3D: la botella · uso: gira»).
 *  · Solo entra la FOTO REAL del cliente, recortada: la IA no inventa el producto. Sin foto real no hay 3D (el traductor ya lo exige: `leerModelo3dDelPlano`).
 *    Los modelos de imagen a 3D no reciben texto: la frase de fidelidad queda como constante (`FRASE_DE_FIDELIDAD`) para el modelo que la reciba.
 *  · Primero se recorta el objeto (el ojo, modo foto, local, US$ 0) y se comprueba el recorte: si ocupa menos del 2 % o más del 95 % del cuadro, no se envía.
 *  · Máximo `MAX_OBJETOS_POR_PIEZA` objetos por pieza; el mismo objeto con la misma foto se hace UNA vez (la llave es la foto + el objeto) y no se vuelve a pagar
 *    en una vuelta: se reusa el de la pasada anterior.
 *  · Nunca pasa del tope del paso ni de lo que queda del encargo: antes de cada pedido se mira que el precio de lista quepa.
 *  · NUNCA frena la pieza: el objeto que no se pudo hacer queda con el bloque gris del ensayo, con una ficha de sugerencia que dice por qué.
 *  · En seco no se llama a nada. Sin el puerto (`P.modelo3d`), todos salen sin modelo «no conectado» (así va esta entrega: el recorte y el pedido llegan después).
 * Se enciende con `limites.video.modelo_3d` y el paso en la plantilla (`conModelo3dEncendido`). APAGADO: ninguna plantilla lo tiene.
 */
import { modeloDe3D, type ModeloDe3D } from '../../estudio/catalogo'
import { datos, fichaNueva } from '../ayudas'
import type { Encargo, Puertos } from '../puertos'
import type { Ficha, Paso, Plantilla } from '../tipos'
import type { ModeloDelPlano, Plano, UsoDelModelo3d } from './guion'

export const FUNCION_MODELO_3D = 'modelo_3d'
/** la función del ensayo 3D (`FUNCION_ENSAYO_3D` de `ensayo-del-plano.ts`; escrita aquí para no importar en círculo con las propuestas: una prueba fija que sean iguales) */
export const FUNCION_DEL_ENSAYO = 'ensayo_3d'
export const ARTEFACTO_MODELOS_3D = 'modelos_3d'
/** el modelo por omisión: Tripo H3.1, calidad normal (el más barato, US$ 0,30) · la plantilla puede elegir otro con `limites.video.modelo_3d_id` */
export const MODELO_3D_POR_OMISION = 'tripo-h3.1'
/** respuesta (4) de Lenovo: hasta 2 objetos por pieza */
export const MAX_OBJETOS_POR_PIEZA = 2
/** regla de Emilio para el tope de un paso con gasto: 2 a 3 veces lo estimado; se toma 2× */
export const VECES_LO_ESTIMADO = 2
/** el recorte vale si el objeto ocupa entre el 2 % y el 95 % del cuadro (fuera de eso, el quitafondos se comió el objeto o no quitó el fondo) */
export const COBERTURA_MINIMA = 0.02
export const COBERTURA_MAXIMA = 0.95
/** regla del reel 12 (respuesta (1) de Lenovo): los modelos de hoy no reciben texto; la frase queda fija para el que la reciba */
export const FRASE_DE_FIDELIDAD = 'Copy the reference exactly; do not change any detail of the product.'

export interface ModeloHecho {
  /** la foto + el objeto: el mismo par no se hace dos veces */
  llave: string
  objeto: string
  foto_id: string
  /** los planos que lo usan y para qué */
  planos: Array<{ n: number; uso: UsoDelModelo3d }>
  /** el GLB en el almacén de la oficina */
  url: string
  modelo: string
  costo_usd: number
}
export interface ModelosDeLaPieza {
  modelos: ModeloHecho[]
  /** los objetos que la mesa pidió y no se hicieron, con el porqué: esos planos siguen con el bloque gris */
  sin_modelo: Array<{ objeto: string; planos: number[]; porque: string }>
  modelo: string
  costo_usd: number
  simulado?: true
}

/** la llave de un objeto: la foto y el objeto sin mayúsculas ni espacios de más */
export const llaveDelModelo = (foto_id: string, objeto: string) => `${foto_id}::${objeto.toLowerCase().replace(/\s+/g, ' ').trim()}`

/** el modelo de imagen a 3D que eligió la plantilla (`limites.video.modelo_3d_id`); sin dato, o con uno que no existe, Tripo */
export function modeloDe3dDeLaPlantilla(pl: Pick<Plantilla, 'limites'>): ModeloDe3D {
  const id = ((pl.limites.video ?? {}) as { modelo_3d_id?: unknown }).modelo_3d_id
  return (typeof id === 'string' ? modeloDe3D(id) : null) ?? (modeloDe3D(MODELO_3D_POR_OMISION) as ModeloDe3D)
}

/** 02-ene-2027 · fila 13 · lo que se anota por cada recorte (el quitafondos de fal, decisión de Lenovo 02:18Z: tope US$ 0,02 por foto; el puerto cobra eso mismo) */
export const COSTO_DEL_RECORTE_USD = 0.02
/** el tope del paso: los objetos máximos × (el precio de lista + el recorte) × 2 (Tripo: US$ 1,28 · Meshy: US$ 3,28) */
export const topeDelPasoDelModelo3d = (m: ModeloDe3D): number => +(MAX_OBJETOS_POR_PIEZA * (m.precio.normal + COSTO_DEL_RECORTE_USD) * VECES_LO_ESTIMADO).toFixed(2)

/** los objetos que pide la hoja, agrupados por llave y en el orden en que aparecen */
export function objetosDeLaHoja(planos: Array<Pick<Plano, 'n' | 'modelo_3d'>>): Array<{ llave: string; objeto: string; foto_id: string; planos: Array<{ n: number; uso: UsoDelModelo3d }> }> {
  const por = new Map<string, { llave: string; objeto: string; foto_id: string; planos: Array<{ n: number; uso: UsoDelModelo3d }> }>()
  for (const p of planos) {
    const m = p.modelo_3d as ModeloDelPlano | undefined
    if (!m || !m.objeto || !m.foto_id) continue
    const llave = llaveDelModelo(m.foto_id, m.objeto)
    const x = por.get(llave) ?? { llave, objeto: m.objeto, foto_id: m.foto_id, planos: [] }
    x.planos.push({ n: p.n, uso: m.uso })
    por.set(llave, x)
  }
  return [...por.values()]
}

/** lo que el dueño ve en la propuesta: cuántos objetos van en 3D y cuánto cuestan (precio de lista del modelo de la plantilla) · null si la hoja no pide ninguno */
export interface Modelo3dDeLaPropuesta {
  objetos: Array<{ objeto: string; planos: number[] }>
  modelo: string
  precio_usd: number
  costo_de_lista_usd: number
  aviso: string
}
const usd = (x: number) => `US$ ${x.toFixed(2).replace('.', ',')}`
export function modelo3dDeLaPropuesta(planos: Array<Pick<Plano, 'n' | 'modelo_3d'>>, m: ModeloDe3D = modeloDe3D(MODELO_3D_POR_OMISION) as ModeloDe3D): Modelo3dDeLaPropuesta | null {
  const todos = objetosDeLaHoja(planos)
  if (!todos.length) return null
  const van = todos.filter((_, k) => k < MAX_OBJETOS_POR_PIEZA)
  const costo = +(van.length * m.precio.normal).toFixed(2)
  const quedan = todos.length - van.length
  const cuales = van.map((x) => `«${x.objeto}»`).join(' y ')
  return {
    objetos: van.map((x) => ({ objeto: x.objeto, planos: x.planos.map((p) => p.n) })),
    modelo: m.id,
    precio_usd: m.precio.normal,
    costo_de_lista_usd: costo,
    aviso: `${van.length === 1 ? 'Un objeto va' : `${van.length} objetos van`} en 3D desde la foto real (${cuales}): unos ${usd(costo)} con ${m.nombre} (tarifa de lista)${quedan > 0 ? `; ${quedan === 1 ? 'otro objeto se queda' : `otros ${quedan} se quedan`} en gris porque el máximo es ${MAX_OBJETOS_POR_PIEZA} por pieza` : ''}`,
  }
}

/**
 * ENCENDER el 3D desde foto en una plantilla (gemela en código de la migración, que llega cuando estén el recorte y el lector del ensayo):
 *  · `limites.video.modelo_3d = true`: la hoja ofrece «Modelo 3D» por plano y la propuesta muestra su costo;
 *  · el paso `modelo_3d` justo ANTES del ensayo 3D (que lo usa) o, sin ensayo, antes del pedido de clips: corre después de que el dueño aprobó;
 *  · su tope es `topeDelPasoDelModelo3d` (Tripo: US$ 1,20) y la función está entre las que gastan;
 *  · el margen sube lo que el paso puede repetirse (como el del ensayo).
 */
export function pasoDelModelo3dPara(m: ModeloDe3D): Paso {
  return { clave: 'modelo_3d', tipo: 'codigo', quien: 'sala', funcion: FUNCION_MODELO_3D, condicion: { tipo: 'siempre' }, entrada: ['guion', 'encargo'], salida_artefacto: ARTEFACTO_MODELOS_3D, tope_usd: topeDelPasoDelModelo3d(m) }
}

export const modelo3dEncendido = (pl: Pick<Plantilla, 'pasos' | 'limites'>): boolean =>
  ((pl.limites.video ?? {}) as { modelo_3d?: unknown }).modelo_3d === true && pl.pasos.some((p) => p.funcion === FUNCION_MODELO_3D)

export function conModelo3dEncendido(pl: Plantilla): Plantilla {
  const e = pl.pasos.findIndex((p) => p.funcion === FUNCION_DEL_ENSAYO)
  const i = e >= 0 ? e : pl.pasos.findIndex((p) => p.funcion === 'pedido_de_video')
  if (i < 0) throw new Error(`la plantilla ${pl.familia} no tiene el pedido de clips («pedido_de_video»)`)
  if (pl.pasos.some((p) => p.funcion === FUNCION_MODELO_3D || p.clave === 'modelo_3d')) throw new Error(`la plantilla ${pl.familia} ya tiene el paso del modelo 3D`)
  const video = (pl.limites.video ?? {}) as Record<string, unknown>
  if ('modelo_3d' in video) throw new Error(`la plantilla ${pl.familia} ya tiene limites.video.modelo_3d`)
  if (typeof pl.limites.margen !== 'number') throw new Error(`la plantilla ${pl.familia}: el margen no es un número`)
  const pasos = [...pl.pasos]
  pasos.splice(i, 0, pasoDelModelo3dPara(modeloDe3dDeLaPlantilla(pl)))
  const claves = pasos.map((p) => p.clave)
  const repeticiones = pasos.reduce((s, p, k) => {
    const destino = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1
    return s + (k > i && destino >= 0 && destino <= i ? Number(p.vuelve_a?.max) || 0 : 0)
  }, 0)
  return { ...pl, pasos, limites: { ...pl.limites, margen: pl.limites.margen + repeticiones, video: { ...video, modelo_3d: true } } as Plantilla['limites'] }
}

type Salida = { res: { costo_usd: number; artefacto: Record<string, unknown>; fichas?: Ficha[]; reemplazar_fichas?: { origen: 'chequeo'; donde: string } } }

/**
 * El paso. `tope` = lo que puede gastar (el menor entre el tope del paso y lo que le queda al encargo; lo calcula el orquestador, como en la locución).
 * Nunca lanza por un objeto: lo que falla queda en `sin_modelo` con su porqué.
 */
export async function pasoDelModelo3d(P: Puertos, enc: Encargo, pl: Pick<Plantilla, 'limites'>, tope: number): Promise<Salida> {
  const e = enc.estado_del_motor
  const m = modeloDe3dDeLaPlantilla(pl)
  const g = datos(e, 'guion') as unknown as { planos?: Plano[] } | undefined
  const todos = objetosDeLaHoja(Array.isArray(g?.planos) ? g.planos : [])
  const anterior = datos(e, ARTEFACTO_MODELOS_3D) as unknown as ModelosDeLaPieza | undefined
  const yaHechos = new Map((Array.isArray(anterior?.modelos) ? anterior.modelos : []).map((x) => [x.llave, x]))
  const fin = (d: ModelosDeLaPieza): Salida => {
    const fichas = d.sin_modelo.length
      ? [fichaNueva(`modelo-3d-sin-hacer-${e.pasos_ejecutados}`, 'chequeo', FUNCION_MODELO_3D, 'sugerencia', `${d.sin_modelo.length === 1 ? 'un objeto queda' : `${d.sin_modelo.length} objetos quedan`} sin modelo 3D (sus planos siguen con el bloque gris): ${d.sin_modelo.map((x) => `«${x.objeto}» (${x.porque})`).join('; ')}`, 'el modelo 3D de la hoja', 'revisar la foto del producto o el servicio y pedir otra vuelta')]
      : []
    return { res: { costo_usd: d.costo_usd, artefacto: d as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo', donde: FUNCION_MODELO_3D }, ...(fichas.length ? { fichas } : {}) } }
  }
  const van = todos.filter((_, k) => k < MAX_OBJETOS_POR_PIEZA)
  const sin: ModelosDeLaPieza['sin_modelo'] = todos.filter((_, k) => k >= MAX_OBJETOS_POR_PIEZA).map((x) => ({ objeto: x.objeto, planos: x.planos.map((p) => p.n), porque: `pasa del máximo de ${MAX_OBJETOS_POR_PIEZA} objetos por pieza` }))
  if (!todos.length) return fin({ modelos: [], sin_modelo: [], modelo: m.id, costo_usd: 0 })
  if (enc.dry_run) return fin({ modelos: [], sin_modelo: sin, modelo: m.id, costo_usd: 0, simulado: true })
  const modelos: ModeloHecho[] = []
  let gastado = 0
  const porHacer: typeof van = []
  for (const x of van) {
    const y = yaHechos.get(x.llave)
    // ya se hizo en una pasada anterior: se reusa sin volver a pagar (los planos pueden haber cambiado)
    if (y && y.url) modelos.push({ ...y, planos: x.planos, costo_usd: 0 })
    else porHacer.push(x)
  }
  const sinPuerto = !P.modelo3d
  for (const x of porHacer) {
    const planos = x.planos.map((p) => p.n)
    if (sinPuerto) { sin.push({ objeto: x.objeto, planos, porque: 'el recorte y el 3D no están conectados en este entorno' }); continue }
    // 02-ene-2027 · fila 13 · el recorte también se paga: antes de pedir nada tiene que caber el recorte + el 3D
    const cuesta = +(m.precio.normal + COSTO_DEL_RECORTE_USD).toFixed(4)
    if (gastado + cuesta > tope + 1e-9) { sin.push({ objeto: x.objeto, planos, porque: `no cabe en el tope del paso (${usd(tope)}; van ${usd(gastado)} y cuesta ${usd(cuesta)} con el recorte)` }); continue }
    const r = await P.modelo3d!.quitarFondo({ client_id: enc.client_id, foto_id: x.foto_id })
    gastado = +(gastado + (Number(r.costo_usd) || 0)).toFixed(4)
    if (!r.ok) { sin.push({ objeto: x.objeto, planos, porque: `no se pudo recortar la foto (${r.error})` }); continue }
    if (!(r.cobertura >= COBERTURA_MINIMA && r.cobertura <= COBERTURA_MAXIMA)) { sin.push({ objeto: x.objeto, planos, porque: `el recorte no sirve: el objeto ocupa el ${Math.round(r.cobertura * 100)} % del cuadro (vale entre el ${COBERTURA_MINIMA * 100} % y el ${COBERTURA_MAXIMA * 100} %)` }); continue }
    const c = await P.modelo3d!.crear({ png: r.png, modelo: m.id })
    gastado = +(gastado + (Number(c.costo_usd) || 0)).toFixed(4)
    if (!c.ok) { sin.push({ objeto: x.objeto, planos, porque: `el 3D falló (${c.error})` }); continue }
    const nombre = `modelo-${van.indexOf(x) + 1}.glb`
    const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/modelo-3d-${e.pasos_ejecutados}`, [{ nombre, bytes: c.glb, tipo: 'model/gltf-binary' }])
    const url = gu.ok ? gu.urls[nombre] : undefined
    if (!url) { sin.push({ objeto: x.objeto, planos, porque: gu.ok ? 'el almacén no devolvió la dirección del modelo' : `no se pudo guardar el modelo (${gu.error})` }); continue }
    modelos.push({ llave: x.llave, objeto: x.objeto, foto_id: x.foto_id, planos: x.planos, url, modelo: m.id, costo_usd: +(Number(c.costo_usd) || 0).toFixed(4) })
  }
  return fin({ modelos, sin_modelo: sin, modelo: m.id, costo_usd: gastado })
}
