/**
 * 21-dic · M16 (C) · CC4 · decisión de Emilio (21-dic, M16): «el dueño ve el gris en la propuesta» · visto de Lenovo 00:12Z: APAGADO, sin aplicar.
 * El paso `ensayo_3d_propuestas` dibuja el gris de CADA propuesta antes de la parada del dueño, y la tarjeta recibe un video por plano.
 * Servicios falsos, sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { conEnsayoEnLaPropuesta, ensayoEnLaPropuestaEncendido, pasoDelEnsayo3dDeLasPropuestas, PASO_DEL_ENSAYO_3D, type EnsayosDeLasPropuestas } from '../video/ensayo-del-plano'
import { revisarEscena, type EscenaDelPlano } from '../video/ensayo-3d'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS } from '../plantilla'
import { propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'

const escena = (n: number): EscenaDelPlano => {
  const r = revisarEscena({ plano: n, figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } }, [n])
  if (!r.ok) throw new Error(r.errores.join('; '))
  return r.escena
}
// P1: planos 1 (con gris) y 2 (sin) · P2: planos 1 y 3 con gris (3 dura 6 s) · P3: ninguno
const PROPUESTAS = [
  { id: 'P1', guion: { planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'a', ensayo: escena(1) }, { n: 2, desde: 4, hasta: 8, se_ve: 'b' }] } },
  { id: 'P2', guion: { planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'c', ensayo: escena(1) }, { n: 2, desde: 3, hasta: 4, se_ve: 'd' }, { n: 3, desde: 4, hasta: 10, se_ve: 'e', ensayo: escena(3) }] } },
  { id: 'P3', guion: { planos: [{ n: 1, desde: 0, hasta: 8, se_ve: 'f' }] } },
]
const ENCENDIDO = { video: { ensayo_3d: true, ensayo_en_la_propuesta: true } }

function encargo(o: { dry_run?: boolean; propuestas?: unknown[]; aprobada?: boolean; proporcion?: string } = {}): Encargo {
  const artefactos: Record<string, unknown> = {
    propuestas_video: { datos: { ronda: 1, propuestas: o.propuestas ?? PROPUESTAS } },
    ...(o.proporcion ? { encargo: { datos: { proporcion: o.proporcion } } } : {}),
    ...(o.aprobada ? { aprobacion_propuestas: { datos: { estado: 'aprobada', elegida: 'P1' } } } : {}),
  }
  return { id: 'enc-1', client_id: 'cli-1', dry_run: o.dry_run ?? false, estado_del_motor: { pasos_ejecutados: 7, gasto_usd: 0, artefactos } } as unknown as Encargo
}

/** el servicio de render falso: cada pedido recibe un id «rK»; `falla` = los segundos de los pedidos cuyo dibujo falla */
function montar(o: { sinServicio?: boolean; fallaConSegundos?: number[] } = {}) {
  const pedidos: Array<{ segundos: number; ancho: number; alto: number }> = []
  const guardados: Array<{ ruta: string; nombres: string[] }> = []
  const P = {
    ...(o.sinServicio ? {} : {
      ensayo3d: {
        async rendir(p: { segundos: number; ancho: number; alto: number }) { pedidos.push(p); return { ok: true as const, id: `r${pedidos.length}` } },
        async render(id: string) {
          const seg = pedidos[Number(id.slice(1)) - 1].segundos
          const falla = o.fallaConSegundos?.includes(seg)
          return { ok: true as const, estado: falla ? 'fallido' : 'listo', error: falla ? 'webgl perdió el contexto' : null, segundos_de_render: 20 }
        },
        async bajar(id: string) { return { ok: true as const, mp4: Buffer.from(`mp4-${id}`) } },
      },
    }),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      guardados.push({ ruta, nombres: archivos.map((a) => a.nombre) })
      return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`])) }
    },
  } as unknown as Puertos
  return { P, pedidos, guardados }
}
const relojFalso = () => { let t = 0; return { reloj: () => t, esperar: async (ms: number) => { t += ms } } }
const art = (s: Awaited<ReturnType<typeof pasoDelEnsayo3dDeLasPropuestas>>) => s.res.artefacto as unknown as EnsayosDeLasPropuestas

describe('el paso dibuja el gris de cada propuesta antes de aprobar', () => {
  it('🔴 encendido: dibuja SOLO los planos con gris de cada propuesta, con sus segundos, y deja un video por plano y por propuesta', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo(), ENCENDIDO, relojFalso())
    expect(M.pedidos.map((p) => [p.segundos, p.ancho, p.alto])).toEqual([[4, 720, 1280], [3, 720, 1280], [6, 720, 1280]])
    expect(M.guardados).toEqual([{ ruta: 'oficina/cli-1/enc-1/ensayo-propuestas-7', nombres: ['ensayo-P1-plano-1.mp4', 'ensayo-P2-plano-1.mp4', 'ensayo-P2-plano-3.mp4'] }])
    const R = 'https://almacen/oficina/cli-1/enc-1/ensayo-propuestas-7'
    expect(art(s)).toEqual({
      propuestas: [
        { id: 'P1', ensayos: [{ n: 1, url: `${R}/ensayo-P1-plano-1.mp4`, segundos: 4 }], sin_dibujar: [] },
        { id: 'P2', ensayos: [{ n: 1, url: `${R}/ensayo-P2-plano-1.mp4`, segundos: 3 }, { n: 3, url: `${R}/ensayo-P2-plano-3.mp4`, segundos: 6 }], sin_dibujar: [] },
      ],
      ancho: 720, alto: 1280,
    })
    expect(s.res.costo_usd).toBe(0)
    expect(s.res.fichas).toBeUndefined()
  })
  it('🔴 el plano que no se dibuja va sin gris, con su porqué y una ficha que nombra la propuesta; los demás siguen', async () => {
    const M = montar({ fallaConSegundos: [6] })
    const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo(), ENCENDIDO, relojFalso())
    const p2 = art(s).propuestas.find((x) => x.id === 'P2')!
    expect(p2.ensayos.map((x) => x.n)).toEqual([1])
    expect(p2.sin_dibujar).toEqual([{ n: 3, porque: 'el dibujo falló (webgl perdió el contexto)' }])
    expect(art(s).propuestas[0].sin_dibujar).toEqual([])
    expect(s.res.fichas?.[0].que).toBe('un plano de las propuestas sale sin el gris en la tarjeta: P2 plano 3 (el dibujo falló (webgl perdió el contexto))')
  })
  it('🔴 la proporción del encargo manda las medidas', async () => {
    const M = montar()
    await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo({ proporcion: '1:1' }), ENCENDIDO, relojFalso())
    expect(M.pedidos.every((p) => p.ancho === 720 && p.alto === 720)).toBe(true)
  })
  it('🔴 sin servicio: cada plano con gris sale con su porqué, sin frenar', async () => {
    const M = montar({ sinServicio: true })
    const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo(), ENCENDIDO, relojFalso())
    expect(art(s).propuestas.map((x) => [x.id, x.sin_dibujar.map((y) => y.n)])).toEqual([['P1', [1]], ['P2', [1, 3]]])
    expect(art(s).propuestas[0].sin_dibujar[0].porque).toBe('el servicio de render no está conectado en este entorno')
  })
  it('🔴 en seco no se llama al servicio', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo({ dry_run: true }), ENCENDIDO, relojFalso())
    expect(M.pedidos).toEqual([])
    expect(art(s).simulado).toBe(true)
    expect(art(s).propuestas.every((x) => !x.ensayos.length && !x.sin_dibujar.length)).toBe(true)
  })
})

describe('la ficha «sin el gris» de una ronda no queda pegada en la siguiente (e11)', () => {
  // 22-dic · pedido de CC6 (#1408 🟡): cada salida del paso reemplaza SUS fichas de chequeo; si no, en la ronda 2 la ficha de la ronda 1 seguiría aunque todo se dibuje
  const REEMPLAZA = { origen: 'chequeo', donde: 'ensayo_3d_propuestas' }
  it('🔴 con todo dibujado, con un plano fallido, apagado, ya aprobada, sin gris y en seco', async () => {
    const casos: Array<[string, () => Promise<Awaited<ReturnType<typeof pasoDelEnsayo3dDeLasPropuestas>>>]> = [
      ['todo dibujado', () => pasoDelEnsayo3dDeLasPropuestas(montar().P, encargo(), ENCENDIDO, relojFalso())],
      ['un plano fallido', () => pasoDelEnsayo3dDeLasPropuestas(montar({ fallaConSegundos: [6] }).P, encargo(), ENCENDIDO, relojFalso())],
      ['apagado', () => pasoDelEnsayo3dDeLasPropuestas(montar().P, encargo(), null, relojFalso())],
      ['ya aprobada', () => pasoDelEnsayo3dDeLasPropuestas(montar().P, encargo({ aprobada: true }), ENCENDIDO, relojFalso())],
      ['sin gris', () => pasoDelEnsayo3dDeLasPropuestas(montar().P, encargo({ propuestas: [PROPUESTAS[2]] }), ENCENDIDO, relojFalso())],
      ['en seco', () => pasoDelEnsayo3dDeLasPropuestas(montar().P, encargo({ dry_run: true }), ENCENDIDO, relojFalso())],
    ]
    for (const [nombre, correr] of casos) expect((await correr()).res.reemplazar_fichas, nombre).toEqual(REEMPLAZA)
  })
})

// 22-dic · pedido de CC7 (#1408 🟡, h16–h24): cada camino que deja un plano sin dibujar lo anota en SU propuesta, y la ficha va a `ensayo_3d_propuestas`
describe('el porqué de cada plano sin gris cae en la propuesta correcta (h17–h24) y la ficha nombra su paso (h16)', () => {
  const MARCA = 6 // P2 plano 3 es el único que dura 6 s: el servicio falso falla SOLO ese
  const R3 = (o: { rendir?: string; render?: string; estado?: string; bajar?: string } = {}) => {
    const pedidos: number[] = []
    const ids = new Map<string, number>()
    const P = {
      ensayo3d: {
        async rendir(p: { segundos: number }) {
          if (o.rendir && p.segundos === MARCA) return { ok: false as const, error: o.rendir }
          pedidos.push(p.segundos); const id = `r${pedidos.length}`; ids.set(id, p.segundos); return { ok: true as const, id }
        },
        async render(id: string) {
          const marca = ids.get(id) === MARCA
          if (marca && o.render) return { ok: false as const, reintentar: false, error: o.render }
          return { ok: true as const, estado: marca && o.estado ? o.estado : 'listo', error: null, segundos_de_render: 20 }
        },
        async bajar(id: string) { return ids.get(id) === MARCA && o.bajar ? { ok: false as const, error: o.bajar } : { ok: true as const, mp4: Buffer.from(id) } },
      },
      async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
        return { ok: true as const, urls: Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`])) }
      },
    } as unknown as Puertos
    return P
  }
  const conP2Plano3 = (cambio: Record<string, unknown>) => [PROPUESTAS[0], { ...PROPUESTAS[1], guion: { planos: PROPUESTAS[1].guion.planos.map((p) => (p.n === 3 ? { ...p, ...cambio } : p)) } }]
  const casos: Array<[string, Puertos, unknown[] | undefined, RegExp]> = [
    ['no dura nada', R3(), conP2Plano3({ hasta: 4 }), /^el plano no dura nada$/],
    ['no se arma la escena', R3(), conP2Plano3({ ensayo: { ...escena(3), camara: undefined } }), /^no se pudo armar la escena \(/],
    ['el servicio no acepta', R3({ rendir: 'cola llena' }), undefined, /^el servicio de render no aceptó el pedido \(cola llena\)$/],
    ['el servicio no contesta', R3({ render: 'sin red' }), undefined, /^el servicio de render no contestó \(sin red\)$/],
    ['no termina a tiempo', R3({ estado: 'en_cola' }), undefined, /^no terminó de dibujarse a tiempo$/],
    ['no se baja', R3({ bajar: 'se cortó' }), undefined, /^no se pudo bajar el video \(se cortó\)$/],
  ]
  for (const [nombre, P, propuestas, porque] of casos) {
    it(`🔴 ${nombre}: el plano 3 queda sin gris en P2, y P1 no se entera`, async () => {
      const s = await pasoDelEnsayo3dDeLasPropuestas(P, encargo({ propuestas }), ENCENDIDO, relojFalso())
      const [p1, p2] = art(s).propuestas
      expect([p1.id, p2.id]).toEqual(['P1', 'P2'])
      expect(p1.sin_dibujar).toEqual([])
      expect(p1.ensayos.map((x) => x.n)).toEqual([1])
      expect(p2.ensayos.map((x) => x.n)).toEqual([1])
      expect(p2.sin_dibujar.map((x) => x.n)).toEqual([3])
      expect(p2.sin_dibujar[0].porque).toMatch(porque)
      expect(s.res.fichas?.map((f) => [f.origen, f.donde])).toEqual([['chequeo', 'ensayo_3d_propuestas']])
      expect(s.res.fichas?.[0].que).toMatch(/: P2 plano 3 \(/)
    })
  }
  const guardar = (urls: (nombres: string[]) => Record<string, string> | null) => ({
    ...R3(),
    async guardarArchivos(_ruta: string, archivos: Array<{ nombre: string }>) {
      const u = urls(archivos.map((a) => a.nombre))
      return u ? { ok: true as const, urls: u } : { ok: false as const, error: 'almacén caído' }
    },
  }) as unknown as Puertos
  it('🔴 el almacén no devuelve la dirección de un video: queda sin gris en SU propuesta', async () => {
    const P = guardar((ns) => Object.fromEntries(ns.filter((n) => n !== 'ensayo-P2-plano-3.mp4').map((n) => [n, `https://almacen/${n}`])))
    const [p1, p2] = art(await pasoDelEnsayo3dDeLasPropuestas(P, encargo(), ENCENDIDO, relojFalso())).propuestas
    expect(p1.sin_dibujar).toEqual([])
    expect(p2.sin_dibujar).toEqual([{ n: 3, porque: 'el almacén no devolvió la dirección del video' }])
  })
  it('🔴 no se puede guardar: cada plano queda sin gris en SU propuesta', async () => {
    const [p1, p2] = art(await pasoDelEnsayo3dDeLasPropuestas(guardar(() => null), encargo(), ENCENDIDO, relojFalso())).propuestas
    expect(p1.sin_dibujar).toEqual([{ n: 1, porque: 'no se pudo guardar el video (almacén caído)' }])
    expect(p2.sin_dibujar).toEqual([1, 3].map((n) => ({ n, porque: 'no se pudo guardar el video (almacén caído)' })))
  })
  it('🔴 la ficha del dibujo fallido también va a `ensayo_3d_propuestas` (h16): la reemplaza la ronda siguiente y no la toca el ensayo 3D de la pieza', async () => {
    const s = await pasoDelEnsayo3dDeLasPropuestas(montar({ fallaConSegundos: [6] }).P, encargo(), ENCENDIDO, relojFalso())
    expect(s.res.fichas?.map((f) => [f.origen, f.donde, f.gravedad])).toEqual([['chequeo', 'ensayo_3d_propuestas', 'sugerencia']])
    expect(s.res.fichas?.[0].donde).toBe(s.res.reemplazar_fichas?.donde)
  })
})

