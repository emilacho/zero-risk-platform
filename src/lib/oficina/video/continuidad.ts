/**
 * 22-dic · Sprint 3 · M10 (c) · EL ÚLTIMO CUADRO DE UN PLANO ES EL INICIO DEL SIGUIENTE cuando la escena sigue.
 * Vara (decisión de Emilio 21-dic 21:30Z, literal): «último cuadro de un plano = inicio del siguiente cuando la escena sigue».
 * Respuesta de Lenovo (ORDEN 22-dic 07:22Z, pregunta 1): «A, el último cuadro REAL del clip anterior (literal de Emilio), con B como respaldo si el anterior falla».
 *
 *  · La mesa marca en la hoja, plano por plano, «Continúa: sí» (la escena sigue sin corte desde el plano anterior). El primer plano nunca continúa.
 *  · El clip de un plano que continúa NO sale con los demás: espera a que el clip del plano anterior esté listo, se le saca su último cuadro REAL (el del segundo en
 *    que la unión lo corta) y ese cuadro abre el clip siguiente (imagen a video).
 *  · Respaldo B: si no se puede sacar ese cuadro (sin ffmpeg, descarga fallida…), abre el clip la imagen de cierre del plano anterior (la de los planos largos);
 *    si tampoco la hay, el primer cuadro de siempre. Nunca en silencio: cada respaldo deja su aviso en el video.
 *
 * Solo con `limites.video.ultimo_cuadro_continua` en `true` exacto. Puro: sin red, sin base, sin ffmpeg (el último cuadro lo saca `ultimo-cuadro.ts`). Genérico: cualquier cliente, cualquier rubro.
 */
import type { EstadoDelBrazo } from '../puertos'
import type { PlanoEnviado } from './motor-planos'
import type { PedidoDePlano } from './planos'

/** el interruptor de la plantilla: solo `limites.video.ultimo_cuadro_continua` en `true` exacto */
export const ultimoCuadroContinuaEncendido = (limites: unknown): boolean => {
  const v = limites && typeof limites === 'object' ? (limites as Record<string, unknown>).video : undefined
  return !!v && typeof v === 'object' && (v as Record<string, unknown>).ultimo_cuadro_continua === true
}

/** la línea de la hoja que la mesa recibe con el interruptor encendido (va en cada plano, después de «Termina en:») */
export const LINEA_DE_CONTINUIDAD_DE_LA_HOJA = 'Continúa: sí | no   (sí = la escena sigue SIN CORTE desde el final del plano anterior: el clip arranca del último cuadro real de ese plano, así que su «Termina en» tiene que ser el comienzo de este; el primer plano nunca continúa)'

/** lo que se sabe del clip del plano anterior al revisar la cadena (`hasta_s` = el segundo en que la unión lo corta; null = se usa entero) */
export type ClipAnterior =
  | { estado: 'en_curso' }
  | { estado: 'listo'; video_url: string; hasta_s: number | null }
  | { estado: 'fallo' }

/**
 * el clip del plano anterior, leído de lo enviado y de su estado en el proveedor. Sin enviar: si él mismo espera en la cadena, `en_curso`; si no está, nada
 * (el eslabón se abandona). Un clip que quedó solo en el proveedor no sirve (el último cuadro se saca de nuestro almacén): cuenta como fallo. Puro.
 */
export function clipAnteriorDe(x: Pick<PlanoEnviado, 'cortar_a_s' | 'segundos' | 'reutilizado'> | undefined, st: EstadoDelBrazo | undefined, enLaCadena: boolean): ClipAnterior | undefined {
  if (!x) return enLaCadena ? { estado: 'en_curso' } : undefined
  const hasta_s = x.cortar_a_s < x.segundos ? x.cortar_a_s : null
  if (x.reutilizado) return { estado: 'listo', video_url: x.reutilizado.video_url, hasta_s }
  if (!st || !st.ok || st.simulado || !st.terminal) return { estado: 'en_curso' }
  if ('video_url' in st && st.copia === 'bucket') return { estado: 'listo', video_url: st.video_url, hasta_s }
  return { estado: 'fallo' }
}

