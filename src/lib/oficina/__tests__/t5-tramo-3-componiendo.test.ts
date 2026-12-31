/**
 * 18-nov · Sprint 3 · T5 tramo 3 · EL PASO «COMPONIENDO» (CC4 · la vara de CC7: RESPUESTA-CC7-a-CC4-tramo-3-lo-que-voy-a-medir.md).
 * El encargo entero con la mesa, el brazo falso del camino B y un SERVICIO DE RENDER falso: las fases se retoman entre vueltas del vigía sin
 * repetir pedidos, el plazo cuenta desde la hora guardada, máximo 2 renders, una alarma por incidente, el texto sale de los cortes reales,
 * nada se inventa, el compuesto solo tras bajarlo y guardarlo, los borradores nunca llaman al servicio y el libro no suma nada. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { datos } from '../ayudas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar } from '../orquestador'
import { estadoParaRearmar, lineaGuardada } from '../rearmar'
import { revisarLineaEditada } from '../video/linea-editada'
import { sondearPlanos, sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo, EstadoDelTrabajoDeRender } from '../puertos'
import { ARTEFACTO_REARMADO, type Plantilla } from '../tipos'
import { CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA, RESOLUCION_DE_LA_VISTA_PREVIA } from '../video/cambio'
import { ARTEFACTO_DEL_DIRECTOR } from '../video/director'
import { AVISO_SIN_MUSICA } from '../video/mezcla'
import { MINUTOS_PARA_RENDIR, NOMBRE_DEL_UNIDO, PEDIDOS_DE_RENDER_MAX, type InfoDelCompuesto, type LineaDeLaPieza } from '../video/motor-composicion'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { SEGUNDOS_DE_CIERRE } from '../../../../packages/carousel-engine/src/video-html'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { ALMACEN, PLANTILLA_B, brazo, enviados3, hecho } from './s2-4-arnes'

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
type Est = { estado: EstadoDelTrabajoDeRender; error?: string } | { falla: string; reintentar: boolean }

/** el servicio de render falso: cada lectura toma el siguiente estado del guion (el último se repite) */
function servicio(o: { renders?: Est[]; analisis?: Array<Est & { palabras?: unknown[] }>; rendir?: Array<{ falla: string; reintentar: boolean } | 'ok'>; bajar?: 'ok' | { falla: string; reintentar: boolean } } = {}) {
  const reg = { analizar: [] as unknown[], analisis: 0, rendir: [] as PedidoDeVideoCompuesto[], archivos: [] as Array<Array<{ nombre: string; url: string }>>, render: 0, bajar: 0 }
  const toma = <T,>(xs: T[] | undefined, i: number, por: T): T => (xs?.length ? xs[Math.min(i, xs.length - 1)] : por)
  const S: PuertoDeComposicionDeVideo = {
    async analizar(p) { reg.analizar.push(p); return { ok: true, id: `an-${reg.analizar.length}` } },
    async analisis() {
      const e = toma(o.analisis, reg.analisis++, { estado: 'listo' as const, palabras: [] })
      if ('falla' in e) return { ok: false, error: e.falla, reintentar: e.reintentar }
      return { ok: true, estado: e.estado, error: e.error ?? null, resultado: e.estado === 'listo' ? { palabras: (e as { palabras?: unknown[] }).palabras ?? [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } : null }
    },
    async rendir(p) {
      const r = toma(o.rendir, reg.rendir.length, 'ok' as const)
      reg.rendir.push(p.pedido); reg.archivos.push(p.archivos)
      return r === 'ok' ? { ok: true, id: `r-${reg.rendir.length}`, fonts_faltantes: [] } : { ok: false, error: r.falla, reintentar: r.reintentar }
    },
    async render() {
      const e = toma(o.renders, reg.render++, { estado: 'listo' as const })
      return 'falla' in e ? { ok: false, error: e.falla, reintentar: e.reintentar } : { ok: true, estado: e.estado, error: e.error ?? null, segundos_de_render: 42 }
    },
    async bajar() { reg.bajar++; const b = o.bajar ?? 'ok'; return b === 'ok' ? { ok: true, mp4: MP4 } : { ok: false, error: b.falla, reintentar: b.reintentar } },
  }
  return { S, reg }
}

const PLANTILLA_C: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), componer: true } } }
const guion = (subtitulos: string[] = []) => [
  '## Plano 1 · 0–4 s', 'Rol: captar', 'Se ve: el pan recién salido del horno', 'Producto: sí', 'Movimiento: acercamiento lento', 'Texto en pantalla: Pan del día', 'Foto: ninguna',
  '## Plano 2 · 4–8 s', 'Rol: informar', 'Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna',
  '## Plano 3 · 8–12 s', 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no', 'Movimiento: cámara fija', 'Texto en pantalla: Reserva hoy', 'Foto: ninguna',
  '## Audio', 'voz en off que invita a pasar', ...subtitulos, '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
  '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join('\n')

async function hastaElBrazo(o: { plantilla?: Plantilla; guion?: string; servicio?: PuertoDeComposicionDeVideo | null } = {}) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: o.plantilla ?? PLANTILLA_C })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  if (o.servicio) M.P.componerVideo = o.servicio
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const g = o.guion ?? guion()
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: g }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
  const n = Number((ultima.cuerpo.turno as { n: number }).n)
  const T0 = new Date('2026-11-18T03:00:00Z').getTime()
  /** una vuelta del vigía a los `min` minutos */
  const vuelta = (min: number) => sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-18T02:58:00Z' }], new Date(T0 + min * 60_000))
  const enc = () => M.encargos.get(id)!
  const video = () => datos(enc().estado_del_motor, 'video') as unknown as { video_url: string; aviso: string | null; costo_usd: number; compuesto?: InfoDelCompuesto } | undefined
  const turno = () => M.turnos.get(id)!.get(n)!
  // (a07 de CC7) TODAS las alertas del encargo mientras el video se compone, digan lo que digan (sin filtrar por texto): las que salen
  // ANTES de registrarse el paso `video`. Las de los pasos de después (la jefatura sin conectar en este banco, la medida del mp4 falso) no son de la composición
  const deLaComposicion: string[] = []
  const avisar = M.P.avisar
  M.P.avisar = async (p) => { if (p.canal === 'alertas' && !datos(M.encargos.get(id)!.estado_del_motor, 'video')) deLaComposicion.push(p.texto); return avisar(p) }
  const alarmas = () => deLaComposicion
  return { M, id, b, vuelta, enc, video, turno, alarmas }
}

