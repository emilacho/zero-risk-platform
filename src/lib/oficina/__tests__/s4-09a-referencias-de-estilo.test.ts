/**
 * 22-dic · Sprint 4 · S4-09 (a) (CC1) · las referencias de estilo de la pieza, base de cada lámina y de cada imagen clave.
 * Decisión de Emilio (07:25Z, literal): «2–5 imágenes de referencia de estilo por pieza SOLO para piezas ilustradas/animadas, base de todas las láminas e
 * imágenes clave (del cliente, nuestras o con licencia; nunca de otras cuentas)». US$ 0: puertos falsos.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { CALIDAD_DE_IMAGEN_CLAVE, PASO_IMAGENES_CLAVE, type PlanoDeLaHoja } from '../video/imagen-clave'
import { CATALOGO_DE_ESTILOS, catalogoDeEstilos, leerEstilo, type EstiloDeLaHoja } from '../video/estilos'
import { conReferenciasDeEstilo, LINEA_DE_REFERENCIAS_DE_LA_HOJA, MAX_REFERENCIAS_DE_ESTILO, referenciasDeEstiloEncendidas, referenciasDeLaPieza, textoSinLugarParaElEstilo } from '../video/referencias-de-estilo'
import { MAX_FOTOS_POR_IMAGEN } from '@/lib/imagen-sobre-foto'
import { traducirGuion, type PersonajeDeLaHoja } from '../video/guion'
import { parametrosDelVideo } from '../video/propuestas'
import { convencionDelGuion } from '../mesa/pedidos'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Estado, Plantilla } from '../tipos'
import { FOTOS, crearMemoria } from './memoria'

const SALTO = String.fromCharCode(10)
const [F0, F1, F2, F3, F4, F5, F6] = FOTOS
const foto = (f: { id: string; url: string }) => ({ id: f.id, url: f.url })
const buscar = (id: string) => { const f = FOTOS.find((x) => x.id === id); return f ? foto(f) : null }
const ACUARELA = (refs: string[]): EstiloDeLaHoja => ({ clave: 'acuarela', referencias: refs })

describe('S4-09 (a) · el interruptor, el catálogo y la hoja', () => {
  it('🔴 solo `limites.imagen_clave.referencias_de_estilo: true` exacto', () => {
    expect(referenciasDeEstiloEncendidas({ imagen_clave: { referencias_de_estilo: true } })).toBe(true)
    for (const x of [undefined, null, {}, { imagen_clave: {} }, { imagen_clave: { referencias_de_estilo: 'true' } }, { video: { referencias_de_estilo: true } }, { referencias_de_estilo: true }]) expect(referenciasDeEstiloEncendidas(x), JSON.stringify(x)).toBe(false)
  })
  it('🔴 los estilos ilustrados o animados del estudio son 5; los de foto, no', () => {
    expect(CATALOGO_DE_ESTILOS.filter((e) => e.ilustrado).map((e) => e.clave)).toEqual(['acuarela', 'ilustracion_plana', 'collage', '3d_estilizado', 'stop_motion'])
    expect(CATALOGO_DE_ESTILOS.filter((e) => !e.ilustrado).map((e) => e.clave)).toEqual(['foto_natural', 'foto_producto', 'documental', 'cine'])
  })
  it('🔴 la plantilla manda sobre `ilustrado`: lo enciende, lo apaga, o se hereda del estilo del estudio con esa clave', () => {
    const cat = catalogoDeEstilos({ video: { estilos: [
      { clave: 'cine', nombre: 'Cine animado', receta: 'r', ilustrado: true },
      { clave: 'acuarela', nombre: 'Acuarela', receta: 'r', ilustrado: false },
      { clave: 'collage', nombre: 'Collage', receta: 'r' },
      { clave: 'nuevo', nombre: 'Nuevo', receta: 'r' },
    ] } })
    const il = (k: string) => cat.find((e) => e.clave === k)?.ilustrado === true
    expect([il('cine'), il('acuarela'), il('collage'), il('nuevo'), il('stop_motion')]).toEqual([true, false, true, false, true])
  })
  it('🔴 «## Estilo» lee `Referencias de estilo:` (comas, punto y coma o «y»; sin repetir)', () => {
    expect(leerEstilo(['Estilo: acuarela · Referencias de estilo: foto-a, foto-b y foto-c; foto-a'])).toEqual({ clave: 'acuarela', referencias: ['foto-a', 'foto-b', 'foto-c'] })
    expect(leerEstilo(['Estilo: acuarela', '- **Referencias:** foto-a, foto-b'])).toEqual({ clave: 'acuarela', referencias: ['foto-a', 'foto-b'] })
    expect(leerEstilo(['Estilo: acuarela'])).toEqual({ clave: 'acuarela' })
  })
  it('🔴 la hoja de la mesa ofrece la línea solo con el interruptor (con y sin guía de campaña)', () => {
    const on = parametrosDelVideo({ limites: { imagen_clave: { referencias_de_estilo: true } } } as never)
    const off = parametrosDelVideo({ limites: {} } as never)
    expect(on.referencias_de_estilo).toBe(true)
    expect('referencias_de_estilo' in off).toBe(false)
    for (const propuestas of [1, 2]) {
      expect(convencionDelGuion({ ...on, propuestas }), String(propuestas)).toContain(LINEA_DE_REFERENCIAS_DE_LA_HOJA)
      expect(convencionDelGuion({ ...off, propuestas }), String(propuestas)).not.toContain(LINEA_DE_REFERENCIAS_DE_LA_HOJA)
      expect(convencionDelGuion({ ...on, propuestas, guia: { estilo: 'acuarela' } as never }), `guía ${propuestas}`).toContain(LINEA_DE_REFERENCIAS_DE_LA_HOJA)
    }
  })
  it('🔴 el traductor deja las referencias en el estilo del guion', () => {
    const g = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el pan', '## Estilo', `Estilo: acuarela · Referencias de estilo: ${F1.id}, ${F2.id}`, '## Audio', 'cocina'].join(SALTO))
    expect(g.estilo?.referencias).toEqual([F1.id, F2.id])
  })
})

describe('S4-09 (a) · qué referencias valen (puro)', () => {
  const vale = (estilo: EstiloDeLaHoja | null, encendido = true) => referenciasDeLaPieza({ encendido, estilo, catalogo: CATALOGO_DE_ESTILOS, buscar })
  it('🔴 apagado, sin estilo o sin referencias: ninguna y sin avisos', () => {
    expect(vale(ACUARELA([F1.id, F2.id]), false)).toEqual({ fotos: [], avisos: [] })
    expect(vale(null)).toEqual({ fotos: [], avisos: [] })
    expect(vale({ clave: 'acuarela' })).toEqual({ fotos: [], avisos: [] })
  })
  it('🔴 un estilo ilustrado con 2 a 5 fotos propias: van todas, en el orden de la hoja', () => {
    expect(vale(ACUARELA([F2.id, F1.id]))).toEqual({ fotos: [foto(F2), foto(F1)], avisos: [] })
    expect(vale(ACUARELA([F1.id, F2.id, F3.id, F4.id, F5.id])).fotos).toHaveLength(5)
  })
  it('🔴 un estilo de foto: no se usan, con aviso', () => {
    const r = vale({ clave: 'foto_natural', referencias: [F1.id, F2.id] })
    expect(r.fotos).toEqual([])
    expect(r.avisos).toEqual([expect.stringContaining('«foto_natural» no es ilustrado ni animado')])
  })
  it('🔴 una que no es foto propia no entra (aviso); si quedan menos de 2, no se usa ninguna', () => {
    const r = vale(ACUARELA([F1.id, 'de-otra-cuenta', F2.id]))
    expect(r.fotos).toEqual([foto(F1), foto(F2)])
    expect(r.avisos).toEqual(['referencias de estilo que no son fotos propias del cliente y no se usan: de-otra-cuenta'])
    const r1 = vale(ACUARELA([F1.id, 'de-otra-cuenta']))
    expect(r1.fotos).toEqual([])
    expect(r1.avisos).toEqual(['referencias de estilo que no son fotos propias del cliente y no se usan: de-otra-cuenta', 'la hoja tiene 1 referencia de estilo válida y hacen falta de 2 a 5: las láminas e imágenes clave salen sin ellas'])
  })
  it('🔴 la misma foto dos veces cuenta una', () => {
    const r = vale(ACUARELA([F1.id, F1.id]))
    expect(r.fotos).toEqual([])
    expect(r.avisos[0]).toContain('1 referencia de estilo válida')
  })
  it('🔴 más de 5: van las 5 primeras y se dice cuáles quedan fuera', () => {
    const r = vale(ACUARELA([F0.id, F1.id, F2.id, F3.id, F4.id, F5.id, F6.id]))
    expect(r.fotos.map((f) => f.id)).toEqual([F0.id, F1.id, F2.id, F3.id, F4.id])
    expect(MAX_REFERENCIAS_DE_ESTILO).toBe(5)
    expect(r.avisos).toEqual([`la hoja trae 7 referencias de estilo y el máximo es 5: van las 5 primeras (quedan fuera ${F5.id}, ${F6.id})`])
  })
  it('🔴 el pedido: las referencias DETRÁS de las suyas y el prompt dice cuáles son; sin foto propia, la primera referencia abre el pedido', () => {
    const a = conReferenciasDeEstilo('P', foto(F0), [foto(F1)], [foto(F2), foto(F3)])
    expect([a.foto?.id, a.otras?.map((f) => f.id)]).toEqual([F0.id, [F1.id, F2.id, F3.id]])
    expect(a.prompt).toBe('P Images 3 to 4 are only STYLE references of this piece (look, rendering, palette, texture): match that style, but do not copy their content, people, objects or composition.')
    const b = conReferenciasDeEstilo('P', null, [foto(F1)], [foto(F2), foto(F3)])
    expect([b.foto?.id, b.otras?.map((f) => f.id)]).toEqual([F2.id, [F3.id]])
    expect(b.prompt).toContain('Images 1 to 2 are only STYLE references')
    expect(conReferenciasDeEstilo('P', foto(F0), undefined, [foto(F2)]).prompt).toContain('Image 2 is only')
    expect(conReferenciasDeEstilo('P', foto(F0), [foto(F1)], [])).toEqual({ prompt: 'P', foto: foto(F0), otras: [foto(F1)] })
  })
})

// ───────────────────────── por el paso imagenes_clave real (puertos falsos)
describe('S4-09 (a) · el paso de imágenes clave', () => {
  const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const ANA: PersonajeDeLaHoja = { id: 'ana', nombre: 'Ana', descripcion: 'panadera de pelo corto', fotos_ids: [] }
  const PLANOS: PlanoDeLaHoja[] = [
    { n: 1, desde: 0, hasta: 3, se_ve: 'Ana abre la panadería', personajes: ['ana'] },
    { n: 2, desde: 3, hasta: 6, se_ve: 'el pan', producto: true, foto_id: F0.id },
    { n: 3, desde: 6, hasta: 9, se_ve: 'Ana sirve el pan', personajes: ['ana'] },
  ]
  const PL = (ic: Record<string, unknown>): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, ...ic } } as never })
  const encargo = (estilo?: EstiloDeLaHoja) => ({
    id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 3, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: PLANOS, personajes: [ANA], ...(estilo ? { estilo } : {}) } },
      },
    } as unknown as Estado,
  })
  const fichasDe = (s: Awaited<ReturnType<typeof ejecutarCodigoV>>) => (s.res.fichas ?? []).map((f) => (f as { descripcion?: string; texto?: string }).descripcion ?? JSON.stringify(f))

  it('🔴 encendido con un estilo ilustrado: cada imagen clave lleva las referencias DETRÁS de sus fotos y el prompt lo dice', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo(ACUARELA([F1.id, F2.id])) as never, PL({ referencias_de_estilo: true }), paso)
    expect(M.llamadas.imagen).toBe(3)
    // plano 1 sin foto propia: abre la primera referencia · plano 2 con su foto: la suya primero
    expect(M.llamadas.imagenFotos).toEqual([F1.id, F0.id, F1.id])
    expect(M.llamadas.imagenOtras).toEqual([[F2.id], [F1.id, F2.id], [F2.id]])
    for (const c of M.llamadas.imagenCalidades) expect(c.prompt).toContain('only STYLE references of this piece')
    // lo que se anota de la foto real sigue siendo solo la del plano: el plano 1 NO «usó la foto real» por llevar una referencia de estilo
    const a = s.res.artefacto as { planos: Array<{ n: number; foto_referencia_id: string | null; referencia_usada: boolean; prompt: string }> }
    expect(a.planos.map((p) => [p.n, p.foto_referencia_id, p.referencia_usada])).toEqual([[1, null, false], [2, F0.id, true], [3, null, false]])
    expect(a.planos[0].prompt).not.toContain('STYLE references')
  })
  it('🔴 apagado: las imágenes clave como hoy, aunque la hoja traiga referencias', async () => {
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, encargo(ACUARELA([F1.id, F2.id])) as never, PL({}), paso)
    expect(M.llamadas.imagenFotos).toEqual([null, F0.id, null])
    expect(M.llamadas.imagenOtras).toEqual([[], [], []])
    expect(M.llamadas.imagenCalidades.some((c) => c.prompt.includes('STYLE references'))).toBe(false)
  })
  it('🔴 encendido con un estilo de foto: no se usan y queda el chequeo', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo({ clave: 'foto_natural', referencias: [F1.id, F2.id] }) as never, PL({ referencias_de_estilo: true }), paso)
    expect(M.llamadas.imagenFotos).toEqual([null, F0.id, null])
    expect(JSON.stringify(s.res.fichas)).toContain('«foto_natural» no es ilustrado ni animado')
  })
  it('🔴 con el kit encendido, la LÁMINA también lleva las referencias de estilo', async () => {
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, encargo(ACUARELA([F1.id, F2.id])) as never, PL({ referencias_de_estilo: true, kit: { encendido: true } }), paso)
    expect(M.llamadas.imagen).toBe(4)
    expect(M.llamadas.imagenCalidades[0].prompt).toContain('Character reference sheet of «Ana»')
    expect(M.llamadas.imagenCalidades[0].prompt).toContain('Images 1 to 2 are only STYLE references')
    expect([M.llamadas.imagenFotos[0], M.llamadas.imagenOtras[0]]).toEqual([F1.id, [F2.id]])
    // el plano 1 lleva la lámina de Ana y, detrás, las referencias
    expect([M.llamadas.imagenFotos[1], M.llamadas.imagenOtras[1]]).toEqual(['kit-ana', [F1.id, F2.id]])
  })
  it('🔴 los avisos de la hoja (una que no es propia) llegan como chequeo del paso', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo(ACUARELA([F1.id, F2.id, 'de-otra-cuenta'])) as never, PL({ referencias_de_estilo: true }), paso)
    expect(JSON.stringify(s.res.fichas)).toContain('referencias de estilo que no son fotos propias del cliente y no se usan: de-otra-cuenta')
    expect(fichasDe(s).length).toBeGreaterThan(0)
  })
  it('🔴 la mesa puede nombrar la referencia por el nombre corto de la foto (como cualquier foto de la hoja)', async () => {
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, encargo(ACUARELA([F1.id.slice(0, 4), F2.id.slice(0, 4)])) as never, PL({ referencias_de_estilo: true }), paso)
    expect(M.llamadas.imagenOtras[1]).toEqual([F1.id, F2.id])
  })
  it('🔴 en BORRADOR cada propuesta lleva SUS referencias, y el cuadro de cierre de un plano largo también', async () => {
    const LARGO: PlanoDeLaHoja[] = [{ n: 1, desde: 0, hasta: 3, se_ve: 'la panadería' }, { n: 2, desde: 3, hasta: 8, se_ve: 'el pan', producto: true, foto_id: F0.id, estado_final: 'el pan partido en la mesa' }]
    const e = encargo()
    ;(e.estado_del_motor.artefactos as Record<string, unknown>).propuestas_video = { version: 1, version_consumida: 1, datos: { ronda: 1, propuestas: [
      { id: 'P1', guion: { planos: LARGO, personajes: [], estilo: ACUARELA([F1.id, F2.id]) } },
      { id: 'P2', guion: { planos: LARGO, personajes: [], estilo: ACUARELA([F3.id, F4.id]) } },
    ] } }
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, e as never, PL({ referencias_de_estilo: true }), paso)
    // arranques P1 (2) y P2 (2), después los cierres del plano 2 de cada una
    expect(M.llamadas.imagen).toBe(6)
    expect(M.llamadas.imagenOtras).toEqual([[F2.id], [F1.id, F2.id], [F4.id], [F3.id, F4.id], [F1.id, F2.id], [F3.id, F4.id]])
    expect(M.llamadas.imagenFotos).toEqual([F1.id, F0.id, F3.id, F0.id, F0.id, F0.id])
  })
})

// ───────────────────────── 22-dic 16:27Z · lo que midió CC7 (c14, c15, c22, c23, c25, c26, c28)
describe('S4-09 (a) · lo que CC7 vio sin prueba', () => {
  const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const LARGO_SIN_FOTO: PlanoDeLaHoja[] = [{ n: 1, desde: 0, hasta: 3, se_ve: 'la panadería' }, { n: 2, desde: 3, hasta: 8, se_ve: 'la masa sube', estado_final: 'la masa ya crecida' }]
  const PL = (ic: Record<string, unknown>, video?: Record<string, unknown>): Plantilla => ({
    ...VIDEO_MESA,
    limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, ...ic }, ...(video ? { video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), ...video } } : {}) } as never,
  })
  const conPropuestas = (props: Array<{ id: string; planos: PlanoDeLaHoja[]; estilo: EstiloDeLaHoja }>) => ({
    id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 3, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: props[0].planos, personajes: [] } },
        propuestas_video: { version: 1, version_consumida: 1, datos: { ronda: 1, propuestas: props.map((p) => ({ id: p.id, guion: { planos: p.planos, personajes: [], estilo: p.estilo } })) } },
      },
    } as unknown as Estado,
  })
  const fichasDeEstilo = (s: Awaited<ReturnType<typeof ejecutarCodigoV>>) => ((s.res.fichas ?? []) as Array<{ id: string; que: string; contra_que: string }>).filter((f) => f.contra_que === 'referencias de estilo de la hoja (S4-09)')

  it('🔴 c14 · con dos líneas de referencias vale la primera (como la clave, el recurso y los planos)', () => {
    expect(leerEstilo(['Estilo: acuarela', 'Referencias de estilo: foto-a, foto-b', 'Referencias de estilo: foto-c, foto-d'])).toEqual({ clave: 'acuarela', referencias: ['foto-a', 'foto-b'] })
  })
  it('🔴 c15 · una coma de más no deja un id vacío', () => {
    expect(leerEstilo(['Estilo: acuarela · Referencias de estilo: foto-a, foto-b,'])).toEqual({ clave: 'acuarela', referencias: ['foto-a', 'foto-b'] })
    expect(leerEstilo(['Estilo: acuarela', 'Referencias de estilo: , foto-a;; foto-b'])).toEqual({ clave: 'acuarela', referencias: ['foto-a', 'foto-b'] })
  })
  it('🔴 c22 + c23 · el cuadro de cierre de un plano largo SIN foto propia: abre con la 1.ª referencia, lleva las demás detrás y su prompt lo dice', async () => {
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, conPropuestas([{ id: 'P1', planos: LARGO_SIN_FOTO, estilo: ACUARELA([F1.id, F2.id, F3.id]) }]) as never, PL({ referencias_de_estilo: true }), paso)
    // arranques de los planos 1 y 2, y el cierre del plano 2
    expect(M.llamadas.imagen).toBe(3)
    expect(M.llamadas.imagenFotos).toEqual([F1.id, F1.id, F1.id])
    expect(M.llamadas.imagenOtras).toEqual([[F2.id, F3.id], [F2.id, F3.id], [F2.id, F3.id]])
    const cierre = M.llamadas.imagenCalidades[2].prompt
    expect(cierre).toContain('la masa ya crecida')
    expect(cierre).toContain('Images 1 to 3 are only STYLE references of this piece')
  })
  it('🔴 c28 · el paso usa el catálogo de la PLANTILLA: si apaga `ilustrado` de un estilo, sus referencias no se usan', async () => {
    const apaga = { estilos: [{ clave: 'acuarela', nombre: 'Acuarela', receta: 'r', ilustrado: false }] }
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, conPropuestas([{ id: 'P1', planos: LARGO_SIN_FOTO, estilo: ACUARELA([F1.id, F2.id]) }]) as never, PL({ referencias_de_estilo: true }, apaga), paso)
    expect(M.llamadas.imagenFotos).toEqual([null, null, null])
    expect(M.llamadas.imagenCalidades.some((c) => c.prompt.includes('STYLE references'))).toBe(false)
    expect(fichasDeEstilo(s).map((f) => f.que)).toEqual([expect.stringContaining('«acuarela» no es ilustrado ni animado')])
    // y al revés: un estilo de foto que la plantilla marca ilustrado sí las usa
    const M2 = crearMemoria({})
    await ejecutarCodigoV(M2.P, conPropuestas([{ id: 'P1', planos: LARGO_SIN_FOTO, estilo: { clave: 'cine', referencias: [F1.id, F2.id] } }]) as never, PL({ referencias_de_estilo: true }, { estilos: [{ clave: 'cine', nombre: 'Cine animado', receta: 'r', ilustrado: true }] }), paso)
    expect(M2.llamadas.imagenFotos[0]).toBe(F1.id)
  })
  it('🔴 c25 + c26 · en borrador cada aviso dice de qué propuesta es, y dos avisos de la misma hoja tienen id distinto (resolver uno no resuelve el otro)', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, conPropuestas([
      { id: 'P1', planos: LARGO_SIN_FOTO, estilo: ACUARELA([F1.id, 'de-otra-cuenta']) },
      { id: 'P2', planos: LARGO_SIN_FOTO, estilo: ACUARELA([F3.id, F4.id]) },
    ]) as never, PL({ referencias_de_estilo: true }), paso)
    const f = fichasDeEstilo(s)
    expect(f.map((x) => x.que)).toEqual([
      'referencias de estilo de la propuesta P1 que no son fotos propias del cliente y no se usan: de-otra-cuenta',
      'la hoja de la propuesta P1 tiene 1 referencia de estilo válida y hacen falta de 2 a 5: las láminas e imágenes clave salen sin ellas',
    ])
    expect(new Set(f.map((x) => x.id)).size).toBe(2)
    expect(f.every((x) => x.id.includes('-P1-'))).toBe(true)
  })
})

// ───────────────────────── 30-dic · el máximo de fotos del generador (duda de CC1 al unir con M10 b: la guía de la serie suma una foto más al plano)
describe('S4-09 (a) · las referencias nunca pasan el máximo de fotos del generador', () => {
  const otra = (n: number) => ({ id: `estilo-extra-${n}`, url: `https://fotos.test/estilo-extra-${n}.jpg` })
  it('🔴 con el plano casi lleno entran las que caben y las demás vuelven en `fuera`; con el plano lleno no entra ninguna y el prompt no las nombra', () => {
    const plano = FOTOS.slice(0, 14).map(foto)
    const a = conReferenciasDeEstilo('P', plano[0], plano.slice(1), [otra(1), otra(2), otra(3)])
    expect(1 + (a.otras?.length ?? 0)).toBe(MAX_FOTOS_POR_IMAGEN)
    expect(a.otras?.slice(-2).map((f) => f.id)).toEqual(['estilo-extra-1', 'estilo-extra-2'])
    expect(a.prompt).toContain('Images 15 to 16 are only STYLE references')
    expect(a.fuera?.map((f) => f.id)).toEqual(['estilo-extra-3'])
    const lleno = FOTOS.slice(0, 16).map(foto)
    const b = conReferenciasDeEstilo('P', lleno[0], lleno.slice(1), [otra(1), otra(2)])
    expect([b.prompt, b.foto?.id, b.otras?.length]).toEqual(['P', lleno[0].id, 15])
    expect(b.fuera?.map((f) => f.id)).toEqual(['estilo-extra-1', 'estilo-extra-2'])
    // con lugar de sobra no hay `fuera`
    expect(conReferenciasDeEstilo('P', plano[0], [], [otra(1), otra(2)]).fuera).toBeUndefined()
  })
  it('🔴 en el paso: la imagen clave de un plano casi lleno lleva solo las que caben y queda la ficha que nombra las que no', async () => {
    const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
    const extras = [otra(1), otra(2)]
    const LLENO: PlanoDeLaHoja[] = [{ n: 1, desde: 0, hasta: 3, se_ve: 'la mesa de la panadería', producto: false, foto_id: F0.id, fotos_extra: FOTOS.slice(1, 15).map((f) => f.id) }]
    const e = { id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false, estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 3, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: [...FOTOS, ...extras] } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: LLENO, personajes: [], estilo: ACUARELA(extras.map((f) => f.id)) } },
      },
    } as unknown as Estado }
    const M = crearMemoria({})
    const PL: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, referencias_de_estilo: true } } as never }
    const s = await ejecutarCodigoV(M.P, e as never, PL, paso)
    expect(M.llamadas.imagenFotos[0]).toBe(F0.id)
    expect(M.llamadas.imagenOtras[0]).toEqual([...FOTOS.slice(1, 15).map((f) => f.id), 'estilo-extra-1'])
    expect(String(M.llamadas.imagenCalidades[0].prompt)).toContain('Image 16 is only STYLE references')
    const f = ((s.res.fichas ?? []) as Array<{ id: string; que: string }>).find((x) => x.id.endsWith('estilo-sin-lugar-1'))
    expect(f?.que).toBe(textoSinLugarParaElEstilo('la imagen clave del plano 1', [extras[1]]))
    expect(f?.que).toContain('«estilo-extra-2»')
  })
  // 30-dic · pedido de CC5 (o06): el cuadro de cierre de un plano largo y lleno también deja su ficha
  it('🔴 o06 · el cuadro de cierre de un plano largo y casi lleno lleva solo las que caben y deja su ficha `estilo-sin-lugar-cierre-…`', async () => {
    const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
    const extras = [otra(1), otra(2)]
    const LARGO: PlanoDeLaHoja[] = [{ n: 1, desde: 0, hasta: 8, se_ve: 'la mesa de la panadería', producto: false, foto_id: F0.id, fotos_extra: FOTOS.slice(1, 15).map((f) => f.id), estado_final: 'la mesa ya servida' }]
    const e = { id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false, estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 3, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: [...FOTOS, ...extras] } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: LARGO, personajes: [], estilo: ACUARELA(extras.map((f) => f.id)) } },
        // el cierre de un plano largo es del BORRADOR: va con las propuestas
        propuestas_video: { version: 1, version_consumida: 1, datos: { ronda: 1, propuestas: [{ id: 'P1', guion: { planos: LARGO, personajes: [], estilo: ACUARELA(extras.map((f) => f.id)) } }] } },
      },
    } as unknown as Estado }
    const M = crearMemoria({})
    const PL: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, referencias_de_estilo: true } } as never }
    const s = await ejecutarCodigoV(M.P, e as never, PL, paso)
    // el arranque y el cierre, los dos con el plano lleno
    expect(M.llamadas.imagen).toBe(2)
    expect(M.llamadas.imagenOtras[1]).toEqual([...FOTOS.slice(1, 15).map((f) => f.id), 'estilo-extra-1'])
    const fichas = (s.res.fichas ?? []) as Array<{ id: string; que: string }>
    const f = fichas.find((x) => x.id.endsWith('estilo-sin-lugar-cierre-1'))
    expect(f, JSON.stringify(fichas.map((x) => x.id))).toBeDefined()
    expect(f!.que.startsWith('el cuadro de cierre del plano 1')).toBe(true)
    expect(f!.que).toContain('va sin la referencia de estilo «estilo-extra-2»')
    // y el arranque deja la suya, distinta
    expect(fichas.some((x) => x.id.endsWith('estilo-sin-lugar-1'))).toBe(true)
  })
  // 30-dic · CC5 (o02): la lámina pide con UNA foto a lo más y las referencias son 5 a lo más, así que hoy nunca le falta lugar (su ficha es defensiva).
  //   Si alguien sube el máximo de referencias hasta no caber junto a la foto de la lámina, esta cae y pide la prueba de la ficha de la lámina.
  it('🔴 o02 · la lámina (1 foto + hasta MAX_REFERENCIAS_DE_ESTILO) siempre cabe en el máximo del generador', () => {
    expect(1 + MAX_REFERENCIAS_DE_ESTILO).toBeLessThanOrEqual(MAX_FOTOS_POR_IMAGEN)
    const refs = Array.from({ length: MAX_REFERENCIAS_DE_ESTILO }, (_, i) => otra(i + 1))
    expect(conReferenciasDeEstilo('P', foto(F0), undefined, refs).fuera).toBeUndefined()
  })
})
