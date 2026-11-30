/**
 * M14 · el director CABLEADO al paso vivo `video` (OK de Emilio · Lenovo 30-nov 21:20Z): generar → cuadros por clip → director → rehacer lo marcado (1 vez) → unir → la mirada.
 * APAGADO por dato (`limites.video.director`): el paso `video` une como hoy y la cuenta del motor no cambia. Sin red y a US$ 0: el brazo es falso.
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, dictamenVigente, ejecutarCodigoV, enviarVideo, procesarValorV, sinLecturaDelDirectorV, sondearPlanos } from '../orquestador-video'
import { evaluar, siguientePaso } from '../motor'
import { VIDEO_MESA, VIDEO_MESA_ENCENDIDA, VIDEO_MESA_POR_SEGUNDO } from '../plantillas/video-mesa'
import { aplicarTopesPorDuracion, costoDeVolver, coberturaDelTope } from '../topes-por-duracion'
import { conDirector, directorEncendido, notaDelDirector, PASO_CUADROS_DE_LOS_CLIPS, PASO_DIRIGIR_PLANOS, PASO_UNIR_DIRIGIDO, pasosDelDirector, planosDirigidos, type DictamenDelDirector } from '../video/director'
import { pedidosPorPlano, TOPE_DEL_TEXTO_DEL_CLIP, type PedidoDePlano } from '../video/planos'
import type { PlanoEnviado } from '../video/motor-planos'
import type { EstadoDelBrazo, PuertoDeVideo } from '../puertos'
import type { Estado, Plantilla } from '../tipos'

const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const guion = {
  ok: true, segundos: 12, audio: 'olas', pie_de_foto: 'pie', hashtags: ['#a'], fotos_ids: [], avisos: [], texto: 'guion',
  planos: [
    { n: 1, desde: 0, hasta: 3, se_ve: 'Fachada al amanecer' },
    { n: 2, desde: 3, hasta: 7, se_ve: 'Olla hirviendo' },
    { n: 3, desde: 7, hasta: 12, se_ve: 'Cierre con el logo' },
  ],
}
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const planos: PedidoDePlano[] = (pedidosPorPlano({ guion, brief, fotos: [], clave: 'enc1:F1:v1', relacion: '9:16' }) as { ok: true; pedidos: PedidoDePlano[] }).pedidos
/** la plantilla del camino B, con el director cableado; `on` lo enciende por dato y le da (o no) dinero para rehacer */
const pl = (on: boolean, topeRehacer = 0): Plantilla => {
  const base = conDirector({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, ...(on ? { director: true } : {}) } } })
  return { ...base, pasos: base.pasos.map((p) => (p.clave === PASO_UNIR_DIRIGIDO ? { ...p, tope_usd: topeRehacer } : p)) }
}
const sinDirector = (): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true } } })
const paso = (p: Plantilla, clave: string) => p.pasos.find((x) => x.clave === clave)!
const clipsSueltos = [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_usd: 1.06, video_url: `${ALMACEN}/videos/req-${n}.mp4` }))
const estado = (extra: Record<string, unknown> = {}) => ({
  artefactos: {
    encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
    guion: { version: 1, datos: structuredClone(guion) },
    pedido_video: { version: 1, datos: { pedido: { formato: 'reel', segundos: 12, resolucion: '720p', relacion: '9:16', fotos: [], prompt: 'x' }, planos: structuredClone(planos) } },
    ...extra,
  },
  gasto_usd: 2, pasos_ejecutados: 3, fichas: [], vueltas: {}, ultimo: -1,
})
const enc = (dry_run = false, extra: Record<string, unknown> = {}) => ({ id: 'enc1', client_id: 'cli1', brief_id: brief.id, familia: 'video_mesa', dry_run, estado_del_motor: estado(extra) })
const videoSuelto = (request_id = 'req-v') => ({ video: { version: 1, datos: { request_id, status: 'completed', simulado: false, video_url: null, por_unir: true, planos: structuredClone(clipsSueltos) } } })
const dictamen = (o: Partial<DictamenDelDirector> & { del_video?: string } = {}) => ({ director_planos: { version: 1, datos: { por_plano: [{ plano: 1, veredicto: 'aprobado', motivo: '' }, { plano: 2, veredicto: 'rehacer', motivo: 'the pot is empty; it must be boiling' }, { plano: 3, veredicto: 'aprobado', motivo: '' }], rehacer: [2], quitar_efecto: [], sin_veredicto: [], para_la_ficha: '', observaciones: '', del_video: 'req-v', ...o } } })