describe('1 · apagado no cambia nada · sin servicio, el unido con UN aviso', () => {
  it('🔴 sin `componer` en la plantilla: el video unido sale en la misma vuelta y el servicio no se llama', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S })
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.compuesto).toBeUndefined()
    expect(x.video()?.aviso).toBeNull()
    expect(s.reg).toMatchObject({ analizar: [], rendir: [], render: 0, bajar: 0 })
  })
  it.each([['false', false], ['«true» como texto', 'true'], ['1', 1]])('🔴 (a01) `componer: %s` no enciende nada: el unido como hoy y 0 llamadas al servicio', async (_n, valor) => {
    const s = servicio()
    const pl: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), componer: valor } } }
    const x = await hastaElBrazo({ plantilla: pl, servicio: s.S })
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.compuesto).toBeUndefined()
    expect(s.reg).toMatchObject({ analizar: [], rendir: [], render: 0, bajar: 0 })
  })
  it('🔴 (a15) en seco, con `componer` y el servicio puestos: los clips simulados se unen en simulado y el servicio NO se llama · 0 alarmas', async () => {
    const s = servicio()
    const b = brazo({ estados: () => ({ ok: true, simulado: true }) })
    const avisos: string[] = []
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: 'b', familia: 'video_mesa', tope_usd: 10, dry_run: true, estado_del_motor: { artefactos: { pedido_video: { version: 2, datos: { pedido: { relacion: '9:16', resolucion: '720p' }, envio: { planos: enviados3 } } } }, gasto_usd: 0 } }
    const P = { video: b.v, componerVideo: s.S, ahora: () => new Date('2026-11-18T03:00:00Z'), almacen: { async leerPlantilla() { return { plantilla: PLANTILLA_C } } }, async avisar(p: { texto: string }) { avisos.push(p.texto) }, async guardarArchivos() { return { ok: false as const, error: 'en seco no se guarda' } } }
    const r = await sondearPlanos(P as never, enc as never, enviados3, '2026-11-18T02:58:00Z', new Date('2026-11-18T03:00:00Z'))
    expect(r).toMatchObject({ ok: true, video_url: 'https://dry.invalid/video-unido.mp4' })
    expect(r && r.ok && 'compuesto' in r).toBe(false)
    expect(s.reg).toMatchObject({ analizar: [], rendir: [], render: 0, bajar: 0 })
    expect(avisos).toEqual([])
  })
  it('🔴 con `componer` y SIN servicio: el unido en la misma vuelta, un aviso y ninguna alarma', async () => {
    const x = await hastaElBrazo({ servicio: null })
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.aviso).toMatch(/servicio de render no está configurado/)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: false, pedidos_de_render: 0 })
    expect(x.alarmas()).toHaveLength(0)
  })
})

describe('1b · 21-dic · M4 (2) · 🟡 de CC6/CC7 en #1388 · si la pieza no se compone, los efectos pedidos se avisan (nada en silencio)', () => {
  const conEfecto = guion().replace('Texto en pantalla: Pan del día', 'Texto en pantalla: Pan del día\nEfecto: Corte de navaja')
  const AVISO = 'los efectos pedidos no salen en el video'
  it('🔴 (a) sin `componer` (sin texto animado ni subtítulos): el unido sale igual, con el aviso de los efectos', async () => {
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, guion: conEfecto })
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.compuesto).toBeUndefined()
    expect(x.video()?.aviso).toBe(`${AVISO} (la pieza no se compone: no lleva texto animado ni subtítulos): plano 1 «Corte de navaja»`)
  })
  it('🔴 con `componer` y SIN servicio: el aviso del servicio y el de los efectos', async () => {
    const x = await hastaElBrazo({ servicio: null, guion: conEfecto })
    await x.vuelta(1)
    expect(x.video()?.aviso).toContain(`${AVISO} (el servicio de render no está configurado): plano 1 «Corte de navaja»`)
    expect(x.video()?.aviso).toMatch(/sin textos ni cierre de marca: el servicio de render no está configurado/)
    expect(x.alarmas()).toHaveLength(0)
  })
  it('🔴 la plantilla no se puede leer al unir: el unido sale como hoy, con el aviso de los efectos', async () => {
    const x = await hastaElBrazo({ guion: conEfecto })
    // solo la lectura de la plantilla al unir falla (la de los pasos de después, no)
    const leer = x.M.P.almacen.leerPlantilla.bind(x.M.P.almacen)
    let fallas = 1
    x.M.P.almacen.leerPlantilla = async (f) => (fallas-- > 0 ? null : leer(f))
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.compuesto).toBeUndefined()
    expect(x.video()?.aviso).toContain(`${AVISO} (no se pudo leer la plantilla: la pieza no se compone): plano 1 «Corte de navaja»`)
  })
  it('🔴 (n11 de CC7) con el dictamen del director: el aviso nombra lo que QUEDÓ, no lo que el director quitó', async () => {
    const dos = guion().replace('Texto en pantalla: Pan del día', 'Texto en pantalla: Pan del día\nEfecto: Corte de navaja; Comentario que cae')
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, guion: dos })
    x.enc().estado_del_motor.artefactos[ARTEFACTO_DEL_DIRECTOR] = { version: 1, datos: { efectos: { quedan: [], quitados: [{ plano: 1, id: 'corte_de_navaja', por: 'director', motivo: 'la línea cae sobre la cara' }] } } } as never
    await x.vuelta(1)
    expect(x.video()?.aviso).toBe(`${AVISO} (la pieza no se compone: no lleva texto animado ni subtítulos): plano 1 «Comentario que cae»`)
  })
  it('🔴 (p4 de CC6) el unido ya trae su aviso (música propia sin biblioteca): el de los efectos se SUMA, no lo reemplaza', async () => {
    const pl: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), musica_propia: true } } }
    const x = await hastaElBrazo({ plantilla: pl, guion: conEfecto })
    await x.vuelta(1)
    expect(x.video()?.aviso).toBe(`${AVISO_SIN_MUSICA} · ${AVISO} (la pieza no se compone: no lleva texto animado ni subtítulos): plano 1 «Corte de navaja»`)
  })
  it('🔴 (p12 de CC6) el mismo efecto en dos planos: va una vez por plano (la lista no se junta por pieza)', async () => {
    const dosPlanos = conEfecto.replace('Texto en pantalla: Reserva hoy', 'Texto en pantalla: Reserva hoy\nEfecto: Corte de navaja')
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, guion: dosPlanos })
    await x.vuelta(1)
    expect(x.video()?.aviso).toBe(`${AVISO} (la pieza no se compone: no lleva texto animado ni subtítulos): plano 1 «Corte de navaja», plano 3 «Corte de navaja»`)
  })
  it('sin efectos pedidos, los dos caminos quedan igual que siempre', async () => {
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B })
    await x.vuelta(1)
    expect(x.video()?.aviso).toBeNull()
    const y = await hastaElBrazo({ servicio: null })
    await y.vuelta(1)
    expect(y.video()?.aviso).not.toContain(AVISO)
  })
})

