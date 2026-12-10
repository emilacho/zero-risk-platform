/**
 * 10-dic · Sprint 3 · M6d «sonido» (CC3) · el KIT SONORO de un cliente, del lado de la plataforma.
 *  · `pedirKit`: `POST /kit` al servicio de voz (`services/voz`, M6b) → un zip con las tomas (.wav) y su `kit.lock.json`. Nada lanza.
 *  · `abrirZip`: lee ese zip (guardado o desinflado, lo que escribe `zipfile` de Python) con la biblioteca de Node, sin dependencias.
 *  · `leerLock`: del lock, por cada papel, lo que la mezcla necesita: el adelanto respecto del corte, el volumen, la distancia mínima y las tomas.
 *  · `semillaDelCliente`: cada cliente suena SIEMPRE igual y distinto de los demás: la semilla sale de su id (misma id → misma semilla → mismos bytes).
 * Diseño: zr-vault raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md
 */
import { createHash } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'
import type { ServicioDeVoz } from './cliente'

type Fetch = typeof fetch

/** el estilo y el logo de todos los clientes por ahora (los de `services/voz/voz/kit.py`) · la semilla es la de cada cliente */
export const ESTILO_DEL_KIT = 'launch'
export const LOGO_DEL_KIT = 'logo_sting/soft_bloom'
/** lo mismo que acepta el servicio (`SEMILLA_MAX`) */
export const SEMILLA_MAX = 1_000_000
/** un zip de kit no pasa de esto (el servicio corta en 40 MB) */
export const ZIP_MAX_BYTES = 40 * 1024 * 1024
export const LOCK = 'kit.lock.json'
/** lo que responde el almacén cuando el archivo ya está (mismo kit = mismos bytes: no es un error) */
export const YA_EXISTE = /already exists|duplicate|resource already/i

export interface PedidoDeKit { estilo: string; semilla: number; logo: string }

/** la semilla del cliente: 1..SEMILLA_MAX, fija para su id (nunca 0: esa deja las tomas «de fábrica», iguales para todos) */
export function semillaDelCliente(clientId: string): number {
  const h = createHash('sha256').update(`kit-sonoro:${clientId}`).digest()
  return (h.readUInt32BE(0) % SEMILLA_MAX) + 1
}

export function pedidoDelCliente(clientId: string): PedidoDeKit {
  return { estilo: ESTILO_DEL_KIT, semilla: semillaDelCliente(clientId), logo: LOGO_DEL_KIT }
}

/** la carpeta del kit en el almacén: cambia si cambia el estilo, la semilla o el logo (un kit nunca se pisa) */
export function carpetaDelKit(clientId: string, p: PedidoDeKit): string {
  return `oficina/${clientId}/kit-sonoro/${p.estilo}-${p.semilla}-${p.logo.replace(/[^a-z0-9]+/gi, '_')}`
}