// un brazo falso que registra todo (la misma forma que `video-plano-por-plano-motor.test.ts`)
function brazo(o: { falla_envio_en?: number; estados?: Record<string, EstadoDelBrazo> } = {}) {
  const reg = { cotizados: [] as Array<Record<string, unknown>>, enviados: [] as Array<Record<string, unknown>>, uniones: [] as Array<Record<string, unknown>> }
  let k = 0
  const video: PuertoDeVideo = {
    async cotizar(p) { reg.cotizados.push({ ...p.pedido, tope: p.tope_usd }); return { ok: true, costo_estimado_usd: 1.06 } },
    async enviar(p) { k++; reg.enviados.push({ ...p.pedido, tope: p.tope_usd, dry_run: p.dry_run }); if (o.falla_envio_en === k) return { ok: false, error: 'rechazado' }; return { ok: true, request_id: p.dry_run ? `dry-${p.pedido.clave}` : `rehecho-${k}`, status: 'queued', costo_estimado_usd: 1.06, simulado: p.dry_run } },
    async estado(id) { return o.estados?.[id] ?? { ok: true, terminal: false, status: 'in_progress' } },
    async encuadrar() { return { ok: true as const, bytes: Buffer.from('jpg') } },
    async unir(p: Record<string, unknown>) { reg.uniones.push(p); return { ok: true as const, bytes: Buffer.from('mp4') } },
  }
  const guardados: Array<Record<string, unknown>> = []
  const P = {
    video, ahora: () => new Date('2026-11-30T22:00:00Z'),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) { return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `${ALMACEN}/${ruta}/${a.nombre}`])) } },
    almacen: { async guardar(c: Record<string, unknown>) { guardados.push(c); return { ok: true } } },
  }
  return { P, reg, guardados }
}
const envioGuardado = (g: Array<Record<string, unknown>>) => (g[0].estado_del_motor as { artefactos: { pedido_video: { datos: { envio: { planos: PlanoEnviado[]; solo_clips?: true; director?: { rehechos: number[]; sin_rehacer: Array<{ n: number; porque: string }>; legible: string } } } } } }).artefactos.pedido_video.datos.envio

describe('APAGADO: el paso `video` se comporta igual que hoy (Lenovo 21:20Z)', () => {
  it('🔴 la llave se lee solo si es `true`; sin la llave, apagado', () => {
    expect(directorEncendido(pl(false))).toBe(false)
    expect(directorEncendido(pl(true))).toBe(true)
    expect(directorEncendido({ limites: { video: { director: 'true' } } } as unknown as Plantilla)).toBe(false)
  })
  it('🔴 real: el envío guardado y la espera son IGUALES con o sin los pasos del director (no marca «solo clips»)', async () => {
    const a = brazo(); const b = brazo()
    const ra = await enviarVideo(a.P as never, enc() as never, sinDirector(), paso(sinDirector(), 'video'))
    const rb = await enviarVideo(b.P as never, enc() as never, pl(false), paso(pl(false), 'video'))
    expect(rb).toEqual(ra)
    expect(b.guardados).toEqual(a.guardados)
    expect(envioGuardado(b.guardados).solo_clips).toBeUndefined()
  })
  it('🔴 en seco: el video simulado es IGUAL (unido, sin «por unir»)', async () => {
    const ra = await enviarVideo(brazo().P as never, enc(true) as never, sinDirector(), paso(sinDirector(), 'video'))
    const rb = await enviarVideo(brazo().P as never, enc(true) as never, pl(false), paso(pl(false), 'video'))
    expect(rb).toEqual(ra)
    expect(rb.res?.artefacto).toMatchObject({ video_url: 'https://dry.invalid/video-unido.mp4' })
    expect((rb.res?.artefacto as Record<string, unknown>).por_unir).toBeUndefined()
  })
  it('🔴 sin «por unir», el motor salta los 3 pasos: después de `video` sigue `cuadros_video`', () => {
    const p = pl(false)
    const e = { ...estado({ video: { version: 1, version_consumida: 0, datos: { request_id: 'r', video_url: 'u' } } }), ultimo: p.pasos.findIndex((x) => x.clave === 'video') } as unknown as Estado
    for (const x of pasosDelDirector()) expect(evaluar(x.condicion, e)).toBe(false)
    const s = siguientePaso(e, p)
    expect(s.accion === 'ejecutar' && s.paso.clave).toBe('cuadros_video')
  })
  it('🔴 la cuenta del motor no cambia: lo requerido al abrir, lo que cuesta volver, los topes del video y el freno por pasos', () => {
    const hoy = VIDEO_MESA_ENCENDIDA
    const con = aplicarTopesPorDuracion(conDirector(VIDEO_MESA_POR_SEGUNDO)).plantilla
    expect(con.limites).toEqual({ ...hoy.limites, margen: hoy.limites.margen - 3 })
    expect(con.pasos.length + con.limites.margen).toBe(hoy.pasos.length + hoy.limites.margen)
    expect(coberturaDelTope(con, con.limites.tope_encargo_usd).requerido).toBe(coberturaDelTope(hoy, hoy.limites.tope_encargo_usd).requerido)
    for (const clave of ['mirar_video', 'jefatura', 'revisar_imagenes_clave', 'pedido']) {
      const ph = hoy.pasos.find((x) => x.clave === clave)
      if (ph?.vuelve_a) expect(costoDeVolver(con, con.pasos.find((x) => x.clave === clave)!)).toBe(costoDeVolver(hoy, ph))
    }
    expect(con.pasos.filter((x) => !pasosDelDirector().some((d) => d.clave === x.clave))).toEqual(hoy.pasos)
  })
  it('los 3 pasos van justo después de `video`, con tope 0; ponerlos dos veces no los duplica', () => {
    const c = conDirector(VIDEO_MESA_ENCENDIDA)
    const i = c.pasos.findIndex((x) => x.clave === 'video')
    expect(c.pasos.slice(i, i + 5).map((x) => x.clave)).toEqual(['video', PASO_CUADROS_DE_LOS_CLIPS, PASO_DIRIGIR_PLANOS, PASO_UNIR_DIRIGIDO, 'cuadros_video'])
    expect(pasosDelDirector().map((x) => x.tope_usd)).toEqual([0, 0, 0])
    expect(conDirector(c)).toBe(c)
  })
})