describe('2 · las fases se retoman entre vueltas, sin repetir pedidos · plazo desde la hora guardada · máximo 2 renders', () => {
  it('🔴 5 vueltas con el render en fila ⇒ 1 pedido; los clips no se vuelven a preguntar ni a unir; el encargo sigue en paso con el brazo corriendo', async () => {
    const s = servicio({ renders: [{ estado: 'en_fila' }] })
    const x = await hastaElBrazo({ servicio: s.S })
    for (const m of [1, 2, 3, 4, 5]) expect((await x.vuelta(m)).reanudar).toEqual([])
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.render).toBe(4)
    expect(x.b.reg.uniones).toBe(1)
    expect(x.b.reg.preguntados).toHaveLength(3)
    expect(x.enc().estado).toBe('en_paso')
    expect(x.turno().estado).toBe('corriendo')
    expect(x.video()).toBeUndefined()
  })
  it('🔴 un render fallido ⇒ un 2.º pedido; el 2.º falla ⇒ NUNCA un 3.º: el unido con el aviso', async () => {
    const s = servicio({ renders: [{ estado: 'en_fila' }, { estado: 'fallido', error: 'chromium murió' }, { estado: 'en_fila' }, { estado: 'fallido', error: 'otra vez' }] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    expect(s.reg.rendir).toHaveLength(1)
    await x.vuelta(3)
    expect(s.reg.rendir).toHaveLength(2)
    await x.vuelta(4); await x.vuelta(5)
    expect(s.reg.rendir).toHaveLength(PEDIDOS_DE_RENDER_MAX)
    await x.vuelta(6)
    expect(s.reg.rendir).toHaveLength(2)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.aviso).toMatch(/sin textos ni cierre de marca: el render falló \(otra vez\)/)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: false, pedidos_de_render: 2 })
    expect(x.alarmas()).toHaveLength(1)
  })
  it('🔴 el plazo cuenta desde la hora GUARDADA del pedido: a los 19 min espera; a los 20 min, el unido', async () => {
    const s = servicio({ renders: [{ estado: 'rindiendo' }] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    await x.vuelta(1 + MINUTOS_PARA_RENDIR - 1)
    expect(x.video()).toBeUndefined()
    await x.vuelta(1 + MINUTOS_PARA_RENDIR)
    expect(x.video()?.aviso).toMatch(/el render no terminó en 20 min/)
    expect(s.reg.rendir).toHaveLength(1)
    expect(x.alarmas()).toHaveLength(1)
  })
  it('🔴 (sabotaje M06) con transcripción antes: el plazo del render cuenta desde SU pedido, no desde el inicio de la composición', async () => {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: [] }], renders: [{ estado: 'rindiendo' }] })
    const x = await hastaElBrazo({ servicio: s.S, guion: guion(['## Subtítulos', 'sí']) })
    await x.vuelta(1)
    await x.vuelta(8)
    expect(s.reg.rendir).toHaveLength(1)
    await x.vuelta(8 + MINUTOS_PARA_RENDIR - 1)
    expect(x.video()).toBeUndefined()
    await x.vuelta(8 + MINUTOS_PARA_RENDIR)
    expect(x.video()?.aviso).toMatch(/el render no terminó en 20 min/)
  })
  it('🔴 (sabotaje M16) el trabajo del render se perdió (404, el servicio se reinició): un 2.º pedido y, si se pierde otra vez, el unido · nunca un 3.º', async () => {
    const s = servicio({ renders: [{ falla: 'servicio de render 404: no existe', reintentar: false }] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    expect(s.reg.rendir).toHaveLength(2)
    await x.vuelta(3); await x.vuelta(4)
    expect(s.reg.rendir).toHaveLength(PEDIDOS_DE_RENDER_MAX)
    expect(x.video()?.aviso).toMatch(/el render falló \(servicio de render 404/)
    expect(x.alarmas()).toHaveLength(1)
  })
  it('la consulta del render falla por algo pasajero: se espera, NO se pide otro render', async () => {
    const s = servicio({ renders: [{ falla: 'servicio de render 503', reintentar: true }, { falla: 'servicio de render 503', reintentar: true }, { estado: 'listo' }] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2); await x.vuelta(3)
    expect(s.reg.rendir).toHaveLength(1)
    expect(x.video()).toBeUndefined()
    await x.vuelta(4)
    expect(s.reg.rendir).toHaveLength(1)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, pedidos_de_render: 1 })
  })
  it('el servicio no acepta el pedido por algo pasajero: cuenta como pedido; se pide otra vez en la vuelta siguiente y el 2.º entra', async () => {
    const s = servicio({ rendir: [{ falla: 'servicio de render 503', reintentar: true }, 'ok'] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(1)
    expect(x.video()).toBeUndefined()
    await x.vuelta(2)
    expect(s.reg.rendir).toHaveLength(2)
    await x.vuelta(3)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, pedidos_de_render: 2 })
  })
  it('el servicio rechaza el pedido por algo que no se arregla solo (400): el unido en el acto, sin 2.º pedido', async () => {
    const s = servicio({ rendir: [{ falla: 'servicio de render 400: html de más', reintentar: false }] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(1)
    expect(x.video()?.aviso).toMatch(/no aceptó el video \(servicio de render 400/)
    expect(x.alarmas()).toHaveLength(1)
  })
})

describe('3 · una alarma por incidente', () => {
  it('🔴 un render que falla dos veces a lo largo de 6 vueltas: UNA sola alarma (la vuelta que cierra)', async () => {
    const s = servicio({ renders: [{ estado: 'en_fila' }, { estado: 'fallido' }, { estado: 'en_fila' }, { estado: 'fallido' }] })
    const x = await hastaElBrazo({ servicio: s.S })
    for (const m of [1, 2, 3, 4, 5, 6]) await x.vuelta(m)
    expect(x.alarmas()).toHaveLength(1)
  })
  it('lo que sale bien no alarma', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true })
    expect(x.alarmas()).toHaveLength(0)
  })
})

