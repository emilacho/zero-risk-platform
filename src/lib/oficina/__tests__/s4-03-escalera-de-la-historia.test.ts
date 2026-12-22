/**
 * 22-dic · Sprint 4 · S4-03 (a–e) · la escalera de la historia (CC1).
 * Ficha 03, cómo se usa (literal): «acumulativo (cada nivel conserva el anterior); ganchos también en el cuerpo (un desvío y su regreso); lo que está en juego atado
 * a quien mira; arco (tensión) ≠ bucle (pregunta que se abre y se cierra); nivel 5 = revisión hasta entender al 100 %».
 * Interruptor `limites.video.escalera_de_la_historia` (solo `true` exacto). Apagado = hoy. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { guionLegible, traducirGuion } from '../video/guion'
import { curvaDeTension, ESCALERA_DE_LA_PIEZA, escaleraDeclarada, escaleraEncendida, faltasDeLaEscalera, leerEscalera, leerNiveles, leerTension, LISTA_DE_REVISION_DEL_GUION, lineasDeLaEscalera, NIVELES_DE_LA_ESCALERA } from '../video/escalera'
import { convencionDelGuion, VOZ_DEL_GANCHO, type ParametrosDelVideo } from '../mesa/pedidos'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import type { Plantilla } from '../tipos'
import { escribirHoja } from '@/lib/cadena/hoja'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const SALTO = String.fromCharCode(10)
const EN_JUEGO = 'En juego: para quien cocina de noche y llega cansado · se ahorra media hora'
const PREGUNTA = 'Pregunta: «¿se puede cenar bien en 10 minutos?» · abre en plano 1 · cierra en plano 4'
const NIVELES = 'Niveles: los 6'
const CORTO = 'Niveles: hechos, gancho, en juego, claridad'
const ESTRUCTURA = (extra: string[] = [NIVELES, EN_JUEGO, PREGUNTA]) => ['## Estructura', 'Bloques: Gancho 0–3 s · Problema 3–6 s · Solución 6–9 s · Llamado 9–12 s', ...extra]
const ROLES = ['captar', 'situar', 'giro', 'conclusion']
const TENSIONES = ['sube', 'se mantiene', 'sube', 'se suelta']
const PLANOS = (o: { roles?: string[]; tensiones?: Array<string | null> } = {}) => [0, 1, 2, 3].flatMap((i) => [
  `## Plano ${i + 1} · ${i * 3}–${i * 3 + 3} s`,
  `Rol: ${(o.roles ?? ROLES)[i]}`,
  `Se ve: la cocina, momento ${i + 1}`,
  ...((o.tensiones ?? TENSIONES)[i] === null ? [] : [`Tensión: ${(o.tensiones ?? TENSIONES)[i]}`]),
])
const HOJA = (o: { estructura?: string[]; roles?: string[]; tensiones?: Array<string | null> } = {}) =>
  [...(o.estructura ?? ESTRUCTURA()), ...PLANOS(o), '## Audio', 'cuchillo en la tabla'].join(SALTO)

describe('S4-03 · leer la escalera', () => {
  it('🔴 «Tensión:» sube · se mantiene · se suelta (también «mantiene», «suelta», «baja»); otra cosa: ilegible', () => {
    expect(['sube', 'Se mantiene', 'mantiene', 'se suelta', 'suelta', 'Baja.'].map(leerTension)).toEqual(['sube', 'se_mantiene', 'se_mantiene', 'se_suelta', 'se_suelta', 'se_suelta'])
    for (const mal of ['alta', 'sube mucho', '', 'se sube']) expect(leerTension(mal), mal).toBe('ilegible')
  })
  it('🔴 «En juego: para … · …» y «Pregunta: «…» · abre en plano N · cierra en plano M» (viñetas y negrita admitidas)', () => {
    expect(leerEscalera(['- **En juego:** para quien cocina · se ahorra tiempo', PREGUNTA])).toEqual({
      en_juego: { para: 'quien cocina', gana_o_pierde: 'se ahorra tiempo' },
      pregunta: { texto: '¿se puede cenar bien en 10 minutos?', abre: 1, cierra: 4 },
    })
    expect(leerEscalera(['Pregunta: ¿y si no? · abre en el plano 2 · cierra en el plano 3']).pregunta).toEqual({ texto: '¿y si no?', abre: 2, cierra: 3 })
    expect(leerEscalera(['Bloques: x'])).toEqual({})
  })
  it('🔴 mal escritas: ilegible; con dos, vale la primera', () => {
    for (const mal of ['En juego: quien cocina · tiempo', 'En juego: para quien cocina', 'En juego: para a · b · c']) expect(leerEscalera([mal]).en_juego, mal).toBe('ilegible')
    for (const mal of ['Pregunta: ¿y? · abre en plano 1', 'Pregunta: ¿y? · cierra en plano 3 · abre en plano 1', 'Pregunta: · abre en plano 1 · cierra en plano 2', 'Pregunta: ¿y? · abre en plano uno · cierra en plano 2']) expect(leerEscalera([mal]).pregunta, mal).toBe('ilegible')
    expect(leerEscalera(['Pregunta: ¿y? · abre en plano 1 · cierra en plano 2 · y algo más']).pregunta).toBe('ilegible')
    expect(leerEscalera(['Pregunta: «» · abre en plano 1 · cierra en plano 2']).pregunta).toBe('ilegible')
    expect(leerEscalera([EN_JUEGO, 'En juego: para otro · otra cosa']).en_juego).toEqual({ para: 'quien cocina de noche y llega cansado', gana_o_pierde: 'se ahorra media hora' })
    expect(leerEscalera([PREGUNTA, 'Pregunta: ¿otra? · abre en plano 2 · cierra en plano 3']).pregunta).toEqual({ texto: '¿se puede cenar bien en 10 minutos?', abre: 1, cierra: 4 })
  })
  it('🔴 el interruptor vale solo con `true` exacto en `limites.video`', () => {
    expect(escaleraEncendida({ video: { escalera_de_la_historia: true } })).toBe(true)
    for (const x of [undefined, null, {}, { video: {} }, { video: { escalera_de_la_historia: 'true' } }, { escalera_de_la_historia: true }]) expect(escaleraEncendida(x), JSON.stringify(x)).toBe(false)
  })
})

describe('S4-03 · lo que le falta a la escalera', () => {
  const ESC = leerEscalera([NIVELES, EN_JUEGO, PREGUNTA])
  const P = (t: Array<string | undefined> = ['sube', 'se_mantiene', 'sube', 'se_suelta'], roles = ROLES) => t.map((x, i) => ({ n: i + 1, rol: roles[i], ...(x ? { tension: x as never } : {}) }))
  it('🔴 completa: nada', () => {
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(), tensionesIlegibles: [] })).toEqual([])
  })
  it('🔴 sin «En juego» o sin «Pregunta», o ilegibles', () => {
    expect(faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, pregunta: ESC.pregunta }, planos: P(), tensionesIlegibles: [] })).toEqual(['«## Estructura» no dice «En juego:» (para quién mira · qué gana o pierde)'])
    expect(faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, en_juego: 'ilegible', pregunta: ESC.pregunta }, planos: P(), tensionesIlegibles: [] })).toEqual(['«En juego:» va como «para <quién mira> · <qué gana o pierde>»'])
    expect(faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, en_juego: ESC.en_juego }, planos: P(), tensionesIlegibles: [] })).toEqual(['«## Estructura» no dice «Pregunta:» (la pregunta que abre la pieza, dónde abre y dónde cierra)'])
    expect(faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, en_juego: ESC.en_juego, pregunta: 'ilegible' }, planos: P(), tensionesIlegibles: [] })).toEqual(['«Pregunta:» va como «la pregunta · abre en plano N · cierra en plano M»'])
  })
  it('🔴 la pregunta abre antes de cerrar y se cierra dentro de la pieza', () => {
    const con = (abre: number, cierra: number) => faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, en_juego: ESC.en_juego, pregunta: { texto: 'q', abre, cierra } }, planos: P(), tensionesIlegibles: [] })
    expect(con(1, 4)).toEqual([])
    expect(con(2, 3)).toEqual([])
    for (const [a, c] of [[3, 3], [4, 2], [1, 5], [0, 2]]) expect(con(a, c)[0], `${a}-${c}`).toBe(`la pregunta abre en el plano ${a} y cierra en el ${c}: tiene que abrir antes de cerrar y cerrarse dentro de la pieza (planos 1 a 4)`)
  })
  it('🔴 el giro en el cuerpo: no vale en el primero ni en el último; con menos de 3 planos no se pide', () => {
    const giro = 'ningún plano del cuerpo (ni el primero ni el último) tiene «Rol: giro» (un desvío y su regreso; no es un 2.º gancho)'
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(undefined, ['giro', 'situar', 'informar', 'conclusion']), tensionesIlegibles: [] })).toContain(giro)
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(undefined, ['captar', 'situar', 'informar', 'giro']), tensionesIlegibles: [] })).toContain(giro)
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(undefined, ['captar', 'giro', 'informar', 'conclusion']), tensionesIlegibles: [] })).not.toContain(giro)
    const tres = faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, en_juego: ESC.en_juego, pregunta: { texto: 'q', abre: 1, cierra: 3 } }, planos: P(['sube', 'se_mantiene', 'se_suelta'], ['captar', 'informar', 'conclusion']), tensionesIlegibles: [] })
    expect(tres).toEqual([giro])
    const dos = faltasDeLaEscalera({ escalera: { niveles: ESC.niveles, en_juego: ESC.en_juego, pregunta: { texto: 'q', abre: 1, cierra: 2 } }, planos: P(['sube', 'se_suelta'], ['captar', 'conclusion']), tensionesIlegibles: [] })
    expect(dos).toEqual([])
  })
  it('🔴 la tensión: en cada plano, legible, y sube en uno y se suelta en uno posterior', () => {
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['sube', undefined, undefined, 'se_suelta']), tensionesIlegibles: [] })).toEqual(['los planos 2, 3 no dicen «Tensión:» (sube | se mantiene | se suelta)'])
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['sube', undefined, 'sube', 'se_suelta']), tensionesIlegibles: [2] })).toEqual(['el plano 2 no escribe «Tensión:» como sube, se mantiene o se suelta'])
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['sube', undefined, 'se_mantiene', undefined]), tensionesIlegibles: [] })).toEqual(['los planos 2, 4 no dicen «Tensión:» (sube | se mantiene | se suelta)'])
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['sube', 'sube', 'se_mantiene', 'se_mantiene']), tensionesIlegibles: [4] })).toEqual(['el plano 4 no escribe «Tensión:» como sube, se mantiene o se suelta'])
    const arco = 'la tensión tiene que subir en algún plano y soltarse en uno posterior (el arco)'
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['se_suelta', 'sube', 'se_mantiene', 'se_mantiene']), tensionesIlegibles: [] })).toEqual([arco])
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['se_mantiene', 'se_mantiene', 'se_mantiene', 'se_suelta']), tensionesIlegibles: [] })).toEqual([arco])
    expect(faltasDeLaEscalera({ escalera: ESC, planos: P(['se_suelta', 'sube', 'se_mantiene', 'se_suelta']), tensionesIlegibles: [] })).toEqual([])
  })
})

describe('S4-03 · AJUSTE 16:25Z · los niveles son guía: la mesa los declara y se comprueba solo lo declarado', () => {
  const P = (t: Array<string | undefined>, roles = ROLES) => t.map((x, i) => ({ n: i + 1, rol: roles[i], ...(x ? { tension: x as never } : {}) }))
  const CUATRO: Array<string | undefined> = [undefined, undefined, undefined, undefined]
  const SIN_GIRO = ['captar', 'situar', 'informar', 'conclusion']
  it('🔴 «Niveles:» se lee en su orden, con el sello siempre; «los 6» o «todos» son los 6', () => {
    for (const x of ['los 6', 'Los seis niveles', 'todos', '6', 'todos los niveles']) expect(leerNiveles(x), x).toEqual([...NIVELES_DE_LA_ESCALERA])
    expect(leerNiveles('hechos, gancho, en juego, claridad')).toEqual(['hechos', 'gancho', 'en_juego', 'claridad', 'sello'])
    expect(leerNiveles('**claridad y hechos**')).toEqual(['hechos', 'claridad', 'sello'])
    expect(leerNiveles('en juego · arco (con su pregunta); el sello del manual')).toEqual(['en_juego', 'arco', 'sello'])
    expect(leerNiveles('lo que está en juego; ganchos')).toEqual(['gancho', 'en_juego', 'sello'])
    expect(leerNiveles('sello')).toEqual(['sello'])
    // CC7 e04 · cada nivel también con su artículo
    expect(leerNiveles('los hechos, el arco, la claridad')).toEqual(['hechos', 'arco', 'claridad', 'sello'])
    for (const mal of ['', '()', 'hechos, tensión', 'hechos, ritmo', 'los 5']) expect(leerNiveles(mal), mal).toBe('ilegible')
    expect(leerEscalera(['- **Niveles:** hechos, claridad', 'Niveles: los 6']).niveles).toEqual(['hechos', 'claridad', 'sello'])
  })
  it('🔴 sin «Niveles:» o ilegible: es lo único que falta (no se adivina qué comprobar)', () => {
    expect(faltasDeLaEscalera({ escalera: {}, planos: P(CUATRO), tensionesIlegibles: [] })).toEqual(['«## Estructura» no dice «Niveles:» (qué niveles de la escalera aplica la pieza: hechos, gancho, en juego, arco, claridad, sello; o «los 6»)'])
    expect(faltasDeLaEscalera({ escalera: { niveles: 'ilegible', en_juego: 'ilegible' }, planos: P(CUATRO), tensionesIlegibles: [2] })).toEqual(['«Niveles:» va como una lista de hechos, gancho, en juego, arco, claridad y sello (o «los 6»)'])
  })
  it('🔴 solo lo declarado: sin «arco» no hace falta pregunta ni tensión; sin los 6, ni giro (aunque diga «gancho»); sin «en juego», ni su línea', () => {
    const corto = leerEscalera([CORTO, EN_JUEGO])
    expect(faltasDeLaEscalera({ escalera: corto, planos: P(CUATRO), tensionesIlegibles: [3] })).toEqual([])
    // Lenovo 16:55Z · el giro no va atado a «gancho»: el corto de producto u oferta no lo pide
    expect(faltasDeLaEscalera({ escalera: corto, planos: P(CUATRO, SIN_GIRO), tensionesIlegibles: [] })).toEqual([])
    const cinco = leerEscalera(['Niveles: hechos, gancho, en juego, arco, sello', EN_JUEGO, PREGUNTA])
    expect(faltasDeLaEscalera({ escalera: cinco, planos: P(['sube', 'se_mantiene', 'sube', 'se_suelta'], SIN_GIRO), tensionesIlegibles: [] })).toEqual([])
    const seis = leerEscalera(['Niveles: hechos, gancho, en juego, arco, claridad', EN_JUEGO, PREGUNTA])
    expect(faltasDeLaEscalera({ escalera: seis, planos: P(['sube', 'se_mantiene', 'sube', 'se_suelta'], SIN_GIRO), tensionesIlegibles: [] })).toEqual(['ningún plano del cuerpo (ni el primero ni el último) tiene «Rol: giro» (un desvío y su regreso; no es un 2.º gancho)'])
    expect(faltasDeLaEscalera({ escalera: leerEscalera([CORTO]), planos: P(CUATRO), tensionesIlegibles: [] })).toEqual(['«## Estructura» no dice «En juego:» (para quién mira · qué gana o pierde)'])
    const minimo = leerEscalera(['Niveles: hechos, claridad', 'En juego: mal escrito', 'Pregunta: mal'])
    expect(faltasDeLaEscalera({ escalera: minimo, planos: P(CUATRO, SIN_GIRO), tensionesIlegibles: [1] })).toEqual([])
    const conArco = leerEscalera(['Niveles: arco', PREGUNTA])
    expect(faltasDeLaEscalera({ escalera: conArco, planos: P(CUATRO, SIN_GIRO), tensionesIlegibles: [] })).toEqual(['los planos 1, 2, 3, 4 no dicen «Tensión:» (sube | se mantiene | se suelta)'])
    expect(faltasDeLaEscalera({ escalera: leerEscalera(['Niveles: gancho']), planos: P(CUATRO), tensionesIlegibles: [] })).toEqual([])
  })
  it('🔴 la hoja corta (hechos, gancho, en juego, claridad): pasa sin pregunta ni tensión, guarda solo lo declarado y la hoja legible lo muestra', () => {
    const g = traducirGuion(HOJA({ estructura: ESTRUCTURA([CORTO, EN_JUEGO, PREGUNTA]), roles: SIN_GIRO }), { escaleraDeLaHistoria: true })
    expect(g.ok).toBe(true)
    expect(g.escalera).toEqual({ niveles: ['hechos', 'gancho', 'en_juego', 'claridad', 'sello'], en_juego: { para: 'quien cocina de noche y llega cansado', gana_o_pierde: 'se ahorra media hora' } })
    expect(g.planos.some((p) => p.tension)).toBe(false)
    const l = guionLegible(g)
    expect(l).toContain('Niveles de la escalera: hechos, gancho, en juego, claridad, sello')
    expect(l).toContain('En juego: para quien cocina de noche y llega cansado')
    expect(l.includes('Pregunta:') || l.includes('Curva de tensión') || l.includes('Tensión:')).toBe(false)
    const sinTension = traducirGuion(HOJA({ estructura: ESTRUCTURA([CORTO, EN_JUEGO]), tensiones: [null, null, null, null] }), { escaleraDeLaHistoria: true })
    expect(sinTension.ok && sinTension.escalera?.niveles).toEqual(['hechos', 'gancho', 'en_juego', 'claridad', 'sello'])
  })
  it('🔴 la escalera guardada lleva solo lo declarado; una línea declarada mal escrita no se guarda (n16, n18)', () => {
    expect(escaleraDeclarada(leerEscalera(['Niveles: hechos, claridad', EN_JUEGO, PREGUNTA]))).toEqual({ niveles: ['hechos', 'claridad', 'sello'] })
    const g = traducirGuion(HOJA({ estructura: ESTRUCTURA(['Niveles: hechos, gancho, claridad', EN_JUEGO]) }), { escaleraDeLaHistoria: true })
    expect(g.ok && g.escalera).toEqual({ niveles: ['hechos', 'gancho', 'claridad', 'sello'] })
    expect(guionLegible(g)).not.toContain('En juego:')
    expect(escaleraDeclarada(leerEscalera([NIVELES, 'En juego: mal escrito', PREGUNTA]))).toBeNull()
    expect(escaleraDeclarada(leerEscalera([NIVELES, EN_JUEGO, 'Pregunta: mal']))).toBeNull()
    expect(escaleraDeclarada(leerEscalera([EN_JUEGO, PREGUNTA]))).toBeNull()
  })
  it('🔴 sin «Niveles:» la hoja vuelve a la mesa pidiéndolos; sin preguntas, va sin escalera', () => {
    const g = traducirGuion(HOJA({ estructura: ESTRUCTURA([EN_JUEGO, PREGUNTA]) }), { escaleraDeLaHistoria: true })
    expect(g.ok).toBe(false)
    expect(g.pregunta).toContain('no dice «Niveles:»')
    const sin = traducirGuion(HOJA({ estructura: ESTRUCTURA([EN_JUEGO, PREGUNTA]) }), { escaleraDeLaHistoria: true, maxPreguntas: 0 })
    expect(sin.ok && sin.escalera).toBeUndefined()
    expect(sin.planos.some((p) => p.tension)).toBe(false)
  })
})

describe('S4-03 · la hoja (traducirGuion) y quién la lee (guionLegible)', () => {
  it('🔴 encendido y completa: la escalera y la tensión de cada plano; la hoja legible las muestra con la curva', () => {
    const g = traducirGuion(HOJA(), { escaleraDeLaHistoria: true })
    expect(g.ok).toBe(true)
    expect(g.escalera).toEqual({ niveles: [...NIVELES_DE_LA_ESCALERA], ...leerEscalera([EN_JUEGO, PREGUNTA]) })
    expect(g.planos.map((p) => p.tension)).toEqual(['sube', 'se_mantiene', 'sube', 'se_suelta'])
    const l = guionLegible(g)
    expect(l).toContain('En juego: para quien cocina de noche y llega cansado · se ahorra media hora')
    expect(l).toContain('Pregunta: «¿se puede cenar bien en 10 minutos?» (abre en el plano 1, se cierra en el plano 4)')
    expect(l).toContain('Curva de tensión: 1 ↑ · 2 → · 3 ↑ · 4 ↓')
    expect(l).toContain(`Plano 2 · 3–6 s · situar${SALTO}  Se ve: la cocina, momento 2${SALTO}  Tensión: se mantiene`)
    expect(l).toContain('Niveles de la escalera: hechos, gancho, en juego, arco, claridad, sello')
    expect(lineasDeLaEscalera(g.escalera!, g.planos)).toHaveLength(4)
  })
  it('🔴 apagado (sin opción o no `true`): la hoja con escalera se lee igual que sin ella, y la hoja legible no cambia', () => {
    const hoy = traducirGuion(HOJA({ estructura: ESTRUCTURA([]), tensiones: [null, null, null, null] }))
    for (const o of [{}, { escaleraDeLaHistoria: 'true' as unknown as boolean }]) {
      const g = traducirGuion(HOJA(), o)
      expect(g.escalera).toBeUndefined()
      expect(g.planos).toEqual(hoy.planos)
      expect(guionLegible(g)).toBe(guionLegible(hoy))
    }
  })
  it('🔴 incompleta con preguntas: vuelve a la mesa con todo lo que falta', () => {
    const g = traducirGuion(HOJA({ estructura: ESTRUCTURA([NIVELES, PREGUNTA.replace('plano 4', 'plano 9')]), roles: ['captar', 'situar', 'informar', 'giro'], tensiones: ['sube', 'alta', 'sube', 'se suelta'] }), { escaleraDeLaHistoria: true })
    expect(g.ok).toBe(false)
    expect(g.pregunta).toContain('La escalera de la historia está incompleta')
    expect(g.pregunta).toContain('no dice «En juego:»')
    expect(g.pregunta).toContain('cierra en el 9')
    expect(g.pregunta).toContain('«Rol: giro»')
    expect(g.pregunta).toContain('el plano 2 no escribe «Tensión:»')
  })
  it('🔴 incompleta sin preguntas: aviso, y la pieza va sin escalera (ni tensión ni escalera)', () => {
    const g = traducirGuion(HOJA({ estructura: ESTRUCTURA([NIVELES, EN_JUEGO]) }), { escaleraDeLaHistoria: true, maxPreguntas: 0 })
    expect(g.ok).toBe(true)
    expect(g.escalera).toBeUndefined()
    expect(g.planos.some((p) => p.tension)).toBe(false)
    expect(g.avisos).toContain('escalera: «## Estructura» no dice «Pregunta:» (la pregunta que abre la pieza, dónde abre y dónde cierra); la pieza va sin escalera')
  })
  it('🔴 la curva de tensión se dibuja solo con los planos que la traen', () => {
    expect(curvaDeTension([{ n: 1, tension: 'sube' }, { n: 2 }, { n: 3, tension: 'se_suelta' }])).toBe('1 ↑ · 3 ↓')
  })
})

describe('S4-03 · la convención de la hoja', () => {
  const v = (o: Partial<ParametrosDelVideo>): ParametrosDelVideo => ({ segundos_min: 6, segundos_max: 15, propuestas: 1, ...o })
  it('🔴 encendida: las líneas de la escalera dentro de «## Estructura» y la lista de revisión por capas (una y varias propuestas); apagada, nada', () => {
    for (const propuestas of [1, 3]) {
      const on = convencionDelGuion(v({ propuestas, escalera_de_la_historia: true }))
      for (const l of ESCALERA_DE_LA_PIEZA) expect(on, String(propuestas)).toContain(l)
      expect(on).toContain(LISTA_DE_REVISION_DEL_GUION)
      // CC6 e31 · lo que la mesa tiene que leer, escrito a mano (no desde la constante): dónde va el giro, y cómo van en juego, la pregunta y la tensión
      for (const literal of ['(si declaras «los 6»: en el cuerpo, ni el primero ni el último, al menos UN plano con «Rol: giro»', '(si declaras «en juego») En juego: para <quién mira', '(si declaras «arco») Pregunta: «<la pregunta que la pieza abre>» · abre en plano <N> · cierra en plano <M>', '(si declaras «arco», en cada plano: «Tensión: sube | se mantiene | se suelta»', 'Niveles: <los que aplica esta pieza']) expect(on, `${propuestas} ${literal}`).toContain(literal)
      // dentro de la sección «## Estructura»: después de su título y antes del título siguiente
      const lineas = on.split(SALTO)
      const iE = lineas.findIndex((l) => l.startsWith('## Estructura')), iJ = lineas.indexOf(ESCALERA_DE_LA_PIEZA[0]), iSig = lineas.findIndex((l, i) => i > iE && l.startsWith('## '))
      expect([iE >= 0, iE < iJ, iJ < iSig], `${propuestas} ${iE} ${iJ} ${iSig}`).toEqual([true, true, true])
      const off = convencionDelGuion(v({ propuestas }))
      expect(off.includes('En juego:') || off.includes(LISTA_DE_REVISION_DEL_GUION)).toBe(false)
    }
  })
  it('🔴 la lista de revisión trae los 6 niveles en orden', () => {
    const pos = ['1)', '2)', '3)', '4)', '5)', '6)'].map((x) => LISTA_DE_REVISION_DEL_GUION.indexOf(x))
    expect(pos.every((x, i) => x > 0 && (i === 0 || x > pos[i - 1]))).toBe(true)
    expect(LISTA_DE_REVISION_DEL_GUION).toContain('cada capa conserva la anterior')
    expect(LISTA_DE_REVISION_DEL_GUION).toContain('100 %')
    expect(LISTA_DE_REVISION_DEL_GUION).toContain('guía, no una reja')
    expect(LISTA_DE_REVISION_DEL_GUION).toContain('«Niveles:»')
    expect(LISTA_DE_REVISION_DEL_GUION).toContain('sello del manual (siempre)')
    expect(ESCALERA_DE_LA_PIEZA[0].startsWith('Niveles: ')).toBe(true)
    expect(ESCALERA_DE_LA_PIEZA[0]).toContain('el sello va siempre')
  })
  it('🔴 la plantilla: solo `true` exacto pasa a los parámetros del video', () => {
    const pl = (x: unknown) => ({ limites: { video: { escalera_de_la_historia: x } } }) as never
    expect(parametrosDelVideo(pl(true)).escalera_de_la_historia).toBe(true)
    for (const x of ['true', 1, undefined]) expect(parametrosDelVideo(pl(x)).escalera_de_la_historia, String(x)).toBeUndefined()
  })
  it('🔴 las propuestas traducen con la escalera solo si se lo piden', () => {
    const md = ['# Propuesta 1 · La cena', 'Concepto: la cena', 'Duración: 12 s · Red: instagram · Objetivo: que cocinen', HOJA({ estructura: ESTRUCTURA([NIVELES, EN_JUEGO]) })].join(SALTO)
    const on = traducirPropuestas(md, { objetivo: 1, escaleraDeLaHistoria: true }), off = traducirPropuestas(md, { objetivo: 1 })
    if (!on.ok || !off.ok) throw new Error('la propuesta no se lee')
    expect(on.resultado.propuestas[0].guion.avisos.join(' ')).toContain('escalera: «## Estructura» no dice «Pregunta:»')
    expect(off.resultado.propuestas[0].guion.avisos.join(' ')).not.toContain('escalera')
    const bien = traducirPropuestas(md.replace(EN_JUEGO, `${EN_JUEGO}${SALTO}${PREGUNTA}`), { objetivo: 1, escaleraDeLaHistoria: true })
    if (!bien.ok) throw new Error('la propuesta no se lee')
    expect(bien.resultado.propuestas[0].guion.escalera?.pregunta).toEqual({ texto: '¿se puede cenar bien en 10 minutos?', abre: 1, cierra: 4 })
  })
})

describe('S4-03 · por la puerta y la mesa reales', () => {
  it('🔴 la mesa de UNA pieza: encendida, la escalera incompleta vuelve con la pregunta y la completa llega a la hoja del guion; apagada, nada', async () => {
    const correr = async (on: boolean, hoja: string) => {
      const pl: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, ...(on ? { escalera_de_la_historia: true } : {}) } } }
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
      M.P.mesa = crearMesaEnMemoria(TRAS_2012)
      M.P.video = b.v
      const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
      const id = String(a.cuerpo.encargo_id)
      const vistos: string[] = []
      const texto = [hoja, '## Pie', 'Pie.', '## Etiquetas', '#cena', '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO)
      await jugar(M, id, a, (t: Turno) => {
        vistos.push(JSON.stringify(t))
        if (t.tipo === 'dirigir') return { texto: 'Idea rectora: la cena.' }
        if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: la cocina vacía.' : `Aporte de ${t.agente}.` }
        if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto }
        return { texto: `Respuesta de ${t.agente}.` }
      }, 120)
      return { vistos, g: M.encargos.get(id)!.estado_del_motor.artefactos['guion']?.datos as Parameters<typeof guionLegible>[0] | undefined }
    }
    const falta = 'La escalera de la historia está incompleta'
    const incompleta = HOJA({ estructura: ESTRUCTURA([NIVELES, EN_JUEGO]) })
    expect((await correr(true, incompleta)).vistos.some((t) => t.includes(falta))).toBe(true)
    expect((await correr(false, incompleta)).vistos.some((t) => t.includes(falta))).toBe(false)
    const { g } = await correr(true, HOJA())
    expect(g && guionLegible(g)).toContain('Curva de tensión: 1 ↑ · 2 → · 3 ↑ · 4 ↓')
  })
  it('🔴 la mesa de VARIAS propuestas: encendida, cada propuesta guarda su escalera; apagada, ninguna', async () => {
    const correr = async (on: boolean) => {
      const pl: Plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 2, ...(on ? { escalera_de_la_historia: true } : {}) } } }
      const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
      const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
      M.P.mesa = crearMesaEnMemoria(TRAS_2012)
      M.P.video = b.v
      const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
      const id = String(a.cuerpo.encargo_id)
      const PROPUESTA = (n: number, nombre: string) => [`# Propuesta ${n} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 12 s · Red: instagram · Objetivo: que cocinen', 'Por qué: la cena', HOJA(), '## Pie', `Pie de ${nombre}.`, '## Etiquetas', '#cena'].join(SALTO)
      const texto = [PROPUESTA(1, 'La cena'), PROPUESTA(2, 'La cocina'), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO)
      await jugar(M, id, a, (t: Turno) => {
        if (t.tipo === 'dirigir') return { texto: 'Idea rectora: la cena.' }
        if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: la cocina vacía.' : `Aporte de ${t.agente}.` }
        if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto }
        return { texto: `Respuesta de ${t.agente}.` }
      }, 120)
      return JSON.stringify(M.encargos.get(id)!.estado_del_motor.artefactos)
    }
    const on = await correr(true)
    expect(on.split('"escalera":{"niveles"').length - 1).toBeGreaterThanOrEqual(2)
    expect(on).toContain('"tension":"se_mantiene"')
    const off = await correr(false)
    expect(off.includes('"escalera":') || off.includes('"tension":')).toBe(false)
  })
})