describe('ENCENDIDO: los clips sueltos van al director antes de unir', () => {
  it('🔴 real: el envío queda marcado «solo clips»', async () => {
    const { P, guardados } = brazo()
    await enviarVideo(P as never, enc() as never, pl(true), paso(pl(true), 'video'))
    expect(envioGuardado(guardados).solo_clips).toBe(true)
  })
  it('🔴 en seco: el video sale «por unir», sin dirección de video unido y con un clip por plano', async () => {
    const r = await enviarVideo(brazo().P as never, enc(true) as never, pl(true), paso(pl(true), 'video'))
    expect(r.res?.artefacto).toMatchObject({ por_unir: true, video_url: null })
    expect((r.res?.artefacto as { planos: Array<{ n: number }> }).planos.map((x) => x.n)).toEqual([1, 2, 3])
  })
  it('🔴 al volver los clips de un envío «solo clips»: NO se unen; vuelven sueltos, con lo cobrado (un gasto por clip, como siempre)', async () => {
    const hecho = (n: number): EstadoDelBrazo => ({ ok: true, terminal: true, status: 'completed', video_url: `${ALMACEN}/videos/req-${n}.mp4`, url_proveedor: null, costo_usd: 1.06, expires_at: null, copia: 'bucket', aviso: null } as EstadoDelBrazo)
    const { P, reg } = brazo({ estados: { 'req-1': hecho(1), 'req-2': hecho(2), 'req-3': hecho(3) } })
    const enviados: PlanoEnviado[] = [1, 2, 3].map((n) => ({ n, request_id: `req-${n}`, costo_estimado_usd: 1, segundos: 4, cortar_a_s: 4 }))
    const e = enc(false, { pedido_video: { version: 2, datos: { pedido: { relacion: '9:16', resolucion: '720p' }, envio: { planos: enviados, solo_clips: true } } } })
    const r = await sondearPlanos(P as never, e as never, enviados, '2026-11-30T21:50:00Z', new Date('2026-11-30T22:00:00Z'))
    expect(reg.uniones).toHaveLength(0)
    expect(r).toMatchObject({ ok: true, por_unir: true, costo_usd: 3.18 })
    expect(r && r.ok && 'planos' in r && r.planos?.map((x) => x.video_url)).toEqual(clipsSueltos.map((c) => c.video_url))
  })
})

