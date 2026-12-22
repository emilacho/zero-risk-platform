/**
 * 22-dic · S4-05 (c) · ficha 05 del sprint 4 (literal): «Llevar `frases-de-ia.ts` del video al carrusel y al copy, y que proponga la reescritura
 * (el Humanizer sirve de referencia para esa parte). US$ 0 de API.»
 * Apagado por omisión (`limites.frases_de_ia.fuera_del_video`), solo avisa (sugerencia) y la propuesta es la exacta (sin modelo).
 */
import { describe, expect, it } from 'vitest'
import { chequeosDePost, type FuentesDelCliente } from '../chequeos'
import { chequeosDeLaminas, type ContextoDeChequeoLaminas } from '../laminas'
import { avisosDeFrasesDeIA, frasesDeIA, frasesDeIAFueraDelVideo, reescrituraPropuesta } from '../frases-de-ia'
import { abrirEncargo } from '../orquestador'
import { ejecutarCodigoL } from '../orquestador-laminas'
import { CARRUSEL_IG_V1 } from '../plantillas/carrusel-ig-v1'
import { POST_IMG } from '../plantillas/post-img'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { estadoInicial, type Paso, type Plantilla } from '../tipos'
import { BUENOS_PROMPTS, CLIENTE, FICHAS_VACIAS, PARTE, crearMemoria, correr, direccionGenerada, observacion, type Guion } from './memoria'

const F: FuentesDelCliente = { palabras_prohibidas: [], telefonos: [], handles: [], precios: [], competidores: [], registro: 'tuteo' }
const LIM = { pie_de_foto_max: 2200, hashtags_max: 30, limites_verificados: true }
const LISTA = frasesDeIA({})
const post = (pie: string, extra: Partial<Parameters<typeof chequeosDePost>[0]> = {}) => chequeosDePost({ pieza: { pie_de_foto: pie, hashtags: [] }, fuentes: F, limites: LIM, ...extra })
const deIA = <T extends { contra_que?: string }>(fs: T[]) => fs.filter((f) => /suenan a IA/.test(f.contra_que ?? ''))

describe('el interruptor', () => {
  it('🔴 apagado salvo `fuera_del_video: true` exacto', () => {
    for (const l of [undefined, null, {}, { frases_de_ia: {} }, { frases_de_ia: { fuera_del_video: 'true' } }, { frases_de_ia: { fuera_del_video: 1 } }, { frases_de_ia: true }]) expect(frasesDeIAFueraDelVideo(l as never), JSON.stringify(l)).toBeNull()
    expect(frasesDeIAFueraDelVideo({ frases_de_ia: { fuera_del_video: true } })).toEqual(LISTA)
  })
  it('🔴 encendido respeta lo que la plantilla suma y quita', () => {
    const l = frasesDeIAFueraDelVideo({ frases_de_ia: { fuera_del_video: true, sumar: ['a otro nivel'], quitar: ['en definitiva'] } })!
    expect(l).toContain('a otro nivel')
    expect(l).not.toContain('en definitiva')
  })
})

