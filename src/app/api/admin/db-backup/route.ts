/**
 * POST /api/admin/db-backup
 *
 * Weekly DB backup endpoint · pure-JS Postgres dump → Supabase Storage.
 *
 * Vercel functions do not ship pg_dump as a system binary, so this uses the
 * node-postgres (`pg`) client to enumerate BASE TABLEs in the relevant
 * schemas, serialize their rows as INSERT statements, gzip the result, and
 * upload to the `db-backups` Supabase Storage bucket.
 *
 * Schema-level DDL (CREATE TABLE, functions, RLS) is NOT included — that
 * lives in supabase/migrations/ under source control. This dump is for
 * row-data recovery only.
 *
 * Auth · `x-api-key` header must equal `process.env.INTERNAL_API_KEY`
 * (same pattern as /api/agents/run-sdk · timing-safe compare).
 *
 * Required env vars:
 *   INTERNAL_API_KEY           caller auth
 *   SUPABASE_DB_URL            postgresql://postgres:<pw>@db.<proj>.supabase.co:5432/postgres
 *   NEXT_PUBLIC_SUPABASE_URL   for the Storage client (used by getSupabaseAdmin)
 *   SUPABASE_SERVICE_ROLE_KEY  for the Storage upload (bypass RLS)
 *
 * Storage bucket requirements:
 *   name        = "db-backups"
 *   public      = false
 *   size limit  = 500 MB
 *   MIME types  = application/gzip
 */
