/**
 * Encargo 19 · Fase B (visto de Emilio 01-dic) · el material grabado del dueño:
 *  · la puerta de registro (`alimentar/dueno` evento `material`): clip nuevo · misma huella no duplica · mismo nombre con huella
 *    nueva actualiza el original y RETIRA sus derivados · la ficha del evento de entrega;
 *  · la puerta de lo derivado (`alimentar/derivado-de-clip`): huella que no coincide se RECHAZA · texto ENTERO · versión nueva
 *    retira y encadena · misma versión no se paga dos veces;
 *  · la lectura por el portero: índice numerado · entrega por número con derivados (vigentes con texto y retirados declarados) ·
 *    cliente sin material lo DICE · regla de personas viaja.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { crearBaseFalsa } from '../src/lib/portero-alimenta/__tests__/base-falsa'

// las rutas de verdad (interruptor PORTERO_DUENO · CC5 r1 y nota 5): la base llega por el mock, el resto es el código real
const h = vi.hoisted(() => ({ base: null as unknown as ReturnType<typeof import('../src/lib/portero-alimenta/__tests__/base-falsa').crearBaseFalsa> }))
vi.mock('@/lib/supabase', () => ({ getSupabaseAdmin: () => h.base.db }))
vi.mock('@vercel/functions', () => ({ waitUntil: () => undefined }))
import { POST as postDueno } from '../src/app/api/brain/alimentar/dueno/route'
import { POST as postDerivado } from '../src/app/api/brain/alimentar/derivado-de-clip/route'
import { rutaMaterialDelDueno, carpetaDelDueno, TIPO_DE_MATERIAL, REGLA_DE_PERSONAS } from '../src/lib/portero-alimenta/material-del-dueno'
import { rutaDerivadoDeClip, CLASE_DE_DERIVADO, atributoDeDerivado } from '../src/lib/portero-alimenta/derivados-de-clip'
import { listarMaterialDelDueno } from '../src/lib/cerebro/portero/material-del-dueno-lectura'
import type { Consulta, Fila } from '../src/lib/cerebro/consulta'

const CLIENTE = '11111111-1111-4111-8111-111111111111'
const OTRO_CLIENTE = '44444444-4444-4444-8444-444444444444'
const VIDEO = '22222222-2222-4222-8222-222222222222'
const HASH = 'a'.repeat(64)
const HASH_NUEVA = 'b'.repeat(64)
const AHORA = new Date('2026-12-01T15:00:00Z')
const ids = (...lista: string[]) => { const bolsa = [...lista]; return () => bolsa.shift() ?? 'id-agotado' }
const firma = { dry_run: false, workflow_id: 'wf-test', workflow_execution_id: 'exec-1' }

const clipDelDueno = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: VIDEO, client_id: CLIENTE, owner_role: 'propio', handle: 'dueno', post_id: 'IMG_8545.mp4', tipo: TIPO_DE_MATERIAL,
  estado: 'ok', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 500_000_000, hash_archivo: HASH, duracion_s: 42,
  caption: null, posted_at: '2026-11-20T10:00:00Z', created_at: '2026-11-30T09:00:00Z',
  metricas: { procedencia: 'entregado por el dueño', fecha_entrega: '2026-11-30T09:00:00Z', regla_personas: REGLA_DE_PERSONAS }, ...extra,
})

describe('la puerta de registro · evento material', () => {
  test('la entrada se exige entera: dry_run decidido, accion conocida, client_id uuid y firma con dry_run=false', async () => {
    const base = crearBaseFalsa({ clients: [] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: 'naufrago', accion: 'subir' })
    expect(r.status).toBe(400)
    const errores = (r.body.errores as string[]).join(' · ')
    expect(errores).toContain('client_id')
    expect(errores).toContain('dry_run')
    expect(errores).toContain('accion')
    const sinFirma = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, accion: 'archivo', dry_run: false })
    expect(sinFirma.status).toBe(400)
    expect((sinFirma.body.errores as string[]).join(' ')).toContain('se firma')
    expect(base.escrituras).toHaveLength(0)
  })

  test('cliente inexistente: 404 y nada se escribe', async () => {
    const base = crearBaseFalsa({ clients: [] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, accion: 'archivo', dry_run: true, archivo: { nombre: 'a.mp4', path: `dueno/${CLIENTE}/a.mp4`, bytes: 10, hash_archivo: HASH } })
    expect(r.status).toBe(404)
    expect(base.escrituras).toHaveLength(0)
  })

  test('los bytes viven en la carpeta del dueño de ESE cliente: un path ajeno se rechaza', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, accion: 'archivo', dry_run: true, archivo: { nombre: 'a.mp4', path: 'dueno/otro-cliente/a.mp4', bytes: 10, hash_archivo: HASH } })
    expect(r.status).toBe(400)
    expect((r.body.errores as string[]).join(' ')).toContain(carpetaDelDueno(CLIENTE))
  })

  test('🔴 una huella que NO es sha256 se rechaza (CC5 d3): ni md5 ni 64 caracteres que no son hex', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [] })
    for (const malHash of ['a'.repeat(32), 'g'.repeat(64)]) {
      const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, accion: 'archivo', dry_run: true, archivo: { nombre: 'a.mp4', path: `dueno/${CLIENTE}/a.mp4`, bytes: 10, hash_archivo: malHash } })
      expect(r.status).toBe(400)
      expect((r.body.errores as string[]).join(' ')).toContain('sha256')
    }
    expect(base.escrituras).toHaveLength(0)
  })

  test('🔴 el ENSAYO del original cambiado NO escribe (CC5 d13): dice que actualizaría y la fila y los derivados quedan intactos', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [clipDelDueno()], cerebro_fichas: [{ id: 'der-1', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'), retirada_en: null }] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, accion: 'archivo', dry_run: true, archivo: { nombre: 'IMG_8545.mp4', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 510_000_000, hash_archivo: HASH_NUEVA } }, AHORA)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ dry_run: true, actualizaria: true, video_id: VIDEO })
    expect(base.escrituras).toHaveLength(0)
    expect(base.tablas.client_videos[0]).toMatchObject({ id: VIDEO, hash_archivo: HASH })
    expect(base.tablas.cerebro_fichas[0]).toMatchObject({ id: 'der-1', retirada_en: null })
  })

  test('🔴 el retiro NO pisa a los YA retirados (CC5 d7): un derivado retirado antes conserva su fecha y su motivo', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [clipDelDueno()], cerebro_fichas: [
      { id: 'der-ya-retirado', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'descripcion'), retirada_en: '2026-11-15T00:00:00.000Z', motivo_retirada: 'motivo original intacto' },
      { id: 'der-vigente', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'), retirada_en: null },
    ] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, ...firma, accion: 'archivo', archivo: { nombre: 'IMG_8545.mp4', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 510_000_000, hash_archivo: HASH_NUEVA } }, AHORA)
    expect(r.status).toBe(200)
    expect(base.tablas.cerebro_fichas.find((f) => f.id === 'der-vigente')).toMatchObject({ retirada_en: AHORA.toISOString() })
    expect(base.tablas.cerebro_fichas.find((f) => f.id === 'der-ya-retirado')).toMatchObject({ retirada_en: '2026-11-15T00:00:00.000Z', motivo_retirada: 'motivo original intacto' })
  })

  test('ensayo (dry_run): dice que el clip entraría y NO escribe', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, accion: 'archivo', dry_run: true, archivo: { nombre: 'IMG_8545.mp4', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 500_000_000, hash_archivo: HASH } })
    expect(r.status).toBe(200)
    expect(r.body.entraria).toBe(true)
    expect(base.escrituras).toHaveLength(0)
  })

  test('clip nuevo real: fila propia del dueño con procedencia, huella, fecha de grabación y la regla de personas', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, ...firma, accion: 'archivo', archivo: { nombre: 'IMG_8545.mp4', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 500_000_000, hash_archivo: HASH.toUpperCase(), duracion_s: 42, fecha_grabacion: '2026-11-20T10:00:00Z', nota: 'toma del local' } }, AHORA, ids('video-1'))
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ guardado: true, video_id: 'video-1' })
    expect(base.escrituras).toHaveLength(1)
    const fila = base.escrituras[0].fila as Record<string, unknown>
    expect(base.escrituras[0]).toMatchObject({ tabla: 'client_videos', op: 'insert' })
    expect(fila).toMatchObject({ owner_role: 'propio', handle: 'dueno', post_id: 'IMG_8545.mp4', tipo: TIPO_DE_MATERIAL, hash_archivo: HASH, bytes: 500_000_000, duracion_s: 42, posted_at: '2026-11-20T10:00:00Z', caption: 'toma del local' })
    const met = fila.metricas as Record<string, unknown>
    expect(met.procedencia).toBe('entregado por el dueño')
    expect(met.regla_personas).toBe(REGLA_DE_PERSONAS)
    expect(met.fecha_entrega).toBe(AHORA.toISOString())
    expect(met.workflow_id).toBe('wf-test')
  })

  test('misma huella: repetido, no se duplica ni se escribe', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [clipDelDueno()] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, ...firma, accion: 'archivo', archivo: { nombre: 'otro-nombre.mp4', path: `dueno/${CLIENTE}/otro-nombre.mp4`, bytes: 500_000_000, hash_archivo: HASH } }, AHORA)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ repetido: true, video_id: VIDEO })
    expect(base.escrituras).toHaveLength(0)
  })

  test('mismo nombre con huella nueva: el original cambió · se actualiza la fila y los derivados vigentes quedan RETIRADOS con motivo', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [clipDelDueno()], cerebro_fichas: [{ id: 'der-1', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'), retirada_en: null }] })
    const r = await rutaMaterialDelDueno(base.db as never, { client_id: CLIENTE, ...firma, accion: 'archivo', archivo: { nombre: 'IMG_8545.mp4', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 510_000_000, hash_archivo: HASH_NUEVA } }, AHORA)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ actualizado: true, video_id: VIDEO })
    const video = base.escrituras.find((e) => e.tabla === 'client_videos' && e.op === 'update')
    expect(video).toBeTruthy()
    expect(video?.fila).toMatchObject({ hash_archivo: HASH_NUEVA, bytes: 510_000_000 })
    expect((video?.fila as Record<string, unknown>).metricas).toMatchObject({ version_anterior_hash: HASH })
    const retiro = base.escrituras.find((e) => e.tabla === 'cerebro_fichas' && e.op === 'update')
    expect(retiro).toBeTruthy()
    expect(String((retiro?.fila as Record<string, unknown>).motivo_retirada)).toContain('el original cambió')
    expect((retiro?.fila as Record<string, unknown>).retirada_en).toBe(AHORA.toISOString())
    // el retiro LLEGA a la fila sembrada (el filtro apunta de verdad al derivado de ese clip)
    expect(base.tablas.cerebro_fichas[0]).toMatchObject({ id: 'der-1', retirada_en: AHORA.toISOString() })
  })

  test('la ficha del EVENTO de entrega: dato del dueño con cuántos archivos y cuánto pesan; repetir la misma entrega no la duplica', async () => {
    const base = crearBaseFalsa({ clients: [{ id: CLIENTE }], cerebro_fichas: [], cerebro_ingresos: [] })
    const cuerpo = { client_id: CLIENTE, ...firma, accion: 'evento', evento_entrega: { carga_ref: 'naufrago-clips-2026-12-01', total_archivos: 44, total_bytes: 4_294_967_296, de_quien: 'el dueño (clips grabados)' } }
    const r = await rutaMaterialDelDueno(base.db as never, cuerpo, AHORA, ids('ing-1', 'ficha-1'))
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ guardada: true, ficha_id: 'ficha-1', atributo: 'material:naufrago-clips-2026-12-01' })
    const ingreso = base.escrituras.find((e) => e.tabla === 'cerebro_ingresos')
    expect(ingreso?.fila).toMatchObject({ origen: 'dueno', estado: 'fichado', workflow_id: 'wf-test' })
    const ficha = base.escrituras.find((e) => e.tabla === 'cerebro_fichas')?.fila as Record<string, unknown>
    expect(ficha).toMatchObject({ clase: 'dato_del_dueno', origen: 'dueno', propiedad: 'propia', atributo: 'material:naufrago-clips-2026-12-01' })
    expect(String(ficha.contenido)).toContain('44 archivos')
    expect(String(ficha.contenido)).toContain('4 GB')
    expect(String(ficha.contenido)).toContain(REGLA_DE_PERSONAS)
    // la misma entrega otra vez: repetida, sin escrituras nuevas
    const base2 = crearBaseFalsa({ clients: [{ id: CLIENTE }], cerebro_fichas: [{ id: 'ficha-1', client_id: CLIENTE, clase: 'dato_del_dueno', atributo: 'material:naufrago-clips-2026-12-01', retirada_en: null }], cerebro_ingresos: [] })
    const r2 = await rutaMaterialDelDueno(base2.db as never, cuerpo, AHORA)
    expect(r2.body).toMatchObject({ repetida: true, ficha_id: 'ficha-1' })
    expect(base2.escrituras).toHaveLength(0)
  })
})

describe('la puerta de lo derivado de un clip', () => {
  const entrada = (extra: Record<string, unknown> = {}) => ({
    client_id: CLIENTE, video_id: VIDEO, tipo_derivado: 'transcripcion', texto: '00:01 hola, somos Náufrago\n00:05 el ceviche sale fresco todos los días',
    huella_del_original: HASH, sacado_por: { oficina: 'estudio', agente: 'director_creativo' }, ...firma, ...extra,
  })

  test('la entrada se exige entera: tipo conocido, texto, huella sha256 y quién lo sacó', async () => {
    const base = crearBaseFalsa({ client_videos: [clipDelDueno()] })
    const r = await rutaDerivadoDeClip(base.db as never, { client_id: CLIENTE, video_id: VIDEO, tipo_derivado: 'resumen', texto: '  ', huella_del_original: 'corta', sacado_por: {}, dry_run: false })
    expect(r.status).toBe(400)
    const errores = (r.body.errores as string[]).join(' · ')
    expect(errores).toContain('tipo_derivado')
    expect(errores).toContain('texto')
    expect(errores).toContain('sha256')
    expect(errores).toContain('sacado_por')
    expect(errores).toContain('se firma')
  })

  test('clip inexistente: 404', async () => {
    const base = crearBaseFalsa({ client_videos: [] })
    const r = await rutaDerivadoDeClip(base.db as never, entrada())
    expect(r.status).toBe(404)
    expect(base.escrituras).toHaveLength(0)
  })

  test('🔴 sin `sacado_por.agente` NO entra (CC5 c7): la oficina sola no dice quién lo sacó', async () => {
    const base = crearBaseFalsa({ client_videos: [clipDelDueno()] })
    const r = await rutaDerivadoDeClip(base.db as never, entrada({ sacado_por: { oficina: 'estudio' } }))
    expect(r.status).toBe(400)
    expect((r.body.errores as string[]).join(' ')).toContain('sacado_por')
    expect(base.escrituras).toHaveLength(0)
  })

  test('🔴 el clip de OTRO cliente no existe para este (CC5 c8): un derivado no se cuelga de un clip ajeno', async () => {
    const base = crearBaseFalsa({ client_videos: [clipDelDueno({ client_id: OTRO_CLIENTE })] })
    const r = await rutaDerivadoDeClip(base.db as never, entrada())
    expect(r.status).toBe(404)
    expect(r.body.error).toBe('clip_inexistente')
    expect(base.escrituras).toHaveLength(0)
  })

  test('🔴 el ENSAYO de un derivado NO escribe (CC5 c10): dice que entraría y a quién reemplazaría, y nada cambia', async () => {
    const base = crearBaseFalsa({
      client_videos: [clipDelDueno({ hash_archivo: HASH_NUEVA })],
      cerebro_fichas: [{ id: 'der-viejo', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'), huella: `derivado:${HASH}:transcripcion`, retirada_en: null }],
      cerebro_ingresos: [],
    })
    const r = await rutaDerivadoDeClip(base.db as never, entrada({ huella_del_original: HASH_NUEVA, dry_run: true }))
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ dry_run: true, entraria: true, reemplazaria: 'der-viejo' })
    expect(base.escrituras).toHaveLength(0)
    expect(base.tablas.cerebro_fichas[0]).toMatchObject({ id: 'der-viejo', retirada_en: null })
  })

  test('una huella que no coincide con el original vivo se RECHAZA (409) y dice la huella vigente', async () => {
    const base = crearBaseFalsa({ client_videos: [clipDelDueno({ hash_archivo: HASH_NUEVA })] })
    const r = await rutaDerivadoDeClip(base.db as never, entrada())
    expect(r.status).toBe(409)
    expect(r.body).toMatchObject({ error: 'huella_no_coincide', hash_vigente: HASH_NUEVA })
    expect(base.escrituras).toHaveLength(0)
  })

  test('primer derivado real: ficha hija con el texto ENTERO, quién lo sacó y la huella del original; el original no se toca', async () => {
    const texto = 'x'.repeat(20_000)
    const base = crearBaseFalsa({ client_videos: [clipDelDueno()], cerebro_fichas: [], cerebro_ingresos: [] })
    const r = await rutaDerivadoDeClip(base.db as never, entrada({ texto }), AHORA, ids('ing-1', 'ficha-1'))
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ guardada: true, ficha_id: 'ficha-1', atributo: atributoDeDerivado(VIDEO, 'transcripcion') })
    const ficha = base.escrituras.find((e) => e.tabla === 'cerebro_fichas' && e.op === 'insert')?.fila as Record<string, unknown>
    expect(ficha).toMatchObject({ clase: CLASE_DE_DERIVADO, origen: 'plataforma', version_de: null, decision: 'suma' })
    expect(ficha.contenido).toBe(texto)
    const datos = (ficha.provenance_tag as { datos: Record<string, unknown> }).datos
    expect(datos).toMatchObject({ video_id: VIDEO, tipo_derivado: 'transcripcion', huella_del_original: HASH, sacado_por: { oficina: 'estudio', agente: 'director_creativo' } })
    expect(base.escrituras.some((e) => e.tabla === 'client_videos')).toBe(false)
  })

  test('versión nueva del mismo derivado: la anterior queda retirada con motivo y la nueva la encadena con version_de', async () => {
    const base = crearBaseFalsa({
      client_videos: [clipDelDueno({ hash_archivo: HASH_NUEVA })],
      cerebro_fichas: [{ id: 'der-viejo', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'), huella: `derivado:${HASH}:transcripcion`, retirada_en: null }],
      cerebro_ingresos: [],
    })
    const r = await rutaDerivadoDeClip(base.db as never, entrada({ huella_del_original: HASH_NUEVA }), AHORA, ids('ing-2', 'der-nuevo'))
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ guardada: true, reemplazo: 'der-viejo' })
    const retiro = base.escrituras.find((e) => e.tabla === 'cerebro_fichas' && e.op === 'update')
    expect(String((retiro?.fila as Record<string, unknown>).motivo_retirada)).toContain('versión nueva')
    // la vieja queda FECHADA como retirada, y el retiro llega a la fila sembrada
    expect((retiro?.fila as Record<string, unknown>).retirada_en).toBe(AHORA.toISOString())
    expect(base.tablas.cerebro_fichas[0]).toMatchObject({ id: 'der-viejo', retirada_en: AHORA.toISOString() })
    const nueva = base.escrituras.find((e) => e.tabla === 'cerebro_fichas' && e.op === 'insert')?.fila as Record<string, unknown>
    expect(nueva).toMatchObject({ version_de: 'der-viejo', decision: 'reemplaza' })
  })

  test('el mismo derivado de la MISMA versión del original: repetido, se reúsa en vez de pagarlo de nuevo', async () => {
    const base = crearBaseFalsa({
      client_videos: [clipDelDueno()],
      cerebro_fichas: [{ id: 'der-1', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'), huella: `derivado:${HASH}:transcripcion`, retirada_en: null }],
    })
    const r = await rutaDerivadoDeClip(base.db as never, entrada())
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ repetido: true, ficha_id: 'der-1' })
    expect(base.escrituras).toHaveLength(0)
  })
})

describe('la lectura por el portero · material del dueño', () => {
  const derivada = (extra: Record<string, unknown> = {}): Fila => ({
    id: 'der-1', client_id: CLIENTE, clase: CLASE_DE_DERIVADO, atributo: atributoDeDerivado(VIDEO, 'transcripcion'),
    contenido: '00:01 hola, somos Náufrago', retirada_en: null, motivo_retirada: null, observado_en: '2026-12-01T12:00:00Z',
    provenance_tag: { datos: { huella_del_original: HASH, sacado_por: { oficina: 'estudio', agente: 'director_creativo' } } }, ...extra,
  })
  const consultaDe = (datos: Record<string, Fila[]>, fallaEn?: string): Consulta => async (p) => {
    if (p.tabla === fallaEn) return { filas: [], error: 'se cayó la lectura' }
    const filas = (datos[p.tabla] ?? []).filter((f) => Object.entries(p.donde).every(([col, valor]) => f[col] === valor))
    return { filas: filas.slice(0, p.limite ?? filas.length), error: null } // corte: la base falsa honra el límite pedido como la real · firma CC-CEREBRO 2026-12-01
  }

  test('cliente sin material: lista vacía y LO DICE (no se frena nada)', async () => {
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [] }), { cliente: CLIENTE })
    expect(r).toMatchObject({ ok: true, sin_material: true, total: 0 })
    expect(String(r.texto)).toContain('no tiene material grabado del dueño')
    expect(String(r.texto)).toContain('produce con IA')
  })

  test('el índice numera por llegada, trae los derivados vigentes SIN texto y cuenta los retirados; la regla de personas viaja', async () => {
    const otro = clipDelDueno({ id: '33333333-3333-4333-8333-333333333333', post_id: 'IMG_8546.mp4', created_at: '2026-11-30T10:00:00Z', hash_archivo: HASH_NUEVA })
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [otro, clipDelDueno()], cerebro_fichas: [derivada(), derivada({ id: 'der-2', retirada_en: '2026-12-01T13:00:00Z', motivo_retirada: 'el original cambió' })] }), { cliente: CLIENTE })
    expect(r.ok).toBe(true)
    expect(r.total).toBe(2)
    const clips = r.clips as Array<Record<string, unknown>>
    expect(clips.map((c) => c.nombre)).toEqual(['IMG_8545.mp4', 'IMG_8546.mp4'])
    expect(clips.map((c) => c.numero)).toEqual([1, 2])
    const primero = clips[0]
    expect(primero).toMatchObject({ video_id: VIDEO, huella: HASH, derivados_retirados: 1, regla_personas: REGLA_DE_PERSONAS })
    const derivados = primero.derivados as Array<Record<string, unknown>>
    expect(derivados).toHaveLength(1)
    expect(derivados[0]).toMatchObject({ tipo: 'transcripcion', vigente: true, sacado_por: { oficina: 'estudio', agente: 'director_creativo' } })
    expect('texto' in derivados[0]).toBe(false)
    expect(String(r.regla_personas)).toContain('sin borrar')
  })

  test('la entrega por número: el original con dirección firmada y los derivados ENTEROS, vigentes y retirados declarados', async () => {
    const consulta = consultaDe({ client_videos: [clipDelDueno()], cerebro_fichas: [derivada(), derivada({ id: 'der-2', retirada_en: '2026-12-01T13:00:00Z', motivo_retirada: 'el original cambió' })] })
    const r = await listarMaterialDelDueno(consulta, { cliente: CLIENTE, numero: 1 }, async (path) => `https://firmada/${path}`)
    const clip = (r.clips as Array<Record<string, unknown>>)[0]
    expect(clip.archivo_url).toBe(`https://firmada/dueno/${CLIENTE}/IMG_8545.mp4`)
    const derivados = clip.derivados as Array<Record<string, unknown>>
    expect(derivados).toHaveLength(2)
    expect(derivados[0].texto).toBe('00:01 hola, somos Náufrago')
    const retirado = derivados.find((d) => !d.vigente)
    expect(retirado).toMatchObject({ motivo_retirada: 'el original cambió' })
    // la firma que falla no tumba la entrega: se DICE
    const sinFirma = await listarMaterialDelDueno(consulta, { cliente: CLIENTE, numero: 1 }, async () => { throw new Error('storage 500') })
    const clip2 = (sinFirma.clips as Array<Record<string, unknown>>)[0]
    expect(clip2.archivo_url).toBeNull()
    expect(String(clip2.archivo_url_detalle)).toContain('no se pudo firmar')
  })

  test('🔴 el ÍNDICE no firma ninguna dirección (CC5 l5): firmar solo corre en la entrega por número (500 clips serían 500 firmas)', async () => {
    let firmas = 0
    const firmar = async (p: string) => { firmas += 1; return `https://firmada/${p}` }
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno()] }), { cliente: CLIENTE }, firmar)
    expect(firmas).toBe(0)
    expect((r.clips as Array<Record<string, unknown>>)[0].archivo_url).toBeNull()
    await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno()] }), { cliente: CLIENTE, numero: 1 }, firmar)
    expect(firmas).toBe(1)
  })

  test('🔴 el índice es SOLO material del dueño (CC5 l6): un reel raspado del mismo cliente no sale como material', async () => {
    const reel = clipDelDueno({ id: '55555555-5555-4555-8555-555555555555', post_id: 'reel-raspado.mp4', tipo: 'reel' })
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno(), reel] }), { cliente: CLIENTE })
    expect(r.total).toBe(1)
    expect((r.clips as Array<Record<string, unknown>>).map((c) => c.nombre)).toEqual(['IMG_8545.mp4'])
  })

  test('🔴 los derivados son del cliente PEDIDO (CC5 l7): una ficha de otro cliente con el mismo atributo no se muestra', async () => {
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno()], cerebro_fichas: [derivada({ id: 'der-ajeno', client_id: OTRO_CLIENTE })] }), { cliente: CLIENTE, numero: 1 })
    const clip = (r.clips as Array<Record<string, unknown>>)[0]
    expect(clip.derivados).toEqual([])
    expect(clip.derivados_retirados).toBe(0)
  })

  test('🔴 un `limite` que no es número no rompe la lectura (CC5 nota 4): cae al tope por omisión', async () => {
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno()] }), { cliente: CLIENTE, limite: Number('abc') })
    expect(r).toMatchObject({ ok: true, total: 1 })
  })

  test('número fuera de rango: no_consta con el total; y un fallo de la base NUNCA se lee como vacío', async () => {
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno()] }), { cliente: CLIENTE, numero: 9 })
    expect(r).toMatchObject({ ok: true, no_consta: true, total: 1 })
    const caida = await listarMaterialDelDueno(consultaDe({}, 'client_videos'), { cliente: CLIENTE })
    expect(caida.ok).toBe(false)
    expect(caida.error).toBe('error_de_lectura')
    const sinCliente = await listarMaterialDelDueno(consultaDe({}), { cliente: '  ' })
    expect(sinCliente.error).toBe('entrada_invalida')
  })

  test('un fallo leyendo los derivados NO tumba el índice: se entrega el original y se dice', async () => {
    const r = await listarMaterialDelDueno(consultaDe({ client_videos: [clipDelDueno()] }, 'cerebro_fichas'), { cliente: CLIENTE })
    expect(r.ok).toBe(true)
    expect(r.total).toBe(1)
    expect(String(r.derivados_detalle)).toContain('no se pudieron leer')
  })
})

describe('las rutas · el interruptor PORTERO_DUENO manda sobre TODO el sistema del material', () => {
  const LLAVE = 'llave-interna-de-prueba'
  const llamar = (ruta: (r: Request) => Promise<Response>, cuerpo: Record<string, unknown>) =>
    ruta(new Request('http://local/api/brain/alimentar/x', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': LLAVE }, body: JSON.stringify(cuerpo) }))
  const portero = process.env.PORTERO_DUENO
  beforeEach(() => { process.env.INTERNAL_API_KEY = LLAVE; delete process.env.PORTERO_DUENO })
  afterEach(() => { if (portero === undefined) delete process.env.PORTERO_DUENO; else process.env.PORTERO_DUENO = portero })

  test('🔴 con PORTERO_DUENO apagado el material NO se registra (CC5 r1): la ruta lo dice y nada se escribe; prendido, el MISMO cuerpo sí entra', async () => {
    const cuerpo = { evento: 'material', client_id: CLIENTE, ...firma, accion: 'archivo', archivo: { nombre: 'IMG_8545.mp4', path: `dueno/${CLIENTE}/IMG_8545.mp4`, bytes: 500_000_000, hash_archivo: HASH } }
    h.base = crearBaseFalsa({ clients: [{ id: CLIENTE }], client_videos: [] })
    const r = await llamar(postDueno, cuerpo)
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ apagado: true })
    expect(h.base.escrituras).toHaveLength(0)
    process.env.PORTERO_DUENO = 'on'
    const r2 = await llamar(postDueno, cuerpo)
    expect(await r2.json()).toMatchObject({ guardado: true })
    expect(h.base.escrituras).toHaveLength(1)
  })

  test('🔴 la puerta de DERIVADOS está detrás del mismo interruptor (CC5 nota 5, decidido: un solo interruptor para el sistema entero)', async () => {
    const cuerpo = { client_id: CLIENTE, video_id: VIDEO, tipo_derivado: 'transcripcion', texto: '00:01 hola', huella_del_original: HASH, sacado_por: { oficina: 'estudio', agente: 'director_creativo' }, ...firma }
    h.base = crearBaseFalsa({ client_videos: [clipDelDueno()], cerebro_fichas: [], cerebro_ingresos: [] })
    const r = await llamar(postDerivado, cuerpo)
    expect(r.status).toBe(200)
    expect(await r.json()).toMatchObject({ apagado: true })
    expect(h.base.escrituras).toHaveLength(0)
    process.env.PORTERO_DUENO = 'on'
    const r2 = await llamar(postDerivado, cuerpo)
    expect(await r2.json()).toMatchObject({ guardada: true })
    expect(h.base.escrituras.some((e) => e.tabla === 'cerebro_fichas' && e.op === 'insert')).toBe(true)
  })
})