describe('la reescritura exacta (sin modelo)', () => {
  it('🔴 quita la muletilla y la coma, y vuelve a poner la mayúscula', () => {
    expect(reescrituraPropuesta('La verdad es que, nuestro ceviche se hace al momento.', { corto: false })).toBe('Nuestro ceviche se hace al momento.')
    expect(reescrituraPropuesta('Sin lugar a dudas el mejor encebollado. En definitiva, ven.', { corto: false })).toBe('El mejor encebollado. Ven.')
  })
  it('🔴 con tildes y mayúsculas: «¿Por qué importa?» y «Al final del día»', () => {
    expect(reescrituraPropuesta('¿Por qué importa? Porque abrimos a las 7.', { corto: false })).toBe('Porque abrimos a las 7.')
    expect(reescrituraPropuesta('Al final del día, lo que cuenta es el sabor.', { corto: false })).toBe('Lo que cuenta es el sabor.')
  })
  it('🔴 quita la pregunta que se contesta sola y el rótulo con dos puntos', () => {
    expect(reescrituraPropuesta('¿El resultado? Camarones frescos cada mañana.', { corto: false })).toBe('Camarones frescos cada mañana.')
    expect(reescrituraPropuesta('Lo mejor: el patacón recién hecho.', { corto: false })).toBe('El patacón recién hecho.')
    expect(reescrituraPropuesta('Ven hoy. El secreto: la sal prieta.', { corto: false })).toBe('Ven hoy. La sal prieta.')
  })
  it('🔴 la raya solo se cambia en el texto corto y respeta el rango entre números', () => {
    expect(reescrituraPropuesta('Encebollado — recién hecho', { corto: true })).toBe('Encebollado, recién hecho')
    expect(reescrituraPropuesta('Encebollado — recién hecho', { corto: false })).toBeNull()
    expect(reescrituraPropuesta('Abierto 8 – 17h', { corto: true })).toBeNull()
  })
  it('🔴 lo que pide juicio NO se reescribe (contraste, «desbloquea»): null', () => {
    expect(reescrituraPropuesta('No es solo comida, es una experiencia.', { corto: false })).toBeNull()
    expect(reescrituraPropuesta('Desbloquea tu antojo.', { corto: false })).toBeNull()
    expect(reescrituraPropuesta('Ceviche de camarón a US$ 7.', { corto: false })).toBeNull()
  })
  it('🔴 una muletilla dentro de otra palabra no se toca', () => {
    expect(reescrituraPropuesta('Encantadoras conclusiones en definitivamente nada.', { corto: false })).toBeNull()
    // la muletilla pegada al final de otra palabra («bi-en conclusión») tampoco
    expect(reescrituraPropuesta('Bien conclusión: hoy abrimos.', { corto: false })).toBeNull()
  })
})

describe('el aviso', () => {
  it('🔴 frase hallada + propuesta exacta en la misma ficha', () => {
    const a = avisosDeFrasesDeIA('el pie del post', 'La verdad es que el ceviche está listo.', LISTA, { corto: false })
    expect(a).toHaveLength(1)
    expect(a[0].que).toContain('«la verdad es que»')
    expect(a[0].propuesta).toContain('propuesta exacta (sin modelo): «El ceviche está listo.»')
  })
  it('🔴 forma sin reescritura exacta: avisa sin propuesta inventada', () => {
    const a = avisosDeFrasesDeIA('el pie del post', 'No es solo comida, es una experiencia.', LISTA, { corto: false })
    expect(a.map((x) => x.contra_que)).toContain('formas de frase que suenan a IA')
    expect(a.every((x) => !x.propuesta.includes('propuesta exacta'))).toBe(true)
  })
  it('🔴 texto limpio o vacío: nada', () => {
    expect(avisosDeFrasesDeIA('x', 'Ceviche de camarón, US$ 7, todos los días.', LISTA, { corto: false })).toEqual([])
    expect(avisosDeFrasesDeIA('x', '   ', LISTA, { corto: true })).toEqual([])
  })
})

describe('el copy del post (chequeosDePost)', () => {
  const PIE = 'La verdad es que, nuestro encebollado sale a las 7. Llámanos.'
  it('🔴 apagado (sin `frases_de_ia` o null): no hay ficha nueva, como hoy', () => {
    expect(deIA(post(PIE))).toEqual([])
    expect(deIA(post(PIE, { frases_de_ia: null }))).toEqual([])
  })
  it('🔴 encendido: sugerencia en «texto», nunca bloquea, con la propuesta', () => {
    const fs = deIA(post(PIE, { frases_de_ia: { lista: LISTA, donde: 'el pie del post', corto: false } }))
    expect(fs).toHaveLength(1)
    expect(fs[0]).toMatchObject({ donde: 'texto', gravedad: 'sugerencia', origen: 'chequeo' })
    expect(fs[0]).not.toHaveProperty('dura')
    expect(fs[0].que).toContain('el pie del post')
    expect(fs[0].propuesta).toContain('«Nuestro encebollado sale a las 7. Llámanos.»')
  })
  it('🔴 el llamado también se mira, con su propio nombre', () => {
    const fs = deIA(chequeosDePost({ pieza: { pie_de_foto: 'Encebollado a las 7.', hashtags: [], llamado: 'Desbloquea tu antojo' }, fuentes: F, limites: LIM, frases_de_ia: { lista: LISTA, donde: 'el pie del post', corto: false } }))
    expect(fs).toHaveLength(1)
    expect(fs[0].que).toContain('el llamado de el pie del post')
    expect(fs[0].que).toContain('«desbloquea»')
  })
  it('🔴 la raya en el pie (texto largo) no se avisa; en corto sí', () => {
    expect(deIA(post('Encebollado — recién hecho', { frases_de_ia: { lista: LISTA, donde: 'p', corto: false } }))).toEqual([])
    expect(deIA(post('Encebollado — recién hecho', { frases_de_ia: { lista: LISTA, donde: 'p', corto: true } }))).toHaveLength(1)
  })
})

