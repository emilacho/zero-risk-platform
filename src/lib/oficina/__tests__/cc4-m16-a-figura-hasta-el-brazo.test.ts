/**
 * 29-dic · M16 (A) · vara de 3 eslabones (Emilio 07:23: «las 9 sin vara se conectan ya»). Las otras pruebas de M16 (A) miran cada pieza suelta
 * (`personajeDeLaFigura`, `referenciasDelPlano`, la frase); esta mira lo que RECIBE el brazo de video en los clips FINALES, por el motor:
 * la hoja con «## Personajes» (cada uno con su foto) y «Personajes:» en el plano → paso «pedido» → paso «video» (real, no en seco) → un brazo falso
 * que anota el pedido entero. Lo que se comprueba es el enlace de punta a punta: la figura azul es «Mesero» (Image N) Y la imagen N que
 * llega al brazo es de verdad la foto del mesero (la cuenta del texto y la de las imágenes son la misma).
 * Mismo andamio que `m1-pedido-como-el-video-hasta-el-brazo` (CC1). Apagado: ni números ni nombres de la ficha. US$ 0 · sin red.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV, enviarVideo } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion } from '../video/guion'
import { ARTEFACTO_APROBACION } from '../video/aprobacion'
import { ARTEFACTO_ENSAYOS, REFERENCIA_DEL_ENSAYO } from '../video/ensayo-del-plano'
import type { EscenaDelPlano } from '../video/ensayo-3d'
import type { PuertoDeVideo } from '../puertos'
import type { Plantilla } from '../tipos'

const ALMACEN = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const id = (n: number) => `9f71b0e9-0000-4000-8000-00000000000${n}`
const URL_DE: Record<string, string> = { [id(1)]: `${ALMACEN}/fotos/local.jpg`, [id(2)]: `${ALMACEN}/fotos/mesero.jpg`, [id(3)]: `${ALMACEN}/fotos/clienta.jpg` }
const FOTOS = Object.entries(URL_DE).map(([i, url]) => ({ id: i, url, origen: 'propia' }))
const HOJA = [
  '## Lo que no cambia', 'Lugar: un comedor de barrio · Luz: mediodía de ventana · Paleta: madera y blanco',
  '## Personajes',
  `- Mesero: hombre de 30 años, camisa blanca · Fotos: foto:${id(2)}`,
  `- Clienta: mujer de 50 años, chaqueta roja · Fotos: foto:${id(3)}`,
  '- Cocinera: mujer de 40 años, gorro blanco',
  '## Plano 1 · 0–5 s', 'Se ve: el mesero lleva el plato a la clienta', 'Personajes: Mesero, Clienta', `Foto: foto:${id(1)} (úsala para: la mesa y la luz · no copies: el fondo)`,
  '## Plano 2 · 5–9 s', 'Se ve: la clienta prueba', 'Personajes: Clienta, Cocinera',
  '## Audio', 'ambiente de comedor',
].join('\n')
const ESCENA: EscenaDelPlano = {
  plano: 1,
  figuras: [
    { es: 'el mesero', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } },
    { es: 'la clienta', color: 'amarillo', desde: { x: -1, y: 4 } },
    { es: 'un vecino', color: 'rojo', desde: { x: 2, y: 5 } },
    { es: 'la cocinera', color: 'verde', desde: { x: -2, y: 6 } },
  ],
  camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } },
}
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const pl = (on: boolean): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), plano_por_plano: true, ...(on ? { pedido_como_el_video: true } : {}) } } })
const PASO_PEDIDO = VIDEO_MESA.pasos.find((p) => p.clave === 'pedido')!
const PASO_VIDEO = VIDEO_MESA.pasos.find((p) => p.clave === 'video')!

/** el encargo después de aprobar, con el ensayo 3D elegido por el dueño en el plano 1 */
function encargo(on: boolean) {
  const g = traducirGuion(HOJA, on ? { pedidoComoElVideo: true } : {})
  const guion = { ...g, planos: g.planos.map((p) => (p.n === 1 ? { ...p, ensayo: ESCENA } : p)) }
  return {
    id: 'enc1', client_id: 'cli1', brief_id: brief.id, familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      artefactos: {
        encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: FOTOS }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
        guion: { version: 1, datos: guion },
        [ARTEFACTO_APROBACION]: { version: 1, datos: { estado: 'aprobada', propuesta_id: 'P1', ensayo_3d: true } },
        [ARTEFACTO_ENSAYOS]: { version: 1, datos: { ensayos: [{ n: 1, url: `${ALMACEN}/ensayos/p1.mp4`, segundos: 5, referencia: REFERENCIA_DEL_ENSAYO }], sin_dibujar: [], ancho: 720, alto: 1280 } },
      },
      gasto_usd: 0, pasos_ejecutados: 3, fichas: [],
    },
  }
}