describe('pasa de largo sin llamar a nada', () => {
  for (const [nombre, limites] of [['sin la clave', { video: { ensayo_3d: true } }], ['con la clave en false', { video: { ensayo_3d: true, ensayo_en_la_propuesta: false } }], ['con la clave en «sí»', { video: { ensayo_en_la_propuesta: 'sí' } }], ['sin limites', null]] as const) {
    it(`🔴 apagado (${nombre})`, async () => {
      const M = montar()
      const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo(), limites as Record<string, unknown> | null, relojFalso())
      expect(M.pedidos).toEqual([])
      expect(art(s)).toEqual({ propuestas: [], ancho: 720, alto: 1280, omitido: 'apagado' })
    })
  }
  it('🔴 con la propuesta ya aprobada', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo({ aprobada: true }), ENCENDIDO, relojFalso())
    expect(M.pedidos).toEqual([])
    expect(art(s).omitido).toBe('ya_aprobada')
  })
  it('🔴 si ninguna propuesta trae gris', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3dDeLasPropuestas(M.P, encargo({ propuestas: [PROPUESTAS[2]] }), ENCENDIDO, relojFalso())
    expect(M.pedidos).toEqual([])
    expect(art(s).omitido).toBe('sin_ensayos')
  })
})

describe('el motor y la plantilla', () => {
  it('🔴 la función está registrada, no gasta, y el orquestador la enruta con los límites de la plantilla', async () => {
    expect(FUNCIONES_REGISTRADAS).toContain('ensayo_3d_propuestas')
    expect(FUNCIONES_CON_GASTO as readonly string[]).not.toContain('ensayo_3d_propuestas')
    const M = montar()
    const paso = { clave: 'ensayo_3d_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'ensayo_3d_propuestas' } as unknown as Paso
    const apagado = await ejecutarCodigoV(M.P, encargo(), { limites: { tope_encargo_usd: 1 } } as unknown as Plantilla, paso)
    expect((apagado.res.artefacto as Record<string, unknown>).omitido).toBe('apagado')
    const seco = await ejecutarCodigoV(M.P, encargo({ dry_run: true }), { limites: { tope_encargo_usd: 1, ...ENCENDIDO } } as unknown as Plantilla, paso)
    expect((seco.res.artefacto as Record<string, unknown>).simulado).toBe(true)
  })
  const base = (): Plantilla => ({
    familia: 'video_mesa',
    pasos: [
      { clave: 'mesa', tipo: 'codigo', quien: 'sala', funcion: 'mesa' },
      { clave: 'borrador_video', tipo: 'codigo', quien: 'sala', funcion: 'borrador_video' },
      { clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas' },
      structuredClone(PASO_DEL_ENSAYO_3D),
      { clave: 'pedido', tipo: 'codigo', quien: 'sala', funcion: 'pedido_de_video' },
    ],
    limites: { margen: 4, video: { ensayo_3d: true, segundos_max: 15 } },
  }) as unknown as Plantilla
  it('🔴 encender: el paso justo antes de la parada del dueño y la clave en true; lo demás igual', () => {
    const pl = conEnsayoEnLaPropuesta(base())
    expect(pl.pasos.map((p) => p.funcion)).toEqual(['mesa', 'borrador_video', 'ensayo_3d_propuestas', 'aprobar_propuestas', 'ensayo_3d', 'pedido_de_video'])
    expect(pl.pasos[2]).toMatchObject({ tipo: 'codigo', tope_usd: 0, salida_artefacto: 'ensayos_3d_propuestas', condicion: { tipo: 'siempre' } })
    expect(pl.limites).toEqual({ margen: 4, video: { ensayo_3d: true, segundos_max: 15, ensayo_en_la_propuesta: true } })
    expect(ensayoEnLaPropuestaEncendido(pl.limites as Record<string, unknown>)).toBe(true)
  })
  it('🔴 el margen: volver al paso JUSTO anterior al gris lo repite; volver a la propia parada (que queda después), no', () => {
    const conVuelta = (paso: string, max: number) => {
      const pl = base()
      pl.pasos[4] = { ...pl.pasos[4], vuelve_a: { paso, max, si: { tipo: 'siempre' } } } as Paso
      return conEnsayoEnLaPropuesta(pl).limites.margen
    }
    expect(conVuelta('borrador_video', 3)).toBe(4 + 3)
    expect(conVuelta('mesa', 5)).toBe(4 + 5)
    expect(conVuelta('aprobar_propuestas', 7)).toBe(4)
    expect(conVuelta('pedido', 9)).toBe(4)
  })
  it('🔴 no se enciende dos veces, ni sin el ensayo 3D, ni sin la parada del dueño', () => {
    expect(() => conEnsayoEnLaPropuesta(conEnsayoEnLaPropuesta(base()))).toThrow(/ya tiene el gris/)
    // h30 (CC7): también si el paso ya está con otra función pero con la clave del gris
    const conLaClave = base(); conLaClave.pasos.splice(1, 0, { clave: 'ensayo_3d_propuestas', funcion: 'otra' } as Paso)
    expect(() => conEnsayoEnLaPropuesta(conLaClave)).toThrow(/ya tiene el gris/)
    const sinEnsayo = base(); sinEnsayo.pasos = sinEnsayo.pasos.filter((p) => p.funcion !== 'ensayo_3d')
    expect(() => conEnsayoEnLaPropuesta(sinEnsayo)).toThrow(/no tiene el ensayo 3D encendido/)
    const sinParada = base(); sinParada.pasos = sinParada.pasos.filter((p) => p.funcion !== 'aprobar_propuestas')
    expect(() => conEnsayoEnLaPropuesta(sinParada)).toThrow(/aprobar_propuestas/)
    const conClave = base(); (conClave.limites.video as Record<string, unknown>).ensayo_en_la_propuesta = false
    expect(() => conEnsayoEnLaPropuesta(conClave)).toThrow(/ya tiene limites.video.ensayo_en_la_propuesta/)
  })
})

describe('la tarjeta recibe el gris de cada plano (el LECTOR)', () => {
  const PASOS = [{ clave: 'aprobar_propuestas', tipo: 'codigo', funcion: 'aprobar_propuestas', vuelve_a: { paso: 'mesa', max: 2 } }]
  const prop = (id: string, planos: number[]) => ({ id, nombre: id, guion: { segundos: 8, planos: [] }, ensayo: { planos, segundos: 4, aviso: 'Con ensayo 3D…' } })
  const lista = (dibujado: unknown) => propuestasDeLaDecision({ id: 'e1', brief_id: 'b1' }, { vueltas: {}, artefactos: { propuestas_video: { datos: { ronda: 1, propuestas: [prop('P1', [1]), prop('P2', [1, 3])] } }, ...(dibujado === undefined ? {} : { ensayos_3d_propuestas: { datos: dibujado } }) } }, PASOS)!.lista
  it('🔴 cada propuesta recibe SUS videos, uno por plano con gris, en orden', () => {
    const l = lista({ propuestas: [{ id: 'P2', ensayos: [{ n: 3, url: 'https://a/p2-3.mp4' }, { n: 1, url: 'https://a/p2-1.mp4' }] }, { id: 'P1', ensayos: [{ n: 1, url: 'https://a/p1-1.mp4' }] }] })
    expect(l[0].ensayo?.videos).toEqual([{ n: 1, url: 'https://a/p1-1.mp4' }])
    expect(l[1].ensayo?.videos).toEqual([{ n: 1, url: 'https://a/p2-1.mp4' }, { n: 3, url: 'https://a/p2-3.mp4' }])
  })
  it('🔴 sin el artefacto (apagado), la tarjeta queda idéntica: sin `videos`', () => {
    expect(lista(undefined)[0].ensayo).toEqual({ planos: [1], segundos: 4, costo_de_lista_usd: null, aviso: 'Con ensayo 3D…' })
    expect(lista({ propuestas: [], omitido: 'apagado' })[1].ensayo).not.toHaveProperty('videos')
  })
  it('🔴 basura tolerada: sin https, de un plano sin gris, repetido o sin número, no va', () => {
    const l = lista({ propuestas: [{ id: 'P2', ensayos: [{ n: 1, url: 'javascript:alert(1)' }, { n: 2, url: 'https://a/no-tiene-gris.mp4' }, { n: 3, url: 'https://a/bien.mp4' }, { n: 3, url: 'https://a/repetido.mp4' }, { url: 'https://a/sin-n.mp4' }, 'x', null] }] })
    expect(l[1].ensayo?.videos).toEqual([{ n: 3, url: 'https://a/bien.mp4' }])
    expect(l[0].ensayo).not.toHaveProperty('videos')
  })
})
