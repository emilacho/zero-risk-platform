/**
 * SPRINT 3 · M2 · EL KIT DE PERSONAJE, PRODUCTO Y LUGAR (CC2 · GO Lenovo 29-nov · informe de mejoras M2 🟢 CC6) · certifica CC6.
 * Un elemento CREADO para la pieza (sin foto real) que vuelve en varios planos se dibujaba de nuevo en cada imagen clave. Ahora:
 *  · con el DATO encendido (`limites.imagen_clave.kit.encendido`), antes de las imágenes clave sale UNA lámina por elemento y viaja de referencia en cada
 *    imagen clave y en cada clip donde sale; apagado (lo de hoy), ninguna imagen de más;
 *  · lo real sale de su foto: un elemento con foto propia NO lleva lámina;
 *  · los rasgos que escribió la mesa van palabra por palabra en cada plano (A1 de OpenMontage): no gasta, va siempre.
 * Sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { CALIDAD_DE_IMAGEN_CLAVE, fotosDelPlano, PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, pedidosDeImagenClave, rasgosFijos, type PlanoDeLaHoja } from '../video/imagen-clave'
import { configDelKit, elementosConKit, KIT_MIN_PLANOS, kitsDeLaHoja, promptDelKit, TAMANO_DEL_KIT, type KitDelElemento } from '../video/kit'
import { fichasDeLaPieza, referenciasDelPlano } from '../video/ficha'
import { leerPersonajes, type PersonajeDeLaHoja } from '../video/guion'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Estado, Plantilla } from '../tipos'
import { FOTOS, crearMemoria } from './memoria'

const FOTO = FOTOS[0]
const ANA: PersonajeDeLaHoja = { id: 'ana', nombre: 'Ana', descripcion: 'mujer de 40 años, pelo negro corto, delantal verde oliva con bolsillo', fotos_ids: [] }
const conKit = (kit: Record<string, unknown> = { encendido: true }): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, kit } } as never })

describe('M2 · la configuración: apagado salvo que la plantilla lo encienda', () => {
  it('🔴 sin dato, apagado (la pieza sale como hoy); `encendido: true` lo enciende; el mínimo de planos y el tamaño son dato con su valor por omisión', () => {
    expect(configDelKit(VIDEO_MESA.limites as never)).toEqual({ encendido: false, min_planos: KIT_MIN_PLANOS, size: TAMANO_DEL_KIT })
    expect(configDelKit({ imagen_clave: { kit: { encendido: 'si' } } }).encendido).toBe(false)
    expect(configDelKit({ imagen_clave: { kit: { encendido: true, min_planos: 3, size: '1024x1024' } } })).toEqual({ encendido: true, min_planos: 3, size: '1024x1024' })
    expect(configDelKit({ imagen_clave: { kit: { encendido: true, min_planos: 0 } } }).min_planos).toBe(KIT_MIN_PLANOS)
  })
})

describe('M2 · la hoja: el tipo del elemento y sus rasgos', () => {
  const ss = (lineas: string[]) => [{ titulo: 'Personajes', lineas }]
  it('🔴 «Tipo: lugar» / «Tipo: producto» con su rótulo; sin rótulo es personaje aunque la descripción diga «producto»', () => {
    const ps = leerPersonajes(ss([
      '- Terraza Azul: terraza de madera con barandas turquesa, toldo blanco · Tipo: lugar',
      '- Frasco Sol: frasco de vidrio ámbar con tapa dorada · Tipo: producto · creación nueva',
      '- Ana: vendedora que sostiene el producto, delantal verde',
    ]))
    expect(ps.map((p) => [p.id, p.tipo ?? 'personaje'])).toEqual([['terraza-azul', 'lugar'], ['frasco-sol', 'producto'], ['ana', 'personaje']])
    expect(ps[0].descripcion).toBe('terraza de madera con barandas turquesa, toldo blanco')
    expect(ps[1]).toMatchObject({ creacion_nueva: true, descripcion: 'frasco de vidrio ámbar con tapa dorada' })
    expect(ps[2].descripcion).toBe('vendedora que sostiene el producto, delantal verde')
  })
})

describe('M2 · quién lleva lámina', () => {
  const planos = [{ n: 1, personajes: ['ana'] }, { n: 2, personajes: [] }, { n: 3, personajes: ['ana', 'luis'] }]
  const tieneFotoReal = (id: string) => id === FOTO.id
  it('🔴 lleva lámina el creado que sale en 2 o más planos; NO el que sale en uno, NO el real con foto; SÍ el «creación nueva» aunque traiga foto (es base de estilo)', () => {
    const luis: PersonajeDeLaHoja = { id: 'luis', nombre: 'Luis', fotos_ids: [] }
    expect(elementosConKit({ personajes: [ANA, luis], planos, tieneFotoReal }).map((c) => c.id)).toEqual(['ana'])
    expect(elementosConKit({ personajes: [{ ...ANA, fotos_ids: [FOTO.id] }], planos, tieneFotoReal })).toEqual([])
    expect(elementosConKit({ personajes: [{ ...ANA, fotos_ids: ['no-existe'] }], planos, tieneFotoReal }).map((c) => c.id)).toEqual(['ana'])
    expect(elementosConKit({ personajes: [{ ...ANA, fotos_ids: [FOTO.id], creacion_nueva: true }], planos, tieneFotoReal }).map((c) => c.id)).toEqual(['ana'])
    expect(elementosConKit({ personajes: [luis], planos, tieneFotoReal, min_planos: 1 }).map((c) => c.id)).toEqual(['luis'])
  })
  it('🔴 el pedido de la lámina según el tipo: vistas del mismo elemento, fondo neutro y sin texto', () => {
    const p = promptDelKit(ANA, { con_base_de_estilo: false })
    expect(p).toContain('Character reference sheet of «Ana»')
    expect(p).toContain('full body front view, three-quarter view, side profile and back view')
    expect(p).toContain(ANA.descripcion)
    expect(p).toMatch(/No text/)
    expect(p).not.toMatch(/premium|photographic and realistic/i)
    expect(promptDelKit({ ...ANA, tipo: 'producto' }, { con_base_de_estilo: false })).toContain('same silhouette, proportions, colors, materials, finish and label layout')
    expect(promptDelKit({ ...ANA, tipo: 'lugar' }, { con_base_de_estilo: false })).toMatch(/same architecture.*same light and time of day/)
    expect(promptDelKit(ANA, { con_base_de_estilo: true })).toContain('Image 1 is only a STYLE base')
  })
})

describe('M2 · la lámina viaja en cada imagen clave y los rasgos van palabra por palabra', () => {
  const planos: PlanoDeLaHoja[] = [
    { n: 1, desde: 0, hasta: 3, se_ve: 'Ana abre la tienda', personajes: ['ana'] },
    { n: 2, desde: 3, hasta: 6, se_ve: 'el plato', producto: true, foto_id: FOTO.id },
    { n: 3, desde: 6, hasta: 9, se_ve: 'Ana sirve el plato', personajes: ['ana'] },
  ]
  const kit = { id: 'ana', url: 'https://img.test/kit-ana.png' }
  it('🔴 con lámina: es la referencia de Ana en los planos 1 y 3 (no en el 2) y los rasgos salen IGUALES en los dos', () => {
    const { pedidos } = pedidosDeImagenClave({ planos, aptas: [{ id: FOTO.id, url: FOTO.url }], proporcion: '9:16', personajes: [ANA], propias: [{ id: FOTO.id, url: FOTO.url }], kits: [kit] })
    expect(pedidos.map((q) => q.foto?.id ?? null)).toEqual(['kit-ana', FOTO.id, 'kit-ana'])
    expect(pedidos[0].foto?.url).toBe(kit.url)
    const linea = rasgosFijos(ANA)
    expect(pedidos[0].prompt).toContain(linea)
    expect(pedidos[2].prompt).toContain(linea)
    expect(pedidos[1].prompt).not.toContain('«Ana»')
    expect(pedidos[0].prompt).toContain('the reference sheet of the character «Ana»')
    expect(pedidos[0].prompt).toContain('do not copy the sheet layout')
    expect(pedidos.some((q) => q.personajes_sin_foto?.length)).toBe(false)
  })
  it('🔴 sin lámina (apagado): Ana se diseña desde su descripción, como hoy', () => {
    const { pedidos } = pedidosDeImagenClave({ planos, aptas: [], proporcion: '9:16', personajes: [ANA], propias: [] })
    expect(pedidos[0].foto).toBeNull()
    expect(pedidos[0].personajes_sin_foto).toEqual(['Ana'])
    expect(pedidos[0].prompt).toContain(ANA.descripcion)
  })
  it('🔴 un personaje REAL con foto: va su foto y TAMBIÉN sus rasgos palabra por palabra', () => {
    const real = { ...ANA, fotos_ids: [FOTO.id] }
    const r = fotosDelPlano({ personajes: ['ana'] }, null, [real], [{ id: FOTO.id, url: FOTO.url }])
    expect(r.base?.id).toBe(FOTO.id)
    expect(r.texto).toContain(rasgosFijos(real))
  })
  it('🔴 las láminas por propuesta: cada hoja recibe solo las suyas; sin ninguna, nada (la huella del clip no cambia)', () => {
    const kits: KitDelElemento[] = [
      { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/p1.png', propuesta: 'P1', costo_usd: 0.01, generation_id: 'g1' },
      { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/p2.png', propuesta: 'P2', costo_usd: 0.01, generation_id: 'g2' },
    ]
    expect(kitsDeLaHoja(kits, 'P2')).toEqual({ kits: [{ id: 'ana', url: 'https://img.test/p2.png' }] })
    expect(kitsDeLaHoja(kits, null)).toEqual({})
    expect(kitsDeLaHoja(undefined, 'P1')).toEqual({})
  })
})

describe('M2 · la lámina también es la referencia del clip', () => {
  const planos = [{ n: 1, personajes: ['ana'] }, { n: 2, personajes: ['ana'] }]
  const kit = { id: 'ana', url: 'https://img.test/kit-ana.png' }
  const sinFotos = () => null
  it('🔴 manda sobre la imagen clave del primer plano; el clip del plano 1 también la lleva', () => {
    const [f] = fichasDeLaPieza({ personajes: [ANA], planos, buscarFoto: sinFotos, imagenesClave: [{ n: 1, url: 'https://img.test/ic1.png' }], kits: [kit] })
    expect(f).toMatchObject({ origen: 'kit', imagenes: [kit.url] })
    const r = referenciasDelPlano({ n: 1, personajes: ['ana'] }, [f], 'https://img.test/ic1.png')
    expect(r.urls).toEqual([kit.url])
    expect(r.texto).toContain('Image 2 is the reference sheet of the character «Ana»')
  })
  it('🔴 sin lámina, lo de siempre: la imagen clave de su primer plano', () => {
    const [f] = fichasDeLaPieza({ personajes: [ANA], planos, buscarFoto: sinFotos, imagenesClave: [{ n: 1, url: 'https://img.test/ic1.png' }] })
    expect(f).toMatchObject({ origen: 'primera_aparicion', plano_de_origen: 1 })
  })
  it('🔴 un real con fotos sigue con sus fotos aunque exista una lámina; un «creación nueva» usa la lámina', () => {
    const buscar = (id: string) => (id === FOTO.id ? FOTO.url : null)
    const [real] = fichasDeLaPieza({ personajes: [{ ...ANA, fotos_ids: [FOTO.id] }], planos, buscarFoto: buscar, kits: [kit] })
    expect(real.origen).toBe('fotos_propias')
    const [nuevo] = fichasDeLaPieza({ personajes: [{ ...ANA, fotos_ids: [FOTO.id], creacion_nueva: true }], planos, buscarFoto: buscar, kits: [kit] })
    expect(nuevo).toMatchObject({ origen: 'kit', imagenes: [kit.url] })
  })
})

describe('M2 · el paso imagenes_clave por el camino real', () => {
  const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const PLANOS: PlanoDeLaHoja[] = [
    { n: 1, desde: 0, hasta: 3, se_ve: 'Ana abre la tienda', personajes: ['ana'] },
    { n: 2, desde: 3, hasta: 6, se_ve: 'el plato', producto: true, foto_id: FOTO.id },
    { n: 3, desde: 6, hasta: 9, se_ve: 'Ana sirve el plato', personajes: ['ana'] },
  ]
  const encargo = (o: { gasto?: number; planos?: PlanoDeLaHoja[]; personajes?: PersonajeDeLaHoja[]; mas?: Record<string, unknown> } = {}) => ({
    id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: o.gasto ?? 3, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        guion: { version: 1, version_consumida: 0, datos: { planos: o.planos ?? PLANOS, personajes: o.personajes ?? [ANA] } },
        ...(o.mas ?? {}),
      },
    } as unknown as Estado,
  })

  it('🔴 APAGADO (la plantilla de hoy): ninguna imagen de más · 3 imágenes clave, sin lámina', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo() as never, VIDEO_MESA, paso)
    expect(M.llamadas.imagen).toBe(3)
    expect(M.llamadas.imagenCalidades.some((x) => x.prompt.includes('reference sheet'))).toBe(false)
    expect((s.res.artefacto as { kits?: unknown }).kits).toBeUndefined()
  })
  it('🔴 ENCENDIDO: primero la lámina (apaisada), después las 3 imágenes clave; Ana lleva la lámina en los planos 1 y 3; el gasto se anota', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo() as never, conKit(), paso)
    expect(M.llamadas.imagen).toBe(4)
    expect(M.llamadas.imagenCalidades[0].prompt).toContain('Character reference sheet of «Ana»')
    expect(M.llamadas.imagenCalidades[0].size).toBe(TAMANO_DEL_KIT)
    expect(M.llamadas.imagenCalidades.slice(1).map((x) => x.size)).toEqual(['1024x1536', '1024x1536', '1024x1536'])
    expect(M.llamadas.imagenFotos).toEqual([null, 'kit-ana', FOTO.id, 'kit-ana'])
    const a = s.res.artefacto as { kits: KitDelElemento[]; planos: Array<{ n: number; prompt: string }> }
    expect(a.kits).toEqual([{ id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/1.png', propuesta: null, costo_usd: 0.014, generation_id: 'g-1' }])
    expect(a.planos.find((p) => p.n === 3)!.prompt).toContain(rasgosFijos(ANA))
    expect(s.gastos?.length).toBe(4)
    expect(s.res.costo_usd).toBeCloseTo(0.056, 6)
  })
  it('🔴 ENCENDIDO pero Ana sale en un solo plano, o tiene foto real: no hay lámina', async () => {
    const M1 = crearMemoria({})
    await ejecutarCodigoV(M1.P, encargo({ planos: PLANOS.slice(0, 2) }) as never, conKit(), paso)
    expect(M1.llamadas.imagen).toBe(2)
    const M2 = crearMemoria({})
    await ejecutarCodigoV(M2.P, encargo({ personajes: [{ ...ANA, fotos_ids: [FOTO.id] }] }) as never, conKit(), paso)
    expect(M2.llamadas.imagen).toBe(3)
    expect(M2.llamadas.imagenFotos).toEqual([FOTO.id, FOTO.id, FOTO.id])
  })
  it('🔴 con el tope ya gastado no se pide ni la lámina (nada gasta sin lugar): queda la ficha', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo({ gasto: Number(VIDEO_MESA.limites.tope_encargo_usd) }) as never, conKit(), paso)
    expect(M.llamadas.imagen).toBe(0)
    expect((s.res.fichas ?? []).some((f) => f.id.includes('tope-kit-ana') && /quedó sin lámina/.test(f.que ?? ''))).toBe(true)
  })
  it('🔴 en FINAL se redibuja SOBRE la lámina que el dueño vio en el borrador de la propuesta aprobada', async () => {
    const M = crearMemoria({})
    const borrador = { fase: 'borrador', calidad: CALIDAD_DE_IMAGEN_CLAVE.borrador, planos: [], propuestas: [], hay_imagenes: false, kits: [
      { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/borrador-P1.png', propuesta: 'P1', costo_usd: 0.01, generation_id: 'b1' },
      { id: 'ana', nombre: 'Ana', tipo: 'personaje', url: 'https://img.test/borrador-P2.png', propuesta: 'P2', costo_usd: 0.01, generation_id: 'b2' },
    ] }
    const mas = {
      propuestas_video: { version: 1, version_consumida: 1, datos: { ronda: 1, propuestas: [] } },
      aprobacion_propuestas: { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P2', ronda: 1 } },
      [PASO_IMAGENES_CLAVE]: { version: 1, version_consumida: 1, datos: borrador },
    }
    const final = { ...paso, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
    const s = await ejecutarCodigoV(M.P, encargo({ mas }) as never, conKit(), final)
    expect(M.llamadas.imagenCalidades[0].prompt).toMatch(/^Image 1 is the approved draft of this reference sheet/)
    expect(M.llamadas.imagenCalidades[0].quality).toBe('max')
    expect(M.llamadas.imagenFotos[0]).toBe('kit-ana')
    expect((s.res.artefacto as { kits: KitDelElemento[] }).kits.map((k) => [k.propuesta, k.url])).toEqual([[null, 'https://img.test/1.png']])
  })
})
