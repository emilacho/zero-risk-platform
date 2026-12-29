/**
 * 29-dic · DALE Emilio «arreglar el respaldo» (CC3). El respaldo semanal falló del 15-nov al 27-dic:
 *  (1) pesaba 43 MB y crecía, y la bodega no acepta archivos de más de 50 MB → ahora se guarda en PARTES de < 40 MB, cada una abrible sola;
 *  (2) el 27-dic la conexión falló una vez de paso (EAUTHQUERY) → ahora reintenta con un cliente nuevo;
 *  (3) el flujo de n8n cortaba en el 500 y nunca avisaba → ahora la falla sigue por el camino del aviso.
 * Corre la ruta REAL con una base y una bodega falsas, y el código REAL de los nodos de n8n.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { PassThrough } from 'node:stream'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as mockeado from '../src/lib/db-backup/partes'
import { CABECERA_DE_SESION, TROZO_MAXIMO, volcarTabla, type Consulta } from '../src/lib/db-backup/volcado'
import { construirFlujo, NODO_AVISO, NODO_CIERRE, NODO_RESPALDO } from '../scripts/worker-staging/VHmEAgsBhRd5ymgM/construir-falla-que-avisa.mjs'

// la ruta usa partes.ts con el corte chico (vi.mock más abajo); las pruebas de la biblioteca usan la REAL
const real = await vi.importActual<typeof mockeado>('../src/lib/db-backup/partes')
const { conectarConReintentos, CORTE_POR_PARTE, escribirEnPartes, ESPERAS_DE_CONEXION_MS, LIMITE_DE_LA_BODEGA, nombreDeParte } = real

/** texto que casi no se comprime (para que las partes crezcan rápido en la prueba) */
const ruido = (n: number, semilla: number) => {
  let x = semilla
  let s = ''
  for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; s += String.fromCharCode(33 + (x % 90)) }
  return s
}
function destinosEnMemoria() {
  const partes: Buffer[][] = []
  const abrir = (n: number) => {
    const p = new PassThrough()
    partes[n - 1] = []
    p.on('data', (c: Buffer) => partes[n - 1].push(c))
    return p
  }
  return { abrir, contenido: () => partes.map((b) => Buffer.concat(b)) }
}

describe('escribirEnPartes', () => {
  it('🔴 reparte en varias partes .gz, cada una se abre SOLA, ningún bloque se parte y juntas dan todo, en orden', async () => {
    const d = destinosEnMemoria()
    const p = escribirEnPartes({ abrir: d.abrir, corte: 20_000, cabecera: (n) => (n === 1 ? '' : `-- parte ${n}\n`) })
    const bloques = Array.from({ length: 80 }, (_, i) => `INSERT ${i} ${ruido(3000, i + 1)};\n`)
    for (const b of bloques) await p.escribir(b)
    const bytes = await p.cerrar()
    const archivos = d.contenido()
    expect(archivos.length).toBeGreaterThan(2)
    expect(bytes).toEqual(archivos.map((a) => a.length))
    const textos = archivos.map((a) => zlib.gunzipSync(a).toString('utf8'))
    textos.forEach((t, i) => { if (i > 0) expect(t.startsWith(`-- parte ${i + 1}\n`)).toBe(true) })
    const sinCabecera = textos.map((t, i) => (i === 0 ? t : t.slice(`-- parte ${i + 1}\n`.length)))
    expect(sinCabecera.join('')).toBe(bloques.join(''))
    for (const t of sinCabecera) expect(t.split(';\n').filter(Boolean).every((s) => /^INSERT \d+ /.test(s))).toBe(true)
    // el compresor avisa sus bytes con atraso (a lo más un trozo de salida de zlib, 16 KB) más el último bloque: frente a 10 MB de margen real, nada
    for (const b of bytes) expect(b).toBeLessThan(20_000 + 16_384 + 6_000)
  })
  it('🔴 con poco para escribir queda UNA sola parte, y sin nada escrito igual deja un .gz válido', async () => {
    const d = destinosEnMemoria()
    const p = escribirEnPartes({ abrir: d.abrir, corte: 20_000 })
    await p.escribir('hola\n')
    expect(await p.cerrar()).toHaveLength(1)
    expect(zlib.gunzipSync(d.contenido()[0]).toString()).toBe('hola\n')
    const v = destinosEnMemoria()
    const vacia = escribirEnPartes({ abrir: v.abrir })
    expect(await vacia.cerrar()).toHaveLength(1)
    expect(zlib.gunzipSync(v.contenido()[0]).toString()).toBe('')
  })
  it('🔴 si el destino falla, el error sube (no queda un respaldo cortado que parezca bueno)', async () => {
    const p = escribirEnPartes({ abrir: () => { const s = new PassThrough(); setTimeout(() => s.destroy(new Error('disco lleno')), 0); return s } })
    await expect((async () => { for (let i = 0; i < 50; i++) { await p.escribir(ruido(50_000, i)); await new Promise((r) => setTimeout(r, 1)) } await p.cerrar() })()).rejects.toThrow(/disco lleno/)
  })
  it('🔴 si el destino falla justo al cerrar (lo último no se guardó), cerrar() falla', async () => {
    const p = escribirEnPartes({ abrir: () => { const s = new PassThrough(); s.resume(); s.on('prefinish', () => s.destroy(new Error('no se pudo guardar el final'))); return s } })
    await p.escribir('INSERT 1;\n')
    await expect(p.cerrar()).rejects.toThrow(/no se pudo guardar el final/)
  })
  it('🔴 el corte deja margen frente a lo que acepta la bodega (50 MB medidos el 29-dic)', () => {
    expect(LIMITE_DE_LA_BODEGA).toBe(52_428_800)
    expect(CORTE_POR_PARTE).toBe(40 * 1024 * 1024)
    expect(LIMITE_DE_LA_BODEGA - CORTE_POR_PARTE).toBeGreaterThanOrEqual(8 * TROZO_MAXIMO)
    expect(nombreDeParte('2026-12-29T16-00-00', 2, 3)).toBe('db-backup-2026-12-29T16-00-00-parte-2-de-3.sql.gz')
  })
})