describe('🔴 unir_dirigido: solo lo marcado se vuelve a pedir; lo aprobado entra ya hecho (US$ 0)', () => {
  it('con dinero para rehacer: va UN pedido (el plano 2, con la nota del director al final); 1 y 3 entran con su dirección', async () => {
    const { P, reg, guardados } = brazo()
    const r = await enviarVideo(P as never, enc(false, { ...videoSuelto(), ...dictamen() }) as never, pl(true, 5), paso(pl(true, 5), PASO_UNIR_DIRIGIDO))
    expect(r.fallido).toBeUndefined()
    expect(reg.enviados).toHaveLength(1)
    expect(String(reg.enviados[0].prompt).endsWith(notaDelDirector('the pot is empty; it must be boiling'))).toBe(true)
    const envio = envioGuardado(guardados)
    expect(envio.solo_clips).toBeUndefined()
    expect(envio.planos.map((p) => [p.n, p.reutilizado?.video_url ?? p.request_id])).toEqual([[1, clipsSueltos[0].video_url], [2, 'rehecho-1'], [3, clipsSueltos[2].video_url]])
    expect(envio.planos.filter((p) => p.reutilizado).map((p) => p.reutilizado!.costo_pagado_usd)).toEqual([0, 0])
    expect(envio.director).toMatchObject({ rehechos: [2], sin_rehacer: [] })
  })
  it('🔴 con tope 0 (como lo deja la migración): no se pide nada al proveedor; se une todo y queda dicho por qué el 2 no se rehízo', async () => {
    const { P, reg, guardados } = brazo()
    await enviarVideo(P as never, enc(false, { ...videoSuelto(), ...dictamen() }) as never, pl(true, 0), paso(pl(true, 0), PASO_UNIR_DIRIGIDO))
    expect(reg.enviados).toHaveLength(0)
    expect(reg.cotizados).toHaveLength(0)
    const envio = envioGuardado(guardados)
    expect(envio.planos.map((p) => p.reutilizado?.video_url)).toEqual(clipsSueltos.map((c) => c.video_url))
    expect(envio.director).toMatchObject({ rehechos: [], sin_rehacer: [{ n: 2, porque: 'rehacerlo no cabe en el tope del encargo' }] })
  })
  it('🔴 un dictamen de OTROS clips (una pasada anterior) no vale: se une como salió', async () => {
    const e = enc(false, { ...videoSuelto('req-otro'), ...dictamen() })
    expect(dictamenVigente(e.estado_del_motor as unknown as Estado)).toBeNull()
    const { P, reg, guardados } = brazo()
    await enviarVideo(P as never, e as never, pl(true, 5), paso(pl(true, 5), PASO_UNIR_DIRIGIDO))
    expect(reg.enviados).toHaveLength(0)
    expect(envioGuardado(guardados).director?.legible).toMatch(/no dejó dictamen/)
  })
  it('🔴 el proveedor rechaza el rehacer: se une lo que hay (US$ 0) y queda el motivo; nunca se pierde lo pagado', async () => {
    const { P, guardados } = brazo({ falla_envio_en: 1 })
    const r = await enviarVideo(P as never, enc(false, { ...videoSuelto(), ...dictamen() }) as never, pl(true, 5), paso(pl(true, 5), PASO_UNIR_DIRIGIDO))
    expect(r.fallido).toBeUndefined()
    const envio = envioGuardado(guardados)
    expect(envio.planos.map((p) => p.reutilizado?.video_url)).toEqual(clipsSueltos.map((c) => c.video_url))
    expect(envio.director?.sin_rehacer).toEqual([{ n: 2, porque: expect.stringMatching(/^no se pudo pedir de nuevo: .*rechazado/) }])
  })
  it('🔴 sin nada que rehacer no se cotiza ni se envía: une aunque el proveedor no sepa cotizar', async () => {
    const { P, guardados } = brazo()
    delete (P.video as Partial<PuertoDeVideo>).cotizar
    const r = await enviarVideo(P as never, enc(false, { ...videoSuelto(), ...dictamen({ por_plano: [], rehacer: [] }) }) as never, pl(true, 5), paso(pl(true, 5), PASO_UNIR_DIRIGIDO))
    expect(r.fallido).toBeUndefined()
    expect(r.esperar).toMatchObject({ accion: 'esperar_brazo' })
    expect(envioGuardado(guardados).planos.map((p) => p.reutilizado?.video_url)).toEqual(clipsSueltos.map((c) => c.video_url))
  })
  it('sin clips sueltos no hay qué unir (falla visible, no inventa)', async () => {
    expect((await enviarVideo(brazo().P as never, enc(false) as never, pl(true, 5), paso(pl(true, 5), PASO_UNIR_DIRIGIDO))).fallido).toBe('no hay clips sueltos que unir')
  })
  it('en seco: el unido simulado lleva los clips con su dirección', async () => {
    const r = await enviarVideo(brazo().P as never, enc(true, { ...videoSuelto(), ...dictamen() }) as never, pl(true, 0), paso(pl(true, 0), PASO_UNIR_DIRIGIDO))
    expect(r.res?.artefacto).toMatchObject({ simulado: true, video_url: 'https://dry.invalid/video-unido.mp4' })
    expect((r.res?.artefacto as { planos: Array<{ video_url: string }> }).planos.map((x) => x.video_url)).toEqual(clipsSueltos.map((c) => c.video_url))
    expect((r.res?.artefacto as Record<string, unknown>).por_unir).toBeUndefined()
  })
})