describe('4 · los segundos del texto salen de los cortes reales · 5 · nada se inventa', () => {
  it('🔴 textos en [0,4] y el remate («llamado») va en el cierre con la firma de la marca; el servicio baja el unido por su nombre', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    const p = s.reg.rendir[0]
    expect(p.segundos).toBe(12)
    expect(p.textos).toEqual([{ desde: 0, hasta: 4, texto: 'Pan del día' }])
    expect(p.cierre).toEqual({ titular: 'Reserva hoy', desde: 12 - SEGUNDOS_DE_CIERRE })
    expect(p.firma).toBe('@naufrago.ec')
    expect(p.video).toBe(NOMBRE_DEL_UNIDO)
    expect(s.reg.archivos[0]).toEqual([{ nombre: NOMBRE_DEL_UNIDO, url: expect.stringMatching(/video-unido-/) }])
  })
  it('🔴 sin «## Subtítulos» en el guion: no se transcribe y el pedido no trae subtítulos', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    expect(s.reg.analizar).toHaveLength(0)
    expect('subtitulos' in s.reg.rendir[0]).toBe(false)
  })
  it('🔴 con subtítulos pedidos y la transcripción FALLIDA: sin subtítulos y con aviso (nunca se inventan); el render sigue en la misma vuelta', async () => {
    const s = servicio({ analisis: [{ estado: 'fallido', error: 'whisper no cargó' }] })
    const x = await hastaElBrazo({ servicio: s.S, guion: guion(['## Subtítulos', 'sí · Energía: alta']) })
    await x.vuelta(1)
    expect(s.reg.analizar).toHaveLength(1)
    expect(s.reg.rendir).toHaveLength(0)
    await x.vuelta(2)
    expect(s.reg.rendir).toHaveLength(1)
    expect('subtitulos' in s.reg.rendir[0]).toBe(false)
    await x.vuelta(3)
    expect(x.video()?.aviso).toMatch(/sin subtítulos: la transcripción falló \(whisper no cargó\)/)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, subtitulos: null })
  })
  it('🔴 con subtítulos pedidos y palabras con tiempo: van agrupados con la energía de la pieza', async () => {
    const palabras = [{ texto: 'Pasa', desde: 0.2, hasta: 0.5 }, { texto: 'y', desde: 0.5, hasta: 0.6 }, { texto: 'prueba', desde: 0.6, hasta: 1.0 }, { texto: 'el', desde: 1.4, hasta: 1.5 }, { texto: 'pan', desde: 1.5, hasta: 1.9 }]
    const s = servicio({ analisis: [{ estado: 'listo', palabras }] })
    const x = await hastaElBrazo({ servicio: s.S, guion: guion(['## Subtítulos', 'sí · Energía: alta']) })
    await x.vuelta(1); await x.vuelta(2); await x.vuelta(3)
    expect(s.reg.analizar[0]).toMatchObject({ voz: { nombre: NOMBRE_DEL_UNIDO, url: expect.stringMatching(/video-unido-/) }, musica: null })
    const sub = s.reg.rendir[0].subtitulos ?? []
    expect(sub.flatMap((g) => g.palabras.map((w) => w.texto))).toEqual(['Pasa', 'y', 'prueba', 'el', 'pan'])
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, subtitulos: sub.length })
  })
  // 31-dic · S4-03 (g) · CC2 · el subtítulo «en caja» del formato explicador: lo pide la mesa en «## Subtítulos» Y lo enciende la plantilla; si falta uno, el de siempre
  it.each([
    ['la mesa lo pide y la plantilla lo enciende', true, 'sí · Energía: alta · Estilo: en caja', 'en_caja'],
    ['la mesa lo pide, la plantilla APAGADA', undefined, 'sí · Energía: alta · Estilo: en caja', undefined],
    ['la mesa lo pide, la llave con otra cosa que `true`', 'true', 'sí · Energía: alta · Estilo: en caja', undefined],
    ['la plantilla lo enciende, la mesa no lo pide', true, 'sí · Energía: alta', undefined],
  ] as const)('🔴 S4-03 (g) · %s → estilo del subtítulo %s', async (_n, llave, linea, esperado) => {
    const palabras = [{ texto: 'Pasa', desde: 0.2, hasta: 0.5 }, { texto: 'y', desde: 0.5, hasta: 0.6 }, { texto: 'prueba', desde: 0.6, hasta: 1.0 }]
    const s = servicio({ analisis: [{ estado: 'listo', palabras }] })
    const pl: Plantilla = { ...PLANTILLA_C, limites: { ...PLANTILLA_C.limites, video: { ...(PLANTILLA_C.limites.video as Record<string, unknown>), ...(llave === undefined ? {} : { formato_explicador: llave }) } } }
    const x = await hastaElBrazo({ plantilla: pl, servicio: s.S, guion: guion(['## Subtítulos', linea]) })
    await x.vuelta(1); await x.vuelta(2); await x.vuelta(3)
    expect(s.reg.rendir[0].subtitulos?.length).toBeGreaterThan(0)
    expect(s.reg.rendir[0].estilo_de_subtitulo).toBe(esperado)
  })
  // 🟡 de CC5 (01:06Z, k03 y k05) · «apagado si no se puede leer»: al pedir el render, la plantilla no llega o su lectura falla → el subtítulo de siempre y la pieza sigue
  it.each([
    ['la plantilla no se puede leer (null)', 'null'],
    ['la lectura de la plantilla falla', 'falla'],
  ] as const)('🔴 S4-03 (g) · la mesa lo pide y la llave está, pero %s al pedir el render → el de siempre, con subtítulos', async (_n, leer) => {
    const palabras = [{ texto: 'Pasa', desde: 0.2, hasta: 0.5 }, { texto: 'y', desde: 0.5, hasta: 0.6 }, { texto: 'prueba', desde: 0.6, hasta: 1.0 }]
    const s = servicio({ analisis: [{ estado: 'listo', palabras }] })
    const pl: Plantilla = { ...PLANTILLA_C, limites: { ...PLANTILLA_C.limites, video: { ...(PLANTILLA_C.limites.video as Record<string, unknown>), formato_explicador: true } } }
    const x = await hastaElBrazo({ plantilla: pl, servicio: s.S, guion: guion(['## Subtítulos', 'sí · Energía: alta · Estilo: en caja']) })
    // solo la lectura que pide el estilo al armar el render (el resto del motor lee la plantilla como siempre)
    const real = x.M.P.almacen.leerPlantilla.bind(x.M.P.almacen)
    let tocadas = 0
    x.M.P.almacen.leerPlantilla = async (familia) => {
      if (!/subtituloEnCaja/.test(new Error().stack ?? '')) return real(familia)
      tocadas++
      if (leer === 'falla') throw new Error('la base no contesta')
      return null
    }
    await x.vuelta(1); await x.vuelta(2); await x.vuelta(3)
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.rendir[0].subtitulos?.length).toBeGreaterThan(0)
    expect('estilo_de_subtitulo' in s.reg.rendir[0]).toBe(false)
    // la falla de verdad tocó la lectura del estilo (si no, la prueba no prueba nada)
    expect(tocadas).toBe(1)
  })
  it('🔴 (sabotaje M09) la transcripción terminó pero ilegible: sin subtítulos (nada inventado) y con aviso', async () => {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: 'basura' as unknown as unknown[] }] })
    const x = await hastaElBrazo({ servicio: s.S, guion: guion(['## Subtítulos', 'sí']) })
    await x.vuelta(1); await x.vuelta(2)
    expect(s.reg.rendir).toHaveLength(1)
    expect('subtitulos' in s.reg.rendir[0]).toBe(false)
    await x.vuelta(3)
    expect(x.video()?.aviso).toMatch(/sin subtítulos: la transcripción no trae una lista de palabras/)
  })
  it('🔴 (ajuste 6 de CC7) el idioma de la voz es el que escribió la mesa; sin él, español y el aviso lo dice', async () => {
    const en = servicio({ analisis: [{ estado: 'listo', palabras: [] }] })
    const x = await hastaElBrazo({ servicio: en.S, guion: guion(['## Subtítulos', 'sí · Energía: alta · Idioma: en']) })
    await x.vuelta(1); await x.vuelta(2); await x.vuelta(3)
    expect(en.reg.analizar[0]).toMatchObject({ idioma: 'en' })
    expect(x.video()?.aviso ?? '').not.toMatch(/no dijo el idioma/)
    const sin = servicio({ analisis: [{ estado: 'listo', palabras: [] }] })
    const y = await hastaElBrazo({ servicio: sin.S, guion: guion(['## Subtítulos', 'sí']) })
    await y.vuelta(1); await y.vuelta(2); await y.vuelta(3)
    expect(sin.reg.analizar[0]).toMatchObject({ idioma: 'es' })
    expect(y.video()?.aviso).toMatch(/el guion no dijo el idioma de la voz: la transcripción se hizo en español/)
  })
  it('con subtítulos pedidos y la transcripción que nunca termina: a los 10 min sigue sin subtítulos', async () => {
    const s = servicio({ analisis: [{ estado: 'en_fila' }] })
    const x = await hastaElBrazo({ servicio: s.S, guion: guion(['## Subtítulos', 'sí']) })
    await x.vuelta(1); await x.vuelta(10)
    expect(s.reg.rendir).toHaveLength(0)
    await x.vuelta(11)
    expect(s.reg.rendir).toHaveLength(1)
  })
})

describe('6 · el compuesto, solo tras bajarlo y guardarlo · 9 · el artefacto lo cuenta', () => {
  it('🔴 listo ⇒ se baja, se guarda y ESE es el video del encargo; el artefacto dice de qué unido salió', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    const r1 = await x.vuelta(1)
    expect(r1.reanudar).toEqual([])
    const r2 = await x.vuelta(2)
    expect(r2.reanudar).toEqual([x.id])
    expect(s.reg.bajar).toBe(1)
    expect(x.M.llamadas.archivos.some((a) => /^video-compuesto-\d+\.mp4$/.test(a))).toBe(true)
    expect(x.video()?.video_url).toMatch(/video-compuesto-/)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, de: expect.stringMatching(/video-unido-/), textos: 1, con_cierre: true, segundos_de_render: 42, pedidos_de_render: 1 })
  })
  // Sprint 3 · M11a · la línea de la pieza: lo que se dibujó, con los clips PAGADOS por plano (lo que la línea de tiempo muestra y «Rearmar» recompone)
  it('M11a · el compuesto guarda su línea: cada clip pagado con su dirección y su corte, y los textos y el cierre tal cual se dibujaron', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    const c = x.video()?.compuesto as InfoDelCompuesto & { compuesto: true }
    const p = s.reg.rendir[0]
    expect(c.linea).toEqual({
      version: 1, relacion: '9:16', resolucion: '720p',
      clips: [1, 2, 3].map((n) => ({ n, url: `${ALMACEN}/videos/req-${n}.mp4`, cortar_a_s: 4 })),
      textos: [{ desde: 0, hasta: 4, texto: 'Pan del día' }], cierre: { titular: 'Reserva hoy', desde: 12 - SEGUNDOS_DE_CIERRE }, subtitulos: null,
    })
    // es lo MISMO que se pidió dibujar (no una copia aparte que pueda separarse)
    expect([c.linea!.textos, c.linea!.cierre]).toEqual([p.textos, p.cierre])
  })
  it('🔴 no se pudo bajar (no pasajero): el unido con el aviso, nunca un compuesto a medias', async () => {
    const s = servicio({ bajar: { falla: 'el servicio de render no devolvió un MP4', reintentar: false } })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.aviso).toMatch(/no se pudo bajar el video compuesto/)
    expect(x.alarmas()).toHaveLength(1)
  })
  it('🔴 bajado pero no se pudo guardar: el unido con el aviso', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    const guardar = x.M.P.guardarArchivos
    x.M.P.guardarArchivos = async (ruta, archivos) => (archivos.some((a) => a.nombre.startsWith('video-compuesto-')) ? { ok: false, error: 'bucket lleno' } : guardar(ruta, archivos))
    await x.vuelta(2)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.aviso).toMatch(/no se pudo guardar el video compuesto \(bucket lleno\)/)
    expect(x.alarmas()).toHaveLength(1)
  })
})

