/**
 * 22-dic · c) ANIMATIC (CC5 con CC3) · el paso de código `animatic` (ORDEN de Emilio 07:22Z): después del paso de CC3, antes de `aprobar_propuestas`,
 * apagado por la plantilla (`limites.video.animatic: true`). Une las imágenes fijas de cada propuesta con la mezcla de CC3. Servicios falsos, sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS, validarPlantilla } from '../plantilla'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import {
  animaticEncendido, conElPasoDelAnimatic, correrAnimatic, FUNCION_ANIMATIC, OMITIDO_ANIMATIC_APAGADO, OMITIDO_SIN_PROPUESTAS, OMITIDO_SIN_SONIDO, pasoDelAnimatic,
  type AnimaticDelEncargo,
} from '../video/paso-animatic'
import type { SonidoDelAnimatic } from '../video/animatic'

const U = (p: string, n: number, k = 'a') => `https://almacen.test/oficina/imagenes/${p}-${n}${k}.png`
const plano = (p: string, n: number, imagenes?: string[]) => ({ n, url: U(p, n), ...(imagenes ? { imagenes } : {}), prompt: 'x', foto_referencia_id: null, referencia_usada: false, costo_usd: 0.01, generation_id: 'g' })
const MEZCLA = { voz: [{ url: 'https://almacen.test/voz/p1.mp3', en_s: 0 }], musica: null, efectos: [] }
const sonido = (id: string, tramos: Array<[number, number, number]>, segundos = tramos[tramos.length - 1][2]): SonidoDelAnimatic =>
  ({ id, segundos, planos: tramos.map(([n, desde, hasta]) => ({ n, desde, hasta })), mezcla: MEZCLA })
const IK = { fase: 'borrador', calidad: { quality: 'low', size: '1024x1536' }, planos: [], hay_imagenes: true, propuestas: [
  { id: 'P1', costo_usd: 0.02, planos: [plano('P1', 1), plano('P1', 2)] },
  { id: 'P2', costo_usd: 0.02, planos: [plano('P2', 1), plano('P2', 2, [U('P2', 2), U('P2', 2, 'b')])] },
] }
const SON = { propuestas: [sonido('P1', [[1, 0, 2], [2, 2, 5]]), sonido('P2', [[1, 0, 3], [2, 3, 7]])] }

function encargo(art: Record<string, unknown> = {}): Encargo {
  const artefactos: Record<string, unknown> = { imagenes_clave: { version: 1, datos: IK }, animatic_sonido: { version: 1, datos: SON }, ...art }
  for (const k of Object.keys(artefactos)) if (artefactos[k] === undefined) delete artefactos[k]
  return { id: 'enc-1', client_id: 'cli-1', dry_run: false, estado_del_motor: { pasos_ejecutados: 6, gasto_usd: 0, artefactos } } as unknown as Encargo
}
const PL = (video: Record<string, unknown> = { animatic: true }) => ({ limites: { tope_encargo_usd: 2, video } }) as unknown as Plantilla
function montar(o: { falla?: string[]; guardarFalla?: boolean; sinUnidor?: boolean } = {}) {
  const pedidos: Array<Record<string, unknown>> = []
  const guardados: Array<{ ruta: string; nombre: string }> = []
  let t = 1_000
  const P = {
    ahora: () => new Date(t++),
    video: o.sinUnidor ? {} : {
      async unir(p: { clips: Array<{ url: string }> }) {
        pedidos.push(p as unknown as Record<string, unknown>)
        const id = p.clips[0].url.match(/\/(P\d)-/)?.[1] ?? '?'
        return o.falla?.includes(id) ? { ok: false as const, error: 'ffmpeg salió con 1' } : { ok: true as const, bytes: Buffer.from(`mp4-${id}`) }
      },
    },
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      if (o.guardarFalla) return { ok: false as const, error: 'almacén caído' }
      guardados.push({ ruta, nombre: archivos[0].nombre })
      return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen.test/oficina/cli-1/enc-1/${a.nombre}`])) }
    },
  } as unknown as Puertos
  return { P, pedidos, guardados }
}
const art = (r: { res: { artefacto?: Record<string, unknown> } }) => r.res.artefacto as unknown as AnimaticDelEncargo

describe('el paso `animatic`', () => {
  it('🔴 encendido: una unión por propuesta (imágenes fijas + la mezcla de CC3), guardada en el almacén del encargo; US$ 0', async () => {
    const M = montar()
    const r = await correrAnimatic(M.P, encargo(), PL())
    expect(r.res.costo_usd).toBe(0)
    expect(art(r)).toEqual({
      fase: 'borrador', resolucion: '480p', relacion: '9:16', costo_usd: 0,
      propuestas: [
        { id: 'P1', url: 'https://almacen.test/oficina/cli-1/enc-1/animatic-P1-1000.mp4', costo_usd: 0, segundos: 5, cuadros: 2 },
        { id: 'P2', url: 'https://almacen.test/oficina/cli-1/enc-1/animatic-P2-1001.mp4', costo_usd: 0, segundos: 7, cuadros: 3 },
      ],
    })
    expect(M.pedidos[0]).toEqual({ clips: [{ url: U('P1', 1), segundos: 2, imagen: true }, { url: U('P1', 2), segundos: 3, imagen: true }], relacion: '9:16', resolucion: '480p', mezcla: MEZCLA })
    expect(M.pedidos[1].clips).toEqual([{ url: U('P2', 1), segundos: 3, imagen: true }, { url: U('P2', 2), segundos: 2, imagen: true }, { url: U('P2', 2, 'b'), segundos: 2, imagen: true }])
    expect(M.guardados.map((g) => g.ruta)).toEqual(['oficina/cli-1/enc-1', 'oficina/cli-1/enc-1'])
  })
  it('🔴 la proporción y la calidad salen de la plantilla', async () => {
    const M = montar()
    await correrAnimatic(M.P, encargo(), PL({ animatic: true, relacion: '1:1', borrador: { resolucion: '720p' } }))
    expect([M.pedidos[0].relacion, M.pedidos[0].resolucion]).toEqual(['1:1', '720p'])
  })
  it.each([['ausente', {}], ['texto', { animatic: 'true' }], ['uno', { animatic: 1 }], ['falso', { animatic: false }]])('🔴 apagado (%s): pasa de largo sin llamar al unidor', async (_n, video) => {
    const M = montar()
    const r = await correrAnimatic(M.P, encargo(), PL(video))
    expect(art(r)).toEqual({ fase: 'borrador', resolucion: '480p', relacion: '9:16', propuestas: [], costo_usd: 0, omitido: OMITIDO_ANIMATIC_APAGADO })
    expect(M.pedidos).toEqual([])
    expect(animaticEncendido(PL(video))).toBe(false)
  })
  it('🔴 sin propuestas (imágenes clave finales, o ninguna) o sin el sonido de CC3: pasa de largo', async () => {
    for (const [a, motivo] of [
      [{ imagenes_clave: { version: 1, datos: { ...IK, fase: 'final' } } }, OMITIDO_SIN_PROPUESTAS],
      [{ imagenes_clave: { version: 1, datos: { ...IK, propuestas: [] } } }, OMITIDO_SIN_PROPUESTAS],
      [{ imagenes_clave: undefined }, OMITIDO_SIN_PROPUESTAS],
      [{ animatic_sonido: undefined }, OMITIDO_SIN_SONIDO],
      [{ animatic_sonido: { version: 1, datos: { propuestas: 'no' } } }, OMITIDO_SIN_SONIDO],
    ] as const) {
      const M = montar()
      expect(art(await correrAnimatic(M.P, encargo(a as Record<string, unknown>), PL())).omitido).toBe(motivo)
      expect(M.pedidos).toEqual([])
    }
  })
  it('🔴 la propuesta que CC3 dejó sin sonido (`{ id, errores }`) se salta con su motivo; las demás siguen', async () => {
    const M = montar()
    const r = await correrAnimatic(M.P, encargo({ animatic_sonido: { version: 1, datos: { propuestas: [{ id: 'P1', errores: ['la voz no salió', 'sin música'] }, SON.propuestas[1]] } } }), PL())
    expect(art(r).propuestas[0]).toEqual({ id: 'P1', url: null, costo_usd: 0, segundos: 0, cuadros: 0, error: 'sin sonido: la voz no salió · sin música' })
    expect(art(r).propuestas[1].url).toMatch(/animatic-P2-/)
    expect(M.pedidos).toHaveLength(1)
  })
  it('🔴 lo que no arma (tiempos que no cuadran), no tiene imágenes, no une o no se guarda: queda con su error y no frena', async () => {
    const malo = { propuestas: [sonido('P1', [[1, 0, 2], [2, 2.5, 5]]), sonido('P9', [[1, 0, 3]])] }
    const M = montar()
    const r = await correrAnimatic(M.P, encargo({ animatic_sonido: { version: 1, datos: malo } }), PL())
    expect(r).not.toHaveProperty('fallido')
    expect(art(r).propuestas).toEqual([
      { id: 'P1', url: null, costo_usd: 0, segundos: 0, cuadros: 0, error: 'plano 2: empieza en 2.5 s y el anterior termina en 2 s' },
      { id: 'P9', url: null, costo_usd: 0, segundos: 0, cuadros: 0, error: 'la propuesta no tiene imágenes clave' },
    ])
    const F = montar({ falla: ['P1'] })
    expect(art(await correrAnimatic(F.P, encargo(), PL())).propuestas.map((p) => [p.id, p.error ?? null])).toEqual([['P1', 'no se pudo unir: ffmpeg salió con 1'], ['P2', null]])
    const G = montar({ guardarFalla: true })
    expect(art(await correrAnimatic(G.P, encargo(), PL())).propuestas[0].error).toBe('no se pudo guardar: almacén caído')
    const S = montar({ sinUnidor: true })
    expect(art(await correrAnimatic(S.P, encargo(), PL())).propuestas[0].error).toBe('el unidor de video no está conectado')
  })
  it('🔴 en ensayo (imágenes de práctica) no une: un video simulado por propuesta', async () => {
    const dry = (p: string, n: number) => ({ ...plano(p, n), url: `https://dry.invalid/${p}-${n}.png` })
    const M = montar()
    const r = await correrAnimatic(M.P, encargo({ imagenes_clave: { version: 1, datos: { ...IK, propuestas: [{ id: 'P1', costo_usd: 0, planos: [dry('P1', 1), dry('P1', 2)] }] } }, animatic_sonido: { version: 1, datos: { propuestas: [SON.propuestas[0]] } } }), PL())
    expect(art(r)).toMatchObject({ simulado: true, propuestas: [{ id: 'P1', url: 'https://dry.invalid/animatic-P1.mp4', segundos: 5, cuadros: 2 }] })
    expect(M.pedidos).toEqual([])
  })
  it('🔴 una propuesta con imágenes de práctica y otra real: solo la real se une, y el animatic NO queda marcado como simulado', async () => {
    const dry = (p: string, n: number) => ({ ...plano(p, n), url: `https://dry.invalid/${p}-${n}.png` })
    const M = montar()
    const r = await correrAnimatic(M.P, encargo({ imagenes_clave: { version: 1, datos: { ...IK, propuestas: [{ id: 'P1', costo_usd: 0, planos: [dry('P1', 1), dry('P1', 2)] }, IK.propuestas[1]] } } }), PL())
    expect(art(r).simulado).toBeUndefined()
    expect(M.pedidos).toHaveLength(1)
  })
  it('🔴 una MISMA propuesta con un cuadro de práctica y otro real no se da por simulada: va al unidor (que dice si la acepta)', async () => {
    const M = montar()
    const r = await correrAnimatic(M.P, encargo({ imagenes_clave: { version: 1, datos: { ...IK, propuestas: [{ id: 'P1', costo_usd: 0, planos: [{ ...plano('P1', 1), url: 'https://dry.invalid/P1-1.png' }, plano('P1', 2)] }] } }, animatic_sonido: { version: 1, datos: { propuestas: [SON.propuestas[0]] } } }), PL())
    expect(M.pedidos).toHaveLength(1)
    expect(art(r).propuestas[0].url).not.toMatch(/^https:\/\/dry\.invalid\//)
  })
})

describe('el paso en el motor', () => {
  it('🔴 el despacho de video lo corre (sin la línea, la función queda «sin implementar»)', async () => {
    const M = montar()
    const s = await ejecutarCodigoV(M.P, encargo(), PL(), pasoDelAnimatic())
    expect(s.fallido).toBeUndefined()
    expect((s.res.artefacto as unknown as AnimaticDelEncargo).propuestas).toHaveLength(2)
  })
  it('🔴 registrado en la lista cerrada y SIN gasto; el paso es de código, de la sala, con tope 0', () => {
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_ANIMATIC)
    expect(FUNCIONES_CON_GASTO).not.toContain(FUNCION_ANIMATIC)
    expect(pasoDelAnimatic()).toEqual({ clave: 'animatic', tipo: 'codigo', quien: 'sala', funcion: 'animatic', condicion: { tipo: 'siempre' }, entrada: ['imagenes_clave', 'animatic_sonido'], salida_artefacto: 'animatic', tope_usd: 0 })
  })
  it('🔴 va justo antes de `aprobar_propuestas`, una sola vez; sin esa parada no se agrega', () => {
    const p = (clave: string) => ({ clave, tipo: 'codigo', funcion: clave }) as unknown as Paso
    const pasos = [p('mesa'), p('imagenes_clave'), p('sonido_cc3'), p('aprobar_propuestas'), p('video')]
    const con = conElPasoDelAnimatic(pasos)
    expect(con.map((x) => x.clave)).toEqual(['mesa', 'imagenes_clave', 'sonido_cc3', 'animatic', 'aprobar_propuestas', 'video'])
    expect(conElPasoDelAnimatic(con)).toBe(con)
    const sin = [p('mesa'), p('video')]
    expect(conElPasoDelAnimatic(sin)).toBe(sin)
  })
  it('🔴 una plantilla con el paso pasa la validación del motor', () => {
    const errores = validarPlantilla({ familia: 'reel', version: 1, limites: { tope_encargo_usd: 1 }, pasos: [{ clave: 'cierre', tipo: 'codigo', quien: 'sala', funcion: 'cierre', condicion: { tipo: 'siempre' }, entrada: [], salida_artefacto: 'cierre', tope_usd: 0 }, pasoDelAnimatic()] } as unknown as Plantilla)
    expect(errores.filter((e) => /animatic/.test(e))).toEqual([])
  })
})
