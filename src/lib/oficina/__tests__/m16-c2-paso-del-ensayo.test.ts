/**
 * 01-dic · M16 C2 (CC3) · tramo 2: el paso `ensayo_3d` dibuja los planos que la mesa decidió ensayar, en el servicio de render propio (US$ 0),
 * y el clip los lleva solo si el dueño eligió «ensayo 3D» al aprobar. Nunca frena la pieza. Servicios falsos, sin red.
 */
import { describe, expect, it } from 'vitest'
import { ensayosParaElClip, medidasDelEnsayo, pasoDelEnsayo3d, PRESUPUESTO_DEL_ENSAYO_MS, REFERENCIA_DEL_ENSAYO, SONDEO_DEL_ENSAYO_MS, type EnsayosDeLaPieza } from '../video/ensayo-del-plano'
import { revisarEscena, type EscenaDelPlano } from '../video/ensayo-3d'
import { textoDelVideoDeReferencia } from '../video/video-de-referencia'
import { ejecutarCodigoV } from '../orquestador-video'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS } from '../plantilla'
import { propuestasAprobar } from '../tablero/propuestas'
import type { Encargo, Puertos } from '../puertos'
import type { Paso, Plantilla } from '../tipos'

const escena = (n: number): EscenaDelPlano => {
  const r = revisarEscena({ plano: n, figuras: [{ es: 'la clienta', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } }], camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } } }, [n])
  if (!r.ok) throw new Error(r.errores.join('; '))
  return r.escena
}
const PLANOS = [
  { n: 1, desde: 0, hasta: 4, se_ve: 'la clienta entra', ensayo: escena(1) },
  { n: 2, desde: 4, hasta: 8, se_ve: 'el bowl en macro' },
  { n: 3, desde: 8, hasta: 12, se_ve: 'la terraza', ensayo: escena(3) },
]
function encargo(o: { dry_run?: boolean; planos?: unknown[]; relacion?: string; artefactos?: Record<string, unknown> } = {}): Encargo {
  const artefactos: Record<string, unknown> = { guion: { datos: { planos: o.planos ?? PLANOS } }, ...(o.relacion ? { pedido_video: { datos: { pedido: { relacion: o.relacion } } } } : {}), ...(o.artefactos ?? {}) }
  return { id: 'enc-1', client_id: 'cli-1', dry_run: o.dry_run ?? false, estado_del_motor: { pasos_ejecutados: 5, gasto_usd: 0, artefactos } } as unknown as Encargo
}
type Estado = 'en_fila' | 'rindiendo' | 'listo' | 'fallido'
function montar(o: { sinServicio?: boolean; estados?: Record<number, Estado[]>; rechaza?: number[]; noContesta?: number[]; bajarFalla?: number[]; guardar?: 'falla' | 'sin_url' } = {}) {
  const pedidos: Array<{ html: string; ancho: number; alto: number; segundos: number; librerias: string[] }> = []
  const guardados: Array<{ ruta: string; nombres: string[] }> = []
  const vueltas: Record<string, number> = {}
  const planoDe = (id: string) => Number(id.replace('r', ''))
  let k = 0
  const orden: number[] = []
  const P = {
    ...(o.sinServicio ? {} : {
      ensayo3d: {
        async rendir(p: (typeof pedidos)[number]) {
          pedidos.push(p)
          const n = PLANOS.filter((x) => x.ensayo)[k++]?.n ?? 0
          orden.push(n)
          if (o.rechaza?.includes(n)) return { ok: false as const, error: 'cola llena', reintentar: true }
          return { ok: true as const, id: `r${n}` }
        },
        async render(id: string) {
          const n = planoDe(id)
          if (o.noContesta?.includes(n)) return { ok: false as const, error: 'caído', reintentar: false }
          const lista = o.estados?.[n] ?? ['listo']
          const i = vueltas[id] = (vueltas[id] ?? -1) + 1
          const estado = lista[Math.min(i, lista.length - 1)]
          return { ok: true as const, estado, error: estado === 'fallido' ? 'webgl perdió el contexto' : null, segundos_de_render: 20 }
        },
        async bajar(id: string) {
          const n = planoDe(id)
          return o.bajarFalla?.includes(n) ? { ok: false as const, error: '502', reintentar: true } : { ok: true as const, mp4: Buffer.from(`mp4-${n}`) }
        },
      },
    }),
    async guardarArchivos(ruta: string, archivos: Array<{ nombre: string }>) {
      guardados.push({ ruta, nombres: archivos.map((a) => a.nombre) })
      if (o.guardar === 'falla') return { ok: false as const, error: 'bucket caído' }
      const urls = Object.fromEntries(archivos.map((a) => [a.nombre, `https://almacen/${ruta}/${a.nombre}`]))
      if (o.guardar === 'sin_url') delete urls[archivos[0].nombre]
      return { ok: true as const, urls }
    },
  } as unknown as Puertos
  return { P, pedidos, guardados }
}
const art = (s: Awaited<ReturnType<typeof pasoDelEnsayo3d>>) => s.res.artefacto as unknown as EnsayosDeLaPieza
const relojFalso = () => { let t = 0; return { reloj: () => t, esperar: async (ms: number) => { t += ms } } }