describe('volcarTabla · lotes de filas grandes van en trozos', () => {
  it('🔴 un lote de filas de 300 KB se manda en trozos de ~1 MB, sin partir ninguna sentencia', async () => {
    const filas = Array.from({ length: 20 }, (_, i) => ({ id: i, motor: ruido(300_000, i + 7) }))
    let cursor = 0
    const pg: Consulta = {
      async query(t: string) {
        if (t.startsWith('FETCH')) { const r = filas.slice(cursor, cursor + 1000); cursor += 1000; return { rows: r } }
        return { rows: [] }
      },
    }
    const trozos: string[] = []
    const r = await volcarTabla(pg, { schema: 'public', name: 'grande' }, async (t) => { trozos.push(t) })
    expect(r.filas).toBe(20)
    const inserts = trozos.filter((t) => t.startsWith('INSERT'))
    expect(inserts.length).toBeGreaterThan(3)
    for (const t of inserts) {
      expect(t.length).toBeLessThan(TROZO_MAXIMO + 310_000)
      expect(t.endsWith(');\n')).toBe(true)
    }
    expect(inserts.join('').split('\n').filter(Boolean)).toHaveLength(20)
  })
})

describe('conectarConReintentos', () => {
  const cliente = (falla: boolean, log: string[], i: number) => ({
    connect: async () => { log.push(`connect ${i}`); if (falla) throw new Error('(EAUTHQUERY) authentication query failed: connection to database not available') },
    end: async () => { log.push(`end ${i}`) },
  })
  it('🔴 si falla de paso, reintenta con un cliente NUEVO, cierra el que falló y espera entre intentos', async () => {
    const log: string[] = []
    const esperas: number[] = []
    let n = 0
    const r = await conectarConReintentos(() => { n++; return cliente(n < 3, log, n) }, ESPERAS_DE_CONEXION_MS, async (ms) => { esperas.push(ms) })
    expect(r.intentos).toBe(3)
    expect(log).toEqual(['connect 1', 'end 1', 'connect 2', 'end 2', 'connect 3'])
    expect(esperas).toEqual([5_000, 20_000])
  })
  it('🔴 a la primera no espera; si todos fallan, sube el error con el número de intentos', async () => {
    const log: string[] = []
    const esperas: number[] = []
    expect((await conectarConReintentos(() => cliente(false, log, 1), [5, 5], async (ms) => { esperas.push(ms) })).intentos).toBe(1)
    expect(esperas).toEqual([])
    await expect(conectarConReintentos(() => cliente(true, log, 9), [1, 1], async () => {})).rejects.toThrow(/en 3 intentos: \(EAUTHQUERY\)/)
  })
})

