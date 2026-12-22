/**
 * 22-dic · SPRINT IMPLEMENTAR · c) ANIMATIC (CC5 con CC3) · el paso de código `animatic` (ORDEN de Emilio 07:22Z: después del paso de CC3 y antes de
 * `aprobar_propuestas`, APAGADO por la plantilla con `limites.video.animatic: true`).
 *  · Lee `imagenes_clave` (fase borrador: las imágenes de cada propuesta) y `animatic_sonido` de CC3 (`datos.propuestas[]`: tiempos de la voz + mezcla).
 *  · Por propuesta: arma los cuadros (`armarAnimatic`) y pide UNA unión al unidor (imágenes fijas + la mezcla de CC3). US$ 0: no llama a ningún proveedor de pago.
 *  · Una propuesta que CC3 dejó sin sonido llega como `{ id, errores }`: se salta y queda con su motivo. Lo que no arma o no une, también: nada frena el encargo.
 *  · Deja la MISMA forma que `borrador_video` (`propuestas[i].url` / `costo_usd` / `error`), para que la tarjeta lo lea igual.
 * Apagado (o sin propuestas) pasa de largo SIN llamar al unidor.
 */
import { datos } from '../ayudas'
import type { ResultadoDePaso } from '../motor'
import type { Puertos } from '../puertos'
import type { Estado, Paso, Plantilla } from '../tipos'
import { ARTEFACTO_ANIMATIC_SONIDO, armarAnimatic, pedidoDelAnimatic, type SonidoDelAnimatic } from './animatic'
import { resolucionDelBorrador } from './borradores'
import { PASO_IMAGENES_CLAVE, type ImagenesClave } from './imagen-clave'

export const FUNCION_ANIMATIC = 'animatic'
export const ARTEFACTO_ANIMATIC = 'animatic'
export const PASO_ANTES_DEL_ANIMATIC = 'aprobar_propuestas'
export const OMITIDO_ANIMATIC_APAGADO = 'apagado'
export const OMITIDO_SIN_PROPUESTAS = 'sin propuestas'
export const OMITIDO_SIN_SONIDO = 'sin sonido del animatic'
export const RELACION_DEL_ANIMATIC_POR_OMISION = '9:16'
const PREFIJO_DRY = 'https://dry.invalid/'

/** el animatic de UNA propuesta (lo que lee la tarjeta; la forma de `BorradorDeLaPropuesta`) */
export interface AnimaticDeLaPropuesta {
  id: string
  /** el mp4 en nuestro almacén · null si no salió */
  url: string | null
  costo_usd: 0
  /** lo que dura (la suma de sus cuadros) · 0 si no salió */
  segundos: number
  cuadros: number
  error?: string
}
export interface AnimaticDelEncargo {
  fase: 'borrador'
  resolucion: string
  relacion: string
  propuestas: AnimaticDeLaPropuesta[]
  costo_usd: 0
  omitido?: string
  simulado?: boolean
}

/** el interruptor: SOLO `limites.video.animatic === true` lo enciende */
export const animaticEncendido = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites?.video ?? {}) as { animatic?: unknown }).animatic === true

/** el paso (DATO): sin tope, porque no gasta */
export function pasoDelAnimatic(): Paso {
  return { clave: FUNCION_ANIMATIC, tipo: 'codigo', quien: 'sala', funcion: FUNCION_ANIMATIC, condicion: { tipo: 'siempre' }, entrada: [PASO_IMAGENES_CLAVE, ARTEFACTO_ANIMATIC_SONIDO], salida_artefacto: ARTEFACTO_ANIMATIC, tope_usd: 0 }
}

/** la plantilla con el paso justo antes de `aprobar_propuestas` (una sola vez); sin esa parada, igual que estaba */
export function conElPasoDelAnimatic(pasos: Paso[]): Paso[] {
  if (pasos.some((p) => p.funcion === FUNCION_ANIMATIC)) return pasos
  const i = pasos.findIndex((p) => p.clave === PASO_ANTES_DEL_ANIMATIC)
  if (i < 0) return pasos
  const con = [...pasos]
  con.splice(i, 0, pasoDelAnimatic())
  return con
}

