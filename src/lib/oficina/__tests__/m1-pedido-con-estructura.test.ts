/**
 * 29-nov · Sprint 3 · M1 (CC1) · el pedido al modelo con estructura (informe de los 30 reels + OpenMontage A1 y A2):
 *  · «## Lo que no cambia» de la hoja va IDÉNTICO en cada imagen clave y cada clip (el modelo no ve el plano anterior);
 *  · la ficha técnica del plano va arriba del texto del clip;
 *  · la hoja pide los 5 aspectos de la toma, tramos por segundo y que la mesa relea su hoja antes de entregarla.
 * US$ 0: puro y con la memoria falsa.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, RELEER_LA_HOJA, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion } from '../video/guion'
import { bloqueDeLoQueNoCambia, pedidosDeImagenClave, PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, type PlanoDeLaHoja } from '../video/imagen-clave'
import { cabeceraDelClip, fichaTecnicaDelClip, loQueNoCambiaDelClip, pedidosPorPlano, textoDelClip, TOPE_DEL_TEXTO_DEL_CLIP } from '../video/planos'
import type { Estado, Paso } from '../tipos'
import { FOTOS, crearMemoria } from './memoria'
import { armarPedidoDePlano } from '../../video/parametros'

const NO_CAMBIA = 'Lugar: terraza de madera frente al mar · Luz: mañana lateral, cálida · Paleta: morado, turquesa, naranja · Regla general: física y peso reales'
const HOJA = [
  '## Lo que no cambia',
  NO_CAMBIA,
  '## Plano 1 · 0–3 s',
  'Rol: captar',
  'Se ve: el bowl humeante en la mesa',
  'Prompt de video: from the key frame',
  '[0–2 s] slow push-in as steam rises from the bowl',
  '[2–3 s] a hand enters frame and lifts the spoon',
  '## Plano 2 · 3–8 s',
  'Rol: situar',
  'Se ve: la terraza con el mar detrás',
  '## Audio',
  'olas',
  '## Pie',
  'pie',
  '## Etiquetas',
  '#a',
].join('\n')

describe('la hoja trae «## Lo que no cambia»', () => {
  it('🔴 el traductor lo guarda tal cual y NO lo cuenta como plano', () => {
    const g = traducirGuion(HOJA)
    expect(g.ok).toBe(true)
    expect(g.planos).toHaveLength(2)
    expect(g.no_cambia).toBe(NO_CAMBIA)
  })
  it('acepta «## Lo fijo» y «## Constantes»; sin la sección no hay nada (no se inventa)', () => {
    expect(traducirGuion(HOJA.replace('## Lo que no cambia', '## Lo fijo')).no_cambia).toBe(NO_CAMBIA)
    expect(traducirGuion(HOJA.replace('## Lo que no cambia', '## Constantes de la pieza')).no_cambia).toBe(NO_CAMBIA)
    const sin = traducirGuion(HOJA.replace(`## Lo que no cambia\n${NO_CAMBIA}\n`, ''))
    expect(sin.ok).toBe(true)
    expect(sin.no_cambia).toBeUndefined()
  })
  it('🔴 los tramos por segundo del «Prompt de video» llegan enteros (un renglón por tramo)', () => {
    const p1 = traducirGuion(HOJA).planos[0]
    expect(p1.prompt_video).toContain('[0–2 s] slow push-in as steam rises from the bowl')
    expect(p1.prompt_video).toContain('[2–3 s] a hand enters frame and lifts the spoon')
  })
})

describe('las imágenes clave llevan lo que no cambia, idéntico en todas', () => {
  const planos: PlanoDeLaHoja[] = [
    { n: 1, desde: 0, hasta: 3, se_ve: 'el bowl' },
    { n: 2, desde: 3, hasta: 8, se_ve: 'la terraza', estado_final: 'la mesa llena' },
  ]
  it('🔴 cada arranque y cada cierre trae el MISMO bloque', () => {
    const { pedidos } = pedidosDeImagenClave({ planos, aptas: [], proporcion: '9:16', no_cambia: NO_CAMBIA })
    const bloque = bloqueDeLoQueNoCambia(NO_CAMBIA)
    expect(bloque).toBe(`Fixed for every shot of this piece (keep it identical): ${NO_CAMBIA}`)
    for (const q of pedidos) expect(q.prompt).toContain(bloque)
    expect(pedidos[1].prompt_cierre).toContain(bloque)
  })
  it('sin «Lo que no cambia» el prompt es el de siempre', () => {
    const con = pedidosDeImagenClave({ planos, aptas: [], proporcion: '9:16', no_cambia: '   ' }).pedidos
    const sin = pedidosDeImagenClave({ planos, aptas: [], proporcion: '9:16' }).pedidos
    expect(con.map((q) => q.prompt)).toEqual(sin.map((q) => q.prompt))
    expect(sin[0].prompt).not.toContain('Fixed for every shot')
  })
})

describe('el texto de cada clip: ficha técnica arriba y lo que no cambia', () => {
  const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
  const guion = { ...traducirGuion(HOJA), texto: 'guion' }
  const pedidos = () => (pedidosPorPlano({ guion, brief, fotos: [], clave: 'enc1:F1:v1', relacion: '9:16' }) as { ok: true; pedidos: Array<{ n: number; prompt: string }> }).pedidos
  it('🔴 cada clip empieza con su ficha técnica (plano N de M, segundos, una toma) y trae el bloque idéntico', () => {
    const p = pedidos()
    expect(p[0].prompt.startsWith('Shot 1 of 2 · 3 s · one continuous take, no cuts inside this shot.')).toBe(true)
    expect(p[1].prompt.startsWith('Shot 2 of 2 · 5 s · one continuous take, no cuts inside this shot.')).toBe(true)
    const bloque = `Fixed for every shot of this piece (keep it identical): ${NO_CAMBIA}`
    for (const x of p) expect(x.prompt).toContain(bloque)
    // lo del plano sigue al final, entero
    expect(p[1].prompt.endsWith('la terraza con el mar detrás Audio: olas')).toBe(true)
  })
  it('🔴 (🔴 de CC6) un «Lo que no cambia» que no entra en el tope sale ENTERO (nada se recorta) y el texto del plano llega completo', () => {
    const largo = 'x'.repeat(TOPE_DEL_TEXTO_DEL_CLIP)
    const p = (pedidosPorPlano({ guion: { ...guion, no_cambia: largo }, brief, fotos: [], clave: 'k', relacion: '9:16' }) as { ok: true; pedidos: Array<{ prompt: string; fuera_del_texto?: string[] }> }).pedidos
    for (const x of p) {
      expect(x.prompt).not.toContain('xxxx')
      expect(x.fuera_del_texto).toEqual(['lo_que_no_cambia'])
      expect(x.prompt.length).toBeLessThanOrEqual(TOPE_DEL_TEXTO_DEL_CLIP)
    }
    expect(p[1].prompt).toBe(['Shot 2 of 2 · 5 s · one continuous take, no cuts inside this shot.', 'la terraza con el mar detrás Audio: olas'].join('\n\n'))
    // si entra, va entero y no se marca nada
    expect(pedidos().every((x) => !('fuera_del_texto' in x))).toBe(true)
  })
  it('🔴 con la ficha de personajes larga: primero sale lo que no cambia, después la ficha técnica; el texto del plano nunca', () => {
    const plano = 'p'.repeat(1500)
    const ficha_tecnica = fichaTecnicaDelClip({ n: 1 }, { total: 2, segundos: 4 })
    const no_cambia = loQueNoCambiaDelClip('Lugar: terraza')
    // todo entra: personajes, ficha técnica, lo que no cambia, plano (la ficha de personajes la pone delante el pedido, como en main)
    expect(textoDelClip({ plano, ficha_tecnica, no_cambia, personajes: 'c'.repeat(100) })).toEqual({ texto: [`${ficha_tecnica}\n${no_cambia}`, plano].join('\n\n'), fuera: [] })
    // no entra lo que no cambia
    const justo = TOPE_DEL_TEXTO_DEL_CLIP - plano.length - ficha_tecnica.length - 4
    expect(textoDelClip({ plano, ficha_tecnica, no_cambia, personajes: 'c'.repeat(justo) })).toEqual({ texto: [ficha_tecnica, plano].join('\n\n'), fuera: ['lo_que_no_cambia'] })
    // tampoco la ficha técnica
    expect(textoDelClip({ plano, ficha_tecnica, no_cambia, personajes: 'c'.repeat(justo + 1) })).toEqual({ texto: plano, fuera: ['lo_que_no_cambia', 'ficha_tecnica'] })
    // sin «Lo que no cambia», solo la ficha técnica se marca
    expect(textoDelClip({ plano, ficha_tecnica, no_cambia: '', personajes: 'c'.repeat(justo + 1) }).fuera).toEqual(['ficha_tecnica'])
  })
  it('🔴 el tope es el que valida el pedido del modelo: con él pasa, con un carácter más no', () => {
    const pedido = (n: number) => armarPedidoDePlano({ prompt: 'a'.repeat(n), formato: 'reel', segundos: 4, resolucion: '720p', relacion: '9:16', audio: true, fotos: [] })
    expect(pedido(TOPE_DEL_TEXTO_DEL_CLIP).ok).toBe(true)
    expect(pedido(TOPE_DEL_TEXTO_DEL_CLIP + 1).ok).toBe(false)
  })
  it('el bloque de lo que no cambia es el mismo en el clip y en la imagen clave', () => {
    expect(loQueNoCambiaDelClip(NO_CAMBIA)).toBe(bloqueDeLoQueNoCambia(NO_CAMBIA))
    expect(loQueNoCambiaDelClip('  ')).toBe('')
  })
  it('sin «Lo que no cambia», solo la ficha técnica', () => {
    expect(cabeceraDelClip({ n: 3 }, { total: 4, segundos: 2 })).toBe('Shot 3 of 4 · 2 s · one continuous take, no cuts inside this shot.')
  })
})

describe('la hoja que se le pide a la mesa', () => {
  for (const propuestas of [1, 3]) {
    const c = convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas })
    it(`🔴 ${propuestas} propuesta(s): pide «## Lo que no cambia», los 5 aspectos, tramos por segundo y releer la hoja`, () => {
      expect(c).toContain('## Lo que no cambia')
      expect(c).toContain('Lugar: … · Luz: … · Paleta: … · Producto:')
      expect(c).toContain('sus 5 partes: el sujeto con sus rasgos, lo que hace, la escena, dónde está en el cuadro y su profundidad (adelante, medio, fondo) y la cámara (altura, ángulo, lente, foco)')
      expect(c).toContain('por tramos de segundos dentro del plano, cada tramo con cámara + acción + escenario')
      expect(c).toContain(RELEER_LA_HOJA)
      // la sección va antes del primer plano
      // el encabezado de la sección (desde M8 la frase de arranque también nombra «## Lo que no cambia»)
      const seccion = c.indexOf('## Lo que no cambia   (opcional')
      expect(seccion).toBeGreaterThan(-1)
      expect(seccion).toBeLessThan(c.indexOf('## Plano 1 · 0–3 s'))
    })
  }
  it('el ejemplo de tramos no lleva «:» (el traductor cortaría el renglón como si fuera otra etiqueta)', () => {
    const ej = /«(\[0–2 s\][^»]*)»/.exec(convencionDelGuion())?.[1] ?? ''
    expect(ej).not.toBe('')
    expect(ej).not.toContain(':')
  })
})

// ───────────────────────── el paso de imágenes clave lee «Lo que no cambia» de cada propuesta y del guion aprobado
const PASO = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
const PASO_FINAL: Paso = { ...PASO, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
const hoja = (n: number, desde: number, hasta: number): PlanoDeLaHoja => ({ n, desde, hasta, se_ve: `escena ${n}` })
function encargo(fase: 'propuesta' | 'aprobada') {
  const ps = [
    { id: 'P1', guion: { planos: [hoja(1, 0, 3), hoja(2, 3, 6)], segundos: 6, no_cambia: 'Lugar: P1-terraza' } },
    { id: 'P2', guion: { planos: [hoja(1, 0, 3)], segundos: 3, no_cambia: 'Lugar: P2-cocina' } },
  ].map((p) => ({ ...p, nombre: p.id, concepto: '', segundos: p.guion.segundos, red: 'instagram', objetivo: '', por_que: '', texto: '' }))
  return {
    id: 'enc-1', client_id: 'cli-1', familia: 'video_mesa', dry_run: false,
    estado_del_motor: {
      ultimo: 1, pasos_ejecutados: 4, gasto_usd: 1, vueltas: {}, fichas: [],
      artefactos: {
        encargo: { version: 1, version_consumida: 1, datos: { brief: { texto: 'FILA', red: 'instagram' }, proporcion: '9:16', F: { fotos: FOTOS } } },
        propuestas_video: { version: 1, version_consumida: 0, datos: { ronda: 1, propuestas: ps, citas: '', avisos: [] } },
        ...(fase === 'aprobada' ? {
          aprobacion_propuestas: { version: 1, version_consumida: 0, datos: { estado: 'aprobada', propuesta_id: 'P2', ronda: 1 } },
          guion: { version: 1, version_consumida: 0, datos: { planos: ps[1].guion.planos, no_cambia: 'Lugar: P2-cocina' } },
        } : {}),
      },
    } as unknown as Estado,
  }
}

describe('el paso imagenes_clave', () => {
  it('🔴 en el borrador, cada propuesta pide sus imágenes con SU «Lo que no cambia» (no el de otra)', async () => {
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, encargo('propuesta') as never, VIDEO_MESA, PASO)
    const prompts = M.llamadas.imagenCalidades.map((x) => x.prompt)
    expect(prompts.filter((p) => p.includes('Lugar: P1-terraza')).length).toBeGreaterThanOrEqual(2)
    expect(prompts.filter((p) => p.includes('Lugar: P2-cocina')).length).toBeGreaterThanOrEqual(1)
    expect(prompts.some((p) => p.includes('Lugar: P1-terraza') && p.includes('Lugar: P2-cocina'))).toBe(false)
  })
  it('🔴 en la final, el guion aprobado lleva su «Lo que no cambia» a cada imagen', async () => {
    const M = crearMemoria({})
    await ejecutarCodigoV(M.P, encargo('aprobada') as never, VIDEO_MESA, PASO_FINAL)
    const prompts = M.llamadas.imagenCalidades.map((x) => x.prompt)
    expect(prompts.length).toBeGreaterThan(0)
    expect(prompts.every((p) => p.includes('Fixed for every shot of this piece (keep it identical): Lugar: P2-cocina'))).toBe(true)
  })
})
