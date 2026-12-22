/**
 * 22-dic · Sprint 4 · S4-02 (a, b) · la pieza-recorrido (CC1).
 * Ficha 02, cómo se usa (literal): «1. se elige UN mundo y UN personaje que lo recorre; 2. cada punto de la lista es un lugar de ese mundo; 3. cada problema o solución
 * tiene un objeto físico que lo cuenta (peaje, mapa, cambio de vía); 4. la cámara viaja de un lugar al siguiente sin salir del mundo».
 * Interruptor `limites.video.pieza_recorrido` (solo `true` exacto). Apagado = hoy. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion } from '../video/guion'
import { pedidosPorPlano, type PedidoDePlano } from '../video/planos'
import { pedidosDeImagenClave, PASO_IMAGENES_CLAVE, PASO_REVISAR_IMAGENES_CLAVE, type PlanoDeLaHoja } from '../video/imagen-clave'
import { esRecorrido, faltasDelRecorrido, leerPunto, leerRecorrido, lineaDelMundo, lineaDelPunto, normalDeLaFrase, piezaRecorridoEncendida, RECORRIDO_DE_LA_PIEZA } from '../video/recorrido'
import { convencionDelGuion, VOZ_DEL_GANCHO, type ParametrosDelVideo } from '../mesa/pedidos'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import type { Paso, Plantilla } from '../tipos'
import { escribirHoja } from '@/lib/cadena/hoja'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { ARTEFACTO_PEDIDO_BORRADOR, pasoDelBorradorDeVideo } from '../video/borradores'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho } from './s2-4-arnes'

const SALTO = String.fromCharCode(10)
const MUNDO = 'una maqueta de juguete con vías de tren, un pueblo, un túnel y una estación'
const PERSONAJES = ['## Personajes', 'Loco: una locomotora roja con cara amable']
const SECCION = ['## Recorrido', `Mundo: ${MUNDO}`, 'Personaje: Loco']
const PUNTOS = [
  '1 de 3 · lugar: el puente cortado · metáfora: una barrera que dice LÍMITE · frase: «te corta a la mitad»',
  '2 de 3 · lugar: el túnel · metáfora: un peaje · frase: «lo pagas dos veces»',
  '3 de 3 · lugar: el patio de maniobras · metáfora: un cambio de vía · frase: «te pasa solo al siguiente»',
]
const LOCUCIONES = ['Si el sistema te corta a la mitad, mira esto.', 'Cada vez que relees, lo pagas dos veces.', 'Y cuando uno llega al límite, te pasa solo al siguiente.']
const PLANOS = (puntos: Array<string | null> = PUNTOS, locucion = false) => [0, 1, 2].flatMap((i) => [
  `## Plano ${i + 1} · ${i * 3}–${i * 3 + 3} s`,
  `Se ve: la locomotora en el sitio ${i + 1}`,
  'Personajes: ninguno',
  ...(locucion ? [`Locución: «${LOCUCIONES[i]}»`] : []),
  ...(puntos[i] === null ? [] : [`Punto: ${puntos[i]}`]),
])
const HOJA = (o: { seccion?: string[]; puntos?: Array<string | null>; locucion?: boolean } = {}) =>
  [...PERSONAJES, ...(o.seccion ?? SECCION), ...PLANOS(o.puntos, o.locucion), '## Audio', 'traqueteo suave'].join(SALTO)

describe('S4-02 · leer el recorrido y el punto', () => {
  it('🔴 «## Recorrido» con Mundo y Personaje (viñetas y negrita admitidas)', () => {
    expect(esRecorrido('Recorrido')).toBe(true)
    expect(esRecorrido('Notas del recorrido')).toBe(false)
    expect(leerRecorrido([`- **Mundo:** ${MUNDO}`, 'Personaje: Loco', 'Otra: cosa'])).toEqual({ mundo: MUNDO, personaje: 'Loco' })
    expect(leerRecorrido(['Mundo:   '])).toEqual({})
  })
  it('🔴 «Punto: k de N · lugar · metáfora · frase» (también «k/N», con o sin comillas); otra forma: ilegible', () => {
    expect(leerPunto(PUNTOS[1])).toEqual({ k: 2, de: 3, lugar: 'el túnel', metafora: 'un peaje', frase: 'lo pagas dos veces' })
    expect(leerPunto('2/3 · lugar: el túnel · metáfora: un peaje · frase: "lo pagas"')).toEqual({ k: 2, de: 3, lugar: 'el túnel', metafora: 'un peaje', frase: 'lo pagas' })
    expect(leerPunto('2 de 3 · lugar: el túnel')).toEqual({ k: 2, de: 3, lugar: 'el túnel', metafora: '', frase: '' })
    for (const mal of ['dos de tres · lugar: x', 'lugar: el túnel · 2 de 3', '2 de 3 · sitio: x', '2 de 3 · el túnel']) expect(leerPunto(mal), mal).toBe('ilegible')
  })
  it('🔴 el interruptor vale solo con `true` exacto en `limites.video`', () => {
    expect(piezaRecorridoEncendida({ video: { pieza_recorrido: true } })).toBe(true)
    for (const x of [undefined, null, {}, { video: {} }, { video: { pieza_recorrido: 'true' } }, { pieza_recorrido: true }]) expect(piezaRecorridoEncendida(x), JSON.stringify(x)).toBe(false)
  })
  it('🔴 la frase se compara sin tildes, comillas, signos ni mayúsculas', () => {
    expect(normalDeLaFrase('«¡Lo PAGAS dos veces!»')).toBe('lo pagas dos veces')
  })
  // 22-dic · 🟡 de CC7 (d02): la frase escrita sin tilde se encuentra en la locución con tilde (y al revés); si no, la mesa recibiría una falta falsa
  it('🔴 d02 · «el camion» y «el CAMIÓN» son la misma frase; la locución con tilde no pide corregir la frase sin tilde', () => {
    expect(normalDeLaFrase('el CAMIÓN')).toBe('el camion')
    expect(normalDeLaFrase('Ácido, pingüino, ñandú')).toBe(normalDeLaFrase('acido pinguino ñandu'))
    const P = (frase: string, locucion: string) => ({ n: 1, punto: { k: 1, de: 2, lugar: 'l', metafora: 'm', frase }, locucion })
    const f = (frase: string, locucion: string) => faltasDelRecorrido({ recorrido: { mundo: 'M', personaje: 'Loco' }, personajeId: 'loco', ilegibles: [], planos: [P(frase, locucion), { n: 2, punto: { k: 2, de: 2, lugar: 'l', metafora: 'm', frase: 'f' } }] })
    expect(f('el camion', 'Ya llega el camión lleno')).toEqual([])
    expect(f('el camión', 'Ya llega el camion lleno')).toEqual([])
    expect(f('el tren', 'Ya llega el camión lleno')).toHaveLength(1)
  })
})

describe('S4-02 · lo que le falta a un recorrido (se usa completo o no se usa)', () => {
  const P = (n: number, k: number, de = 3, o: object = {}) => ({ n, punto: { k, de, lugar: 'l', metafora: 'm', frase: 'f', ...o } })
  const base = { recorrido: { mundo: 'M', personaje: 'Loco' }, personajeId: 'loco', ilegibles: [] as number[] }
  it('🔴 completo: nada; sin recorrido ni puntos: nada', () => {
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 1), P(2, 2), P(3, 3)] })).toEqual([])
    expect(faltasDelRecorrido({ recorrido: null, personajeId: null, planos: [{ n: 1 }], ilegibles: [] })).toEqual([])
  })
  it('🔴 puntos sin la sección; ilegibles sin la sección', () => {
    expect(faltasDelRecorrido({ recorrido: null, personajeId: null, planos: [P(1, 1)], ilegibles: [] })[0]).toContain('falta la sección «## Recorrido»')
    expect(faltasDelRecorrido({ recorrido: null, personajeId: null, planos: [{ n: 1 }], ilegibles: [1] })[0]).toContain('falta la sección «## Recorrido»')
  })
  it('🔴 sin mundo, sin personaje, personaje sin ficha', () => {
    const planos = [P(1, 1, 2), P(2, 2, 2)]
    expect(faltasDelRecorrido({ ...base, recorrido: { personaje: 'Loco' }, planos })).toEqual(['falta «Mundo:» (el único lugar de la pieza)'])
    expect(faltasDelRecorrido({ ...base, recorrido: { mundo: 'M' }, personajeId: null, planos })).toEqual(['falta «Personaje:» (quien recorre todos los planos)'])
    expect(faltasDelRecorrido({ ...base, personajeId: null, planos })).toEqual(['«Loco» no está en «## Personajes»: el personaje del recorrido necesita su ficha'])
  })
  it('🔴 los puntos: al menos 2, el mismo total, tantos como planos con punto, 1..N en orden, cada uno completo', () => {
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 1, 1)] })).toContain('un recorrido necesita al menos 2 puntos («Punto:» en 2 planos o más)')
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 1, 2), P(2, 2, 3)] })).toContain('los puntos no dicen el mismo total («k de N»)')
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 1, 3), P(2, 2, 3)] })).toContain('los puntos dicen 3 y hay 2 planos con «Punto:»')
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 2, 2), P(2, 1, 2)] })).toContain('los puntos van del 1 al último en el orden de los planos')
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 1, 2, { lugar: '', frase: '' }), P(2, 2, 2, { metafora: '' })] })).toEqual(['el punto del plano 1 no dice lugar, frase', 'el punto del plano 2 no dice metáfora'])
    expect(faltasDelRecorrido({ ...base, planos: [P(1, 1, 2), P(2, 2, 2)], ilegibles: [3] })).toContain('el plano 3 no escribe «Punto:» como «k de N · lugar: … · metáfora: … · frase: «…»»')
  })
  it('🔴 la frase atada a la voz: si el plano trae locución, la frase tiene que estar en ella', () => {
    const conVoz = (loc: string) => faltasDelRecorrido({ ...base, planos: [{ ...P(1, 1, 2, { frase: 'lo pagas dos veces' }), locucion: loc }, P(2, 2, 2)] })
    expect(conVoz('Cada vez que relees, ¡LO PAGAS dos veces!')).toEqual([])
    expect(conVoz('Cada vez que relees, pagas el doble.')).toEqual(['la frase del punto del plano 1 («lo pagas dos veces») no está en su locución: la metáfora se ata a lo que dice la voz'])
    expect(conVoz('   ')).toEqual([])
  })
})

describe('S4-02 · la hoja (traducirGuion)', () => {
  it('🔴 encendido y completo: el recorrido, el punto de cada plano, el personaje en todos y el mundo en «lo que no cambia»', () => {
    const g = traducirGuion(HOJA({ locucion: true }), { piezaRecorrido: true })
    expect(g.ok).toBe(true)
    expect(g.recorrido).toEqual({ mundo: MUNDO, personaje: 'Loco', personaje_id: g.personajes![0].id })
    expect(g.planos.map((p) => p.punto)).toEqual(PUNTOS.map((x) => leerPunto(x)))
    expect(g.planos.every((p) => p.personajes?.includes(g.personajes![0].id))).toBe(true)
    expect(g.no_cambia).toBe(lineaDelMundo(g.recorrido!))
    expect(g.avisos.some((a) => a.startsWith('recorrido'))).toBe(false)
  })
  it('🔴 «## Lo que no cambia» de la mesa se conserva y el mundo va debajo', () => {
    const g = traducirGuion([...PERSONAJES, '## Lo que no cambia', 'Paleta: rojo y crema', ...SECCION, ...PLANOS(), '## Audio', 'tren'].join(SALTO), { piezaRecorrido: true })
    expect(g.no_cambia).toBe(['Paleta: rojo y crema', lineaDelMundo(g.recorrido!)].join(SALTO))
  })
  it('🔴 apagado (sin opción o no `true`): la hoja con recorrido se lee igual que sin él', () => {
    const hoy = traducirGuion([...PERSONAJES, ...PLANOS([null, null, null]), '## Audio', 'traqueteo suave'].join(SALTO))
    for (const o of [{}, { piezaRecorrido: 'true' as unknown as boolean }]) {
      const g = traducirGuion(HOJA(), o)
      expect(g.recorrido).toBeUndefined()
      expect(g.planos).toEqual(hoy.planos)
      expect(g.no_cambia).toBeUndefined()
    }
  })
  it('🔴 incompleto con preguntas: vuelve a la mesa con lo que falta', () => {
    const g = traducirGuion(HOJA({ seccion: ['## Recorrido', 'Personaje: Loco'], puntos: [PUNTOS[0], 'dos de tres · lugar: x', PUNTOS[2]] }), { piezaRecorrido: true })
    expect(g.ok).toBe(false)
    expect(g.pregunta).toContain('El recorrido de la hoja está incompleto')
    expect(g.pregunta).toContain('falta «Mundo:»')
    expect(g.pregunta).toContain('el plano 2 no escribe «Punto:»')
  })
  it('🔴 incompleto sin preguntas: aviso y la pieza va SIN recorrido (sin puntos, sin el personaje forzado, sin mundo)', () => {
    const g = traducirGuion(HOJA({ seccion: ['## Recorrido', `Mundo: ${MUNDO}`, 'Personaje: Nadie'] }), { piezaRecorrido: true, maxPreguntas: 0 })
    expect(g.ok).toBe(true)
    expect(g.recorrido).toBeUndefined()
    expect(g.planos.some((p) => p.punto || p.personajes?.length)).toBe(false)
    expect(g.no_cambia).toBeUndefined()
    expect(g.avisos).toContain('recorrido: «Nadie» no está en «## Personajes»: el personaje del recorrido necesita su ficha; la pieza va sin recorrido')
  })
  it('🔴 la frase que no está en la locución vuelve a la mesa', () => {
    const otra = [PUNTOS[0], PUNTOS[1].replace('lo pagas dos veces', 'cuesta el doble'), PUNTOS[2]]
    expect(traducirGuion(HOJA({ puntos: otra, locucion: true }), { piezaRecorrido: true }).pregunta).toContain('la frase del punto del plano 2 («cuesta el doble») no está en su locución')
  })
  it('🔴 sin recorrido ni puntos, encendido: todo como hoy', () => {
    const sin = [...PERSONAJES, ...PLANOS([null, null, null]), '## Audio', 'traqueteo suave'].join(SALTO)
    expect(traducirGuion(sin, { piezaRecorrido: true })).toEqual(traducirGuion(sin))
  })
})

describe('S4-02 · la convención de la hoja', () => {
  const v = (o: Partial<ParametrosDelVideo>): ParametrosDelVideo => ({ segundos_min: 6, segundos_max: 15, propuestas: 1, ...o })
  it('🔴 encendida: la hoja ofrece la sección opcional (una y varias propuestas); apagada, no', () => {
    for (const propuestas of [1, 3]) {
      const on = convencionDelGuion(v({ propuestas, pieza_recorrido: true }))
      for (const l of RECORRIDO_DE_LA_PIEZA) expect(on, String(propuestas)).toContain(l)
      expect(convencionDelGuion(v({ propuestas })).includes('## Recorrido')).toBe(false)
    }
  })
  it('🔴 la plantilla: solo `true` exacto pasa a los parámetros del video', () => {
    const pl = (x: unknown) => ({ limites: { video: { pieza_recorrido: x } } }) as never
    expect(parametrosDelVideo(pl(true)).pieza_recorrido).toBe(true)
    for (const x of ['true', 1, undefined]) expect(parametrosDelVideo(pl(x)).pieza_recorrido, String(x)).toBeUndefined()
  })
})

describe('S4-02 · la imagen clave y el clip de cada punto', () => {
  const g = traducirGuion(HOJA(), { piezaRecorrido: true })
  it('🔴 cada imagen clave lleva su punto y el mundo; apagado, ni lo uno ni lo otro', () => {
    const on = pedidosDeImagenClave({ planos: g.planos as PlanoDeLaHoja[], aptas: [], proporcion: '9:16', personajes: g.personajes, no_cambia: g.no_cambia }).pedidos
    on.forEach((q, i) => {
      expect(q.prompt).toContain(lineaDelPunto(g.planos[i].punto!))
      expect(q.prompt).toContain(lineaDelMundo(g.recorrido!))
    })
    const off = traducirGuion(HOJA())
    const hoy = pedidosDeImagenClave({ planos: off.planos as PlanoDeLaHoja[], aptas: [], proporcion: '9:16', personajes: off.personajes }).pedidos
    expect(hoy.some((q) => q.prompt.includes('of the journey') || q.prompt.includes('One world'))).toBe(false)
  })
  it('🔴 cada clip lleva su punto y el mundo; apagado, no', () => {
    const pedir = (t: typeof g) => pedidosPorPlano({ guion: t, brief: { formato: 'reel', red: 'Instagram' } as never, fotos: [], clave: 'k' })
    const on = pedir(g), off = pedir(traducirGuion(HOJA()))
    if (!on.ok || !off.ok) throw new Error('los planos no forman pedido')
    on.pedidos.forEach((q, i) => {
      expect(q.prompt).toContain(lineaDelPunto(g.planos[i].punto!))
      expect(q.prompt).toContain('One world for the whole piece')
    })
    expect(off.pedidos.some((q) => q.prompt.includes('of the journey') || q.prompt.includes('One world'))).toBe(false)
  })
  it('🔴 las propuestas traducen con el recorrido solo si se lo piden', () => {
    const md = ['# Propuesta 1 · El tren', 'Concepto: el tren', 'Duración: 9 s · Red: instagram · Objetivo: que vengan', HOJA({ seccion: ['## Recorrido', 'Personaje: Loco'] })].join(SALTO)
    const on = traducirPropuestas(md, { objetivo: 1, piezaRecorrido: true }), off = traducirPropuestas(md, { objetivo: 1 })
    if (!on.ok || !off.ok) throw new Error('la propuesta no se lee')
    expect(on.resultado.propuestas[0].guion.avisos.join(' ')).toContain('recorrido: falta «Mundo:»')
    expect(off.resultado.propuestas[0].guion.avisos.join(' ')).not.toContain('recorrido')
    const bien = traducirPropuestas(md.replace('## Recorrido', `## Recorrido${SALTO}Mundo: ${MUNDO}`), { objetivo: 1, piezaRecorrido: true })
    if (!bien.ok) throw new Error('la propuesta no se lee')
    expect(bien.resultado.propuestas[0].guion.recorrido?.mundo).toBe(MUNDO)
  })
})

describe('S4-02 · sabotajes vivos de la 1.ª tanda (r03 r24 r35)', () => {
  it('🔴 con dos «Mundo:», vale el primero (r03)', () => {
    expect(leerRecorrido(['Mundo: el primero', 'Mundo: el segundo', 'Personaje: Loco', 'Personaje: Otro'])).toEqual({ mundo: 'el primero', personaje: 'Loco' })
  })
  it('🔴 la línea del punto dice el lugar, la metáfora y la frase, palabra por palabra (r24)', () => {
    expect(lineaDelPunto({ k: 2, de: 3, lugar: 'el túnel', metafora: 'un peaje', frase: 'lo pagas dos veces' }))
      .toBe('Point 2 of 3 of the journey: the place in the world is el túnel; the physical metaphor in frame is un peaje, told by the voice line «lo pagas dos veces».')
    expect(lineaDelMundo({ mundo: 'M', personaje: 'Loco' })).toBe('One world for the whole piece: M. Every shot is a place in this same world (never a new scene); the camera travels from one place to the next without leaving it. The same guide character, «Loco», appears in every shot.')
  })
  it('🔴 un plano que ya nombra al personaje no lo recibe dos veces (r35)', () => {
    const hoja = HOJA().replace('Se ve: la locomotora en el sitio 2' + SALTO + 'Personajes: ninguno', 'Se ve: la locomotora en el sitio 2' + SALTO + 'Personajes: Loco')
    const g = traducirGuion(hoja, { piezaRecorrido: true })
    expect(g.planos[1].personajes).toEqual([g.personajes![0].id])
    expect(g.planos.every((p) => p.personajes?.length === 1)).toBe(true)
  })
})

describe('S4-02 · por la puerta y la mesa reales', () => {
  const conRecorrido = (on: unknown, extra: Record<string, unknown> = {}): Record<string, unknown> => ({ ...(VIDEO_MESA.limites.video as Record<string, unknown>), ...extra, ...(on !== undefined ? { pieza_recorrido: on } : {}) })
  const abrir = async (pl: Plantilla) => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    return { M, a, id: String(a.cuerpo.encargo_id) }
  }
  const responder = (texto: string, vistos?: string[]) => (t: Turno) => {
    vistos?.push(JSON.stringify(t))
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el tren.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el puente cortado.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [texto, '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO) }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  it('🔴 la mesa de UNA pieza: encendida, el recorrido incompleto vuelve con la pregunta; apagada, no', async () => {
    const falta = 'El recorrido de la hoja está incompleto'
    const hoja = [HOJA({ seccion: ['## Recorrido', 'Personaje: Loco'] }), '## Pie', 'Pie.', '## Etiquetas', '#tren'].join(SALTO)
    for (const on of [true, false]) {
      const { M, a, id } = await abrir({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: conRecorrido(on ? true : undefined) } })
      const vistos: string[] = []
      await jugar(M, id, a, responder(hoja, vistos), 120)
      expect(vistos.some((t) => t.includes(falta)), String(on)).toBe(on)
    }
  })
  it('🔴 propuestas → imágenes clave → borradores: encendida, cada imagen y cada clip llevan su punto y el mundo; apagada (o «true» en texto), como hoy', async () => {
    const PASO_IC = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
    const PASO_APROBAR: Paso = {
      clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
      vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
    }
    const plantilla = (on: unknown): Plantilla => {
      const sin = VIDEO_MESA.pasos.filter((p) => p.clave !== PASO_IMAGENES_CLAVE && p.clave !== PASO_REVISAR_IMAGENES_CLAVE)
      const i = sin.findIndex((p) => p.clave === 'mesa')
      return { ...VIDEO_MESA, pasos: [...sin.slice(0, i + 1), PASO_IC, pasoDelBorradorDeVideo(10), PASO_APROBAR, ...sin.slice(i + 1)], limites: { ...VIDEO_MESA.limites, tope_encargo_usd: 70, video: conRecorrido(on, { segundos_min: 6, segundos_max: 15, propuestas: 2 }) } }
    }
    const PROPUESTA = (n: number, nombre: string) => [`# Propuesta ${n} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 9 s · Red: instagram · Objetivo: que vengan', 'Por qué: el tren', HOJA(), '## Pie', `Pie de ${nombre}.`, '## Etiquetas', '#tren'].join(SALTO)
    const texto = [PROPUESTA(1, 'El tren'), PROPUESTA(2, 'La estación')].join(SALTO)
    const correr = async (on: unknown) => {
      const { M, a, id } = await abrir(plantilla(on))
      await jugar(M, id, a, responder(texto), 120)
      const e = M.encargos.get(id)!.estado_del_motor
      return {
        clips: (e.artefactos[ARTEFACTO_PEDIDO_BORRADOR]?.datos as { planos: PedidoDePlano[] }).planos,
        ic: (e.artefactos[PASO_IMAGENES_CLAVE]?.datos as { propuestas: Array<{ planos: Array<{ prompt: string }> }> }).propuestas.flatMap((x) => x.planos),
      }
    }
    const on = await correr(true)
    expect(on.clips.length).toBeGreaterThanOrEqual(3)
    expect(on.clips.every((q) => q.prompt.includes('of the journey: the place in the world is') && q.prompt.includes('One world for the whole piece'))).toBe(true)
    expect(on.ic.every((q) => q.prompt.includes('of the journey') && q.prompt.includes('One world for the whole piece'))).toBe(true)
    for (const x of [undefined, 'true']) {
      const off = await correr(x)
      expect(off.clips.some((q) => q.prompt.includes('of the journey') || q.prompt.includes('One world'))).toBe(false)
      expect(off.ic.some((q) => q.prompt.includes('of the journey') || q.prompt.includes('One world'))).toBe(false)
    }
  })
})
