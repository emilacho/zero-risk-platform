/**
 * 21-dic · SPRINT IMPLEMENTAR · M2 · el kit en 4 piezas (CC2).
 * Emilio 21:22Z (literal): «volver a las 4 piezas del video (cara en gris, cuerpo vestido, hoja de 6 ángulos, placa del lugar); placa del lugar siempre que
 * un lugar se repite (real o creado)».
 * Reel 21 (literal): «primero se fija la cara sobre un fondo gris medio liso, con una camiseta negra base para que nada distraiga. Luego se viste, luego se
 * hace la hoja de 6 ángulos y al final la placa del lugar. Son 4 piezas de referencia que se reusan en cada plano».
 * Todo detrás de `limites.imagen_clave.kit.cuatro_piezas`, APAGADO: con él apagado, la pieza sale idéntica a la de hoy.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { CALIDAD_DE_IMAGEN_CLAVE, fotosDelPlano, PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, type PlanoDeLaHoja } from '../video/imagen-clave'
import {
  armarKitEnPiezas, configDelKit, elementosConKit, kitsDeLaHoja, promptDeLaCara, promptDelCuerpo, promptDeLosAngulos, promptDelKit,
  TAMANO_DE_LA_CARA, TAMANO_DEL_CUERPO, TAMANO_DEL_KIT, type KitDelElemento, type PedirImagenDelKit,
} from '../video/kit'
import { fichasDeLaPieza, referenciasDelPlano } from '../video/ficha'
import type { PersonajeDeLaHoja } from '../video/guion'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Estado, Plantilla } from '../tipos'
import { FOTOS, crearMemoria } from './memoria'

const FOTO = FOTOS[0]
const ANA: PersonajeDeLaHoja = { id: 'ana', nombre: 'Ana', descripcion: 'mujer de 40 años, pelo negro corto, delantal verde oliva con bolsillo', fotos_ids: [] }
const MUELLE: PersonajeDeLaHoja = { id: 'muelle', nombre: 'El muelle', descripcion: 'muelle de madera gastada al atardecer', fotos_ids: [FOTO.id], tipo: 'lugar' }
const conKit = (kit: Record<string, unknown>): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, kit } } as never })

/** un pedido falso: anota cada llamada y responde según `falla` / `sinFoto` por número de llamada */
function pedidoFalso(o: { falla?: number; sinFoto?: number; sinOtras?: number } = {}) {
  const llamadas: Array<{ prompt: string; foto: string | null; otras: string[]; size: string }> = []
  const pedir: PedirImagenDelKit = async (prompt, foto, otras, size) => {
    llamadas.push({ prompt, foto: foto?.id ?? null, otras: (otras ?? []).map((x) => x.id), size })
    const n = llamadas.length
    if (o.falla === n) return { ok: false, error: 'proveedor caído' }
    return { ok: true, url: `https://img.test/p${n}.png`, costo_usd: 0.01, generation_id: `g${n}`, ...(foto ? { referencia: { usada: o.sinFoto !== n, ...(o.sinFoto === n ? { motivo: 'la ruta no la usó' } : {}), ...(otras?.length && o.sinOtras !== n ? { otras_usadas: otras.map((x) => x.url) } : {}) } } : {}) }
  }
  return { pedir, llamadas }
}

describe('M2 en 4 piezas · el interruptor', () => {
  it('🔴 apagado salvo `cuatro_piezas: true` (un texto o la plantilla de hoy no lo encienden)', () => {
    expect(configDelKit(VIDEO_MESA.limites as never).cuatro_piezas).toBe(false)
    expect(configDelKit({ imagen_clave: { kit: { encendido: true } } }).cuatro_piezas).toBe(false)
    expect(configDelKit({ imagen_clave: { kit: { encendido: true, cuatro_piezas: 'si' } } }).cuatro_piezas).toBe(false)
    expect(configDelKit({ imagen_clave: { kit: { encendido: true, cuatro_piezas: true } } }).cuatro_piezas).toBe(true)
  })
  it('🔴 «placa del lugar real o creado»: un lugar con foto real que se repite lleva placa SOLO con las piezas encendidas; un personaje real con foto, nunca', () => {
    const planos = [{ n: 1, personajes: ['muelle', 'luis'] }, { n: 2, personajes: ['muelle', 'luis'] }]
    const luis: PersonajeDeLaHoja = { id: 'luis', nombre: 'Luis', fotos_ids: [FOTO.id] }
    const tieneFotoReal = (id: string) => id === FOTO.id
    expect(elementosConKit({ personajes: [MUELLE, luis], planos, tieneFotoReal })).toEqual([])
    expect(elementosConKit({ personajes: [MUELLE, luis], planos, tieneFotoReal, lugares_reales: true }).map((c) => c.id)).toEqual(['muelle'])
    expect(elementosConKit({ personajes: [MUELLE], planos: [{ n: 1, personajes: ['muelle'] }], tieneFotoReal, lugares_reales: true })).toEqual([])
  })
})