describe('el paso dibuja los planos que la mesa decidió ensayar', () => {
  it('🔴 pide SOLO los planos con ensayo, con la composición WebGL, sus segundos, las medidas y three.js; guarda los mp4 y deja los ensayos con su texto', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3d(M.P, encargo(), relojFalso())
    expect(M.pedidos.map((p) => [p.segundos, p.ancho, p.alto])).toEqual([[4, 720, 1280], [4, 720, 1280]])
    expect(M.pedidos.every((p) => p.librerias.includes('three') && /<html|<script/i.test(p.html))).toBe(true)
    expect(M.guardados).toEqual([{ ruta: 'oficina/cli-1/enc-1/ensayo-5', nombres: ['ensayo-plano-1.mp4', 'ensayo-plano-3.mp4'] }])
    expect(art(s).ensayos).toEqual([
      { n: 1, url: 'https://almacen/oficina/cli-1/enc-1/ensayo-5/ensayo-plano-1.mp4', segundos: 4, referencia: REFERENCIA_DEL_ENSAYO },
      { n: 3, url: 'https://almacen/oficina/cli-1/enc-1/ensayo-5/ensayo-plano-3.mp4', segundos: 4, referencia: REFERENCIA_DEL_ENSAYO },
    ])
    expect(art(s).sin_dibujar).toEqual([])
    expect(s.res.costo_usd).toBe(0)
    expect(s.res.fichas).toBeUndefined()
  })
  it('🔴 el texto del ensayo para el clip es válido (lo arma `textoDelVideoDeReferencia`, de CC1) y nunca pide dibujar las figuras', () => {
    const t = textoDelVideoDeReferencia(REFERENCIA_DEL_ENSAYO)
    expect(t.ok).toBe(true)
    if (t.ok) expect(t.texto).toMatch(/Never render its flat-coloured mannequins/)
  })
  it('las medidas siguen la proporción de la pieza (borrador, 720 en el lado corto); sin pedido, la del reel', async () => {
    expect(medidasDelEnsayo('16:9')).toEqual({ ancho: 1280, alto: 720 })
    expect(medidasDelEnsayo('1:1')).toEqual({ ancho: 720, alto: 720 })
    expect(medidasDelEnsayo('4:5')).toEqual({ ancho: 720, alto: 900 })
    expect(medidasDelEnsayo('9:16')).toEqual({ ancho: 720, alto: 1280 })
    expect(medidasDelEnsayo(undefined)).toEqual({ ancho: 720, alto: 1280 })
    const M = montar()
    await pasoDelEnsayo3d(M.P, encargo({ relacion: '16:9' }), relojFalso())
    expect(M.pedidos[0]).toMatchObject({ ancho: 1280, alto: 720 })
  })
  it('🔴 10-dic · antes del pedido de clips (primera pasada) manda la proporción del encargo; si ya hay pedido, la del pedido', async () => {
    const M = montar()
    await pasoDelEnsayo3d(M.P, encargo({ artefactos: { encargo: { datos: { proporcion: '1:1' } } } }), relojFalso())
    expect(M.pedidos[0]).toMatchObject({ ancho: 720, alto: 720 })
    const M2 = montar()
    await pasoDelEnsayo3d(M2.P, encargo({ relacion: '16:9', artefactos: { encargo: { datos: { proporcion: '1:1' } } } }), relojFalso())
    expect(M2.pedidos[0]).toMatchObject({ ancho: 1280, alto: 720 })
  })
  it('🔴 espera lo que tarda el dibujo, preguntando cada 5 s', async () => {
    const M = montar({ estados: { 1: ['en_fila', 'rindiendo', 'listo'], 3: ['rindiendo', 'listo'] } })
    const r = relojFalso()
    const s = await pasoDelEnsayo3d(M.P, encargo(), r)
    expect(art(s).ensayos.map((x) => x.n)).toEqual([1, 3])
    expect(r.reloj()).toBe(2 * SONDEO_DEL_ENSAYO_MS)
  })
  it('sin planos con ensayo: nada que dibujar, sin llamar al servicio ni fichas', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3d(M.P, encargo({ planos: [PLANOS[1]] }), relojFalso())
    expect(M.pedidos).toEqual([])
    expect(art(s)).toMatchObject({ ensayos: [], sin_dibujar: [] })
    expect(s.res.fichas).toBeUndefined()
  })
  it('en seco no llama al servicio', async () => {
    const M = montar()
    const s = await pasoDelEnsayo3d(M.P, encargo({ dry_run: true }), relojFalso())
    expect(M.pedidos).toEqual([])
    expect(art(s)).toMatchObject({ ensayos: [], simulado: true })
  })
})

