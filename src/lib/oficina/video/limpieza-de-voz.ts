/**
 * 22-dic · Sprint 4 · S4-14 (2) · CC3 · LA LIMPIEZA DE VOZ del material que graba el cliente (DeepFilterNet, en el unidor de Railway). APAGADA, US$ 0.
 * Decisión (Emilio 18:09Z / 18:22Z, vía Lenovo 18:24Z): «tres salidas posibles: nada · suave (≈18 dB) · limpia; y la MEDIDA que el agente necesita para
 * decidir… Código = medir y aplicar; no decide.» El juicio (qué salida por toma y por qué) es del agente de CC5, que lee este artefacto.
 *
 * Contrato con CC5 (AJUSTE 22-dic 18:30Z, aceptado; `tonalidad_del_fondo` → `picos_del_fondo`, 20:xxZ):
 *   `limpieza_de_voz.datos = { tomas: [ TomaMedida | { toma, errores } ], version, huella, costo_usd: 0, omitido?, simulado?, aviso? }`
 *   TomaMedida = { toma (= `video_id` del material), nombre, fondo_db, voz_db, distancia_db, picos_del_fondo, nota_de_picos,
 *                  salidas: { nada (el original), suave, limpia } }
 *  · Solo las tomas que traen sonido. Una que falla queda `{ toma, errores }` y las demás siguen (su agente la deja en `nada`).
 *  · El paso va justo después de leer el material (`conLaLimpiezaDeVoz`); fuera de toda plantilla viva hasta que se encienda.
 */
import { datos } from '../ayudas'
import type { ResultadoDePaso } from '../motor'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import { ARTEFACTOS_DEL_GRABADO } from './paso-grabado'

export const FUNCION_LIMPIEZA_DE_VOZ = 'limpieza_de_voz'
export const ARTEFACTO_LIMPIEZA_DE_VOZ = 'limpieza_de_voz'
export const OMITIDO_APAGADO = 'la limpieza de voz está apagada (`limites.video.limpiar_voz`)'
export const OMITIDO_SIN_SONIDO = 'ninguna toma del material trae sonido'
export const AVISO_SIN_CONEXION = 'la limpieza de voz no está conectada al unidor: las tomas quedan con su sonido original'

export interface MedidaDeLaToma { fondo_db: number; voz_db: number; distancia_db: number; picos_del_fondo: number | null; nota_de_picos: string }
export interface TomaMedida extends MedidaDeLaToma { toma: string; nombre: string; salidas: { nada: string; suave: string; limpia: string } }
export interface LimpiezaDeVozDelEncargo {
  tomas: Array<TomaMedida | { toma: string; errores: string[] }>
  version: string | null
  huella: string | null
  costo_usd: 0
  omitido?: string
  simulado?: true
  aviso?: string
}

/** solo con `true` exacto (como los demás interruptores de la sala de video) */
export const limpiezaEncendida = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { limpiar_voz?: unknown }).limpiar_voz === true

/** el nombre de archivo de una toma: solo letras, números, guion y guion bajo */
// corte: solo el nombre del archivo en el almacén (la toma completa va en `toma`, sin cortar); 80 letras alcanzan para un video_id · firma CC3 2026-12-22
const nombreDeArchivo = (id: string) => id.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 80) || 'toma'

interface ClipConSonido { video_id: string; nombre: string; url: string }
function tomasConSonido(material: unknown): ClipConSonido[] {
  const clips = Array.isArray((material as { clips?: unknown })?.clips) ? ((material as { clips: unknown[] }).clips) : []
  const vistas = new Set<string>()
  const salida: ClipConSonido[] = []
  for (const c of clips) {
    const o = (c ?? {}) as Record<string, unknown>
    if (o.tiene_audio !== true || typeof o.video_id !== 'string' || !o.video_id || typeof o.url !== 'string' || !o.url || vistas.has(o.video_id)) continue
    vistas.add(o.video_id)
    salida.push({ video_id: o.video_id, nombre: typeof o.nombre === 'string' ? o.nombre : o.video_id, url: o.url })
  }
  return salida
}

