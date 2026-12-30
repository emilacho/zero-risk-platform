/**
 * 21-dic · SPRINT IMPLEMENTAR · M3 · la prueba de estilos (CC2).
 * Emilio 21:23Z (literal): «volver a la prueba de estilos del video (mismo plano en 2–3 estilos, centavos, Emilio elige en las propuestas)».
 * Reel 24 (literal): «la descripción de la escena (quién, dónde, qué hace, encuadre) queda igual y solo cambia la capa de estilo».
 * Todo detrás de `limites.imagen_clave.prueba_de_estilos.encendido`, APAGADO: con él apagado, el borrador sale idéntico al de hoy.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { CALIDAD_DE_IMAGEN_CLAVE, PASO_IMAGENES_CLAVE, promptDeImagenClave, type PlanoDeLaHoja } from '../video/imagen-clave'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { configDeLaPruebaDeEstilos, estilosDeLaPrueba, planoDeLaPrueba, promptDeLaPrueba } from '../video/prueba-de-estilos'
import { propuestasDeLaDecision, pruebaDeEstilosDeLaTarjeta } from '../../direccion/decisiones-propuestas'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import type { Estado, Plantilla } from '../tipos'
import { FOTOS, crearMemoria } from './memoria'

const FOTO = FOTOS[0]
const conPrueba = (pe: Record<string, unknown> | undefined): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, imagen_clave: { ...CALIDAD_DE_IMAGEN_CLAVE, ...(pe ? { prueba_de_estilos: pe } : {}) } } as never })
const cat = (clave: string) => CATALOGO_DE_ESTILOS.find((e) => e.clave === clave)!

describe('M3 · la prueba de estilos · las piezas puras', () => {
  it('🔴 apagada salvo `encendido: true`; `cuantos` 2 o 3 (otro valor, 3)', () => {
    expect(configDeLaPruebaDeEstilos({})).toEqual({ encendido: false, cuantos: 3 })
    expect(configDeLaPruebaDeEstilos({ imagen_clave: { prueba_de_estilos: { encendido: 'true' } } })).toEqual({ encendido: false, cuantos: 3 })
    expect(configDeLaPruebaDeEstilos({ imagen_clave: { prueba_de_estilos: { encendido: true, cuantos: 2 } } })).toEqual({ encendido: true, cuantos: 2 })
    expect(configDeLaPruebaDeEstilos({ imagen_clave: { prueba_de_estilos: { encendido: true, cuantos: 5 } } })).toEqual({ encendido: true, cuantos: 3 })
  })
  it('🔴 los estilos: el de cada propuesta en su orden, sin repetir, solo del catálogo («manual» no); hasta `cuantos`', () => {
    const r = estilosDeLaPrueba([{ id: 'P1', estilo: { clave: 'cine' } }, { id: 'P2', estilo: { clave: 'cine' } }, { id: 'P3', estilo: { clave: 'documental' } }, { id: 'P4', estilo: { clave: 'foto_producto' } }], CATALOGO_DE_ESTILOS, 3)
    expect(r.map((x) => [x.clave, x.propuesta])).toEqual([['cine', 'P1'], ['documental', 'P3'], ['foto_producto', 'P4']])
    expect(r[0].receta).toBe(cat('cine').receta)
    expect(estilosDeLaPrueba([{ id: 'P1', estilo: { clave: 'cine' } }, { id: 'P2', estilo: { clave: 'documental' } }, { id: 'P3', estilo: { clave: 'foto_producto' } }], CATALOGO_DE_ESTILOS, 2).map((x) => x.clave)).toEqual(['cine', 'documental'])
  })
  it('🔴 con menos de 2 de las propuestas se completa con el catálogo (propuesta null); «manual» o una clave desconocida no cuentan', () => {
    const r = estilosDeLaPrueba([{ id: 'P1', estilo: { clave: 'cine' } }, { id: 'P2', estilo: { clave: 'manual' } }, { id: 'P3', estilo: { clave: 'inventado' } }], CATALOGO_DE_ESTILOS, 3)
    expect(r.map((x) => [x.clave, x.propuesta])).toEqual([['cine', 'P1'], [CATALOGO_DE_ESTILOS[0].clave, null]])
    expect(estilosDeLaPrueba([], [cat('cine')], 3)).toEqual([])
    // 🔴 CC5 #1398 c08 · la única propuesta trae el PRIMER estilo del catálogo: el relleno salta ese y toma el segundo; nunca el mismo dos veces (se pagaría dos veces la misma imagen sin nada que comparar)
    const primero = CATALOGO_DE_ESTILOS[0].clave
    const conElPrimero = estilosDeLaPrueba([{ id: 'P1', estilo: { clave: primero } }], CATALOGO_DE_ESTILOS, 3)
    expect(conElPrimero.map((x) => [x.clave, x.propuesta])).toEqual([[primero, 'P1'], [CATALOGO_DE_ESTILOS[1].clave, null]])
    expect(new Set(conElPrimero.map((x) => x.clave)).size).toBe(conElPrimero.length)
    // aunque la plantilla agregue un estilo con la clave «manual» al catálogo, no entra: el del manual del cliente no se prueba con una receta de aquí
    const conManual = [{ ...cat('cine'), clave: 'manual', nombre: 'Del manual' }, ...CATALOGO_DE_ESTILOS]
    expect(estilosDeLaPrueba([{ id: 'P1', estilo: { clave: 'manual' } }, { id: 'P2', estilo: { clave: 'cine' } }, { id: 'P3', estilo: { clave: 'documental' } }], conManual, 3).map((x) => x.clave)).toEqual(['cine', 'documental'])
  })
  it('🔴 el prompt: la MISMA escena (qué se ve, intención, encuadre) y solo cambia la capa de estilo; nunca el prompt de la mesa ni su luz', () => {
    const p: PlanoDeLaHoja = { n: 1, desde: 0, hasta: 3, se_ve: 'Ana sirve el encebollado', intencion: 'antojo', lente: 'plano medio', luz: 'tungsteno cálido', prompt_imagen: 'cinematic moody shot of Ana' }
    const a = promptDeLaPrueba(p, cat('cine'), { proporcion: '9:16' })!
    const b = promptDeLaPrueba(p, cat('documental'), { proporcion: '9:16' })!
    const escena = (t: string) => t.split('\n').filter((l) => !/^(Style layer|Quality anchor):/.test(l))
    expect(escena(a)).toEqual(escena(b))
    expect(a).toContain('Scene: Ana sirve el encebollado')
    expect(a).toContain('Lens / shot size: plano medio')
    expect(a).toContain(`Style layer: ${cat('cine').receta}`)
    expect(b).toContain(`Style layer: ${cat('documental').receta}`)
    expect(a).not.toContain('cinematic moody shot')
    expect(a).not.toContain('tungsteno')
    expect(promptDeLaPrueba({ n: 2, se_ve: '  ' }, cat('cine'), { proporcion: '9:16' })).toBeNull()
  })
  // CC7 23:56Z / CC6 23:58Z · cada línea del prompt fijada: «No text» (una prueba con letras dibujadas engaña al dueño) e «Intention» (es parte de la escena)
  it('🔴 el prompt de la prueba, línea por línea', () => {
    const p: PlanoDeLaHoja = { n: 1, desde: 0, hasta: 3, rol: 'captar', se_ve: 'Ana sirve el encebollado', intencion: 'antojo', lente: 'plano medio', luz: 'tungsteno', prompt_imagen: 'x' }
    expect(promptDeLaPrueba(p, { receta: 'warm film grain', ancla: 'like a 35mm still' }, { proporcion: '9:16' })!.split('\n')).toEqual([
      'Style test frame (9:16): the SAME scene is drawn in several styles so the owner can compare them. Keep the scene exactly as described; only the style layer changes. Narrative role of the shot: captar.',
      'Scene: Ana sirve el encebollado',
      'Intention: antojo',
      'Lens / shot size: plano medio',
      'Style layer: warm film grain',
      'Quality anchor: like a 35mm still',
      'A pose or moment that can continue in motion.',
      'No text, letters, captions, logos or watermarks in the image: any text is added later in editing.',
    ])
  })
  it('🔴 la imagen clave FINAL con el estilo elegido, línea por línea (con «End state»; sin el prompt de la mesa ni su luz)', () => {
    const p: PlanoDeLaHoja = { n: 2, desde: 3, hasta: 6, rol: 'mostrar', se_ve: 'el plato humea', intencion: 'antojo', lente: 'primer plano', luz: 'tungsteno', movimiento: 'la cámara se acerca', estado_final: 'el vapor llena el cuadro', prompt_imagen: 'cinematic moody' }
    expect(promptDeImagenClave(p, { total: 4, proporcion: '9:16', estilo: { receta: 'warm film grain', ancla: 'like a 35mm still' } }).split('\n')).toEqual([
      'Key frame for shot 2 of 4 of a short vertical video (9:16). It will be the first frame of the clip of this shot. Narrative role of the shot: mostrar.',
      'Scene: el plato humea',
      'Intention: antojo',
      'Lens / shot size: primer plano',
      'The clip will move like this (freeze the starting instant): la cámara se acerca',
      'End state of the shot: el vapor llena el cuadro',
      'Style layer: warm film grain',
      'Quality anchor: like a 35mm still',
      'A pose or moment that can continue in motion.',
      'No text, letters, captions, logos or watermarks in the image: any text is added later in editing.',
    ])
  })
  it('🔴 el plano: el primero con escena de la primera propuesta que lo tenga', () => {
    const h = [{ id: 'P1', planos: [] as PlanoDeLaHoja[] }, { id: 'P2', planos: [{ n: 1, se_ve: '' }, { n: 2, se_ve: 'el muelle' }] as PlanoDeLaHoja[] }]
    expect(planoDeLaPrueba(h)).toMatchObject({ hoja: { id: 'P2' }, plano: { n: 2 } })
    expect(planoDeLaPrueba([{ id: 'P1', planos: [{ n: 1 }] as PlanoDeLaHoja[] }])).toBeNull()
  })
})

describe('M3 · la prueba de estilos por el camino real (paso imagenes_clave en borrador)', () => {
  const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const hoja = (se_ve: string, foto = false) => ({ planos: [{ n: 1, desde: 0, hasta: 3, se_ve, lente: 'plano medio', ...(foto ? { producto: true, foto_id: FOTO.id } : {}) }], segundos: 3, personajes: [] })
  const encargo = (o: { estilos?: Array<string | undefined>; foto?: boolean; gasto?: number; dry?: boolean } = {}) => {
    const est = o.estilos ?? ['cine', 'documental', 'foto_producto']
    return {
      id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: o.dry ?? false,
      estado_del_motor: {
        ultimo: 1, pasos_ejecutados: 4, gasto_usd: o.gasto ?? 1, vueltas: {}, fichas: [],
        artefactos: {
          encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
          propuestas_video: { version: 1, version_consumida: 0, datos: { ronda: 1, citas: '', avisos: [], propuestas: est.map((clave, i) => ({ id: `P${i + 1}`, nombre: `P${i + 1}`, concepto: '', segundos: 3, red: 'instagram', objetivo: '', por_que: '', texto: '', guion: { ...hoja(i === 0 ? 'el plato en la mesa' : `otra escena ${i}`, o.foto && i === 0), ...(clave ? { estilo: { clave } } : {}) } })) } },
        },
      } as unknown as Estado,
    }
  }
  const art = (s: Awaited<ReturnType<typeof ejecutarCodigoV>>) => s.res.artefacto as Record<string, unknown> & { prueba_de_estilos?: { propuesta: string; plano: number; versiones: Array<{ clave: string; propuesta: string | null; url: string | null; costo_usd: number; referencia_usada?: boolean }>; costo_usd: number } }

  it('🔴 APAGADA: el borrador idéntico al de hoy (mismas llamadas, sin `prueba_de_estilos`, sin fichas nuevas)', async () => {
    const hoy = crearMemoria({}), con = crearMemoria({})
    const a = await ejecutarCodigoV(hoy.P, encargo() as never, VIDEO_MESA, paso)
    const b = await ejecutarCodigoV(con.P, encargo() as never, conPrueba({ encendido: false, cuantos: 3 }), paso)
    expect(con.llamadas.imagenCalidades).toEqual(hoy.llamadas.imagenCalidades)
    expect(art(b)).toEqual(art(a))
    expect(art(b).prueba_de_estilos).toBeUndefined()
    expect(hoy.llamadas.imagen).toBe(3)
  })
  it('🔴 ENCENDIDA: el plano 1 de P1 en los 3 estilos de las propuestas, DESPUÉS del storyboard, calidad del borrador; escena igual, capa distinta; gasto contado', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo() as never, conPrueba({ encendido: true }), paso)
    expect(M.llamadas.imagen).toBe(6)
    const pr = M.llamadas.imagenCalidades.slice(3)
    expect(pr.every((x) => x.quality === CALIDAD_DE_IMAGEN_CLAVE.borrador.quality)).toBe(true)
    expect(pr.map((x) => /Style layer: (.*)/.exec(x.prompt)?.[1])).toEqual([cat('cine').receta, cat('documental').receta, cat('foto_producto').receta])
    expect(pr.every((x) => x.prompt.includes('Scene: el plato en la mesa'))).toBe(true)
    const p = art(s).prueba_de_estilos!
    expect(p).toMatchObject({ propuesta: 'P1', plano: 1 })
    expect(p.versiones.map((v) => [v.clave, v.propuesta, v.url])).toEqual([['cine', 'P1', 'https://img.test/4.png'], ['documental', 'P2', 'https://img.test/5.png'], ['foto_producto', 'P3', 'https://img.test/6.png']])
    expect(p.costo_usd).toBeCloseTo(0.042, 6)
    expect(s.res.costo_usd).toBeCloseTo(0.084, 6)
    expect(s.gastos?.length).toBe(6)
    // el costo de cada propuesta sigue siendo solo su storyboard
    expect((art(s).propuestas as Array<{ costo_usd: number }>).map((x) => x.costo_usd)).toEqual([0.014, 0.014, 0.014])
  })
  // CC7/CC6 · o2: lo que sigue a la escena en el pedido del plano (lo que no cambia de la pieza y qué es cada foto) viaja igual en cada versión
  it('🔴 el pedido real de cada versión = el prompt de la prueba + la MISMA cola que el pedido del plano en el storyboard', async () => {
    const M = crearMemoria({})
    // la hoja de P1 trae «lo que no cambia» de la pieza: va en la cola de cada pedido
    const enc = encargo({ foto: true })
    const p1 = (enc.estado_del_motor.artefactos.propuestas_video.datos as { propuestas: Array<{ guion: Record<string, unknown> }> }).propuestas[0]
    p1.guion.no_cambia = 'la cazuela de barro y el mantel de cuadros'
    await ejecutarCodigoV(M.P, enc as never, conPrueba({ encendido: true }), paso)
    const plano = hoja('el plato en la mesa', true).planos[0] as PlanoDeLaHoja
    const delStoryboard = M.llamadas.imagenCalidades[0].prompt
    const base = promptDeImagenClave(plano, { total: 1, proporcion: '9:16' })
    expect(delStoryboard.startsWith(base)).toBe(true)
    const cola = delStoryboard.slice(base.length)
    expect(cola).toContain('Fixed for every shot of this piece (keep it identical): la cazuela de barro y el mantel de cuadros')
    expect(M.llamadas.imagenCalidades.slice(3).map((x) => x.prompt)).toEqual(['cine', 'documental', 'foto_producto'].map((c) => promptDeLaPrueba(plano, cat(c), { proporcion: '9:16' })! + cola))
  })
  it('🔴 la foto del plano viaja igual en todas las versiones (la escena no cambia) y se anota si se usó', async () => {
    const M = crearMemoria({})
    const s = await ejecutarCodigoV(M.P, encargo({ foto: true }) as never, conPrueba({ encendido: true, cuantos: 2 }), paso)
    expect(M.llamadas.imagenFotos.slice(3)).toEqual([FOTO.id, FOTO.id])
    expect(art(s).prueba_de_estilos!.versiones.map((v) => v.referencia_usada)).toEqual([true, true])
  })
  it('🔴 sin tope para la prueba: el storyboard sale entero y la prueba queda corta, con ficha (nunca al revés)', async () => {
    const M = crearMemoria({})
    const tope = VIDEO_MESA.limites.tope_encargo_usd
    const s = await ejecutarCodigoV(M.P, encargo({ gasto: +(tope - 0.05).toFixed(4) }) as never, conPrueba({ encendido: true }), paso)
    expect((art(s).propuestas as Array<{ planos: unknown[] }>).every((x) => x.planos.length === 1)).toBe(true)
    const v = art(s).prueba_de_estilos!.versiones
    expect(v.filter((x) => x.url).length).toBeLessThan(3)
    expect((s.res.fichas ?? []).some((f) => f.id.includes('prueba-de-estilos-tope'))).toBe(true)
  })
  it('🔴 el generador falla en una versión: esa queda sin imagen y con ficha; las demás salen', async () => {
    const M = crearMemoria({})
    M.imagenFalla = (n) => n === 5
    const s = await ejecutarCodigoV(M.P, encargo() as never, conPrueba({ encendido: true }), paso)
    expect(art(s).prueba_de_estilos!.versiones.map((v) => !!v.url)).toEqual([true, false, true])
    expect((s.res.fichas ?? []).some((f) => f.id.endsWith('prueba-de-estilos-falla-documental') && /el generador no devolvió «Documental en mano»/.test(f.que ?? ''))).toBe(true)
  })
  it('🔴 sin 2 estilos para comparar (catálogo vacío por dato): no hay prueba, hay ficha y no se gasta', async () => {
    const M = crearMemoria({})
    const pl = conPrueba({ encendido: true })
    const sinCatalogo = { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video as object), estilos: CATALOGO_DE_ESTILOS.map((e) => ({ clave: e.clave, quitar: true })) } } } as Plantilla
    const s = await ejecutarCodigoV(M.P, encargo() as never, sinCatalogo, paso)
    expect(M.llamadas.imagen).toBe(3)
    expect(art(s).prueba_de_estilos).toBeUndefined()
    expect((s.res.fichas ?? []).some((f) => /no hay 2 estilos del catálogo/.test(f.que ?? ''))).toBe(true)
  })
  it('🔴 en FINAL no hay prueba (es del borrador: el dueño elige antes de fabricar)', async () => {
    const M = crearMemoria({})
    const e = encargo()
    ;(e.estado_del_motor.artefactos as Record<string, unknown>).aprobacion_propuestas = { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P1', ronda: 1 } }
    ;(e.estado_del_motor.artefactos as Record<string, unknown>).guion = { version: 1, version_consumida: 0, datos: hoja('el plato en la mesa') }
    const s = await ejecutarCodigoV(M.P, e as never, conPrueba({ encendido: true }), paso)
    expect(art(s).prueba_de_estilos).toBeUndefined()
    expect(M.llamadas.imagenCalidades.some((x) => x.prompt.includes('Style layer:'))).toBe(false)
  })
})

describe('M3 · el lector de la tarjeta (la prueba llega a la decisión del dueño)', () => {
  const v = (clave: string, u: unknown, propuesta: unknown = 'P1') => ({ clave, nombre: cat(clave).nombre, propuesta, url: u, costo_usd: 0.014 })
  it('🔴 solo versiones con imagen y estilo; con menos de 2, no va; propuesta rara → null', () => {
    expect(pruebaDeEstilosDeLaTarjeta({ propuesta: 'P1', plano: 1, versiones: [v('cine', 'https://x/1.png'), v('documental', null), v('foto_producto', 'https://x/3.png', 'raro')] })).toEqual({
      prueba_de_estilos: { propuesta: 'P1', plano: 1, versiones: [{ clave: 'cine', nombre: cat('cine').nombre, propuesta: 'P1', imagen_url: 'https://x/1.png' }, { clave: 'foto_producto', nombre: cat('foto_producto').nombre, propuesta: null, imagen_url: 'https://x/3.png' }] },
    })
    expect(pruebaDeEstilosDeLaTarjeta({ propuesta: 'P1', plano: 1, versiones: [v('cine', 'https://x/1.png'), v('documental', null)] })).toEqual({})
    expect(pruebaDeEstilosDeLaTarjeta({ propuesta: 'X', plano: 1, versiones: [v('cine', 'https://x/1.png'), v('documental', 'https://x/2.png')] })).toEqual({})
    expect(pruebaDeEstilosDeLaTarjeta(undefined)).toEqual({})
  })
  it('🔴 de punta a punta: lo que deja el paso es lo que lee la tarjeta; sin prueba, la tarjeta no trae el campo', async () => {
    const paso = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
    const M = crearMemoria({})
    const enc = {
      id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
      estado_del_motor: { ultimo: 1, pasos_ejecutados: 4, gasto_usd: 1, vueltas: {}, fichas: [], artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        propuestas_video: { version: 1, version_consumida: 0, datos: { ronda: 1, citas: '', avisos: [], propuestas: [
          { id: 'P1', nombre: 'P1', concepto: '', segundos: 3, red: 'instagram', objetivo: '', por_que: '', texto: '', guion: { planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'el plato' }], segundos: 3, personajes: [], estilo: { clave: 'cine' } } },
          { id: 'P2', nombre: 'P2', concepto: '', segundos: 3, red: 'instagram', objetivo: '', por_que: '', texto: '', guion: { planos: [{ n: 1, desde: 0, hasta: 3, se_ve: 'la calle' }], segundos: 3, personajes: [], estilo: { clave: 'documental' } } },
        ] } },
      } } as unknown as Estado,
    }
    const s = await ejecutarCodigoV(M.P, enc as never, conPrueba({ encendido: true, cuantos: 2 }), paso)
    const motor = { ...enc.estado_del_motor, artefactos: { ...enc.estado_del_motor.artefactos, imagenes_clave: { version: 1, version_consumida: 0, datos: s.res.artefacto } } }
    const t = propuestasDeLaDecision({ id: 'enc-1', brief_id: 'F1' }, motor as never, null)!
    expect(t.prueba_de_estilos).toEqual({ propuesta: 'P1', plano: 1, versiones: [
      { clave: 'cine', nombre: cat('cine').nombre, propuesta: 'P1', imagen_url: 'https://img.test/3.png' },
      { clave: 'documental', nombre: cat('documental').nombre, propuesta: 'P2', imagen_url: 'https://img.test/4.png' },
    ] })
    const sinPrueba = { ...motor, artefactos: { ...motor.artefactos, imagenes_clave: { version: 1, version_consumida: 0, datos: { ...(s.res.artefacto as object), prueba_de_estilos: undefined } } } }
    expect('prueba_de_estilos' in propuestasDeLaDecision({ id: 'enc-1', brief_id: 'F1' }, sinPrueba as never, null)!).toBe(false)
  })
})