/**
 * ¿el plano espera en la cadena? Solo si continúa y puede arrancar de un cuadro: un plano sin primer cuadro que lleva fichas de personajes NO espera
 * (sus fichas están numeradas sin primer cuadro; con uno nuevo cambiarían de número): sale con los demás y se avisa. Puro.
 */
export function esperaEnLaCadena(p: Pick<PedidoDePlano, 'continua_de' | 'fotos' | 'referencias'>): boolean {
  return p.continua_de !== undefined && !(!p.fotos.length && (p.referencias?.length ?? 0) > 0)
}
export const avisoDeNoEspera = (p: Pick<PedidoDePlano, 'n' | 'continua_de'>) =>
  `plano ${p.n}: no arranca del último cuadro del plano ${p.continua_de}: no tiene primer cuadro y lleva fichas de personajes (con un cuadro nuevo cambiarían de número); sale como siempre`


/**
 * qué hacer con UN plano que espera a su anterior: seguir esperando, abrirlo (ya hay clip anterior) o dejarlo sin enviar (el anterior falló: el lote no se une
 * y nada de este plano se cobra). Puro.
 */
export function queHacerConElEslabon(anterior: ClipAnterior | undefined): 'esperar' | 'abrir' | 'abandonar' {
  if (!anterior || anterior.estado === 'fallo') return 'abandonar'
  return anterior.estado === 'listo' ? 'abrir' : 'esperar'
}

/** el primer cuadro con que sale el clip que continúa: el último cuadro real (A), la imagen de cierre del anterior (B) o el de siempre (sin cambio) */
export type PrimerCuadroDeLaCadena = { fuente: 'ultimo_cuadro_real'; url: string } | { fuente: 'cierre_del_anterior'; url: string; aviso: string } | { fuente: 'el_de_siempre'; aviso: string }

/** el respaldo cuando el último cuadro real no se pudo sacar: B (la imagen de cierre del plano anterior) o el primer cuadro de siempre. Puro */
export function respaldoDelEslabon(n: number, anterior: number, causa: string, cierre: string | undefined): PrimerCuadroDeLaCadena {
  if (cierre) return { fuente: 'cierre_del_anterior', url: cierre, aviso: `plano ${n}: no se pudo usar el último cuadro real del plano ${anterior} (${causa}); arrancó de la imagen de cierre del plano ${anterior}` }
  return { fuente: 'el_de_siempre', aviso: `plano ${n}: no se pudo usar el último cuadro real del plano ${anterior} (${causa}) y el plano ${anterior} no tiene imagen de cierre; arrancó de su primer cuadro de siempre` }
}

/**
 * cuánto se espera a todo el lote: el plazo de un clip por cada tanda de la cadena más larga (un plano que continúa solo sale cuando volvió el anterior). Puro.
 * Sin cadena (`eslabones` 0), el plazo de siempre.
 */
export function plazoDeLaCadena(plazoMin: number, eslabones: number): number {
  const k = Number.isInteger(eslabones) && eslabones > 0 ? eslabones : 0
  return plazoMin * (1 + k)
}

/** la cadena más larga entre los planos (cuántos planos seguidos continúan uno del otro). Puro */
export function eslabonesDeLaCadena(planos: ReadonlyArray<{ n: number; continua_de?: number }>): number {
  const de = new Map(planos.map((p) => [p.n, p.continua_de]))
  let max = 0
  for (const p of planos) {
    let k = 0
    let cur: number | undefined = p.continua_de
    const vistos = new Set<number>()
    while (cur !== undefined && !vistos.has(cur)) { vistos.add(cur); k++; cur = de.get(cur) }
    if (k > max) max = k
  }
  return max
}