describe('el carrusel (chequeosDeLaminas)', () => {
  const base = (extra: Partial<ContextoDeChequeoLaminas> = {}): ContextoDeChequeoLaminas => ({
    familia: 'carrusel', fuentes: F, limites: LIM, prohibidas_del_brief: [],
    texto_del_autor: { texto: 'Encebollado de la casa.', hashtags: [], acompanamiento: 'En definitiva, ven a probarlo.' },
    textos_de_laminas: ['Encebollado — recién hecho', 'Lo mejor: el patacón'],
    fuentes_de_cifras: [], imagen_generada: false, fonts_faltantes: [], imagenes_sin_lamina: [], fotos_reusadas: [],
    problemas_de_contrato: [], texto_fuera_del_autor: [], problemas_de_armado: [], problemas_de_kit: [], ...extra,
  })
  it('🔴 apagado: ni una ficha de IA, como hoy', () => {
    expect(deIA(chequeosDeLaminas(base()))).toEqual([])
    expect(deIA(chequeosDeLaminas(base({ frases_de_ia: null })))).toEqual([])
  })
  it('🔴 encendido: el pie, y cada texto de lámina (corto: la raya cuenta), todo sugerencia', () => {
    const fs = deIA(chequeosDeLaminas(base({ frases_de_ia: LISTA })))
    const ques = fs.map((f) => f.que).join('\n')
    expect(ques).toContain('el pie del carrusel trae frases')
    expect(ques).toContain('«en definitiva»')
    expect(ques).toContain('el texto de lámina «Encebollado — recién hecho»')
    expect(ques).toContain('el texto de lámina «Lo mejor: el patacón»')
    expect(fs.every((f) => f.gravedad === 'sugerencia' && f.donde === 'texto')).toBe(true)
    expect(fs.map((f) => f.propuesta).join('\n')).toContain('«Encebollado, recién hecho»')
    expect(fs.map((f) => f.propuesta).join('\n')).toContain('«El patacón»')
    expect(new Set(fs.map((f) => f.id)).size).toBe(fs.length)
  })
  it('🔴 el kit queda fuera aunque llegue la lista', () => {
    expect(deIA(chequeosDeLaminas(base({ familia: 'kit', frases_de_ia: LISTA })))).toEqual([])
  })
})

// ── el camino real: el lector del interruptor en cada proceso (post y carrusel) ──────────────────────────────
const conInterruptor = (p: Plantilla, v: unknown): Plantilla => {
  const c = JSON.parse(JSON.stringify(p)) as Plantilla
  ;(c.limites as Record<string, unknown>).frases_de_ia = { ...((c.limites as Record<string, unknown>).frases_de_ia as object), fuera_del_video: v }
  return c
}

