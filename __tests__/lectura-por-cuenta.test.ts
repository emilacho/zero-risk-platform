/**
 * ENCARGO 18 · Parte 2 (30-nov · firma de Emilio): la lectura por cuenta en el portero, construida APAGADA.
 * Cubre: la lista de cuentas referentes como fichas (propuesta pura, vigentes, sincronización sin borrar, el dueño manda),
 * las consultas por red con las formas YA instaladas, la cadencia de 7 días, YouTube gratis (y declarado sin llave),
 * el paso con interruptor propio (apagado ⇒ ni renglón) y la corrida completa con topes y alerta marcada. US$ 0: todo simulado.
 */
import { describe, expect, it } from 'vitest'
import { crearBaseFalsa } from '../src/lib/portero-alimenta/__tests__/base-falsa'
import {
  CLASE_DE_CUENTA_REFERENTE, MAXIMO_DE_CUENTAS, limpiaHandle, propuestaDeCuentasReferentes,
  cuentasReferentesVigentes, sincronizarCuentasReferentes, type CuentaVigente,
} from '../src/lib/portero-alimenta/cuentas-referentes'
import {
  PASO_DE_LECTURA_POR_CUENTA, lecturaPorCuentaEncendida, PIEZAS_POR_CUENTA, DIAS_ENTRE_LECTURAS_DE_UNA_CUENTA,
  TOPE_DEL_DIA_USD, SUBCATEGORIA_DE_CUENTA, consultaDeCuenta, cuentasQueTocanHoy, videosDeYouTube, lecturaPorCuenta,
} from '../src/lib/portero-alimenta/lectura-por-cuenta'
import { PASOS, PASOS_DE_REDES, TODOS_LOS_PASOS, esPaso, pasosDelDia } from '../src/lib/portero-alimenta/pasos-diarios'

type Fila = Record<string, unknown>
const C = '11111111-1111-4111-8111-111111111111'
const AHORA = new Date('2026-12-01T12:00:00Z')
const BASE = 'https://b.co'

const vigente = (n: number, red: string, handle: string, capa: 'competencia' | 'mercado', extra: Fila = {}): Fila => ({
  id: `f${n}`, client_id: C, clase: CLASE_DE_CUENTA_REFERENTE, atributo: `cuenta:${red}:${handle}`, origen: 'tercero',
  retirada_en: null, descartada: false, observado_en: '2026-11-20T00:00:00Z',
  provenance_tag: { type: 'evidence', datos: { red, handle, capa, fuente: capa === 'competencia' ? 'alta' : 'tendencias' } }, ...extra,
})
const clienteCon = (competidores: Array<Record<string, unknown>>) => ({ config: { apify: { competitor_list: competidores } } })