describe('🔴 nunca frena la pieza: lo que no se dibuja sale sin ensayo, con ficha', () => {
  const unaFicha = (s: Awaited<ReturnType<typeof pasoDelEnsayo3d>>) => { expect(s.res.fichas).toHaveLength(1); return String(s.res.fichas![0].que) }
  it('sin servicio de render: todos los planos con ensayo salen sin él', async () => {
    const s = await pasoDelEnsayo3d(montar({ sinServicio: true }).P, encargo(), relojFalso())
    expect(art(s).sin_dibujar.map((x) => x.n)).toEqual([1, 3])
    expect(unaFicha(s)).toMatch(/2 planos salen sin ensayo 3D/)
  })
  it('el servicio no acepta un pedido, falla un dibujo, no contesta o no se puede bajar: ese plano sale sin ensayo y el otro sigue', async () => {
    const casos: Array<[Parameters<typeof montar>[0], RegExp]> = [
      [{ rechaza: [1] }, /no aceptó el pedido/],
      [{ estados: { 1: ['fallido'] } }, /el dibujo falló \(webgl perdió el contexto\)/],
      [{ noContesta: [1] }, /no contestó/],
      [{ bajarFalla: [1] }, /no se pudo bajar/],
    ]
    for (const [o, re] of casos) {
      const s = await pasoDelEnsayo3d(montar(o).P, encargo(), relojFalso())
      expect(art(s).ensayos.map((x) => x.n), String(re)).toEqual([3])
      expect(art(s).sin_dibujar.map((x) => x.n)).toEqual([1])
      expect(art(s).sin_dibujar[0].porque).toMatch(re)
      expect(unaFicha(s)).toMatch(/un plano sale sin ensayo 3D: plano 1/)
    }
  })
  it('🔴 se acaba el presupuesto: lo que sigue dibujándose sale sin ensayo y no se espera de más', async () => {
    const M = montar({ estados: { 1: ['rindiendo'], 3: ['listo'] } })
    const r = relojFalso()
    const s = await pasoDelEnsayo3d(M.P, encargo(), r)
    expect(art(s).ensayos.map((x) => x.n)).toEqual([3])
    expect(art(s).sin_dibujar).toEqual([{ n: 1, porque: 'no terminó de dibujarse a tiempo' }])
    expect(r.reloj()).toBeLessThanOrEqual(PRESUPUESTO_DEL_ENSAYO_MS)
  })
  it('🔴 los planos sin ensayo salen en orden de plano aunque fallen en momentos distintos (el 3 al pedir, el 1 al dibujar)', async () => {
    const s = await pasoDelEnsayo3d(montar({ rechaza: [3], estados: { 1: ['rindiendo', 'fallido'] } }).P, encargo(), relojFalso())
    expect(art(s).sin_dibujar.map((x) => x.n)).toEqual([1, 3])
    const f = unaFicha(s)
    expect(f.indexOf('plano 1 (el dibujo falló')).toBeGreaterThan(-1)
    expect(f.indexOf('plano 1 (')).toBeLessThan(f.indexOf('plano 3 ('))
  })
  it('el almacén falla o no devuelve una dirección: esos planos salen sin ensayo', async () => {
    const f = await pasoDelEnsayo3d(montar({ guardar: 'falla' }).P, encargo(), relojFalso())
    expect(art(f).ensayos).toEqual([])
    expect(art(f).sin_dibujar.map((x) => x.porque)).toEqual(['no se pudo guardar el video (bucket caído)', 'no se pudo guardar el video (bucket caído)'])
    const u = await pasoDelEnsayo3d(montar({ guardar: 'sin_url' }).P, encargo(), relojFalso())
    expect(art(u).ensayos.map((x) => x.n)).toEqual([3])
    expect(art(u).sin_dibujar).toEqual([{ n: 1, porque: 'el almacén no devolvió la dirección del video' }])
  })
})