const omitido = (resolucion: string, relacion: string, motivo: string): AnimaticDelEncargo => ({ fase: 'borrador', resolucion, relacion, propuestas: [], costo_usd: 0, omitido: motivo })
const texto = (x: unknown, defecto: string): string => (typeof x === 'string' && x.trim() ? x.trim() : defecto)
const nada = (id: string, error: string): AnimaticDeLaPropuesta => ({ id, url: null, costo_usd: 0, segundos: 0, cuadros: 0, error })

/** lo que CC3 dejó por propuesta: el sonido, o `{ id, errores }` cuando no lo pudo armar */
function sonidosDe(e: Pick<Estado, 'artefactos'>): Array<SonidoDelAnimatic | { id: string; errores: string[] }> | null {
  const d = datos(e as Estado, ARTEFACTO_ANIMATIC_SONIDO)
  return Array.isArray(d?.propuestas) ? (d.propuestas as Array<SonidoDelAnimatic | { id: string; errores: string[] }>) : null
}

export async function correrAnimatic(
  P: Pick<Puertos, 'video' | 'guardarArchivos' | 'ahora'>,
  enc: { id: string; client_id: string; estado_del_motor: Estado },
  pl: Pick<Plantilla, 'limites'>,
): Promise<{ res: ResultadoDePaso }> {
  const resolucion = resolucionDelBorrador(pl.limites)
  const relacion = texto(((pl.limites?.video ?? {}) as { relacion?: unknown }).relacion, RELACION_DEL_ANIMATIC_POR_OMISION)
  const sale = (a: AnimaticDelEncargo) => ({ res: { costo_usd: 0, artefacto: a as unknown as Record<string, unknown> } })
  if (!animaticEncendido(pl)) return sale(omitido(resolucion, relacion, OMITIDO_ANIMATIC_APAGADO))
  const e = enc.estado_del_motor
  const ik = datos(e, PASO_IMAGENES_CLAVE) as unknown as ImagenesClave | undefined
  if (!ik || ik.fase !== 'borrador' || !ik.propuestas?.length) return sale(omitido(resolucion, relacion, OMITIDO_SIN_PROPUESTAS))
  const sonidos = sonidosDe(e)
  if (!sonidos) return sale(omitido(resolucion, relacion, OMITIDO_SIN_SONIDO))

  const propuestas: AnimaticDeLaPropuesta[] = []
  let simuladas = 0
  for (const s of sonidos) {
    if ('errores' in s) { propuestas.push(nada(s.id, `sin sonido: ${s.errores.join(' · ')}`)); continue }
    const img = ik.propuestas.find((x) => x.id === s.id)
    if (!img) { propuestas.push(nada(s.id, 'la propuesta no tiene imágenes clave')); continue }
    const a = armarAnimatic(img, s)
    if (!a.ok) { propuestas.push(nada(s.id, a.errores.join(' · '))); continue }
    // en ensayo las imágenes son de práctica: no se une, se registra un video simulado
    if (a.clips.every((c) => c.url.startsWith(PREFIJO_DRY))) {
      simuladas++
      propuestas.push({ id: s.id, url: `${PREFIJO_DRY}animatic-${encodeURIComponent(s.id)}.mp4`, costo_usd: 0, segundos: a.segundos, cuadros: a.clips.length })
      continue
    }
    if (!P.video?.unir) { propuestas.push(nada(s.id, 'el unidor de video no está conectado')); continue }
    const u = await P.video.unir(pedidoDelAnimatic(a, { relacion, resolucion }))
    if (!u.ok) { propuestas.push(nada(s.id, `no se pudo unir: ${u.error}`)); continue }
    const nombre = `animatic-${s.id}-${P.ahora().getTime()}.mp4`
    const g = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}`, [{ nombre, bytes: u.bytes, tipo: 'video/mp4' }])
    if (!g.ok) { propuestas.push(nada(s.id, `no se pudo guardar: ${g.error}`)); continue }
    propuestas.push({ id: s.id, url: g.urls[nombre], costo_usd: 0, segundos: a.segundos, cuadros: a.clips.length })
  }
  return sale({ fase: 'borrador', resolucion, relacion, propuestas, costo_usd: 0, ...(simuladas && simuladas === propuestas.length ? { simulado: true } : {}) })
}