describe('encargo 18 · Parte 2 · cuentas referentes (fichas, sin tabla nueva)', () => {
  it('limpia manejos: @, URL y mayúsculas', () => {
    expect(limpiaHandle('@Rival.Gye')).toBe('rival.gye')
    expect(limpiaHandle('https://www.tiktok.com/@rivalgye?lang=es')).toBe('@rivalgye'.slice(1))
    expect(limpiaHandle('  ')).toBe('')
    expect(limpiaHandle(7)).toBe('')
  })

  it('propuesta: competidores del alta (twitter cuenta como x) + los que más rinden en tendencias, sin competidores repetidos', () => {
    const p = propuestaDeCuentasReferentes({
      cliente: clienteCon([{ name: 'Rival', handles: { instagram: '@Rival.Gye', tiktok: 'https://www.tiktok.com/@rivalgye', twitter: 'RivalGye' } }]),
      tendencias: [
        { red: 'tiktok', autor: '@ChefPop', origen: 'referencia', vistas: 9000, me_gusta: null },
        { red: 'tiktok', autor: 'chefpop', origen: 'referencia', vistas: 500, me_gusta: null }, // misma cuenta: se queda con la mejor pieza
        { red: 'instagram', autor: 'brisamarina', origen: 'referencia', vistas: null, me_gusta: 300 },
        { red: 'tiktok', autor: 'rivalgye', origen: 'competidor', vistas: 99999, me_gusta: null }, // competidor: NO entra por mercado
        // un competidor en una red que NO está en su alta tampoco entra por mercado (el dedupe no lo taparía: esta red/cuenta no existe en la capa competencia)
        { red: 'instagram', autor: 'rivalsecreto', origen: 'competidor', vistas: 888888, me_gusta: null },
        { red: 'facebook', autor: 'alguien', origen: 'referencia', vistas: 50, me_gusta: null }, // red fuera de la lectura
        { red: 'x', autor: null, origen: 'referencia', vistas: 50, me_gusta: null }, // sin autor
      ],
    })
    expect(p.filter((c) => c.capa === 'competencia').map((c) => `${c.red}:${c.handle}`).sort()).toEqual(['instagram:rival.gye', 'tiktok:rivalgye', 'x:rivalgye'])
    expect(p.filter((c) => c.capa === 'mercado')).toEqual([
      { red: 'tiktok', handle: 'chefpop', capa: 'mercado', fuente: 'tendencias' },
      { red: 'instagram', handle: 'brisamarina', capa: 'mercado', fuente: 'tendencias' },
    ])
    expect(p.every((c) => c.fuente === (c.capa === 'competencia' ? 'alta' : 'tendencias'))).toBe(true)
  })

  it(`🔴 con más candidatas que el máximo (${MAXIMO_DE_CUENTAS}), el corte se queda con las que MÁS rinden (CC6 r5), no con cualquiera`, () => {
    // 2 de competencia + 25 candidatas de mercado (r01 rinde 100 … r25 rinde 2500): entran las 18 mejores (r25…r08), quedan fuera r07…r01
    const candidatas = Array.from({ length: 25 }, (_, i) => ({ red: 'tiktok', autor: `r${String(i + 1).padStart(2, '0')}`, origen: 'referencia', vistas: (i + 1) * 100, me_gusta: null }))
    const p = propuestaDeCuentasReferentes({ cliente: clienteCon([{ name: 'A', handles: { tiktok: 'rival1' } }, { name: 'B', handles: { tiktok: 'rival2' } }]), tendencias: candidatas })
    expect(p).toHaveLength(MAXIMO_DE_CUENTAS)
    const mercado = p.filter((c) => c.capa === 'mercado').map((c) => c.handle)
    expect(mercado).toHaveLength(MAXIMO_DE_CUENTAS - 2)
    expect(mercado[0]).toBe('r25') // la mejor primero
    expect(mercado.at(-1)).toBe('r08') // la última que entra
    expect(mercado).not.toContain('r07') // las débiles quedan fuera, no «las primeras que pasaron»
    expect(mercado).not.toContain('r01')
  })

  it('propuesta: nunca pasa del máximo de cuentas', () => {
    const muchas = Array.from({ length: 30 }, (_, i) => ({ red: 'tiktok', autor: `cuenta${i}`, origen: 'referencia', vistas: 1000 - i, me_gusta: null }))
    expect(propuestaDeCuentasReferentes({ cliente: null, tendencias: muchas })).toHaveLength(MAXIMO_DE_CUENTAS)
  })

  it('vigentes: lee del atributo, marca las del dueño y salta lo descartado o malformado', async () => {
    const base = crearBaseFalsa({
      cerebro_fichas: [
        vigente(1, 'tiktok', 'chefpop', 'mercado'),
        vigente(2, 'instagram', 'deldueno', 'competencia', { origen: 'dueno' }),
        vigente(3, 'tiktok', 'basura', 'mercado', { descartada: true }),
        vigente(4, 'facebook', 'redrara', 'mercado'),
        { ...vigente(5, 'tiktok', 'retirada', 'mercado'), retirada_en: '2026-11-01T00:00:00Z' },
        { ...vigente(6, 'tiktok', 'x', 'mercado'), atributo: 'otra cosa' },
      ],
    })
    const r = await cuentasReferentesVigentes(base.db, C)
    expect(r.cuentas.map((c) => c.handle).sort()).toEqual(['chefpop', 'deldueno'])
    expect(r.cuentas.find((c) => c.handle === 'deldueno')?.del_dueno).toBe(true)
    expect(r.cuentas.find((c) => c.handle === 'chefpop')?.del_dueno).toBe(false)
  })

  it('sincronizar: alta con ficha completa + ingreso; la cuenta que reaparece versiona a la retirada', async () => {
    const retirada = { ...vigente(9, 'tiktok', 'chefpop', 'mercado'), retirada_en: '2026-11-10T00:00:00Z', observado_en: '2026-11-01T00:00:00Z' }
    const base = crearBaseFalsa({ cerebro_fichas: [retirada], cerebro_ingresos: [] })
    let n = 0
    const r = await sincronizarCuentasReferentes({
      db: base.db, clientId: C, cliente: null,
      tendencias: [{ red: 'tiktok', autor: 'chefpop', origen: 'referencia', vistas: 900, me_gusta: null }],
      ahora: AHORA, nuevoId: () => `id-${++n}`,
    })
    expect(r).toMatchObject({ altas: 1, bajas: 0, errores: [] })
    const ing = base.escrituras.find((e) => e.tabla === 'cerebro_ingresos' && e.op === 'insert')
    expect(ing?.filas?.[0] ?? ing?.fila).toMatchObject({ client_id: C, estado: 'fichado', fuente_ref: 'cuentas_referentes:sincronizacion' })
    const alta = base.escrituras.find((e) => e.tabla === 'cerebro_fichas' && e.op === 'insert')
    const ficha = (alta?.filas?.[0] ?? alta?.fila) as Fila
    expect(ficha).toMatchObject({
      clase: CLASE_DE_CUENTA_REFERENTE, atributo: 'cuenta:tiktok:chefpop', client_id: C,
      version_de: 'f9', decision: 'reemplaza', retirada_en: null, descartada: false,
    })
    expect((ficha.provenance_tag as Fila).datos).toEqual({ red: 'tiktok', handle: 'chefpop', capa: 'mercado', fuente: 'tendencias' })
  })

  it('sincronizar: la que sobra se retira CON motivo (nunca DELETE) y la del dueño JAMÁS se toca', async () => {
    const base = crearBaseFalsa({
      cerebro_fichas: [vigente(1, 'tiktok', 'yanorinde', 'mercado'), vigente(2, 'instagram', 'deldueno', 'competencia', { origen: 'dueno' })],
      cerebro_ingresos: [],
    })
    const r = await sincronizarCuentasReferentes({ db: base.db, clientId: C, cliente: null, tendencias: [], ahora: AHORA, nuevoId: () => 'x' })
    expect(r).toMatchObject({ altas: 0, bajas: 1 })
    expect(base.escrituras.filter((e) => e.op === 'delete')).toHaveLength(0)
    const bajas = base.escrituras.filter((e) => e.tabla === 'cerebro_fichas' && e.op === 'update')
    expect(bajas).toHaveLength(1)
    expect(bajas[0].fila?.retirada_en).toBe(AHORA.toISOString())
    expect(String(bajas[0].fila?.motivo_retirada)).toContain('salió de la lista')
    expect(bajas[0].filtros?.some(([c, v]) => c === 'id' && v === 'f1')).toBe(true)
  })
})

