/**
 * CARGA del material grabado del dueño (encargo 19 · Fase B). Por la puerta DEFINITIVA, sin atajo:
 *  1) los BYTES van directo al almacén privado `client-videos`, carpeta `dueno/<client_id>/` (llave de servicio);
 *  2) el REGISTRO entra por `POST /api/brain/alimentar/dueno` con `evento: 'material'` (la misma puerta que usará todo el mundo);
 *  3) al final, la ficha del EVENTO de entrega (cuántos archivos, cuánto pesan).
 * NUNCA transcribe ni describe: solo mueve y registra. US$ 0 de modelo.
 *
 * Correr SIEMPRE con doppler (secretos jamás por chat ni en el repo):
 *   doppler run -p zero-risk -c prd -- node scripts/ops/cargar-material-del-dueno.mjs \
 *     --carpeta "C:\\Users\\emili\\Desktop\\reel naufrago\\clips" --client <uuid> --base https://<dominio> \
 *     --carga-ref naufrago-clips-2026-12-01 [--real] [--solo 2]
 * Sin `--real` es ensayo (dry_run: true: NO sube bytes, NO escribe filas; muestra qué haría).
 * Pide: NEXT_PUBLIC_SUPABASE_URL (o SUPABASE_URL) + SUPABASE_SERVICE_ROLE_KEY + INTERNAL_API_KEY.
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { pathToFileURL } from 'node:url'

const arg = (nombre, porOmision = null) => {
  const i = process.argv.indexOf(`--${nombre}`)
  return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : porOmision
}
const tiene = (nombre) => process.argv.includes(`--${nombre}`)

const carpeta = arg('carpeta')
const clientId = arg('client')
const base = (arg('base') ?? '').replace(/\/$/, '')
const cargaRef = arg('carga-ref')
const real = tiene('real')
const solo = arg('solo') ? Number(arg('solo')) : null
const urlDeLaBase = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? '').replace(/\/$/, '')
const llaveDeServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
const llaveInterna = process.env.INTERNAL_API_KEY ?? ''
// la firma de la corrida es MANUAL y lo dice (carga piloto de clips, con papel en el vault): nada se disfraza de flujo n8n
const workflowId = `manual:carga-material-dueno:${cargaRef ?? 'sin-ref'}`
const ejecucionId = `carga:${new Date().toISOString()}`

const VIDEO = new Set(['.mp4', '.mov', '.m4v', '.webm'])
const tipoMime = (ext) => (ext === '.mov' ? 'video/quicktime' : ext === '.webm' ? 'video/webm' : 'video/mp4')

const sha256 = (ruta) => new Promise((resuelve, falla) => {
  const h = createHash('sha256')
  createReadStream(ruta).on('data', (t) => h.update(t)).on('end', () => resuelve(h.digest('hex'))).on('error', falla)
})

// nota 2 de CC5 (01-dic): un reintento NO vuelve a subir los 3,9 GB — si el objeto ya está en el almacén con el MISMO peso, se salta la subida
// (peso distinto ⇒ se sube igual con x-upsert: los bytes del almacén deben ser los del registro)
export async function pesoEnElAlmacen(path) {
  const destino = `${urlDeLaBase}/storage/v1/object/info/client-videos/${path.split('/').map(encodeURIComponent).join('/')}`
  const r = await fetch(destino, { headers: { apikey: llaveDeServicio, Authorization: `Bearer ${llaveDeServicio}` } }).catch(() => null)
  if (!r || !r.ok) return null
  const j = await r.json().catch(() => null)
  const n = Number(j?.size ?? j?.metadata?.size)
  return Number.isFinite(n) && n > 0 ? n : null
}

export async function subir(ruta, path, bytes, ext) {
  const destino = `${urlDeLaBase}/storage/v1/object/client-videos/${path.split('/').map(encodeURIComponent).join('/')}`
  const r = await fetch(destino, {
    method: 'POST',
    headers: { apikey: llaveDeServicio, Authorization: `Bearer ${llaveDeServicio}`, 'content-type': tipoMime(ext), 'x-upsert': 'true', 'content-length': String(bytes) },
    body: createReadStream(ruta), duplex: 'half',
  })
  if (!r.ok) throw new Error(`almacén ${r.status}: ${(await r.text()).slice(0, 300)}`) // corte: cuerpo de error del almacén acotado para el log · firma CC-CEREBRO 2026-12-01
}

export async function registrar(cuerpo, esReal = real) {
  const r = await fetch(`${base}/api/brain/alimentar/dueno`, {
    method: 'POST', headers: { 'x-api-key': llaveInterna, 'content-type': 'application/json' },
    body: JSON.stringify({ evento: 'material', dry_run: !esReal, workflow_id: workflowId, workflow_execution_id: ejecucionId, client_id: clientId, ...cuerpo }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`puerta ${r.status}: ${JSON.stringify(j)}`)
  return j
}

// un ARCHIVO del lote, de punta a punta: k1 — si el almacén ya tiene el objeto con el MISMO peso, NO se vuelve a subir
// (nota 2 de CC5); k2 — un 200 de la puerta que declara «no se pudo» retirar derivados es FALLA del archivo (nota 3 de CC5)
export async function cargarArchivo({ ruta, nombre, path, bytes, ext, hash, esReal }) {
  if (esReal) {
    const ya = await pesoEnElAlmacen(path)
    if (ya === bytes) console.log(`  · ${nombre} ya está en el almacén con el mismo peso: no se vuelve a subir`)
    else await subir(ruta, path, bytes, ext)
  }
  const r = await registrar({ accion: 'archivo', archivo: { nombre, path, bytes, hash_archivo: hash } }, esReal)
  // nota 3 de CC5 (01-dic): la puerta responde 200 declarando si el retiro de derivados falló; el CARGADOR lo trata como falla
  // (no se cierra la entrega con derivados viejos sin retirar; el reintento del registro cae en `repetido`, así que se dice AQUÍ)
  if (typeof r.derivados_retirados === 'string' && r.derivados_retirados.startsWith('no se pudo')) throw new Error(`registrado, pero los derivados del original cambiado quedaron SIN retirar: ${r.derivados_retirados}`)
  return r
}

async function principal() {
  if (!carpeta || !clientId || !base || !cargaRef) { console.error('faltan argumentos: --carpeta --client --base --carga-ref (y opcional --real, --solo N)'); process.exit(1) }
  if (!urlDeLaBase || !llaveDeServicio || !llaveInterna) { console.error('faltan credenciales en el entorno (correr con doppler): SUPABASE URL + SERVICE_ROLE + INTERNAL_API_KEY'); process.exit(1) }

  const nombres = (await readdir(carpeta)).filter((n) => VIDEO.has(extname(n).toLowerCase())).sort()
  const lote = Number.isInteger(solo) && solo > 0 ? nombres.slice(0, solo) : nombres // corte: --solo N es el ensayo con pocos archivos a propósito · firma CC-CEREBRO 2026-12-01
  console.log(`${lote.length} de ${nombres.length} archivos de video en ${carpeta} · ${real ? 'REAL' : 'ensayo (dry_run)'} · firma ${workflowId}`)

  let totalBytes = 0
  let dentro = 0
  const fallas = []
  for (const nombre of lote) {
    const ruta = join(carpeta, nombre)
    const info = await stat(ruta)
    const hash = await sha256(ruta)
    const path = `dueno/${clientId}/${nombre}`
    totalBytes += info.size
    try {
      const r = await cargarArchivo({ ruta, nombre, path, bytes: info.size, ext: extname(nombre).toLowerCase(), hash, esReal: real })
      dentro += 1
      console.log(`  ✔ ${nombre} · ${(info.size / 1024 ** 2).toFixed(1)} MB · ${r.repetido ? 'ya estaba (misma huella)' : r.actualizado ? 'original actualizado' : real ? 'dentro' : 'entraría'}`)
    } catch (e) {
      fallas.push({ nombre, detalle: String(e instanceof Error ? e.message : e) })
      console.error(`  ✖ ${nombre} · ${String(e instanceof Error ? e.message : e)}`)
    }
  }

  if (dentro > 0 && !fallas.length) {
    const ev = await registrar({ accion: 'evento', evento_entrega: { carga_ref: cargaRef, total_archivos: dentro, total_bytes: totalBytes, de_quien: 'el dueño (clips grabados)' } })
    console.log(`ficha del evento: ${JSON.stringify(ev)}`)
  } else if (fallas.length) {
    console.error(`NO se escribe la ficha del evento: ${fallas.length} archivos fallaron (se declara, no se tapa). Reintentar y recién entonces cerrar la entrega.`)
  }
  console.log(`fin · dentro ${dentro}/${lote.length} · ${(totalBytes / 1024 ** 3).toFixed(2)} GB · fallas ${fallas.length}`)
  process.exitCode = fallas.length ? 1 : 0
}

// como LÍNEA DE COMANDOS corre entero; importado (pruebas k1/k2 sin base viva) NO ejecuta nada
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await principal()