interface Recibido { prompt: string; imagenes: string[] }

/** pedido → video, como el motor: lo que el paso «pedido» deja es lo que el paso «video» envía al brazo */
async function loQueRecibeElBrazo(on: boolean): Promise<{ recibidos: Recibido[]; avisos: unknown }> {
  const enc = encargo(on)
  const r = await ejecutarCodigoV({} as never, structuredClone(enc) as never, pl(on), PASO_PEDIDO)
  expect(r.fallido).toBeUndefined()
  const recibidos: Recibido[] = []
  const video = {
    async cotizar() { return { ok: true, costo_estimado_usd: 1 } },
    async enviar(p: { pedido: { prompt: string; fotos?: string[]; referencias?: string[] } }) {
      recibidos.push({ prompt: p.pedido.prompt, imagenes: [...(p.pedido.fotos ?? []), ...(p.pedido.referencias ?? [])] })
      return { ok: true, request_id: `req-${recibidos.length}`, status: 'queued', costo_estimado_usd: 1 }
    },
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
  return { recibidos, avisos: (r.res.artefacto as { avisos?: unknown }).avisos }
}

/** la imagen N (desde 1) que el texto nombra, tal como le llega al brazo */
const imagen = (x: Recibido, n: number) => x.imagenes[n - 1]

describe('M16 (A) · lo que recibe el brazo: cada figura con su personaje y el número de SU lámina', () => {
  it('🔴 encendido: «the blue figure is «Mesero» (Image 2)» y la imagen 2 que llega es la foto del mesero; la 3, la de la clienta', async () => {
    const { recibidos } = await loQueRecibeElBrazo(true)
    expect(recibidos).toHaveLength(2)
    const [p1] = recibidos
    expect(p1.prompt).toContain('the blue figure is «Mesero» (Image 2)')
    expect(p1.prompt).toContain('the yellow figure is «Clienta» (Image 3)')
    expect(imagen(p1, 1)).toMatch(/\/encuadres\/p1-\d+\.jpg$/) // el primer cuadro: la foto del plano, ya encuadrada a 9:16
    expect(p1.imagenes).toHaveLength(3)
    expect(imagen(p1, 2)).toBe(URL_DE[id(2)])
    expect(imagen(p1, 3)).toBe(URL_DE[id(3)])
    // y el texto de las láminas cuenta igual
    expect(p1.prompt).toContain('Image 2 is the')
    expect(p1.prompt).toMatch(/Image 2 is the [^.]*«Mesero»/)
    expect(p1.prompt).toMatch(/Image 3 is the [^.]*«Clienta»/)
  })
  it('🔴 la figura que no es personaje DEL PLANO sale con lo que escribió la mesa, sin número (también la que es personaje de otro plano)', async () => {
    const { recibidos } = await loQueRecibeElBrazo(true)
    expect(recibidos[0].prompt).toContain('the red figure is un vecino')
    expect(recibidos[0].prompt).not.toMatch(/un vecino \(Image/)
    // la cocinera sale en el plano 2, no en el 1: en el plano 1 no se le pone el nombre de su ficha
    expect(recibidos[0].prompt).toContain('the green figure is la cocinera')
    expect(recibidos[0].prompt).not.toContain('figure is «Cocinera»')
  })
  it('🔴 el plano 2 (sin ensayo) no habla de figuras', async () => {
    const { recibidos } = await loQueRecibeElBrazo(true)
    expect(recibidos[1].prompt).not.toMatch(/figure is/)
  })
  it('🔴 apagado: el brazo recibe lo de hoy, sin nombres de la ficha ni números en las figuras', async () => {
    const { recibidos } = await loQueRecibeElBrazo(false)
    expect(recibidos).toHaveLength(2)
    for (const x of recibidos) expect(x.prompt).not.toMatch(/figure is «|\(Images? \d/)
  })
})