describe('7 · los borradores nunca llaman al servicio · 8 · el libro no suma nada', () => {
  it('🔴 un lote de borradores (propuestas) con `componer` encendido: se unen y el servicio no se toca', async () => {
    const s = servicio()
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const enviados = enviados3.map((p) => ({ ...p, propuesta: 'P1' }))
    const enc = { id: 'enc1', client_id: 'cli1', brief_id: 'b', estado_del_motor: { artefactos: {}, gasto_usd: 0 } }
    const P = { video: b.v, componerVideo: s.S, ahora: () => new Date('2026-11-18T03:00:00Z'), async guardarArchivos(_r: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: { [a[0].nombre]: `${ALMACEN}/x.mp4` } } } }
    const r = await sondearPlanos(P as never, enc as never, enviados, '2026-11-18T02:58:00Z', new Date('2026-11-18T03:00:00Z'))
    expect(r).toMatchObject({ ok: true, status: 'borradores' })
    expect(s.reg).toMatchObject({ analizar: [], rendir: [], render: 0, bajar: 0 })
  })
  it('🔴 compuesto o no, el libro lleva lo MISMO: un gasto «video» por clip y nada más; el costo del video es el de los clips', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    const antes = x.M.gastos.length
    await x.vuelta(1); await x.vuelta(2)
    const nuevos = x.M.gastos.slice(antes)
    expect(nuevos.map((g) => [g.concepto, g.cost_usd])).toEqual([['video', 1.06], ['video', 1.06], ['video', 1.06]])
    expect(x.video()?.costo_usd).toBeCloseTo(3.18, 6)
  })
})

// ───────── Sprint 3 · M11a (CC4) · «Rearmar» por el camino entero: la versión nueva arranca en `video`, NO llama al proveedor (US$ 0),
// une los clips pagados en el orden del dueño y compone SUS textos y SU cierre
describe('M11a · rearmar una pieza compuesta, por el camino entero', () => {
  it('🔴 la versión rearmada: sin cotizar ni enviar ni preguntar al proveedor, unida en el orden del dueño, con sus textos; el video cuesta US$ 0', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    const original = lineaGuardada(x.enc().estado_del_motor)!
    expect(original.clips.map((c) => c.n)).toEqual([1, 2, 3])
    const rev = revisarLineaEditada(original, { ...original, clips: [original.clips[2], { ...original.clips[0], cortar_a_s: 3 }], textos: [{ desde: 0, hasta: 2, texto: 'La puerta abierta' }], cierre: { ...original.cierre!, titular: 'Ven hoy', desde: 5 } })
    if (!rev.ok) throw new Error(rev.errores.join('; '))
    const sem = estadoParaRearmar(PLANTILLA_C, x.enc().estado_del_motor, rev.linea, x.id)
    if (!sem.ok) throw new Error(sem.error)
    // lo de `video` en adelante no se hereda; el envío viejo (con su composición) tampoco
    expect(sem.estado.artefactos.video).toBeUndefined()
    expect(sem.estado.artefactos.pedido_video.datos.envio).toBeUndefined()
    const antes = { enviados: x.b.reg.enviados.length, cotizados: x.b.reg.cotizados.length, preguntados: x.b.reg.preguntados.length, rendir: s.reg.rendir.length }
    const e0 = x.enc()
    const c = await x.M.P.almacen.crearEncargo({ client_id: e0.client_id, parte_id: e0.parte_id, brief_id: e0.brief_id, tipo_de_grupo: e0.tipo_de_grupo, familia: e0.familia, tope_usd: e0.tope_usd, dry_run: false, prueba: false, sala_ref: null, estado_del_motor: sem.estado, rearmado: { desde_encargo: x.id, desde_hitl: 'h', pedido_por: 'emilio' } })
    if (!c.ok) throw new Error(c.error)
    const id2 = c.encargo.id
    expect(id2).not.toBe(x.id)
    const r = await avanzar(x.M.P, id2)
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { costo_estimado_usd: 0, rearmado: true } })
    const n2 = Number((r.cuerpo.turno as { n: number }).n)
    await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-11-18T04:00:00Z' }], new Date('2026-11-18T04:01:00Z'))
    await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-11-18T04:00:00Z' }], new Date('2026-11-18T04:02:00Z'))
    // el proveedor no se tocó: ni cotizar, ni enviar, ni preguntar
    expect({ enviados: x.b.reg.enviados.length, cotizados: x.b.reg.cotizados.length, preguntados: x.b.reg.preguntados.length }).toEqual({ enviados: antes.enviados, cotizados: antes.cotizados, preguntados: antes.preguntados })
    // unido en el orden del dueño, con los clips pagados
    expect(x.b.reg.unidos.at(-1)).toEqual([original.clips[2].url, original.clips[0].url])
    // compuesto con lo del dueño
    const p = s.reg.rendir[antes.rendir]
    expect(p).toMatchObject({ segundos: 7, textos: [{ desde: 0, hasta: 2, texto: 'La puerta abierta' }], cierre: { titular: 'Ven hoy', desde: 5 } })
    const v2 = datos(x.M.encargos.get(id2)!.estado_del_motor, 'video') as unknown as { costo_usd: number; compuesto?: InfoDelCompuesto }
    expect(v2.costo_usd).toBe(0)
    expect(v2.compuesto).toMatchObject({ compuesto: true, linea: { clips: [{ n: 3, cortar_a_s: 4 }, { n: 1, cortar_a_s: 3 }] } })
    // la versión original queda intacta
    expect(lineaGuardada(x.enc().estado_del_motor)).toEqual(original)
    // decisión de Emilio 29-nov (opción A): sigue sola hasta el final SIN agentes ni jefatura y sin gastar
    const bandejaAntes = x.M.llamadas.bandeja.length
    const avisosAntes = x.M.llamadas.avisos.length
    const fin = await avanzar(x.M.P, id2)
    expect(fin.cuerpo).toMatchObject({ accion: 'cerrado', estado: 'cerrado' })
    const pasos = [...(x.M.turnos.get(id2)?.values() ?? [])].map((t) => `${t.paso}:${t.tipo}`)
    expect(pasos).toEqual(['video:brazo', 'cuadros_video:codigo', 'chequeos:codigo', 'entrega:codigo', 'cierre:codigo'])
    expect(x.M.encargos.get(id2)!.gasto_usd).toBe(0)
    // la original SÍ pasó por la jefatura (en este banco, sin conectar: su alarma «no revisó»); la rearmada no dispara ninguna alarma
    expect([...(x.M.turnos.get(x.id)?.values() ?? [])].map((t) => t.tipo)).toContain('jefatura')
    expect(x.M.llamadas.avisos.slice(avisosAntes)).toEqual([])
    // en este banco el mp4 es falso (mide 1024×1024): la regla dura del formato frena la entrega igual que a la original, así que no llega a la bandeja
    expect(x.M.llamadas.bandeja.length).toBe(bandejaAntes)
  })
})