describe('encargo 18 · Parte 2 · consultas por red y cadencia', () => {
  const cuenta = (red: CuentaVigente['red'], capa: CuentaVigente['capa'] = 'mercado'): CuentaVigente =>
    ({ ficha_id: 'f', red, handle: 'chefpop', capa, fuente: 'tendencias', del_dueno: false })

  it('las formas son las YA instaladas: tiktok por @cuenta, instagram por perfil, x por from:', () => {
    expect(consultaDeCuenta(cuenta('tiktok'))).toMatchObject({ actor: 'apidojo~tiktok-scraper', input: { startUrls: ['https://www.tiktok.com/@chefpop'], maxItems: PIEZAS_POR_CUENTA } })
    expect(consultaDeCuenta(cuenta('instagram'))).toMatchObject({ actor: 'apify~instagram-scraper', input: { directUrls: ['https://www.instagram.com/chefpop/'], resultsType: 'posts', resultsLimit: PIEZAS_POR_CUENTA } })
    expect(consultaDeCuenta(cuenta('x'))).toMatchObject({ actor: 'apidojo~tweet-scraper', input: { searchTerms: ['from:chefpop'], maxItems: PIEZAS_POR_CUENTA, sort: 'Latest' } })
    expect(consultaDeCuenta(cuenta('youtube'))).toBeNull() // YouTube va por la API oficial, no por Apify
  })

  it('capa competencia guarda como competidor directo; capa mercado como referente del rubro', () => {
    expect(consultaDeCuenta(cuenta('tiktok', 'competencia'))).toMatchObject({ nivel: 'directa', origen: 'competidor' })
    expect(consultaDeCuenta(cuenta('tiktok', 'mercado'))).toMatchObject({ nivel: 'competencia', origen: 'referencia' })
  })

  it('cadencia: la leída hace poco queda en espera; la nunca leída toca; si la base no contesta, NO se raspa', async () => {
    const cuentas = [cuenta('tiktok'), { ...cuenta('instagram'), handle: 'nueva' }]
    const visto: string[] = []
    const traer = async (url: string): Promise<Response> => {
      visto.push(url)
      return new Response(JSON.stringify([{ red: 'tiktok', consulta: 'cuenta:@chefpop' }]), { status: 200 })
    }
    const r = await cuentasQueTocanHoy({ cuentas, clientId: C, urlDeLaBase: BASE, llave: 'k', ahora: AHORA, fetchImpl: traer })
    expect(r.tocan.map((c) => c.handle)).toEqual(['nueva'])
    expect(r.en_cadencia).toBe(1)
    expect(visto[0]).toContain(`subcategoria=eq.${SUBCATEGORIA_DE_CUENTA}`)
    expect(visto[0]).toContain(encodeURIComponent(new Date(AHORA.getTime() - DIAS_ENTRE_LECTURAS_DE_UNA_CUENTA * 86_400_000).toISOString()))
    const caida = await cuentasQueTocanHoy({ cuentas, clientId: C, urlDeLaBase: BASE, llave: 'k', ahora: AHORA, fetchImpl: async () => new Response('x', { status: 500 }) })
    expect(caida.tocan).toEqual([])
    expect(caida.error).toContain('HTTP 500')
  })

  it('YouTube: 3 llamadas gratuitas → piezas con métricas; sin llave se DECLARA', async () => {
    const urls: string[] = []
    const traer = async (url: string): Promise<Response> => {
      urls.push(url)
      if (url.includes('/channels')) return new Response(JSON.stringify({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUabc' } } }] }), { status: 200 })
      if (url.includes('/playlistItems')) return new Response(JSON.stringify({ items: [{ contentDetails: { videoId: 'v1' } }, { contentDetails: { videoId: 'v2' } }] }), { status: 200 })
      return new Response(JSON.stringify({ items: [
        { id: 'v1', statistics: { viewCount: '1200', likeCount: '80', commentCount: '4' }, snippet: { title: 'Ceviche al amanecer', publishedAt: '2026-11-28T10:00:00Z' } },
        { id: 'v2', statistics: { viewCount: '300' }, snippet: { title: 'Detrás de cámaras', publishedAt: '2026-11-29T10:00:00Z' } },
      ] }), { status: 200 })
    }
    const c: CuentaVigente = { ficha_id: 'f', red: 'youtube', handle: 'naufragoec', capa: 'mercado', fuente: 'tendencias', del_dueno: false }
    const r = await videosDeYouTube({ cuenta: c, llave: 'yt-key', fetchImpl: traer })
    expect(r.error).toBeUndefined()
    expect(r.piezas).toHaveLength(2)
    expect(r.piezas[0]).toMatchObject({ red: 'youtube', post_ref: 'v1', url: 'https://www.youtube.com/watch?v=v1', autor: 'naufragoec', consulta: 'cuenta:@naufragoec', vistas: 1200, me_gusta: 80, comentarios: 4, nivel: 'competencia', origen: 'referencia' })
    expect(urls).toHaveLength(3)
    expect(urls.every((u) => u.startsWith('https://www.googleapis.com/youtube/v3/'))).toBe(true)
    const sin = await videosDeYouTube({ cuenta: c, llave: '', fetchImpl: traer })
    expect(sin.piezas).toEqual([])
    expect(sin.error).toContain('YOUTUBE_API_KEY')
  })
})

describe('encargo 18 · Parte 2 · el paso con interruptor (apagado ⇒ ni renglón)', () => {
  const dia = new Date('2026-11-04T00:05:00Z')
  const SIN_INDUSTRIA = PASOS.filter((p) => p !== 'comentarios_industria')
  it('apagado por omisión: pasosDelDia queda EXACTAMENTE como estaba', () => {
    expect(lecturaPorCuentaEncendida({})).toBe(false)
    expect(lecturaPorCuentaEncendida({ PORTERO_LECTURA_POR_CUENTA: 'off' })).toBe(false)
    expect(pasosDelDia(dia, {})).toEqual(SIN_INDUSTRIA) // fuentes nuevas vienen encendidas; la industria apagada
    expect(pasosDelDia(dia, { PORTERO_FUENTES_NUEVAS: 'off' })).toEqual(PASOS_DE_REDES)
    expect(pasosDelDia(dia, {}).includes(PASO_DE_LECTURA_POR_CUENTA as never)).toBe(false)
  })
  it('encendido: el paso se suma todos los días (y también los días con corrida), y en pausa de raspado no corre nada', () => {
    const on = { PORTERO_LECTURA_POR_CUENTA: 'on' }
    expect(pasosDelDia(dia, { ...on, PORTERO_FUENTES_NUEVAS: 'off' })).toEqual([...PASOS_DE_REDES, PASO_DE_LECTURA_POR_CUENTA])
    expect(pasosDelDia(dia, { ...on, PORTERO_COMENTARIOS_INDUSTRIA: 'on' })).toEqual([...PASOS, PASO_DE_LECTURA_POR_CUENTA])
    expect(pasosDelDia(dia, on)).toEqual([...SIN_INDUSTRIA, PASO_DE_LECTURA_POR_CUENTA])
    expect(pasosDelDia(dia, { ...on, PORTERO_RASPADO_PAUSADO_HASTA: '2026-12-31' })).toEqual([])
  })
  it('esPaso acepta el paso nuevo y TODOS_LOS_PASOS lo lista al final sin tocar PASOS', () => {
    expect(esPaso(PASO_DE_LECTURA_POR_CUENTA)).toBe(true)
    expect((PASOS as readonly string[]).includes(PASO_DE_LECTURA_POR_CUENTA)).toBe(false)
    expect(TODOS_LOS_PASOS[TODOS_LOS_PASOS.length - 1]).toBe(PASO_DE_LECTURA_POR_CUENTA)
  })
})

describe('encargo 18 · Parte 2 · la corrida completa (simulada, US$ 0)', () => {
  const ENV_ON = { PORTERO_LECTURA_POR_CUENTA: 'on' }
  const itemTikTok = (n: number, views: number) => ({ id: `v${n}`, postPage: `https://www.tiktok.com/@rivalgye/video/${n}`, title: `pieza ${n}`, channel: { username: 'rivalgye' }, video: {}, views, likes: 10, shares: 1, comments: 2, uploadedAt: '2026-11-20T00:00:00Z' })

  it('apagada: no hace nada y lo dice', async () => {
    const base = crearBaseFalsa({ cerebro_fichas: [], cerebro_tendencias: [] })
    const r = await lecturaPorCuenta({ db: base.db, cliente: null, clientId: C, urlDeLaBase: BASE, llave: 'k', token: 't', ahora: AHORA, env: {} })
    expect(r).toEqual({ estado: 'apagado', gasto_usd: 0, errores: [] })
    expect(base.escrituras).toHaveLength(0)
  })

  it('corrida: lee la cuenta que toca, guarda con subcategoria cuenta_referente y marca la alerta ≥5× (para la mesa)', async () => {
    const base = crearBaseFalsa({ cerebro_fichas: [vigente(1, 'tiktok', 'rivalgye', 'competencia')], cerebro_ingresos: [], cerebro_tendencias: [] })
    const posts: Fila[] = []
    const parches: Fila[] = []
    const traer = async (url: string, init?: RequestInit): Promise<Response> => {
      expect(url.startsWith(BASE)).toBe(true)
      if (init?.method === 'POST') { posts.push({ url, body: JSON.parse(String(init.body)) }); return new Response(null, { status: 201 }) }
      if (init?.method === 'PATCH') { parches.push({ url, body: JSON.parse(String(init.body)) }); return new Response(null, { status: 204 }) }
      if (url.includes(`subcategoria=eq.${SUBCATEGORIA_DE_CUENTA}`)) return new Response('[]', { status: 200 }) // nadie en cadencia
      if (url.includes('select=id,metricas')) return new Response(JSON.stringify([{ id: 't-900', metricas: { dato: 1 } }]), { status: 200 })
      return new Response('[]', { status: 200 })
    }
    // 11 piezas parejas (~100 vistas) y una de 900: mediana 100 → ×9 = alerta
    const items = [...Array.from({ length: 11 }, (_, i) => itemTikTok(i, 95 + i)), itemTikTok(90, 900)]
    const r = await lecturaPorCuenta({
      db: base.db, cliente: clienteCon([{ name: 'Rival', handles: { tiktok: 'rivalgye' } }]), clientId: C,
      urlDeLaBase: BASE, llave: 'k', token: 't', ahora: AHORA, env: ENV_ON, fetchImpl: traer,
      ejecutar: async (actor, input) => {
        expect(actor).toBe('apidojo~tiktok-scraper')
        expect(input).toMatchObject({ startUrls: ['https://www.tiktok.com/@rivalgye'] })
        return { items, costo_usd: 0.012 }
      },
    })
    expect(r.estado).toBe('corrida')
    expect(r.cuentas).toMatchObject({ vigentes: 1, tocaban: 1, leidas: 1, en_cadencia: 0, sin_presupuesto: 0 })
    expect(r.guardadas).toBe(12)
    expect(r.alertas).toEqual({ halladas: 1, marcadas: 1 })
    expect(r.gasto_usd).toBeCloseTo(0.012, 6)
    expect(r.errores).toEqual([])
    // el guardado fue con la subcategoría de cuenta y la consulta de la cuenta
    const guardado = posts.find((p) => String(p.url).includes('/rest/v1/cerebro_tendencias'))
    expect(guardado).toBeTruthy()
    const filas = guardado!.body as Array<Record<string, unknown>>
    expect(filas).toHaveLength(12)
    expect(filas.every((f) => f.subcategoria === SUBCATEGORIA_DE_CUENTA && f.consulta === 'cuenta:@rivalgye' && f.origen === 'competidor' && f.nivel === 'directa')).toBe(true)
    // la alerta quedó sobre la fila más reciente, fusionando lo que había, y NO es para Emilio
    expect(parches).toHaveLength(1)
    const alerta = (parches[0].body as Fila).metricas as Fila
    expect(alerta.dato).toBe(1)
    expect((alerta.alerta as Fila)).toMatchObject({ para: 'mesa', cuenta: 'rivalgye' })
  })

  it('🔴 el tope por cuenta respeta lo que QUEDA del día (CC6 p3): cerca del tope, la siguiente corrida recibe el resto, no 0,08', async () => {
    const fichas = [1, 2, 3, 4].map((n) => vigente(n, 'tiktok', `a${n}`, 'mercado'))
    const rinde = (h: string) => ({ client_id: C, red: 'tiktok', autor: h, origen: 'referencia', vistas: 500, me_gusta: null, observado_en: '2026-11-30T00:00:00Z' })
    const base = crearBaseFalsa({ cerebro_fichas: fichas, cerebro_ingresos: [], cerebro_tendencias: [rinde('a1'), rinde('a2'), rinde('a3'), rinde('a4')] })
    const topes: number[] = []
    const r = await lecturaPorCuenta({
      db: base.db, cliente: null, clientId: C, urlDeLaBase: BASE, llave: 'k', token: 't', ahora: AHORA, env: ENV_ON,
      fetchImpl: async (u, init) => (init?.method === 'POST' ? new Response(null, { status: 201 }) : new Response('[]', { status: 200 })),
      // cada corrida cuesta 0,15: tras 3 van 0,45 gastados y a la cuarta cuenta le quedan 0,05 (no los 0,08 del tope por cuenta)
      ejecutar: async (_actor, _input, topeUsd) => { topes.push(topeUsd); return { items: [], costo_usd: 0.15 } },
    })
    expect(r.cuentas).toMatchObject({ leidas: 4, sin_presupuesto: 0 })
    expect(topes).toHaveLength(4)
    topes.slice(0, 3).forEach((t) => expect(t).toBeCloseTo(0.08, 6)) // corte: los 3 primeros topes son el tope por cuenta entero · firma CC-CEREBRO 2026-12-01
    expect(topes[3]).toBeCloseTo(0.05, 6)
  })

  it('🔴 si guardar FALLA, la corrida NO marca alertas (CC6 p7, la misma regla que t1): la marca iría a parar a filas viejas', async () => {
    const base = crearBaseFalsa({ cerebro_fichas: [vigente(1, 'tiktok', 'rivalgye', 'competencia')], cerebro_ingresos: [], cerebro_tendencias: [] })
    const parches: string[] = []
    const traer = async (url: string, init?: RequestInit): Promise<Response> => {
      if (init?.method === 'POST') return new Response('se cayó', { status: 500 }) // el guardado en cerebro_tendencias FALLA
      if (init?.method === 'PATCH') { parches.push(url); return new Response(null, { status: 204 }) }
      if (url.includes('select=id,metricas')) return new Response(JSON.stringify([{ id: 't-viejo', metricas: {} }]), { status: 200 })
      return new Response('[]', { status: 200 })
    }
    const items = [...Array.from({ length: 11 }, (_, i) => itemTikTok(i, 95 + i)), itemTikTok(90, 900)] // ×9: alertaría si se hubiera guardado
    const r = await lecturaPorCuenta({
      db: base.db, cliente: clienteCon([{ name: 'Rival', handles: { tiktok: 'rivalgye' } }]), clientId: C,
      urlDeLaBase: BASE, llave: 'k', token: 't', ahora: AHORA, env: ENV_ON, fetchImpl: traer,
      ejecutar: async () => ({ items, costo_usd: 0.012 }),
    })
    expect(r.estado).toBe('corrida')
    expect(r.guardadas).toBe(0)
    expect(r.alertas).toEqual({ halladas: 0, marcadas: 0 })
    expect(parches).toEqual([]) // ni UNA marca sin guardado
    expect(r.errores.some((x) => x.toLowerCase().includes('tendencias') || x.includes('500'))).toBe(true)
  })

  it('tope del día: con el presupuesto agotado, lo que queda se declara sin raspar', async () => {
    const fichas = [vigente(1, 'tiktok', 'a1', 'mercado'), vigente(2, 'tiktok', 'a2', 'mercado'), vigente(3, 'tiktok', 'a3', 'mercado')]
    // las 3 rinden en tendencias: la sincronización las mantiene (sin bajas) antes de leer
    const rinde = (h: string) => ({ client_id: C, red: 'tiktok', autor: h, origen: 'referencia', vistas: 500, me_gusta: null, observado_en: '2026-11-30T00:00:00Z' })
    const base = crearBaseFalsa({ cerebro_fichas: fichas, cerebro_ingresos: [], cerebro_tendencias: [rinde('a1'), rinde('a2'), rinde('a3')] })
    const traer = async (url: string, init?: RequestInit): Promise<Response> =>
      init?.method === 'POST' ? new Response(null, { status: 201 }) : new Response('[]', { status: 200 })
    const r = await lecturaPorCuenta({
      db: base.db,
      cliente: null, clientId: C, urlDeLaBase: BASE, llave: 'k', token: 't', ahora: AHORA,
      // las 3 fichas siguen siendo la propuesta (vienen de tendencias) para que no haya bajas
      ejecutar: async () => ({ items: [], costo_usd: TOPE_DEL_DIA_USD / 2 }), env: ENV_ON, fetchImpl: traer,
    })
    expect(r.cuentas).toMatchObject({ leidas: 2, sin_presupuesto: 1 })
    expect(r.gasto_usd).toBeCloseTo(TOPE_DEL_DIA_USD, 6)
  })

  it('sin llave de Apify no se lee (se dice); la cuenta de YouTube sin YOUTUBE_API_KEY queda declarada', async () => {
    const rinde = (red: string, h: string) => ({ client_id: C, red, autor: h, origen: 'referencia', vistas: 500, me_gusta: null, observado_en: '2026-11-30T00:00:00Z' })
    const base = crearBaseFalsa({ cerebro_fichas: [vigente(1, 'tiktok', 'a1', 'mercado')], cerebro_ingresos: [], cerebro_tendencias: [rinde('tiktok', 'a1')] })
    const sinToken = await lecturaPorCuenta({ db: base.db, cliente: null, clientId: C, urlDeLaBase: BASE, llave: 'k', token: '', ahora: AHORA, env: ENV_ON, fetchImpl: async () => new Response('[]', { status: 200 }) })
    expect(sinToken.estado).toBe('sin_token')
    expect(sinToken.errores.some((x) => x.includes('Apify'))).toBe(true)

    const base2 = crearBaseFalsa({ cerebro_fichas: [vigente(1, 'youtube', 'canalx', 'mercado')], cerebro_ingresos: [], cerebro_tendencias: [rinde('youtube', 'canalx')] })
    const r = await lecturaPorCuenta({ db: base2.db, cliente: null, clientId: C, urlDeLaBase: BASE, llave: 'k', token: 't', ahora: AHORA, env: ENV_ON, fetchImpl: async () => new Response('[]', { status: 200 }) })
    expect(r.estado).toBe('corrida')
    expect(r.errores.some((x) => x.includes('YOUTUBE_API_KEY'))).toBe(true)
    expect(r.gasto_usd).toBe(0)
  })
})