describe('camino real · post de punta a punta (memoria, US$ 0)', () => {
  const indicesDe = (t: string) => [...t.matchAll(/índice (\d+)/g)].map((x) => Number(x[1]))
  const PIE = JSON.stringify({ pie_de_foto: 'La verdad es que, el ceviche sale a $7.00 hoy.', hashtags: [] })
  const guion: Guion = {
    paquete: () => ({ texto: 'material del portero' }), direccion_visual: () => ({ texto: direccionGenerada() }), prompts: () => ({ texto: BUENOS_PROMPTS }),
    mirar: (_n, t) => ({ texto: observacion(indicesDe(t)) }), texto: () => ({ texto: PIE }), revision_jefe: () => ({ texto: FICHAS_VACIAS }),
  }
  const correrCon = async (pl: Plantilla, pie?: string) => {
    const M = crearMemoria({ plantilla: pl })
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: true, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    await correr(M, id, pie ? { ...guion, texto: () => ({ texto: JSON.stringify({ pie_de_foto: pie, hashtags: [] }) }) } : guion)
    return M.encargos.get(id)!.estado_del_motor.fichas
  }
  it('🔴 la plantilla de hoy (sin interruptor) y con el interruptor en algo que no es `true`: ninguna ficha de IA', async () => {
    expect(deIA(await correrCon(POST_IMG))).toEqual([])
    expect(deIA(await correrCon(conInterruptor(POST_IMG, 'true')))).toEqual([])
  })
  it('🔴 encendido en la plantilla: la ficha llega al encargo, sugerencia, con la propuesta exacta', async () => {
    const fs = deIA(await correrCon(conInterruptor(POST_IMG, true)))
    expect(fs).toHaveLength(1)
    expect(fs[0]).toMatchObject({ origen: 'chequeo', donde: 'texto', gravedad: 'sugerencia' })
    expect(fs[0].que).toContain('el pie del post')
    expect(fs[0].propuesta).toContain('«El ceviche sale a $7.00 hoy.»')
  })
  it('🔴 el pie del post es texto largo: la raya no se avisa', async () => {
    expect(deIA(await correrCon(conInterruptor(POST_IMG, true), 'El ceviche — recién hecho — sale a $7.00 hoy.'))).toEqual([])
  })
})

describe('camino real · paso de controles del carrusel (ejecutarCodigoL)', () => {
  const PASO = CARRUSEL_IG_V1.pasos.find((p) => p.funcion === 'chequeos_laminas') as Paso
  const estado = (familia: 'carrusel' | 'kit') => {
    const e = estadoInicial()
    const art = (datos: Record<string, unknown>) => ({ datos, version: 1 }) as never
    e.artefactos = {
      encargo: art({ brief: { prohibido: [], texto: '' }, proporcion: '4:5', F: { fuentes: F, manual_texto: '', plan_texto: '' }, familia, plataforma: 'instagram', elementos: [] }),
      copy_carrusel: art({ texto_base: 'Encebollado de la casa.', pie_de_foto: 'En definitiva, ven a probarlo.', hashtags: [] }),
      laminas_armadas: art({ slides: [{ headline: 'Lo mejor: el patacón' }] }),
    }
    return e
  }
  const correrPaso = async (pl: Plantilla, familia: 'carrusel' | 'kit' = 'carrusel') => {
    const M = crearMemoria()
    const s = await ejecutarCodigoL(M.P, { id: 'enc-1', client_id: CLIENTE, dry_run: true, estado_del_motor: estado(familia) } as never, pl, PASO)
    return s.res.fichas ?? []
  }
  it('🔴 la plantilla de hoy: ninguna ficha de IA', async () => {
    expect(deIA(await correrPaso(CARRUSEL_IG_V1))).toEqual([])
  })
  it('🔴 encendido: el pie y el texto de la lámina, con su propuesta', async () => {
    const fs = deIA(await correrPaso(conInterruptor(CARRUSEL_IG_V1, true)))
    const ques = fs.map((f) => f.que).join(' | ')
    expect(ques).toContain('el pie del carrusel')
    expect(ques).toContain('el texto de lámina «Lo mejor: el patacón»')
    expect(fs.map((f) => f.propuesta).join(' | ')).toContain('«Ven a probarlo.»')
    expect(fs.every((f) => f.gravedad === 'sugerencia')).toBe(true)
  })
})