describe('M2 en 4 piezas · los pedidos, como el reel 21', () => {
  it('🔴 la cara: gris medio liso, camiseta negra base (no es su ropa), sin texto; con base de estilo lo dice', () => {
    const p = promptDeLaCara(ANA, { con_base_de_estilo: false })
    expect(p).toContain('Face reference of «Ana»')
    expect(p).toContain('plain black crew-neck t-shirt as a neutral base (this is NOT the outfit of the piece)')
    expect(p).toContain('medium grey background')
    expect(p).toContain(ANA.descripcion!)
    expect(p).toContain('No text')
    expect(p).not.toContain('STYLE base')
    expect(promptDeLaCara({ ...ANA, creacion_nueva: true }, { con_base_de_estilo: true })).toContain('Image 1 is only a STYLE base')
  })
  it('🔴 el cuerpo se viste SOBRE la cara (imagen 1) y la hoja junta cara (1) y cuerpo (2) en 6 ángulos', () => {
    expect(promptDelCuerpo(ANA)).toMatch(/^Image 1 is the fixed face of «Ana»/)
    expect(promptDelCuerpo(ANA)).toContain('now dressed in the outfit of this piece')
    const h = promptDeLosAngulos(ANA)
    expect(h).toMatch(/^Image 1 is the fixed face of «Ana» and image 2 is «Ana» dressed/)
    expect(h).toContain('six full-body views')
    expect(h).toContain('front, front three-quarter left, left profile, back, right profile, front three-quarter right')
  })
})