describe('🔴 en ensayo el director no corre (por eso su formato no necesita molde simulado)', () => {
  it('los cuadros de los clips salen vacíos en seco y el motor salta al director: después sigue `unir_dirigido`', async () => {
    const p = pl(true)
    const r = await ejecutarCodigoV(brazo().P as never, enc(true, videoSuelto()) as never, p, paso(p, PASO_CUADROS_DE_LOS_CLIPS))
    expect(r.res.artefacto).toMatchObject({ hay_cuadros: false, simulado: true })
    const e = { ...estado({ ...videoSuelto(), [PASO_CUADROS_DE_LOS_CLIPS]: { version: 1, version_consumida: 0, datos: r.res.artefacto } }), ultimo: p.pasos.findIndex((x) => x.clave === PASO_CUADROS_DE_LOS_CLIPS) } as unknown as Estado
    const s = siguientePaso(e, p)
    expect(s.accion === 'ejecutar' && s.paso.clave).toBe(PASO_UNIR_DIRIGIDO)
  })
})

describe('el turno del director', () => {
  const cuadros = { [PASO_CUADROS_DE_LOS_CLIPS]: { version: 1, datos: { hay_cuadros: true, del_video: 'req-v', clips: [1, 3].map((n) => ({ n, lamina: `${ALMACEN}/lamina-${n}.jpg`, cuadros: [{ parte: 'inicio', segundo: 0.3, url: `${ALMACEN}/c${n}-a.jpg` }] })) } } }
  it('el pedido lleva lámina y cuadros de cada clip, en orden', () => {
    const t = armarPedidoV(paso(pl(true), PASO_DIRIGIR_PLANOS), estado(cuadros) as unknown as Estado)
    expect(t?.esquema).toBe('director_planos.v1')
    expect(t?.images).toEqual([`${ALMACEN}/lamina-1.jpg`, `${ALMACEN}/c1-a.jpg`, `${ALMACEN}/lamina-3.jpg`, `${ALMACEN}/c3-a.jpg`])
  })
  it('🔴 el dictamen solo vale para los clips que vio y queda atado a ESOS clips (del_video)', () => {
    const r = procesarValorV(paso(pl(true), PASO_DIRIGIR_PLANOS), { por_plano: [{ plano: 1, veredicto: 'aprobado' }, { plano: 2, veredicto: 'rehacer', motivo: 'no lo vio' }, { plano: 3, veredicto: 'rehacer', motivo: 'sin vapor' }] }, estado(cuadros) as unknown as Estado, pl(true))
    expect(r?.res.artefacto).toMatchObject({ rehacer: [3], del_video: 'req-v' })
  })
  it('🔴 si no se pudo leer, no se rehace nada a ciegas', () => {
    expect(sinLecturaDelDirectorV(['x']).artefacto).toMatchObject({ rehacer: [], sin_lectura: true })
  })
})

describe('planosDirigidos (puro)', () => {
  const d: DictamenDelDirector = { por_plano: [{ plano: 2, veredicto: 'rehacer', motivo: 'm' }], rehacer: [2], quitar_efecto: [], sin_veredicto: [], para_la_ficha: '', observaciones: '' }
  it('🔴 si la nota no entra en el texto del clip, ese plano no se rehace y se dice por qué (nunca se corta el texto)', () => {
    const largos = planos.map((p) => (p.n === 2 ? { ...p, prompt: 'a'.repeat(TOPE_DEL_TEXTO_DEL_CLIP - 10) } : p))
    const r = planosDirigidos(largos, d, 0, true)
    expect(r.rehechos).toEqual([])
    expect(r.sin_rehacer[0]).toMatchObject({ n: 2, porque: expect.stringMatching(/no entra en el texto del clip/) })
    expect(r.planos).toEqual(largos)
  })
  it('a la segunda vuelta no se rehace nada; sin dictamen, tampoco', () => {
    expect(planosDirigidos(planos, d, 1, true).rehechos).toEqual([])
    expect(planosDirigidos(planos, null, 0, true)).toEqual({ planos, rehechos: [], sin_rehacer: [] })
  })
})