import { NextResponse } from 'next/server'
import * as Sentry from '@sentry/nextjs'
import { Client } from 'pg'
import { createWriteStream, readFileSync, statSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { checkInternalKey } from '@/lib/internal-auth'
import { getSupabaseAdmin } from '@/lib/supabase'
import { CABECERA_DE_SESION, volcarTodo } from '@/lib/db-backup/volcado'
import { conectarConReintentos, escribirEnPartes, LIMITE_DE_LA_BODEGA, nombreDeParte } from '@/lib/db-backup/partes'

export const runtime = 'nodejs'
export const maxDuration = 800
// La base vive en eu-west-1 (Irlanda): la función corre en Dublín para que cada ida y vuelta del volcado cueste milisegundos, no ~80 ms desde EE. UU.
export const preferredRegion = 'dub1'

const BUCKET_NAME = 'db-backups'

// Schemas managed by Postgres or Supabase platform internals. We never dump
// them — they are recreated from extensions/migrations on restore.
const EXCLUDED_SCHEMAS = new Set([
  'pg_catalog',
  'pg_toast',
  'information_schema',
  'extensions',
  'graphql',
  'graphql_public',
  'realtime',
  'storage',
  'vault',
  'auth',
  'net',
  'pgsodium',
  'pgsodium_masks',
  'cron',
  'supabase_functions',
  'supabase_migrations',
])

function isoStamp(): string {
  // 2026-05-14T15-32-08 (drop millis · colon-safe for filenames)
  return new Date()
    .toISOString()
    .replace(/\.\d{3}Z$/, '')
    .replace(/:/g, '-')
}

interface TableInfo {
  schema: string
  name: string
}

async function listTables(pg: Client): Promise<TableInfo[]> {
  const result = await pg.query<{ table_schema: string; table_name: string }>(
    `SELECT table_schema, table_name
     FROM information_schema.tables
     WHERE table_type = 'BASE TABLE'
       AND table_schema NOT LIKE 'pg_temp_%'
       AND table_schema NOT LIKE 'pg_toast_temp_%'
     ORDER BY table_schema, table_name`,
  )
  return result.rows
    .filter((r) => !EXCLUDED_SCHEMAS.has(r.table_schema))
    .map((r) => ({ schema: r.table_schema, name: r.table_name }))
}

export async function POST(request: Request) {
  const auth = checkInternalKey(request)
  if (!auth.ok) {
    return NextResponse.json(
      { error: 'unauthorized', code: 'E-AUTH-001', detail: auth.reason },
      { status: 401 },
    )
  }

  const dbUrl = process.env.SUPABASE_DB_URL
  if (!dbUrl) {
    Sentry.captureMessage('db-backup: SUPABASE_DB_URL not configured', {
      level: 'error',
      tags: { category: 'db_backup' },
    })
    return NextResponse.json(
      { success: false, error: 'SUPABASE_DB_URL env var missing' },
      { status: 500 },
    )
  }

  const stamp = isoStamp()
  const filename = `db-backup-${stamp}`
  const tmpDe = (n: number) => join('/tmp', `${filename}-parte-${n}.sql.gz`)
  const tmpEscritos: string[] = []

  const nuevoCliente = () => new Client({
    connectionString: dbUrl,
    ssl: dbUrl.includes('supabase.co') ? { rejectUnauthorized: false } : undefined,
    statement_timeout: 240_000,
    query_timeout: 240_000,
  })
  let pg: Client | null = null

  try {
    // 27-dic: el pooler respondió una vez «EAUTHQUERY … connection to database not available» (la base sin memoria) y el respaldo se perdió
    const conexion = await conectarConReintentos(nuevoCliente)
    pg = conexion.cliente

    const tables = await listTables(pg)

    // STREAMING: cada lote de filas pasa por gzip y baja a /tmp en cuanto está listo. En memoria vive un lote,
    // no los ~236 MB de la base (antes: string gigante + Buffer + gzipSync → la función moría por memoria).
    // EN PARTES de menos de 40 MB: la bodega no acepta archivos de más de 50 MB y el respaldo ya pesa más (ver partes.ts).
    const partes = escribirEnPartes({
      abrir: (n) => { const ruta = tmpDe(n); tmpEscritos.push(ruta); return createWriteStream(ruta) },
      cabecera: (n) => (n === 1 ? '' : `-- Zero Risk · weekly DB backup · parte ${n} (continúa la ${n - 1})\n${CABECERA_DE_SESION}\n\n`),
    })
    const volcado = await volcarTodo(pg as never, tables, partes.escribir)
    const bytesPorParte = await partes.cerrar()
    const totalRows = volcado.filas
    const total = bytesPorParte.length
    const subidas: Array<{ archivo: string; bytes: number }> = []
    for (let n = 1; n <= total; n++) {
      const bytes = statSync(tmpDe(n)).size
      if (bytes >= LIMITE_DE_LA_BODEGA) throw new Error(`la parte ${n} pesa ${bytes} bytes: no cabe en la bodega (${LIMITE_DE_LA_BODEGA})`)
      subidas.push({ archivo: nombreDeParte(stamp, n, total), bytes })
    }
    const sizeBytes = subidas.reduce((s, p) => s + p.bytes, 0)

    const supabase = getSupabaseAdmin()
    for (let n = 1; n <= total; n++) {
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(subidas[n - 1].archivo, readFileSync(tmpDe(n)), {
          contentType: 'application/gzip',
          upsert: false,
        })
      if (uploadError) {
        throw new Error(`Storage upload failed (parte ${n} de ${total}): ${uploadError.message}`)
      }
    }

    const incompleto = volcado.tablas_con_error.length > 0
    if (incompleto) {
      Sentry.captureMessage('db-backup: respaldo INCOMPLETO', {
        level: 'error',
        tags: { category: 'db_backup' },
        extra: { tablas_con_error: volcado.tablas_con_error.slice(0, 20) },
      })
    }
    return NextResponse.json({
      success: !incompleto,
      ...(incompleto ? { partial: true, tables_failed: volcado.tablas_con_error } : {}),
      filename,
      size_bytes: sizeBytes,
      uploaded_at: new Date().toISOString(),
      storage_path: `${BUCKET_NAME}/${filename}`,
      partes: subidas,
      tables_dumped: tables.length,
      rows_dumped: totalRows,
      intentos_de_conexion: conexion.intentos,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    Sentry.captureException(
      err instanceof Error ? err : new Error(msg),
      { tags: { category: 'db_backup' } },
    )
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 },
    )
  } finally {
    for (const ruta of tmpEscritos) {
      try { unlinkSync(ruta) } catch { /* best-effort */ }
    }
    try { await pg?.end() } catch { /* best-effort */ }
  }
}

export async function GET() {
  return NextResponse.json({
    endpoint: '/api/admin/db-backup',
    method: 'POST',
    runtime: 'nodejs',
    description:
      'Weekly DB backup · enumerates BASE TABLEs in the public/zero-risk schemas, serializes rows as INSERT statements, gzips, uploads to the "db-backups" Supabase Storage bucket. Schema DDL is excluded · restored from supabase/migrations/.',
    requires_env: [
      'INTERNAL_API_KEY',
      'SUPABASE_DB_URL',
      'NEXT_PUBLIC_SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
    ],
    storage: { bucket: BUCKET_NAME, contentType: 'application/gzip' },
  })
}
