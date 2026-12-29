/**
 * 22-dic · (c) calidad elegida en la propuesta (CC2) · Lenovo 00:32Z (literal): «al abrir se reserva lo de hoy (720p); al aprobar con 1080p se recalcula, y si la
 * campaña no lo cubre, la pieza **avisa en la propuesta** (el botón 1080p muestra que no alcanza) en vez de no abrir».
 *
 * El tope del encargo quedó fijo al abrir (no se sube). Lo que se recalcula son los topes de cada paso con la calidad elegida (`plantillaDe`). Una calidad
 * «alcanza» si, con ella y con la duración de ESTA pieza, el tope del encargo cubre una pasada entera: la MISMA cuenta que se hace al abrir (`coberturaDelTope`).
 * Pura.
 */
import type { Plantilla } from '../tipos'
import { aplicarTopesPorDuracion, coberturaDelTope, conResolucion } from '../topes-por-duracion'
import { segundosDelEncargo } from './duracion-de-la-pieza'

type EncargoParaLaCuenta = Parameters<typeof segundosDelEncargo>[0] & { tope_usd: number }

/** las calidades que el tope de este encargo NO cubre (en el orden recibido) */
export function calidadesQueNoAlcanzan(cruda: Plantilla, enc: EncargoParaLaCuenta, calidades: readonly string[]): string[] {
  const tope = Number(enc.tope_usd)
  return calidades.filter((r) => {
    const conR = conResolucion(cruda, r)
    const a = aplicarTopesPorDuracion(conR, segundosDelEncargo(enc, conR))
    if (a.errores.length || !Number.isFinite(tope)) return true
    return !coberturaDelTope(a.plantilla, Math.min(tope, a.plantilla.limites.tope_encargo_usd)).cubre
  })
}
