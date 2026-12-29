/**
 * 29-dic · M1 · vara de 3 eslabones (Emilio 07:23: «las 9 sin vara se conectan ya»). Las otras pruebas de M1 miran lo que arma cada paso; esta mira lo que
 * RECIBE el brazo de video en los clips FINALES (después de aprobar): el paso «pedido» arma los pedidos por plano con `limites.video.pedido_como_el_video`
 * y el paso «video» los envía (real, no en seco) a un brazo falso que anota todo.
 *  · la ficha técnica con proporción y 30 fps (M1 parte 2) llega en cada clip;
 *  · con el ensayo 3D que el dueño eligió al aprobar, el «mapa de color a personaje» y el tramo que no se copia (M1 parte 4) llegan en el clip de su plano.
 * Apagado: el brazo recibe exactamente lo de hoy. Los borradores y la imagen clave ya se miran por el motor en `m1-pedido-como-el-video-en-la-oficina`. US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV, enviarVideo } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion } from '../video/guion'
import { ARTEFACTO_APROBACION } from '../video/aprobacion'
import { ARTEFACTO_ENSAYOS } from '../video/ensayo-del-plano'
import { REFERENCIA_DEL_ENSAYO } from '../video/ensayo-del-plano'
import type { EscenaDelPlano } from '../video/ensayo-3d'
import type { PuertoDeVideo } from '../puertos'
import type { Plantilla } from '../tipos'

const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const FOTO = '9f71b0e9-0000-4000-8000-000000000001'
const FOTOS = [{ id: FOTO, url: `${ALMACEN}/fotos/pan.jpg`, origen: 'propia' }]
const HOJA = [
  '## Lo que no cambia', 'Lugar: una panadería de barrio · Luz: mañana lateral · Paleta: madera y blanco',
  '## Plano 1 · 0–5 s', 'Se ve: la mesera camina hacia la mesa', `Foto: foto:${FOTO} (úsala para: el pan y su corteza · no copies: la bandeja ni el fondo)`,
  '## Plano 2 · 5–9 s', 'Se ve: la puerta abierta con la mesa puesta',
  '## Audio', 'ambiente de cocina',
].join('\n')
const ESCENA: EscenaDelPlano = {
  plano: 1,
  figuras: [
    { es: 'the waitress', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } },
    { es: 'the client', color: 'amarillo', desde: { x: -1, y: 4 } },
  ],
  camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } },
  no_copiar: [{ desde_s: 2.5, hasta_s: 3.5, que: 'the camera sees only the back of the blue figure' }],
}
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const pl = (on: boolean): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, ...(on ? { pedido_como_el_video: true } : {}) } } })
const PASO_PEDIDO = VIDEO_MESA.pasos.find((p) => p.clave === 'pedido')!
const PASO_VIDEO = VIDEO_MESA.pasos.find((p) => p.clave === 'video')!

/** el encargo después de aprobar; con `ensayo`, el dueño eligió «ensayo 3D» y el plano 1 trae su escena y su ensayo dibujado */
function encargo(on: boolean, ensayo: boolean) {
  const g = traducirGuion(HOJA, on ? { pedidoComoElVideo: true } : {})
  const guion = ensayo ? { ...g, planos: g.planos.map((p) => (p.n === 1 ? { ...p, ensayo: ESCENA } : p)) } : g
  return {
    id: 'enc1', client_id: 'cli1', brief_id: brief.id, familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: FOTOS }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: guion },
        ...(ensayo ? {
          [ARTEFACTO_APROBACION]: { version: 1, datos: { estado: 'aprobada', propuesta_id: 'P1', ensayo_3d: true } },
          [ARTEFACTO_ENSAYOS]: { version: 1, datos: { ensayos: [{ n: 1, url: `${ALMACEN}/ensayos/p1.mp4`, segundos: 5, referencia: REFERENCIA_DEL_ENSAYO }], sin_dibujar: [], ancho: 720, alto: 1280 } },
        } : {}),
      },
      gasto_usd: 0, pasos_ejecutados: 3, fichas: [],
    },
  }
}

/** pedido → video, como el motor: lo que el paso «pedido» deja es lo que el paso «video» envía al brazo */
async function loQueRecibeElBrazo(on: boolean, ensayo = false): Promise<string[]> {
  const enc = encargo(on, ensayo)
  const r = await ejecutarCodigoV({} as never, structuredClone(enc) as never, pl(on), PASO_PEDIDO)
  expect(r.fallido).toBeUndefined()
  const enviados: string[] = []
  const video = {
    async cotizar() { return { ok: true, costo_estimado_usd: 1 } },
    async enviar(p: { pedido: { prompt: string } }) { enviados.push(p.pedido.prompt); return { ok: true, request_id: `req-${enviados.length}`, status: 'queued', costo_estimado_usd: 1 } },
    async estado() { return { ok: true, terminal: false, status: 'in_progress' } },
    async encuadrar() { return { ok: true as const, bytes: Buffer.from('jpg') } },
    async unir() { return { ok: true as const, bytes: Buffer.from('mp4') } },
  } as unknown as PuertoDeVideo
  const P = {
    video, ahora: () => new Date('2026-12-29T07:00:00Z'),
    async guardarArchivos(ruta: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `${ALMACEN}/${ruta}/${x.nombre}`])) } },
    almacen: { async guardar() { return { ok: true } } },
  }
  const conPedido = structuredClone(enc) as unknown as { estado_del_motor: { artefactos: Record<string, unknown> } }
  conPedido.estado_del_motor.artefactos.pedido_video = { version: 1, datos: r.res.artefacto }
  const v = await enviarVideo(P as never, conPedido as never, pl(on), PASO_VIDEO)
  expect(v.fallido).toBeUndefined()
  return enviados
}

describe('M1 · lo que recibe el brazo de video en los clips finales', () => {
  it('🔴 encendido: cada clip lleva la ficha con la proporción y 30 fps; apagado, el brazo recibe lo de hoy', async () => {
    const off = await loQueRecibeElBrazo(false)
    const on = await loQueRecibeElBrazo(true)
    expect(off).toHaveLength(2)
    expect(on).toHaveLength(2)
    for (const p of off) expect(p).not.toContain('fps')
    for (const p of on) expect(p).toContain('· 9:16 · 30 fps · one continuous take')
    // fuera de la ficha, el pedido es el mismo (el bloque fijo y la escena ya viajaban)
    expect(on.map((p) => p.replace(' · 9:16 · 30 fps', ''))).toEqual(off)
  })
  it('🔴 con el ensayo 3D aprobado, encendido: el clip del plano 1 dice qué figura es quién y qué tramo no se copia; el plano 2 no', async () => {
    const off = await loQueRecibeElBrazo(false, true)
    const on = await loQueRecibeElBrazo(true, true)
    expect(on).toHaveLength(2)
    expect(on[0]).toContain('the blue figure is the waitress')
    expect(on[0]).toContain('from 0:02.5 to 0:03.5, the camera sees only the back of the blue figure. Do not copy that.')
    expect(on[1]).not.toMatch(/figure is|Do not copy that/)
    for (const p of off) expect(p).not.toMatch(/the blue figure is|Do not copy that/)
  })
})