export async function pasoDeLimpiezaDeVoz(
  P: Pick<Puertos, 'video' | 'guardarArchivos'>,
  enc: Pick<Encargo, 'id' | 'dry_run' | 'estado_del_motor'>,
  pl: Pick<Plantilla, 'limites'>,
): Promise<{ res: ResultadoDePaso }> {
  const sale = (a: LimpiezaDeVozDelEncargo) => ({ res: { costo_usd: 0, artefacto: a as unknown as Record<string, unknown> } })
  const base = { tomas: [], version: null, huella: null, costo_usd: 0 as const }
  if (!limpiezaEncendida(pl)) return sale({ ...base, omitido: OMITIDO_APAGADO })
  const lista = tomasConSonido(datos(enc.estado_del_motor, ARTEFACTOS_DEL_GRABADO.material))
  if (!lista.length) return sale({ ...base, omitido: OMITIDO_SIN_SONIDO })
  if (enc.dry_run) return sale({ ...base, simulado: true })
  const limpiar = P.video?.limpiarVoz ? P.video.limpiarVoz.bind(P.video) : null
  if (!limpiar) return sale({ ...base, aviso: AVISO_SIN_CONEXION })

  const tomas: LimpiezaDeVozDelEncargo['tomas'] = []
  let version: string | null = null, huella: string | null = null
  for (const t of lista) {
    let r: Awaited<ReturnType<typeof limpiar>>
    try { r = await limpiar({ url: t.url }) } catch (e) { r = { ok: false, error: e instanceof Error ? e.message : String(e) } }
    if (!r.ok) { tomas.push({ toma: t.video_id, errores: [`no se pudo limpiar: ${r.error}`] }); continue }
    const archivo = nombreDeArchivo(t.video_id)
    const g = await P.guardarArchivos(`limpieza-de-voz/${enc.id}`, [
      { nombre: `${archivo}-suave.m4a`, bytes: r.salidas.suave, tipo: 'audio/mp4' },
      { nombre: `${archivo}-limpia.m4a`, bytes: r.salidas.limpia, tipo: 'audio/mp4' },
    ])
    const suave = g.ok ? g.urls[`${archivo}-suave.m4a`] : undefined, limpia = g.ok ? g.urls[`${archivo}-limpia.m4a`] : undefined
    if (!g.ok || !suave || !limpia) { tomas.push({ toma: t.video_id, errores: [`no se pudo guardar lo limpiado: ${g.ok ? 'el almacén no devolvió las dos direcciones' : g.error}`] }); continue }
    version ??= r.version
    huella ??= r.huella
    tomas.push({ toma: t.video_id, nombre: t.nombre, ...r.medida, salidas: { nada: t.url, suave, limpia } })
  }
  return sale({ tomas, version, huella, costo_usd: 0 })
}

export const PASO_LIMPIEZA_DE_VOZ: Paso = {
  clave: FUNCION_LIMPIEZA_DE_VOZ, tipo: 'codigo', quien: 'sala', funcion: FUNCION_LIMPIEZA_DE_VOZ, condicion: { tipo: 'siempre' },
  entrada: [ARTEFACTOS_DEL_GRABADO.material], salida_artefacto: ARTEFACTO_LIMPIEZA_DE_VOZ, tope_usd: 0,
}

/**
 * 22-dic · tramo C · la voz elegida en el pedido del unidor: cada corte del material grabado (con `desde`) cuya toma está en `porUrlOriginal`
 * (dirección original → versión elegida, lo arma la elección de CC5; «nada» no aparece) lleva `audio`. Lo demás queda igual, sin `audio`.
 */
export function conElAudioElegido<C extends { url: string; desde?: number }>(clips: C[], porUrlOriginal: Readonly<Record<string, string>>): Array<C & { audio?: string }> {
  return clips.map((c) => {
    const elegido = c.desde !== undefined ? porUrlOriginal[c.url] : undefined
    return typeof elegido === 'string' && elegido ? { ...c, audio: elegido } : c
  })
}

/** el paso, justo después de leer el material grabado (una sola vez); sin ese paso, la lista queda igual */
export function conLaLimpiezaDeVoz(pasos: Paso[]): Paso[] {
  if (pasos.some((p) => p.funcion === FUNCION_LIMPIEZA_DE_VOZ)) return pasos
  const i = pasos.findIndex((p) => p.funcion === 'leer_material_grabado')
  if (i < 0) return pasos
  return pasos.flatMap((p, j) => (j === i ? [p, PASO_LIMPIEZA_DE_VOZ] : [p]))
}