describe('M2 en 4 piezas · el armado encadenado', () => {
  const sinTope = () => true
  it('🔴 personaje: cara → cuerpo (con la cara) → hoja (con cara y cuerpo); tamaños propios; suma el costo; la hoja es la lámina', async () => {
    const f = pedidoFalso()
    const a = await armarKitEnPiezas(ANA, { pedir: f.pedir, cabe: sinTope, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(f.llamadas.map((x) => [x.foto, x.otras, x.size])).toEqual([
      [null, [], TAMANO_DE_LA_CARA],
      ['kit-ana-cara', [], TAMANO_DEL_CUERPO],
      ['kit-ana-cara', ['kit-ana-cuerpo'], TAMANO_DEL_KIT],
    ])
    expect(a).toEqual({ ok: true, url: 'https://img.test/p3.png', costo_usd: 0.03, generation_id: 'g3', piezas: { cara: 'https://img.test/p1.png', cuerpo: 'https://img.test/p2.png' } })
  })
  it('🔴 «creación nueva» con foto: la foto entra SOLO como base de estilo de la cara', async () => {
    const f = pedidoFalso()
    await armarKitEnPiezas({ ...ANA, creacion_nueva: true }, { pedir: f.pedir, cabe: sinTope, estilo: FOTO, fotoReal: FOTO, size: TAMANO_DEL_KIT })
    expect(f.llamadas[0].foto).toBe(FOTO.id)
    expect(f.llamadas[0].prompt).toContain('only a STYLE base')
    expect(f.llamadas[1].foto).toBe('kit-ana-cara')
  })
  it('🔴 sin lugar en el tope a mitad: se corta en esa pieza, sin kit a medias, y lo gastado queda contado', async () => {
    const f = pedidoFalso()
    let n = 0
    const a = await armarKitEnPiezas(ANA, { pedir: f.pedir, cabe: () => ++n <= 1, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(a).toEqual({ ok: false, pieza: 'cuerpo', motivo: 'tope', costo_usd: 0.01 })
    expect(f.llamadas.length).toBe(1)
  })
  it('🔴 CC6 #1390 n18 · si el generador FALLA en la cara (no el tope): se corta en la cara, sin piezas, con el error y US$ 0', async () => {
    const f = pedidoFalso({ falla: 1 })
    const r = await armarKitEnPiezas({ ...ANA, id: 'ana' }, { pedir: f.pedir, cabe: () => true, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(r).toEqual({ ok: false, pieza: 'cara', motivo: 'falla', error: 'proveedor caído', costo_usd: 0 })
    expect(f.llamadas).toHaveLength(1)
  })
  it('🔴 CC6 #1390 (B) · el cuerpo sin la cara usada: se corta en el cuerpo (otra persona), sin pedir la hoja, gasto contado', async () => {
    const f = pedidoFalso({ sinFoto: 2 })
    const r = await armarKitEnPiezas({ ...ANA, id: 'ana' }, { pedir: f.pedir, cabe: () => true, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(r).toEqual({ ok: false, pieza: 'cuerpo', motivo: 'sin_referencia', error: 'la ruta no la usó', costo_usd: 0.02 })
    expect(f.llamadas).toHaveLength(2)
  })
  it('🔴 CC6 #1390 (B) · la hoja sin la cara, o sin el cuerpo: se corta en la hoja; en seco (simulado) solo se exige la cara', async () => {
    const ana = { ...ANA, id: 'ana' }
    const sinCara = await armarKitEnPiezas(ana, { pedir: pedidoFalso({ sinFoto: 3 }).pedir, cabe: () => true, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(sinCara).toMatchObject({ ok: false, pieza: 'angulos', motivo: 'sin_referencia', costo_usd: 0.03 })
    const sinCuerpo = await armarKitEnPiezas(ana, { pedir: pedidoFalso({ sinOtras: 3 }).pedir, cabe: () => true, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(sinCuerpo).toEqual({ ok: false, pieza: 'angulos', motivo: 'sin_referencia', error: 'el generador no usó el cuerpo vestido', costo_usd: 0.03 })
    const seco = await armarKitEnPiezas(ana, { pedir: pedidoFalso({ sinOtras: 3 }).pedir, cabe: () => true, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT, simulado: true })
    expect(seco.ok).toBe(true)
  })
  it('🔴 si el generador falla en la hoja: se corta ahí, con el error y lo gastado', async () => {
    const f = pedidoFalso({ falla: 3 })
    const a = await armarKitEnPiezas(ANA, { pedir: f.pedir, cabe: sinTope, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
    expect(a).toEqual({ ok: false, pieza: 'angulos', motivo: 'falla', error: 'proveedor caído', costo_usd: 0.02 })
  })
  it('🔴 lugar REAL: la placa sale de SU foto (es este lugar, otros ángulos); si el generador no la usó, la placa no vale', async () => {
    const f = pedidoFalso()
    const a = await armarKitEnPiezas(MUELLE, { pedir: f.pedir, cabe: sinTope, estilo: null, fotoReal: FOTO, size: TAMANO_DEL_KIT })
    expect(f.llamadas).toHaveLength(1)
    expect(f.llamadas[0].foto).toBe(FOTO.id)
    expect(f.llamadas[0].prompt).toContain('Image 1 is a real photo of «El muelle»')
    expect(f.llamadas[0].prompt).toContain('Do not change the place')
    expect(a).toMatchObject({ ok: true, url: 'https://img.test/p1.png' })
    expect((a as { piezas?: unknown }).piezas).toBeUndefined()
    const g = pedidoFalso({ sinFoto: 1 })
    expect(await armarKitEnPiezas(MUELLE, { pedir: g.pedir, cabe: sinTope, estilo: null, fotoReal: FOTO, size: TAMANO_DEL_KIT })).toEqual({ ok: false, pieza: 'placa', motivo: 'sin_foto_real', error: 'la ruta no la usó', costo_usd: 0.01 })
  })
  it('🔴 lugar creado y producto: su lámina de siempre, una sola imagen', async () => {
    for (const c of [{ ...MUELLE, fotos_ids: [] }, { ...ANA, id: 'lata', nombre: 'La lata', tipo: 'producto' as const }]) {
      const f = pedidoFalso()
      await armarKitEnPiezas(c, { pedir: f.pedir, cabe: sinTope, estilo: null, fotoReal: null, size: TAMANO_DEL_KIT })
      expect(f.llamadas.map((x) => x.prompt)).toEqual([promptDelKit(c, { con_base_de_estilo: false })])
    }
  })
})

describe('M2 en 4 piezas · la cara viaja junto a la hoja (las piezas «se reusan en cada plano»)', () => {
  const planos: PlanoDeLaHoja[] = [
    { n: 1, desde: 0, hasta: 3, se_ve: 'Ana abre la tienda', personajes: ['ana'] },
    { n: 2, desde: 3, hasta: 6, se_ve: 'Ana sirve el plato', personajes: ['ana'] },
  ]
  const kitHoy: KitDelElemento = { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/hoja.png', propuesta: 'P1', costo_usd: 0.01, generation_id: 'g' }
  const kitPiezas: KitDelElemento = { ...kitHoy, piezas: { cara: 'https://img.test/cara.png', cuerpo: 'https://img.test/cuerpo.png' } }
  it('🔴 sin piezas, el mismo dato que hoy (la huella del clip no cambia); con piezas, también la cara', () => {
    expect(kitsDeLaHoja([kitHoy], 'P1')).toEqual({ kits: [{ id: 'ana', url: 'https://img.test/hoja.png' }] })
    expect(kitsDeLaHoja([kitPiezas], 'P1')).toEqual({ kits: [{ id: 'ana', url: 'https://img.test/hoja.png', cara: 'https://img.test/cara.png' }] })
  })
  it('🔴 imagen clave: la cara fijada y después la hoja, cada una dicha por su nombre', () => {
    const r = fotosDelPlano(planos[0], null, [ANA], [], [], [{ id: 'ana', url: 'https://img.test/hoja.png', cara: 'https://img.test/cara.png' }])
    expect([r.base?.id, ...r.otras.map((x) => x.id)]).toEqual(['kit-ana-cara', 'kit-ana'])
    expect(r.texto).toContain('Image 1 is the fixed face of the character «Ana»')
    expect(r.texto).toContain('Image 2 is the reference sheet of the character «Ana»')
    const hoy = fotosDelPlano(planos[0], null, [ANA], [], [], [{ id: 'ana', url: 'https://img.test/hoja.png' }])
    expect([hoy.base?.id, ...hoy.otras.map((x) => x.id)]).toEqual(['kit-ana'])
  })
  it('🔴 clip: la hoja y después la cara (si el cupo corta, queda la hoja), y el texto nombra las dos', () => {
    const [f] = fichasDeLaPieza({ personajes: [ANA], planos, buscarFoto: () => null, kits: [{ id: 'ana', url: 'https://img.test/hoja.png', cara: 'https://img.test/cara.png' }] })
    expect(f.imagenes).toEqual(['https://img.test/hoja.png', 'https://img.test/cara.png'])
    const r = referenciasDelPlano(planos[1], [f], null)
    expect(r.urls).toEqual(['https://img.test/hoja.png', 'https://img.test/cara.png'])
    expect(r.texto).toContain('Image 1 is the reference sheet of the character «Ana»')
    expect(r.texto).toContain('Image 2 is the fixed face of «Ana»')
  })
  it('🔴 CC7 #1390 (2) · imagen clave con UN solo lugar libre: entra la hoja, nunca la cara sola; con dos, las dos', () => {
    const KIT = [{ id: 'ana', url: 'https://img.test/hoja.png', cara: 'https://img.test/cara.png' }]
    const llenas = Array.from({ length: 16 }, (_, i) => ({ id: `f${i}`, url: `https://img.test/f${i}.png` }))
    const extra = (k: number) => ({ ...planos[0], fotos_extra: llenas.slice(1, k).map((f) => f.id) })
    const una = fotosDelPlano(extra(15), llenas[0], [ANA], llenas, [], KIT)
    expect(una.otras.map((x) => x.id).slice(-1)).toEqual(['kit-ana'])
    expect(una.otras.some((x) => x.id === 'kit-ana-cara')).toBe(false)
    const dos = fotosDelPlano(extra(14), llenas[0], [ANA], llenas, [], KIT)
    expect(dos.otras.map((x) => x.id).slice(-2)).toEqual(['kit-ana-cara', 'kit-ana'])
  })
  it('🔴 CC7 #1390 (1) + Lenovo 22:30Z (A) · clip: el lugar REAL con placa viaja con su FOTO y después su placa (la foto es la verdad); sin placa, su foto como hoy', () => {
    const PLAZA: PersonajeDeLaHoja = { ...MUELLE }
    const buscarFoto = (id: string) => (id === FOTO.id ? FOTO.url : null)
    const [con] = fichasDeLaPieza({ personajes: [PLAZA], planos, buscarFoto, kits: [{ id: 'muelle', url: 'https://img.test/placa.png' }] })
    expect(con.origen).toBe('kit')
    expect(con.imagenes).toEqual([FOTO.url, 'https://img.test/placa.png'])
    const t = referenciasDelPlano({ n: 2, personajes: ['muelle'] }, [con], null).texto
    expect(t).toContain('Image 1 is the real photo of the place «El muelle»')
    expect(t).toContain('Image 2 is its reference plate (the same place from other angles); if they differ, the photo is the truth.')
    // con un solo lugar de cupo, queda la foto (no la placa sola)
    const uno = referenciasDelPlano({ n: 2, personajes: ['muelle'] }, [con], null, 1)
    expect(uno.urls).toEqual([FOTO.url])
    expect(uno.texto).not.toContain('reference plate')
    // CC6 f6 · en la imagen clave: el lugar REAL lleva su foto y su placa; el CREADO (su foto es solo base de estilo) lleva su placa sola, sin «real photo»
    const real = fotosDelPlano({ personajes: ['muelle'] }, null, [PLAZA], [FOTO], [], [{ id: 'muelle', url: 'https://img.test/placa.png' }])
    expect([real.base?.id, ...real.otras.map((x) => x.id)]).toEqual([FOTO.id, 'kit-muelle'])
    const creadoIC = fotosDelPlano({ personajes: ['muelle'] }, null, [{ ...PLAZA, creacion_nueva: true }], [FOTO], [], [{ id: 'muelle', url: 'https://img.test/placa.png' }])
    expect([creadoIC.base?.id, ...creadoIC.otras.map((x) => x.id)]).toEqual(['kit-muelle'])
    expect(creadoIC.texto).not.toContain('real photo')
    // CC6 f6 · un lugar CREADO con una foto solo de estilo NO es real: viaja con su placa sola, nunca como «the real photo… keep it exactly»
    const [creado] = fichasDeLaPieza({ personajes: [{ ...PLAZA, creacion_nueva: true }], planos, buscarFoto, kits: [{ id: 'muelle', url: 'https://img.test/placa.png' }] })
    expect(creado.origen).toBe('kit')
    expect(creado.imagenes).toEqual(['https://img.test/placa.png'])
    expect(creado.foto_real).toBeUndefined()
    const tc = referenciasDelPlano({ n: 2, personajes: ['muelle'] }, [creado], null).texto
    expect(tc).not.toContain('real photo')
    expect(tc).toContain('Image 1 is the reference sheet of the place «El muelle»')
    const [sin] = fichasDeLaPieza({ personajes: [PLAZA], planos, buscarFoto })
    expect(sin.origen).toBe('fotos_propias')
    expect(sin.imagenes).toEqual([FOTO.url])
  })
})

describe('M2 en 4 piezas · el paso imagenes_clave por el camino real', () => {
  const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const PLANOS: PlanoDeLaHoja[] = [
    { n: 1, desde: 0, hasta: 3, se_ve: 'Ana abre la tienda', personajes: ['ana', 'muelle'] },
    { n: 2, desde: 3, hasta: 6, se_ve: 'el plato', producto: true, foto_id: FOTO.id },
    { n: 3, desde: 6, hasta: 9, se_ve: 'Ana sirve el plato', personajes: ['ana', 'muelle'] },
  ]
  const encargo = (o: { mas?: Record<string, unknown> } = {}) => ({
    id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 3, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: PLANOS, personajes: [ANA, MUELLE] } },
        ...(o.mas ?? {}),
      },
    } as unknown as Estado,
  })

  it('🔴 kit encendido y piezas APAGADAS: idéntico a hoy (una lámina de Ana, el muelle real sin placa)', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo() as never, conKit({ encendido: true }), paso)
    expect(M.llamadas.imagen).toBe(4)
    expect(M.llamadas.imagenCalidades[0].prompt).toContain('Character reference sheet of «Ana»')
    const a = s.res.artefacto as { kits: KitDelElemento[] }
    expect(a.kits.map((k) => [k.id, k.piezas])).toEqual([['ana', undefined]])
  })
  it('🔴 piezas ENCENDIDAS: cara, cuerpo y hoja de Ana + placa del muelle desde su foto, ANTES de las imágenes clave; la cara viaja en los planos de Ana; todo gasto anotado', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo() as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    expect(M.llamadas.imagen).toBe(7)
    expect(M.llamadas.imagenCalidades.slice(0, 4).map((x) => x.prompt.split('\n')[0])).toEqual([
      expect.stringContaining('Face reference of «Ana»'),
      'Image 1 is the fixed face of «Ana». Draw exactly this same character, same face, hair and skin tone as image 1.',
      expect.stringContaining('Image 1 is the fixed face of «Ana» and image 2 is «Ana» dressed'),
      'Image 1 is a real photo of «El muelle», a real place of the client.',
    ])
    expect(M.llamadas.imagenFotos.slice(0, 4)).toEqual([null, 'kit-ana-cara', 'kit-ana-cara', FOTO.id])
    expect(M.llamadas.imagenOtras[2]).toEqual(['kit-ana-cuerpo'])
    const a = s.res.artefacto as { kits: KitDelElemento[]; planos: Array<{ n: number }> }
    expect(a.kits).toEqual([
      { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/3.png', propuesta: null, costo_usd: 0.042, generation_id: 'g-3', piezas: { cara: 'https://img.test/1.png', cuerpo: 'https://img.test/2.png' } },
      { id: 'muelle', nombre: 'El muelle', tipo: 'lugar', url: 'https://img.test/4.png', propuesta: null, costo_usd: 0.014, generation_id: 'g-4' },
    ])
    expect(M.llamadas.imagenFotos[4]).toBe('kit-ana-cara')
    // Lenovo 22:30Z (#1390 A): el lugar real viaja con su FOTO y después su placa
    expect(M.llamadas.imagenOtras[4]).toEqual(['kit-ana', FOTO.id, 'kit-muelle'])
    expect(M.llamadas.imagenCalidades[4].prompt).toContain(`is the real photo of the place «El muelle»`)
    expect(M.llamadas.imagenCalidades[4].prompt).toContain('the reference plate of the real place «El muelle», made from its real photo')
    expect(s.gastos?.length).toBe(7)
    expect(s.res.costo_usd).toBeCloseTo(0.098, 6)
  })
  it('🔴 CC7 #1390 k9 · por el orquestador: Ana «creación nueva» con foto propia → la cara se pide con ESA foto como imagen 1 y «only a STYLE base»; el cuerpo ya va sobre la cara', async () => {
    const M = crearMemoria({})
    const e = encargo()
    const g = (e.estado_del_motor as unknown as { artefactos: { guion: { datos: { personajes: PersonajeDeLaHoja[] } } } }).artefactos.guion.datos
    g.personajes = [{ ...ANA, creacion_nueva: true, fotos_ids: [FOTOS[1].id] }, MUELLE]
    const s = await ejecutarCodigoV(M.P, e as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    expect(M.llamadas.imagenFotos[0]).toBe(FOTOS[1].id)
    expect(M.llamadas.imagenCalidades[0].prompt).toContain('Face reference of «Ana»')
    expect(M.llamadas.imagenCalidades[0].prompt).toContain('only a STYLE base')
    expect(M.llamadas.imagenFotos[1]).toBe('kit-ana-cara')
    expect(M.llamadas.imagenCalidades[1].prompt).not.toContain('only a STYLE base')
    const a = s.res.artefacto as { kits: KitDelElemento[] }
    expect(a.kits.find((k) => k.id === 'ana')?.piezas?.cara).toBe('https://img.test/1.png')
    // control: la misma Ana SIN foto propia no lleva base de estilo (la cara sale sin imagen)
    const M2 = crearMemoria({})
    await ejecutarCodigoV(M2.P, encargo() as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    expect(M2.llamadas.imagenFotos[0]).toBeNull()
    expect(M2.llamadas.imagenCalidades[0].prompt).not.toContain('only a STYLE base')
  })
  it('🔴 piezas encendidas y el generador no usa la foto del muelle: no hay placa inventada, queda la ficha y el lugar sale de su foto', async () => {
    const M = crearMemoria({})
    M.referenciaNoUsada = (n) => (n === 4 ? 'la ruta no la usó' : null)
    const s = await ejecutarCodigoV(M.P, encargo() as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    const a = s.res.artefacto as { kits: KitDelElemento[] }
    expect(a.kits.map((k) => k.id)).toEqual(['ana'])
    expect((s.res.fichas ?? []).some((f) => f.id.includes('kit-placa-muelle') && /una placa inventada no vale/.test(f.que ?? ''))).toBe(true)
  })
  it('🔴 CC6 #1390 (B) · el generador no usa la cara al vestir a Ana: Ana queda sin kit (no hay kit a medias) y la ficha dice que saldría otra persona', async () => {
    const M = crearMemoria({})
    M.referenciaNoUsada = (n) => (n === 2 ? 'la ruta no la usó' : null)
    const s = await ejecutarCodigoV(M.P, encargo() as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    const a = s.res.artefacto as { kits: KitDelElemento[] }
    expect(a.kits.map((k) => k.id)).toEqual(['muelle'])
    expect((s.res.fichas ?? []).some((f) => f.id.includes('kit-cuerpo-ana') && /saldría otra persona/.test(f.que ?? ''))).toBe(true)
  })
  it('🔴 CC6 #1390 b5 · corrida REAL: la hoja de Ana sin el cuerpo en `otras_usadas` se corta en la hoja y deja la ficha (el control no se salta fuera del seco)', async () => {
    const M = crearMemoria({})
    const P = { ...M.P, imagen: async (q: Parameters<typeof M.P.imagen>[0]) => { const r = await M.P.imagen(q); if (r.ok && r.referencia) delete r.referencia.otras_usadas; return r } }
    const s = await ejecutarCodigoV(P as never, encargo() as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    const a = s.res.artefacto as { kits: KitDelElemento[] }
    expect(a.kits.map((k) => k.id)).toEqual(['muelle'])
    expect((s.res.fichas ?? []).some((f) => f.id.includes('kit-angulos-ana') && /el generador no usó el cuerpo vestido/.test(f.que ?? ''))).toBe(true)
  })
  it('🔴 CC6 #1390 (B) · en SECO la ruta simulada no informa las otras referencias: el kit se arma igual (solo se exige la cara)', async () => {
    const M = crearMemoria({})
    const P = { ...M.P, imagen: async (q: Parameters<typeof M.P.imagen>[0]) => { const r = await M.P.imagen(q); if (r.ok && r.referencia) delete r.referencia.otras_usadas; return r } }
    const s = await ejecutarCodigoV(P as never, { ...encargo(), dry_run: true } as never, conKit({ encendido: true, cuatro_piezas: true }), paso)
    const a = s.res.artefacto as { kits: KitDelElemento[] }
    expect(a.kits.find((k) => k.id === 'ana')?.piezas).toBeDefined()
    expect((s.res.fichas ?? []).some((f) => f.id.includes('kit-angulos-ana'))).toBe(false)
  })
  it('🔴 en FINAL con la propuesta aprobada: se redibuja la hoja que el dueño vio (1 imagen, no 3) y la cara aprobada sigue viajando', async () => {
    const M = crearMemoria({})
    const borrador = { fase: 'borrador', calidad: CALIDAD_DE_IMAGEN_CLAVE.borrador, planos: [], propuestas: [], hay_imagenes: false, kits: [
      { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/hoja-P2.png', propuesta: 'P2', costo_usd: 0.03, generation_id: 'b2', piezas: { cara: 'https://img.test/cara-P2.png', cuerpo: 'https://img.test/cuerpo-P2.png' } },
    ] }
    const mas = {
      propuestas_video: { version: 1, version_consumida: 1, datos: { ronda: 1, propuestas: [] } },
      aprobacion_propuestas: { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P2', ronda: 1 } },
      [PASO_IMAGENES_CLAVE]: { version: 1, version_consumida: 1, datos: borrador },
    }
    const final = { ...paso, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
    const s = await ejecutarCodigoV(M.P, encargo({ mas }) as never, conKit({ encendido: true, cuatro_piezas: true }), final)
    expect(M.llamadas.imagenCalidades[0].prompt).toMatch(/^Image 1 is the approved draft of this reference sheet/)
    expect(M.llamadas.imagenFotos[0]).toBe('kit-ana')
    const ana = (s.res.artefacto as { kits: KitDelElemento[] }).kits.find((k) => k.id === 'ana')!
    expect(ana.piezas).toEqual({ cara: 'https://img.test/cara-P2.png', cuerpo: 'https://img.test/cuerpo-P2.png' })
  })
})