// ───── 🟡 de CC5 (30-nov · o2, o4, o6): la versión rearmada, cada promesa con su prueba
describe('M11a · la versión rearmada (🟡 CC5)', () => {
  /** compone la original, revisa la línea editada y abre la versión rearmada; `tocar` cambia la línea YA revisada (lo que guardaría el estado) */
  async function rearmada(tocar: (l: LineaDeLaPieza) => void = () => undefined) {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    const original = lineaGuardada(x.enc().estado_del_motor)!
    const rev = revisarLineaEditada(original, { ...original, clips: [original.clips[2], original.clips[0]], cierre: { ...original.cierre!, desde: 5 } })
    if (!rev.ok) throw new Error(rev.errores.join('; '))
    tocar(rev.linea)
    const sem = estadoParaRearmar(PLANTILLA_C, x.enc().estado_del_motor, rev.linea, x.id)
    if (!sem.ok) throw new Error(sem.error)
    const e0 = x.enc()
    const c = await x.M.P.almacen.crearEncargo({ client_id: e0.client_id, parte_id: e0.parte_id, brief_id: e0.brief_id, tipo_de_grupo: e0.tipo_de_grupo, familia: e0.familia, tope_usd: e0.tope_usd, dry_run: false, prueba: false, sala_ref: null, estado_del_motor: sem.estado, rearmado: { desde_encargo: x.id, desde_hitl: 'h', pedido_por: 'emilio' } })
    if (!c.ok) throw new Error(c.error)
    const id2 = c.encargo.id
    const relaciones: string[] = []
    const unir = x.M.P.video!.unir!
    x.M.P.video!.unir = async (p) => { relaciones.push(p.relacion); return unir(p) }
    const turnosAntes = x.M.turnos.get(id2)?.size ?? 0
    const r = await avanzar(x.M.P, id2)
    return { x, s, id2, r, relaciones, turnosAntes }
  }
  it('🔴 (o2) cada clip rearmado cuesta US$ 0: por plano, no solo el envío', async () => {
    const { x, id2, r } = await rearmada()
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { costo_estimado_usd: 0, rearmado: true } })
    const envio = (datos(x.M.encargos.get(id2)!.estado_del_motor, 'pedido_video') as { envio: { costo_estimado_usd: number; planos: Array<{ costo_estimado_usd: number; reutilizado?: { costo_pagado_usd: number } }> } }).envio
    expect(envio.costo_estimado_usd).toBe(0)
    expect(envio.planos).toHaveLength(2)
    expect(envio.planos.every((p) => p.costo_estimado_usd === 0 && p.reutilizado?.costo_pagado_usd === 0)).toBe(true)
  })
  it('🔴 (o4) se une con la relación de la LÍNEA, no con la del pedido viejo', async () => {
    const { x, id2, r, relaciones } = await rearmada((l) => { l.relacion = '1:1' })
    expect((datos(x.M.encargos.get(id2)!.estado_del_motor, 'pedido_video') as { pedido: { relacion: string } }).pedido.relacion).toBe('9:16')
    const n2 = Number((r.cuerpo.turno as { n: number }).n)
    await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-11-18T04:00:00Z' }], new Date('2026-11-18T04:01:00Z'))
    expect(relaciones).toEqual(['1:1'])
  })
  it('🔴 (o6) un clip de la línea sin dirección: la versión rearmada falla y NO deja turno esperando', async () => {
    const { x, id2, r, turnosAntes } = await rearmada((l) => { l.clips[1] = { ...l.clips[1], url: null } })
    expect(r.cuerpo.accion).not.toBe('esperar_brazo')
    expect(JSON.stringify(r.cuerpo)).toMatch(/clip sin dirección guardada/)
    const corriendo = [...(x.M.turnos.get(id2)?.values() ?? [])].filter((t) => t.tipo === 'brazo' && t.estado === 'corriendo')
    expect(corriendo).toHaveLength(0)
    expect(x.M.turnos.get(id2)?.size ?? 0).toBeGreaterThanOrEqual(turnosAntes)
  })
})

// ───── 30-dic · S4-14 (9) · CC2 · la vista previa del cambio a 540p: unir y componer leen la marca del `rearmado`; sin la marca, la resolución de la pieza
describe('S4-14 (9) · la versión de un cambio con la marca de vista previa se arma a 540p', () => {
  async function armada(marca: unknown) {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1); await x.vuelta(2)
    const original = lineaGuardada(x.enc().estado_del_motor)!
    const rev = revisarLineaEditada(original, { ...original, clips: [original.clips[2], original.clips[0]], cierre: { ...original.cierre!, desde: 5 } })
    if (!rev.ok) throw new Error(rev.errores.join('; '))
    const sem = estadoParaRearmar(PLANTILLA_C, x.enc().estado_del_motor, rev.linea, x.id)
    if (!sem.ok) throw new Error(sem.error)
    if (marca !== undefined) (sem.estado.artefactos[ARTEFACTO_REARMADO].datos as Record<string, unknown>)[CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA] = marca
    const e0 = x.enc()
    const c = await x.M.P.almacen.crearEncargo({ client_id: e0.client_id, parte_id: e0.parte_id, brief_id: e0.brief_id, tipo_de_grupo: e0.tipo_de_grupo, familia: e0.familia, tope_usd: e0.tope_usd, dry_run: false, prueba: false, sala_ref: null, estado_del_motor: sem.estado, rearmado: { desde_encargo: x.id, desde_hitl: 'h', pedido_por: 'emilio' } } as never)
    if (!c.ok) throw new Error(c.error)
    const id2 = c.encargo.id
    const resoluciones: string[] = []
    const unir = x.M.P.video!.unir!
    x.M.P.video!.unir = async (p) => { resoluciones.push(p.resolucion); return unir(p) }
    const antes = s.reg.rendir.length
    const r = await avanzar(x.M.P, id2)
    const n2 = Number((r.cuerpo.turno as { n: number }).n)
    await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-11-18T04:00:00Z' }], new Date('2026-11-18T04:01:00Z'))
    await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-11-18T04:00:00Z' }], new Date('2026-11-18T04:02:00Z'))
    const p = s.reg.rendir[antes]
    return { resoluciones, medidas: p ? { ancho: p.ancho, alto: p.alto } : null }
  }
  it('🔴 con la marca 540p: se une a 540p y se compone a 540 × 960 (9:16)', async () => {
    const { resoluciones, medidas } = await armada(RESOLUCION_DE_LA_VISTA_PREVIA)
    expect(resoluciones).toEqual(['540p'])
    expect(medidas).toEqual({ ancho: 540, alto: 960 })
  })
  it('🔴 sin la marca (o con otra cosa): la resolución de la pieza, 720p y 720 × 1280, como hoy', async () => {
    for (const marca of [undefined, '1080p', true]) {
      const { resoluciones, medidas } = await armada(marca)
      expect(resoluciones).toEqual(['720p'])
      expect(medidas).toEqual({ ancho: 720, alto: 1280 })
    }
  })
})