/** el zip del kit · nada lanza */
export async function pedirKit(s: ServicioDeVoz, p: PedidoDeKit, f: Fetch = fetch, timeoutMs = 180_000): Promise<{ ok: true; zip: Buffer } | { ok: false; error: string }> {
  try {
    const r = await f(`${s.url}/kit`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-voz-key': s.llave }, body: JSON.stringify(p), signal: AbortSignal.timeout(timeoutMs) })
    if (!r.ok) {
      let detalle = ''
      try { const j = (await r.json()) as { error?: unknown }; detalle = typeof j.error === 'string' ? j.error : '' } catch { /* sin cuerpo legible */ }
      return { ok: false, error: `servicio de voz ${r.status} al pedir el kit${detalle ? `: ${detalle}` : ''}` }
    }
    const zip = Buffer.from(await r.arrayBuffer())
    if (zip.length < 22 || zip.length > ZIP_MAX_BYTES) return { ok: false, error: `el kit no es un zip de tamaño válido (${zip.length} bytes)` }
    return { ok: true, zip }
  } catch (e) {
    return { ok: false, error: `servicio de voz sin respuesta al pedir el kit: ${e instanceof Error ? e.message : String(e)}` }
  }
}

/**
 * los archivos de un zip (solo los métodos 0 «guardado» y 8 «desinflado», sin cifrar ni partes) · lanza si el zip no se entiende.
 * Lee el directorio central (la fuente fiable de tamaños y posiciones) y nunca acepta rutas con carpetas: el kit es plano.
 */
export function abrirZip(zip: Buffer): Map<string, Buffer> {
  let fin = -1
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 0xffff); i--) if (zip.readUInt32LE(i) === 0x06054b50) { fin = i; break }
  if (fin < 0) throw new Error('el zip no tiene directorio central')
  const total = zip.readUInt16LE(fin + 10)
  let p = zip.readUInt32LE(fin + 16)
  const salida = new Map<string, Buffer>()
  for (let k = 0; k < total; k++) {
    if (p + 46 > zip.length || zip.readUInt32LE(p) !== 0x02014b50) throw new Error('directorio central dañado')
    const banderas = zip.readUInt16LE(p + 8), metodo = zip.readUInt16LE(p + 10)
    const comprimido = zip.readUInt32LE(p + 20), largo = zip.readUInt32LE(p + 24)
    const ln = zip.readUInt16LE(p + 28), le = zip.readUInt16LE(p + 30), lc = zip.readUInt16LE(p + 32)
    const local = zip.readUInt32LE(p + 42)
    const nombre = zip.toString('utf8', p + 46, p + 46 + ln)
    p += 46 + ln + le + lc
    if (banderas & 1) throw new Error(`${nombre}: cifrado`)
    if (!/^[A-Za-z0-9._-]+$/.test(nombre)) throw new Error(`nombre no permitido en el kit: «${nombre}»`)
    if (local + 30 > zip.length || zip.readUInt32LE(local) !== 0x04034b50) throw new Error(`${nombre}: cabecera local dañada`)
    const ini = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    const crudo = zip.subarray(ini, ini + comprimido)
    if (crudo.length !== comprimido) throw new Error(`${nombre}: cortado`)
    const datos = metodo === 0 ? Buffer.from(crudo) : metodo === 8 ? inflateRawSync(crudo) : null
    if (!datos) throw new Error(`${nombre}: método ${metodo} no admitido`)
    if (datos.length !== largo) throw new Error(`${nombre}: el largo no coincide`)
    salida.set(nombre, datos)
  }
  return salida
}

/** lo que la mezcla necesita de un papel del kit */
export interface PapelDelLock { offset_ms: number; level_db: number; min_gap_ms: number; tomas: string[] }
export type LockDelKit = Record<string, PapelDelLock>

const num = (x: unknown, porOmision: number): number => (typeof x === 'number' && Number.isFinite(x) ? x : porOmision)

/** del `kit.lock.json` de earshot: los papeles encendidos con al menos una toma · los apagados (null) o sin tomas no entran · lanza si no es un lock */
export function leerLock(json: unknown): LockDelKit {
  const roles = json && typeof json === 'object' ? (json as { roles?: unknown }).roles : undefined
  if (!roles || typeof roles !== 'object' || Array.isArray(roles)) throw new Error('el lock del kit no trae papeles')
  const out: LockDelKit = {}
  for (const [papel, spec] of Object.entries(roles as Record<string, unknown>)) {
    if (!spec || typeof spec !== 'object') continue
    const s = spec as Record<string, unknown>
    const tomas = (Array.isArray(s.takes) ? s.takes : []).map((t) => (t && typeof t === 'object' ? (t as { file?: unknown }).file : undefined)).filter((x): x is string => typeof x === 'string' && /^[A-Za-z0-9._-]+\.wav$/.test(x))
    if (!tomas.length) continue
    out[papel] = { offset_ms: num(s.offset_ms, 0), level_db: num(s.level_db, 0), min_gap_ms: Math.max(0, num(s.min_gap_ms, 0)), tomas }
  }
  if (!Object.keys(out).length) throw new Error('el lock del kit no trae ningún papel con tomas')
  return out
}