// ── la ruta REAL, con base, bodega y /tmp falsos ──
const estado = vi.hoisted(() => ({ subidas: [] as Array<{ nombre: string; bytes: Buffer; tipo: string }>, falloSubida: null as string | null, conexionesQueFallan: 0, conectados: 0, filas: 0, tmp: '', limite: 0 }))
vi.mock('pg', () => {
  class Client {
    async connect() { if (estado.conexionesQueFallan > 0) { estado.conexionesQueFallan--; throw new Error('(EAUTHQUERY) authentication query failed: connection to database not available') } estado.conectados++ }
    async end() {}
    cursor = 0
    async query(t: string) {
      if (t.includes('information_schema.tables')) return { rows: [{ table_schema: 'public', table_name: 'oficina_encargos' }, { table_schema: 'auth', table_name: 'users' }] }
      if (t.startsWith('FETCH')) {
        const n = Math.min(1000, estado.filas - this.cursor)
        const rows = Array.from({ length: Math.max(0, n) }, (_, i) => ({ id: this.cursor + i, motor: ruido(2_000, this.cursor + i) }))
        this.cursor += Math.max(0, n)
        return { rows }
      }
      return { rows: [] }
    }
  }
  return { Client, default: { Client } }
})
vi.mock('@/lib/supabase', () => ({
  getSupabaseAdmin: () => ({ storage: { from: () => ({ upload: async (nombre: string, bytes: Buffer, op: { contentType: string }) => {
    if (estado.falloSubida && nombre.includes(estado.falloSubida)) return { error: { message: 'The object exceeded the maximum allowed size' } }
    estado.subidas.push({ nombre, bytes: Buffer.from(bytes), tipo: op.contentType }); return { error: null }
  } }) } }),
}))
vi.mock('@/lib/internal-auth', () => ({ checkInternalKey: () => ({ ok: true }) }))
vi.mock('@sentry/nextjs', () => ({ captureMessage: () => {}, captureException: () => {} }))
vi.mock('@/lib/db-backup/partes', async (original) => {
  const real = await original<typeof import('../src/lib/db-backup/partes')>()
  // la prueba corta las partes en 150 KB (en producción 40 MB) y no espera entre intentos
  return { ...real, get LIMITE_DE_LA_BODEGA() { return estado.limite || real.LIMITE_DE_LA_BODEGA }, escribirEnPartes: (op: Parameters<typeof real.escribirEnPartes>[0]) => real.escribirEnPartes({ ...op, corte: 150_000 }), conectarConReintentos: (c: Parameters<typeof real.conectarConReintentos>[0]) => real.conectarConReintentos(c, [1, 1], async () => {}) }
})
vi.mock('node:path', async (original) => {
  const real = await original<typeof import('node:path')>()
  const join = (...a: string[]) => (a[0] === '/tmp' ? real.join(estado.tmp, ...a.slice(1)) : real.join(...a))
  return { ...real, join, default: { ...real, join } }
})