describe('10 · 30-nov · decisión de Emilio · la composición la elige el dueño en CADA pieza (no un interruptor general)', () => {
  /** lo que guarda la aprobación de la propuesta (tablero «Aprobar»), antes de que el vigía una los clips */
  const aprobo = (x: Awaited<ReturnType<typeof hastaElBrazo>>, texto_animado?: boolean) => {
    const e = x.enc().estado_del_motor as { artefactos: Record<string, unknown> }
    e.artefactos.aprobacion_propuestas = { version: 1, version_consumida: 1, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...(texto_animado === undefined ? {} : { texto_animado }) } }
  }
  it('🔴 plantilla SIN `componer` y el dueño eligió «con texto animado»: se compone ESA pieza', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S })
    aprobo(x, true)
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.rendir[0].textos).toEqual([{ desde: 0, hasta: 4, texto: 'Pan del día' }])
    await x.vuelta(2)
    expect(x.video()?.video_url).toMatch(/video-compuesto-/)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, textos: 1, con_cierre: true, pedidos_de_render: 1 })
    expect(x.alarmas()).toHaveLength(0)
  })
  it('🔴 plantilla CON `componer` y el dueño eligió «sin texto animado»: el unido como hoy y el servicio no se llama', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ plantilla: PLANTILLA_C, servicio: s.S })
    aprobo(x, false)
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.compuesto).toBeUndefined()
    expect(s.reg).toMatchObject({ analizar: [], rendir: [], render: 0, bajar: 0 })
  })
  it.each([['sin `componer`', false], ['con `componer`', true]])('🔴 aprobada SIN elección guardada (aprobaciones de antes), plantilla %s: manda la plantilla', async (_n, enc) => {
    const s = servicio()
    const x = await hastaElBrazo({ plantilla: enc ? PLANTILLA_C : PLANTILLA_B, servicio: s.S })
    aprobo(x)
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(enc ? 1 : 0)
  })
  it('🔴 una aprobación que NO es «aprobada» (pidió cambios) no enciende nada aunque traiga el dato', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S })
    const e = x.enc().estado_del_motor as { artefactos: Record<string, unknown> }
    e.artefactos.aprobacion_propuestas = { version: 1, version_consumida: 1, datos: { estado: 'observaciones', observaciones: 'x', ronda: 1, texto_animado: true } }
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(0)
  })
  it('🔴 «con texto animado» y SIN servicio de render: el unido con el aviso de siempre, sin alarmas', async () => {
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: null })
    aprobo(x, true)
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.aviso).toMatch(/servicio de render no está configurado/)
    expect(x.alarmas()).toHaveLength(0)
  })
})

describe('10-dic · botón «Subtítulos» (boceto aprobado por Emilio 18:34Z) · el dueño elige en cada pieza si lleva subtítulos', () => {
  const aprobo = (x: Awaited<ReturnType<typeof hastaElBrazo>>, d: { texto_animado?: boolean; subtitulos?: boolean }) => {
    const e = x.enc().estado_del_motor as { artefactos: Record<string, unknown> }
    e.artefactos.aprobacion_propuestas = { version: 1, version_consumida: 1, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ...d } }
  }
  const PALABRAS = [{ texto: 'Pasa', desde: 0.2, hasta: 0.5 }, { texto: 'y', desde: 0.5, hasta: 0.6 }, { texto: 'prueba', desde: 0.6, hasta: 1.0 }]
  it('🔴 «sin texto animado» y «con subtítulos», el guion sin «## Subtítulos»: se transcribe y se dibujan SOLO los subtítulos (sin textos, sin cierre, sin logo)', async () => {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: PALABRAS }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S })
    aprobo(x, { texto_animado: false, subtitulos: true })
    await x.vuelta(1)
    expect(s.reg.analizar).toHaveLength(1)
    await x.vuelta(2)
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.rendir[0]).toMatchObject({ textos: [], cierre: null, logo: null, firma: null })
    expect(s.reg.rendir[0].subtitulos?.flatMap((g) => g.palabras.map((w) => w.texto))).toEqual(['Pasa', 'y', 'prueba'])
    await x.vuelta(3)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: true, textos: 0, con_cierre: false, subtitulos: 1 })
    expect(x.video()?.aviso).toMatch(/el guion no dijo el idioma de la voz/)
  })
  it('🔴 solo subtítulos y la transcripción falla: el unido tal cual, sin gastar un render, con el aviso', async () => {
    const s = servicio({ analisis: [{ estado: 'fallido', error: 'whisper no cargó' }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S })
    aprobo(x, { texto_animado: false, subtitulos: true })
    await x.vuelta(1)
    await x.vuelta(2)
    expect(s.reg.analizar).toHaveLength(1)
    expect(s.reg.rendir).toHaveLength(0)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(x.video()?.compuesto).toMatchObject({ compuesto: false, motivo: 'sin subtítulos: la transcripción falló (whisper no cargó)' })
    expect(x.video()?.aviso).toMatch(/el video sale sin subtítulos: la transcripción falló/)
    expect(x.alarmas()).toHaveLength(0)
  })
  it('🔴 «con texto animado» y «sin subtítulos», aunque el guion los pida: se compone sin transcribir', async () => {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: PALABRAS }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S, guion: guion(['## Subtítulos', 'sí']) })
    aprobo(x, { texto_animado: true, subtitulos: false })
    await x.vuelta(1)
    expect(s.reg.analizar).toHaveLength(0)
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.rendir[0].textos).toEqual([{ desde: 0, hasta: 4, texto: 'Pan del día' }])
    expect(s.reg.rendir[0]).not.toHaveProperty('subtitulos')
  })
  it('🔴 «con texto animado» y «con subtítulos», el guion sin «## Subtítulos»: textos, cierre y subtítulos', async () => {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: PALABRAS }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: s.S })
    aprobo(x, { texto_animado: true, subtitulos: true })
    await x.vuelta(1)
    expect(s.reg.analizar).toHaveLength(1)
    await x.vuelta(2)
    expect(s.reg.rendir[0].textos).toHaveLength(1)
    expect(s.reg.rendir[0].cierre).not.toBeNull()
    expect(s.reg.rendir[0].subtitulos).toHaveLength(1)
  })
  it('🔴 «sin» y «sin»: el unido como hoy y el servicio no se llama', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ plantilla: PLANTILLA_C, servicio: s.S, guion: guion(['## Subtítulos', 'sí']) })
    aprobo(x, { texto_animado: false, subtitulos: false })
    await x.vuelta(1)
    expect(x.video()?.video_url).toMatch(/video-unido-/)
    expect(s.reg).toMatchObject({ analizar: [], rendir: [], render: 0, bajar: 0 })
  })
  it('🔴 (p3 de CC6) una aprobación que NO es «aprobada» (pidió cambios) con `subtitulos: true` no cuenta: manda el guion', async () => {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: PALABRAS }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_C, servicio: s.S })
    const e = x.enc().estado_del_motor as { artefactos: Record<string, unknown> }
    e.artefactos.aprobacion_propuestas = { version: 1, version_consumida: 1, datos: { estado: 'observaciones', observaciones: 'x', ronda: 1, subtitulos: true } }
    await x.vuelta(1)
    expect(s.reg.analizar).toHaveLength(0)
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.rendir[0]).not.toHaveProperty('subtitulos')
  })
  /** (p7 de CC6) compone la original con la aprobación dada, y abre la versión REARMADA (M11a) desde su línea */
  async function rearmarCon(d: { texto_animado?: boolean; subtitulos?: boolean }, conGuion: boolean) {
    const s = servicio({ analisis: [{ estado: 'listo', palabras: [] }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_C, servicio: s.S, ...(conGuion ? { guion: guion(['## Subtítulos', 'sí']) } : {}) })
    aprobo(x, d)
    for (let m = 1; m <= 4 && !x.video(); m++) await x.vuelta(m)
    const original = lineaGuardada(x.enc().estado_del_motor)!
    expect(original.subtitulos).toBeNull()
    const rev = revisarLineaEditada(original, { ...original, clips: [original.clips[2], original.clips[0]], cierre: { ...original.cierre!, desde: 5 } })
    if (!rev.ok) throw new Error(rev.errores.join('; '))
    const sem = estadoParaRearmar(PLANTILLA_C, x.enc().estado_del_motor, rev.linea, x.id)
    if (!sem.ok) throw new Error(sem.error)
    const e0 = x.enc()
    const c = await x.M.P.almacen.crearEncargo({ client_id: e0.client_id, parte_id: e0.parte_id, brief_id: e0.brief_id, tipo_de_grupo: e0.tipo_de_grupo, familia: e0.familia, tope_usd: e0.tope_usd, dry_run: false, prueba: false, sala_ref: null, estado_del_motor: sem.estado, rearmado: { desde_encargo: x.id, desde_hitl: 'h', pedido_por: 'emilio' } })
    if (!c.ok) throw new Error(c.error)
    const id2 = c.encargo.id
    const r = await avanzar(x.M.P, id2)
    const n2 = Number((r.cuerpo.turno as { n: number }).n)
    const antes = s.reg.analizar.length
    await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-11-18T04:00:00Z' }], new Date('2026-11-18T04:01:00Z'))
    return { pidioTranscripcion: s.reg.analizar.length > antes }
  }
  it('🔴 (p7 de CC6) al REARMAR manda la elección del dueño: eligió «Sin» y el guion trae «## Subtítulos» → no se transcribe', async () => {
    expect((await rearmarCon({ texto_animado: true, subtitulos: false }, true)).pidioTranscripcion).toBe(false)
  })
  it('🔴 (p7 de CC6) al REARMAR, al revés: eligió «Con» y el guion no los trae → se vuelven a sacar de la voz', async () => {
    expect((await rearmarCon({ texto_animado: true, subtitulos: true }, false)).pidioTranscripcion).toBe(true)
  })
  it('🔴 sin elección de subtítulos (aprobaciones de antes): como antes · el guion los pide y solo si se compone', async () => {
    const con = servicio({ analisis: [{ estado: 'listo', palabras: PALABRAS }] })
    const x = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: con.S, guion: guion(['## Subtítulos', 'sí']) })
    aprobo(x, { texto_animado: true })
    await x.vuelta(1)
    expect(con.reg.analizar).toHaveLength(1)
    const sin = servicio({ analisis: [{ estado: 'listo', palabras: PALABRAS }] })
    const y = await hastaElBrazo({ plantilla: PLANTILLA_B, servicio: sin.S, guion: guion(['## Subtítulos', 'sí']) })
    aprobo(y, { texto_animado: false })
    await y.vuelta(1)
    expect(sin.reg).toMatchObject({ analizar: [], rendir: [] })
  })
})