describe('el clip lleva el ensayo SOLO si el dueño lo eligió al aprobar', () => {
  const dibujados = { ensayos_3d: { datos: { ensayos: [{ n: 1, url: 'https://x/e1.mp4', segundos: 4, referencia: REFERENCIA_DEL_ENSAYO }], sin_dibujar: [], ancho: 720, alto: 1280 } } }
  const con = (aprobacion?: Record<string, unknown>) => encargo({ artefactos: { ...dibujados, ...(aprobacion ? { aprobacion_propuestas: { datos: aprobacion } } : {}) } }).estado_del_motor
  it('🔴 eligió «ensayo 3D» → viajan los dibujados', () => {
    expect(ensayosParaElClip(con({ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ensayo_3d: true }))?.map((x) => x.n)).toEqual([1])
  })
  it('🔴 eligió «no», no eligió (aprobación de antes), aprobación en observaciones o sin aprobación → no viajan (el clip con ensayo cuesta más)', () => {
    for (const a of [{ estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ensayo_3d: false }, { estado: 'aprobada', propuesta_id: 'P1', ronda: 1 }, { estado: 'observaciones', ronda: 1, ensayo_3d: true }, undefined]) {
      expect(ensayosParaElClip(con(a)), JSON.stringify(a)).toBeUndefined()
    }
  })
  it('eligió «ensayo 3D» pero no se dibujó ninguno → no viaja nada', () => {
    const e = encargo({ artefactos: { aprobacion_propuestas: { datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1, ensayo_3d: true } } } }).estado_del_motor
    expect(ensayosParaElClip(e)).toBeUndefined()
  })
  it('🔴 la ruta del tablero acepta `ensayo_3d` verdadero o falso; otra cosa → 400 antes de tocar el encargo', async () => {
    const ctx = { db: { from: () => { throw new Error('no') } }, puertos: () => { throw new Error('no debía llegar al motor') }, ahora: () => new Date() } as never
    for (const ensayo_3d of ['true', 1, 0, null, 'con', {}]) {
      const s = await propuestasAprobar(ctx, { cuerpo: { encargo_id: '11111111-1111-4111-8111-111111111111', ronda: 1, propuesta_id: 'P1', ensayo_3d }, reviewer: 'emilio' } as never)
      expect(s.status, JSON.stringify(ensayo_3d)).toBe(400)
      expect(s.cuerpo.error).toBe('entrada_invalida')
    }
  })
})

describe('registro', () => {
  it('«ensayo_3d» es una función de código registrada que NO gasta, y el orquestador del video la ejecuta', async () => {
    expect(FUNCIONES_REGISTRADAS).toContain('ensayo_3d')
    expect(FUNCIONES_CON_GASTO as readonly string[]).not.toContain('ensayo_3d')
    const M = montar()
    const s = await ejecutarCodigoV(M.P, encargo({ dry_run: true }), { limites: { tope_encargo_usd: 1 } } as unknown as Plantilla, { clave: 'ensayo', tipo: 'codigo', quien: 'sala', funcion: 'ensayo_3d' } as unknown as Paso)
    expect((s.res.artefacto as Record<string, unknown>).simulado).toBe(true)
  })
})
