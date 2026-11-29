/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · la lectura de la voz APROBADA del cliente (`oficina_perfiles_de_voz`, migración 202611291600).
 * Fuera del cerebro: `client_brand_books` no se toca. Una sola fila activa por cliente (índice único en la base).
 * Una fila que no se entiende NO se adivina: vuelve como error y la pieza sale sin locución con su ficha.
 */
import type { Db } from '../almacen-supabase'
import type { PerfilDeVoz } from './locucion'

type Fila = Record<string, unknown>
/** los mismos topes que el servicio de voz (`services/voz/voz/logica.py` · LIMITES) */
export const VELOCIDAD_DE_LA_VOZ = { min: 0.7, max: 1.3 } as const

/** la fila → el perfil, o por qué no sirve */
export function aPerfilDeVoz(f: Fila): PerfilDeVoz | { error: string } {
  if (f.motor !== 'kokoro') return { error: `motor de voz desconocido: ${String(f.motor).slice(0, 40)}` }
  if (typeof f.voz !== 'string' || !/^[a-z]{2}_[a-z]+$/.test(f.voz)) return { error: 'la voz del perfil no es un nombre de voz válido' }
  const v = Number(f.velocidad)
  if (!Number.isFinite(v) || v < VELOCIDAD_DE_LA_VOZ.min || v > VELOCIDAD_DE_LA_VOZ.max) return { error: `la velocidad del perfil va de ${VELOCIDAD_DE_LA_VOZ.min} a ${VELOCIDAD_DE_LA_VOZ.max}` }
  if (typeof f.aprobado_por !== 'string' || !f.aprobado_por.trim() || !f.aprobado_en) return { error: 'el perfil de voz no dice quién lo aprobó ni cuándo' }
  return { motor: 'kokoro', voz: f.voz, velocidad: v, aprobado_por: f.aprobado_por.trim(), aprobado_en: String(f.aprobado_en) }
}

export async function leerPerfilDeVoz(db: Db, clientId: string): Promise<PerfilDeVoz | null | { error: string }> {
  const r = await db.from('oficina_perfiles_de_voz').select('motor, voz, velocidad, aprobado_por, aprobado_en').eq('client_id', clientId).eq('activo', true).limit(2)
  if (r.error) return { error: r.error.message.slice(0, 300) }
  const filas = (Array.isArray(r.data) ? r.data : []) as Fila[]
  if (!filas.length) return null
  if (filas.length > 1) return { error: 'el cliente tiene más de una voz activa' }
  return aPerfilDeVoz(filas[0])
}
