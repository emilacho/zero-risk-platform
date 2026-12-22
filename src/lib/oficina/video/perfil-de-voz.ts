/**
 * 29-nov · Sprint 3 · M5 «voz propia» (CC3) · la lectura de la voz APROBADA del cliente (`oficina_perfiles_de_voz`, migración 202611291600).
 * Fuera del cerebro: `client_brand_books` no se toca. Una sola fila activa por cliente (índice único en la base).
 * Una fila que no se entiende NO se adivina: vuelve como error y la pieza sale sin locución con su ficha.
 * 22-dic · S4-16 (b) (CC3 · Lenovo 16:55Z: «ritmo, expresión e idioma al leer») · `expresion` e `idioma` (migración 202612221800, sin aplicar).
 *   Vacíos o sin la columna = la locución de hoy. Un valor que no se entiende es error, como la velocidad. Que el motor los admita lo decide
 *   `controlesParaElMotor` al leer (aviso, no error), así un perfil sigue sirviendo si cambia de motor.
 */
import type { Db } from '../almacen-supabase'
import type { PerfilDeVoz } from './locucion'
import { MOTORES_DE_VOZ, vozDelMotor, type MotorDeVoz } from '../../voz/biblioteca'
import { EXPRESIONES_DE_LA_VOZ, RITMO_DEL_PERFIL, esIdioma, esRitmo, type ExpresionDeLaVoz } from '../../voz/controles'

type Fila = Record<string, unknown>
/** los mismos topes que el servicio de voz (`services/voz/voz/logica.py` · LIMITES) */
export const VELOCIDAD_DE_LA_VOZ = { min: 0.7, max: 1.3 } as const

/** la fila → el perfil, o por qué no sirve */
export function aPerfilDeVoz(f: Fila): PerfilDeVoz | { error: string } {
  // 01-dic · voz a pedido: tres motores (Kokoro y Chatterbox nuestros, OpenAI de pago por uso); la voz tiene que ser de la biblioteca Y de ese motor
  if (!MOTORES_DE_VOZ.includes(f.motor as MotorDeVoz)) return { error: `motor de voz desconocido: ${String(f.motor)}` }
  const motor = f.motor as MotorDeVoz
  if (typeof f.voz !== 'string' || !/^[a-z][a-z0-9_-]{1,40}$/.test(f.voz)) return { error: 'la voz del perfil no es un nombre de voz válido' }
  if (!vozDelMotor(motor, f.voz)) return { error: `la voz ${f.voz} no es una voz de ${motor} en la biblioteca` }
  const v = Number(f.velocidad)
  if (!Number.isFinite(v) || v < VELOCIDAD_DE_LA_VOZ.min || v > VELOCIDAD_DE_LA_VOZ.max) return { error: `la velocidad del perfil va de ${VELOCIDAD_DE_LA_VOZ.min} a ${VELOCIDAD_DE_LA_VOZ.max}` }
  // solo Kokoro cambia la velocidad: en las otras, una velocidad distinta de 1 se ignoraría callada, así que no se acepta
  if (motor !== 'kokoro' && v !== 1) return { error: `la voz de ${motor} no cambia de velocidad: el perfil va a 1,0` }
  if (typeof f.aprobado_por !== 'string' || !f.aprobado_por.trim() || !f.aprobado_en) return { error: 'el perfil de voz no dice quién lo aprobó ni cuándo' }
  // 22-dic · S4-16 (b) · null o ausente = como hoy (la columna puede no existir todavía: la lectura pide la fila entera)
  const vacio = (x: unknown) => x === null || x === undefined || x === ''
  if (!vacio(f.expresion) && !EXPRESIONES_DE_LA_VOZ.includes(f.expresion as ExpresionDeLaVoz)) return { error: `la expresión del perfil es una de ${EXPRESIONES_DE_LA_VOZ.join(', ')}` }
  if (!vacio(f.idioma) && !esIdioma(f.idioma)) return { error: 'el idioma del perfil es un código de dos letras (es, en, pt…)' }
  // 22-dic · el ritmo (Lenovo 18:55Z): la base guarda `numeric`, que puede llegar como texto
  const ritmo = vacio(f.ritmo) ? undefined : Number(f.ritmo)
  if (ritmo !== undefined && !esRitmo(ritmo)) return { error: `el ritmo del perfil va de ${RITMO_DEL_PERFIL.min} a ${RITMO_DEL_PERFIL.max}` }
  return {
    motor, voz: f.voz, velocidad: v, aprobado_por: f.aprobado_por.trim(), aprobado_en: String(f.aprobado_en),
    ...(vacio(f.expresion) ? {} : { expresion: f.expresion as ExpresionDeLaVoz }), ...(vacio(f.idioma) ? {} : { idioma: f.idioma as string }), ...(ritmo === undefined ? {} : { ritmo }),
  }
}

export async function leerPerfilDeVoz(db: Db, clientId: string): Promise<PerfilDeVoz | null | { error: string }> {
  const r = await db.from('oficina_perfiles_de_voz').select('*').eq('client_id', clientId).eq('activo', true).limit(2)
  if (r.error) return { error: r.error.message }
  const filas = (Array.isArray(r.data) ? r.data : []) as Fila[]
  if (!filas.length) return null
  if (filas.length > 1) return { error: 'el cliente tiene más de una voz activa' }
  return aPerfilDeVoz(filas[0])
}