/** el kit listo para mezclar: sus papeles y la dirección de cada toma en NUESTRO almacén */
export interface KitDelCliente { lock: LockDelKit; urls: Record<string, string>; carpeta: string; nuevo: boolean }

/**
 * el kit del cliente: si ya está en el almacén (su lock responde), se usa ese; si no, se pide UNA vez al servicio de voz y se guarda.
 * Las dependencias se inyectan (pruebas sin red ni base). Nada lanza.
 *  · `urlPublica(ruta)`: la dirección pública de un archivo del almacén de la oficina;
 *  · `guardar(carpeta, archivos)`: `guardarArchivos` de los puertos (no pisa: un kit con la misma carpeta ya es el mismo kit);
 *  · `servicio`: el de voz (`VOZ_URL` + `VOZ_KEY`); sin él y sin kit guardado, no hay kit.
 */
export async function kitDelCliente(clientId: string, d: {
  servicio: ServicioDeVoz | null
  urlPublica: (ruta: string) => string
  guardar: (carpeta: string, archivos: Array<{ nombre: string; bytes: Buffer; tipo: string }>) => Promise<{ ok: true; urls: Record<string, string> } | { ok: false; error: string }>
  f?: Fetch
}): Promise<({ ok: true } & KitDelCliente) | { ok: false; error: string }> {
  const f = d.f ?? fetch
  const pedido = pedidoDelCliente(clientId)
  const carpeta = carpetaDelKit(clientId, pedido)
  const urlsDe = (lock: LockDelKit) => Object.fromEntries(Object.values(lock).flatMap((p) => p.tomas).map((t) => [t, d.urlPublica(`${carpeta}/${t}`)]))
  try {
    const r = await f(d.urlPublica(`${carpeta}/${LOCK}`), { signal: AbortSignal.timeout(20_000) })
    if (r.ok) {
      const lock = leerLock(await r.json())
      return { ok: true, lock, urls: urlsDe(lock), carpeta, nuevo: false }
    }
  } catch { /* no está guardado o no se lee: se fabrica */ }
  if (!d.servicio) return { ok: false, error: 'el servicio de voz no está configurado (VOZ_URL + VOZ_KEY) y el cliente no tiene kit guardado' }
  const z = await pedirKit(d.servicio, pedido, f)
  if (!z.ok) return z
  let archivos: Map<string, Buffer>, lock: LockDelKit
  try {
    archivos = abrirZip(z.zip)
    const crudo = archivos.get(LOCK)
    if (!crudo) return { ok: false, error: 'el kit llegó sin kit.lock.json' }
    lock = leerLock(JSON.parse(crudo.toString('utf8')))
  } catch (e) {
    return { ok: false, error: `el kit no se pudo abrir: ${e instanceof Error ? e.message : String(e)}` }
  }
  const faltan = Object.values(lock).flatMap((p) => p.tomas).filter((t) => !archivos.has(t))
  if (faltan.length) return { ok: false, error: `el kit no trae ${faltan.length} toma(s) que su lock nombra (la primera, ${faltan[0]})` }
  // las tomas primero y el lock AL FINAL: un lock guardado significa kit completo (si se corta a mitad, la próxima vez se vuelve a fabricar)
  //   de a una: `guardarArchivos` se detiene en el primer error, y una toma que ya existe (de un intento cortado) no debe dejar fuera a las demás
  for (const [nombre, bytes] of [...archivos.entries()].filter(([n]) => n.endsWith('.wav'))) {
    const g = await d.guardar(carpeta, [{ nombre, bytes, tipo: 'audio/wav' }])
    if (!g.ok && !YA_EXISTE.test(g.error)) return { ok: false, error: `no se pudo guardar la toma ${nombre} del kit: ${g.error}` }
  }
  const g2 = await d.guardar(carpeta, [{ nombre: LOCK, bytes: archivos.get(LOCK)!, tipo: 'application/json' }])
  if (!g2.ok && !YA_EXISTE.test(g2.error)) return { ok: false, error: `no se pudo guardar el lock del kit: ${g2.error}` }
  return { ok: true, lock, urls: urlsDe(lock), carpeta, nuevo: true }
}