describe('«súmale todo» 2a (CC4 · 2-dic) · las recetas de cámara por el camino entero', () => {
  const conEfectos = () => guion().replace('Texto en pantalla: Pan del día', 'Texto en pantalla: Pan del día' + String.fromCharCode(10) + 'Efecto: Cámara que respira').replace('Movimiento: cámara fija', 'Movimiento: cámara fija' + String.fromCharCode(10) + 'Efecto: Empuje motivado')
  it('🔴 la línea «Efecto:» del guion llega al pedido del render como movimientos de la cámara, en los segundos de los cortes', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S, guion: conEfectos() })
    await x.vuelta(1)
    const p = s.reg.rendir[0]
    expect(p.animaciones?.map((a) => `${a.capa}:${a.propiedad}:${a.desde}-${a.hasta}`)).toEqual(['camara:escala:0-3.9833', 'camara:escala:3.9833-4', 'camara:escala:4-5.6', 'camara:escala:6.4-8'])
  })
  it('🔴 lo que el director quitó de un plano (M14) no llega al render; lo demás sí', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S, guion: conEfectos() })
    const art = (x.enc().estado_del_motor as { artefactos: Record<string, unknown> }).artefactos
    art.director_planos = { version: 1, version_consumida: 0, datos: { efectos: { quedan: [], quitados: [{ plano: 2, id: 'empuje_motivado', por: 'director', motivo: 'la mano no está al centro' }] } } }
    await x.vuelta(1)
    expect(s.reg.rendir[0].animaciones?.map((a) => `${a.desde}-${a.hasta}`)).toEqual(['0-3.9833', '3.9833-4'])
  })
  it('🔴 sin «Efecto:» en el guion, el pedido del render no trae el campo (sale como siempre)', async () => {
    const s = servicio()
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    expect(s.reg.rendir[0]).not.toHaveProperty('animaciones')
  })
})

describe('16-dic (CC4) · la entrada del texto por el camino entero: el interruptor de la plantilla llega al render', () => {
  const PLANTILLA_E: Plantilla = { ...PLANTILLA_C, limites: { ...PLANTILLA_C.limites, video: { ...(PLANTILLA_C.limites.video as Record<string, unknown>), entrada_del_texto: true } } }
  const entradas = (p: PedidoDeVideoCompuesto | undefined) => (p?.animaciones ?? []).filter((a) => a.capa.startsWith('texto-')).map((a) => `${a.capa}:${a.propiedad}`)
  it('🔴 APAGADO (la plantilla de siempre): el pedido del render no trae entradas de texto', async () => {
    const s = servicio({ renders: [{ estado: 'en_fila' }] })
    const x = await hastaElBrazo({ servicio: s.S })
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(1)
    expect(s.reg.rendir[0].textos.length).toBeGreaterThan(0)
    expect(entradas(s.reg.rendir[0])).toEqual([])
  })
  it('🔑 ENCENDIDO (`limites.video.entrada_del_texto: true`): cada texto del pedido entra (opacidad y subida)', async () => {
    const s = servicio({ renders: [{ estado: 'en_fila' }] })
    const x = await hastaElBrazo({ servicio: s.S, plantilla: PLANTILLA_E })
    await x.vuelta(1)
    expect(s.reg.rendir).toHaveLength(1)
    const n = s.reg.rendir[0].textos.length
    expect(n).toBeGreaterThan(0)
    expect(entradas(s.reg.rendir[0])).toEqual(Array.from({ length: n }, (_, i) => [`texto-${i + 1}:opacidad`, `texto-${i + 1}:mover_y`]).flat())
  })
  it('🔴 el interruptor sale de la plantilla de la familia DEL ENCARGO, no de otra (g3 de CC6): en los dos sentidos', async () => {
    for (const [propia, otra, encendida] of [[PLANTILLA_E, PLANTILLA_C, true], [PLANTILLA_C, PLANTILLA_E, false]] as const) {
      const s = servicio({ renders: [{ estado: 'en_fila' }] })
      const x = await hastaElBrazo({ servicio: s.S, plantilla: propia })
      const familia = x.enc().familia
      expect(familia).toBe('video_mesa')
      const leer = x.M.P.almacen.leerPlantilla
      // la plantilla de cualquier OTRA familia trae el interruptor al revés
      x.M.P.almacen.leerPlantilla = async (f) => (f === familia ? leer(f) : { plantilla: otra, activo: true })
      await x.vuelta(1)
      expect(s.reg.rendir, String(encendida)).toHaveLength(1)
      expect(entradas(s.reg.rendir[0]).length > 0, `propia ${encendida ? 'encendida' : 'apagada'}`).toBe(encendida)
    }
  })
})