describe('POST /api/admin/db-backup · la ruta real', () => {
  beforeEach(() => {
    estado.subidas = []; estado.falloSubida = null; estado.conexionesQueFallan = 0; estado.conectados = 0; estado.filas = 0; estado.limite = 0
    estado.tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'respaldo-'))
    process.env.SUPABASE_DB_URL = 'postgresql://u:p@aws-0-eu-west-1.pooler.supabase.com:5432/postgres'
  })
  const correr = async () => {
    const { POST } = await import('../src/app/api/admin/db-backup/route')
    const r = await POST(new Request('http://x/api/admin/db-backup', { method: 'POST' }))
    return { status: r.status, cuerpo: (await r.json()) as Record<string, any> }
  }
  it('🔴 un respaldo grande sube en VARIAS partes, cada una abre sola con sus filas, y no queda nada en /tmp', async () => {
    estado.filas = 900
    const { status, cuerpo } = await correr()
    expect(status).toBe(200)
    expect(cuerpo.success).toBe(true)
    const total = estado.subidas.length
    expect(total).toBeGreaterThan(2)
    expect(estado.subidas.map((s) => s.nombre)).toEqual(Array.from({ length: total }, (_, i) => nombreDeParte(cuerpo.filename.replace(/^db-backup-/, ''), i + 1, total)))
    expect(cuerpo.partes.map((p: { archivo: string }) => p.archivo)).toEqual(estado.subidas.map((s) => s.nombre))
    expect(cuerpo.size_bytes).toBe(estado.subidas.reduce((s, x) => s + x.bytes.length, 0))
    expect(cuerpo.rows_dumped).toBe(900)
    let filas = 0
    estado.subidas.forEach((s, i) => {
      expect(s.tipo).toBe('application/gzip')
      const t = zlib.gunzipSync(s.bytes).toString('utf8')
      if (i > 0) expect(t).toContain(CABECERA_DE_SESION)
      filas += t.split('\n').filter((l) => l.startsWith('INSERT INTO "public"."oficina_encargos"')).length
    })
    expect(filas).toBe(900)
    expect(fs.readdirSync(estado.tmp)).toEqual([])
  })
  it('🔴 si la conexión falla de paso (EAUTHQUERY), reintenta y el respaldo sale', async () => {
    estado.filas = 10; estado.conexionesQueFallan = 2
    const { status, cuerpo } = await correr()
    expect(status).toBe(200)
    expect(cuerpo.intentos_de_conexion).toBe(3)
    expect(estado.subidas).toHaveLength(1)
  })
  it('🔴 si la conexión falla siempre, responde 500 con el error (para que el flujo avise)', async () => {
    estado.conexionesQueFallan = 99
    const { status, cuerpo } = await correr()
    expect(status).toBe(500)
    expect(cuerpo).toMatchObject({ success: false })
    expect(cuerpo.error).toMatch(/EAUTHQUERY/)
  })
  it('🔴 una parte que no cabe en la bodega NO se sube: 500 diciendo cuál y cuánto pesa, y nada en la bodega', async () => {
    estado.filas = 900; estado.limite = 50_000
    const { status, cuerpo } = await correr()
    expect(status).toBe(500)
    expect(cuerpo.error).toMatch(/la parte 1 pesa \d+ bytes: no cabe en la bodega \(50000\)/)
    expect(estado.subidas).toEqual([])
    expect(fs.readdirSync(estado.tmp)).toEqual([])
  })
  it('🔴 si una parte no sube, responde 500 diciendo cuál, y limpia /tmp', async () => {
    estado.filas = 900; estado.falloSubida = '-parte-2-de-'
    const { status, cuerpo } = await correr()
    expect(status).toBe(500)
    expect(cuerpo.error).toMatch(/parte 2 de \d+/)
    expect(fs.readdirSync(estado.tmp)).toEqual([])
  })
})

// ── el flujo de n8n ──
type Nodo = { name: string; type: string; onError?: string; parameters: Record<string, any> }
type Flujo = { nodes: Nodo[]; connections: Record<string, unknown> }
const DIR = path.join(process.cwd(), 'scripts/worker-staging/VHmEAgsBhRd5ymgM')
const VIVO: Flujo = JSON.parse(fs.readFileSync(path.join(DIR, 'respaldo-VIVO-2026-12-29.json'), 'utf8'))
const ARREGLADO: Flujo = JSON.parse(fs.readFileSync(path.join(DIR, 'respaldo-ARREGLADO-2026-12-29.json'), 'utf8'))
const nodo = (f: Flujo, n: string) => f.nodes.find((x) => x.name === n)!
const Fn = Function as unknown as new (...a: string[]) => (...a: unknown[]) => Array<{ json: Record<string, any> }>
const correrNodo = (f: Flujo, n: string, respaldo: unknown) =>
  new Fn('$', '$workflow', '$execution', nodo(f, n).parameters.jsCode)((x: string) => ({ first: () => ({ json: x === NODO_RESPALDO ? respaldo : { to_delete_count: 0 } }) }), { id: 'VHmEAgsBhRd5ymgM' }, { id: '1' })[0].json

describe('n8n VHmEAgsBhRd5ymgM · la falla del respaldo llega al aviso', () => {
  it('🔴 el arreglado es exactamente lo que construye el guion desde la foto viva', () => {
    expect(construirFlujo(VIVO)).toEqual(ARREGLADO)
  })
  it('🔴 la foto viva DESPUÉS de aplicar (CC7, 29-dic 17:23Z) tiene los mismos nodos y conexiones que el arreglado', () => {
    const APLICADO: Flujo & { active?: boolean } = JSON.parse(fs.readFileSync(path.join(DIR, 'respaldo-VIVO-2026-12-29-aplicado.json'), 'utf8'))
    const sinLugar = (f: Flujo) => f.nodes.map(({ id, position, ...r }: Nodo & { id?: string; position?: unknown }) => r).sort((p, q) => (p.name < q.name ? -1 : 1))
    expect(sinLugar(APLICADO)).toEqual(sinLugar(ARREGLADO))
    expect(APLICADO.connections).toEqual(ARREGLADO.connections)
    expect(APLICADO.active).toBe(true)
    expect(nodo(APLICADO, NODO_RESPALDO).onError).toBe('continueRegularOutput')
  })
  it('🔴 «Execute pg_dump» ya no corta la corrida: un 500 o la falta de respuesta siguen hacia «¿Es una falla?»', () => {
    const r = nodo(ARREGLADO, NODO_RESPALDO)
    expect(r.onError).toBe('continueRegularOutput')
    expect(r.parameters.options.response.response.neverError).toBe(true)
    expect(r.parameters.options.timeout).toBe(800000)
    expect(nodo(VIVO, NODO_RESPALDO).onError).toBeUndefined()
    const si = nodo(ARREGLADO, '¿Es una falla? · solo eso va a #alertas').parameters.conditions.boolean[0].value1
    expect(si).toBe("={{ $('Execute pg_dump').first().json.success !== true }}")
    expect(ARREGLADO.connections).toEqual(VIVO.connections)
  })
  it('🔴 el aviso lleva el error real, venga como texto (500 de la ruta) o como objeto (sin respuesta)', () => {
    const texto = correrNodo(ARREGLADO, NODO_AVISO, { success: false, error: 'Storage upload failed (parte 2 de 3): The object exceeded the maximum allowed size' })
    expect(texto.pedido.detalle).toMatch(/^Storage upload failed \(parte 2 de 3\)/)
    const objeto = correrNodo(ARREGLADO, NODO_AVISO, { error: { message: '(EAUTHQUERY) authentication query failed', name: 'NodeApiError' } })
    expect(objeto.pedido.detalle).toMatch(/^\(EAUTHQUERY\) authentication query failed/)
    expect(objeto.pedido.clave).toBe('n8n:VHmEAgsBhRd5ymgM:copia')
    // antes, el objeto salía como «[object Object]»
    expect(correrNodo(VIVO, NODO_AVISO, { error: { message: 'x' } }).pedido.detalle).toMatch(/^\[object Object\]/)
  })
  it('🔴 el cierre cuenta las partes del respaldo', () => {
    const c = correrNodo(ARREGLADO, NODO_CIERRE, { success: true, filename: 'db-backup-2026-12-29T16-00-00', partes: [{}, {}, {}], size_bytes: 3 * 1024 * 1024, tables_dumped: 300, rows_dumped: 9 })
    expect(c.pedido.nota).toContain('partes=3')
    expect(c.pedido.accion).toBe('cerrar')
  })
  it('🔴 solo cambian esos tres nodos', () => {
    const otros = (f: Flujo) => f.nodes.filter((n) => ![NODO_RESPALDO, NODO_AVISO, NODO_CIERRE].includes(n.name))
    expect(otros(ARREGLADO)).toEqual(otros(VIVO))
    expect({ ...ARREGLADO, nodes: [] }).toEqual({ ...VIVO, nodes: [] })
  })
  it('🔴 una foto distinta no se transforma a ciegas', () => {
    const otra = structuredClone(VIVO)
    nodo(otra, NODO_AVISO).parameters.jsCode = 'return []'
    expect(() => construirFlujo(otra)).toThrow(/la foto no es la esperada/)
  })
})
