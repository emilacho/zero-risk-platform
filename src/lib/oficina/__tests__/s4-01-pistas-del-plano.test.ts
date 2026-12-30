/**
 * 22-dic · Sprint 4 · S4-01 (a, b, e) · las pistas del plano (CC1).
 * Ficha S4-01, cómo se usa (literal): «la skill recibe UNA idea corta, no adjetivos; devuelve 4 pistas con tiempos (movimiento, luz, cámara, sonido). Movimiento con
 * reglas de animación (anticipación, arranque y frenada) atadas a momentos del sujeto; UN punto de luz por pieza/plano; el sonido cae en esos mismos momentos».
 * Interruptor `limites.video.pistas_del_plano` (solo `true` exacto). Apagado = hoy. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { traducirGuion, type Plano } from '../video/guion'
import { pedidosPorPlano, promptDelClip, promptDelPlano, type PedidoDePlano } from '../video/planos'
import { lineaDeAudio } from '../video/audio-del-clip'
import { pedidosDeImagenClave, promptDeImagenClave, PASO_IMAGENES_CLAVE, PASO_REVISAR_IMAGENES_CLAVE, type PlanoDeLaHoja } from '../video/imagen-clave'
import { columnasDelClip, faltasDeLasPistas, leerPuntoDeLuz, leerSujeto, LINEAS_DE_PISTAS_DE_LA_HOJA, lineaDelPuntoDeLuz, lineaDelSujeto, pistasDelPlanoEncendidas, sujetoValido } from '../video/pistas'
import { convencionDelGuion, RELEER_LA_HOJA, VOZ_DEL_GANCHO, type ParametrosDelVideo } from '../mesa/pedidos'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import { CURVAS_POR_INTENCION, guiaDeCurvasEnTexto } from '../video/curvas-por-intencion'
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
const SUJETOS = ['la mano toma la taza · anticipa 0,5 · arranca 1 · frena 2,5', 'el vapor sube de la taza · anticipa 0 · arranca 0,5 · frena 2', 'la taza baja a la mesa · anticipa 0,5 · arranca 1 · frena 3']
const LUCES = ['la ventana · desde la izquierda · la mano y la taza', 'la ventana · desde la izquierda · el vapor', 'una lámpara de techo · desde arriba · la mesa']
const PLANO = (n: number, t: string, o: { sujeto?: string | null; luz?: string | null; pv?: string } = {}) => [
  `## Plano ${n} · ${t}`,
  `Se ve: una taza de café en la mesa, plano ${n}`,
  'Movimiento: acercamiento lento',
  ...(o.sujeto === null ? [] : [`Sujeto: ${o.sujeto ?? SUJETOS[n - 1]}`]),
  ...(o.luz === null ? [] : [`Punto de luz: ${o.luz ?? LUCES[n - 1]}`]),
  'Luz: cálida de la mañana',
  'Termina en: la taza quieta',
  ...(o.pv ? [`Prompt de video: ${o.pv}`] : []),
]
const HOJA = (o: Partial<Record<1 | 2 | 3, { sujeto?: string | null; luz?: string | null; pv?: string }>> = {}) =>
  [...PLANO(1, '0–3 s', o[1]), ...PLANO(2, '3–6 s', o[2]), ...PLANO(3, '6–9 s', o[3]), '## Audio', 'cucharita contra la taza'].join(SALTO)

describe('S4-01 · leer las pistas', () => {
  it('🔴 «Sujeto: qué hace · anticipa · arranca · frena» (coma o punto, «en», «s»); cualquier otra forma: ilegible', () => {
    expect(leerSujeto(SUJETOS[0])).toEqual({ que: 'la mano toma la taza', anticipa_s: 0.5, arranca_s: 1, frena_s: 2.5 })
    expect(leerSujeto('gira · frena en 3 s · anticipa 1.5 · arranca 2')).toEqual({ que: 'gira', anticipa_s: 1.5, arranca_s: 2, frena_s: 3 })
    for (const mal of ['la mano toma la taza', 'gira · anticipa 1 · arranca 2', 'gira · anticipa 1 · arranca 2 · frena 3 · más', 'gira · anticipa 1 · anticipa 2 · frena 3', 'gira · anticipa uno · arranca 2 · frena 3', 'anticipa 0 · anticipa 1 · arranca 2 · frena 3', 'gira · anticipa 1 · arranca 2 · para 3']) {
      expect(leerSujeto(mal), mal).toBe('ilegible')
    }
  })
  it('🔴 «Punto de luz: fuente · desde dónde · qué ilumina»: con 3 partes; si no, ilegible', () => {
    expect(leerPuntoDeLuz(LUCES[0])).toEqual({ fuente: 'la ventana', desde: 'desde la izquierda', ilumina: 'la mano y la taza' })
    expect(leerPuntoDeLuz('la ventana · desde la izquierda')).toBe('ilegible')
    expect(leerPuntoDeLuz('la ventana · izquierda · la taza · y una lámpara')).toBe('ilegible')
  })
  it('🔴 el interruptor vale solo con `true` exacto en `limites.video`', () => {
    expect(pistasDelPlanoEncendidas({ video: { pistas_del_plano: true } })).toBe(true)
    for (const x of [undefined, null, {}, { video: {} }, { video: { pistas_del_plano: 'true' } }, { video: { pistas_del_plano: 1 } }, { pistas_del_plano: true }]) expect(pistasDelPlanoEncendidas(x), JSON.stringify(x)).toBe(false)
  })
})

describe('S4-01 · lo que comprueba el código', () => {
  const S = { que: 'gira', anticipa_s: 0.5, arranca_s: 1, frena_s: 2.5 }
  const L = { fuente: 'f', desde: 'd', ilumina: 'i' }
  it('🔴 los momentos: en orden y dentro del plano (de 0 a su duración, la frenada puede caer justo al final)', () => {
    expect(sujetoValido({ desde: 0, hasta: 3, sujeto: S })).toBe('ok')
    expect(sujetoValido({ desde: 3, hasta: 6, sujeto: { ...S, frena_s: 3 } })).toBe('ok')
    expect(sujetoValido({ desde: 0, hasta: 3 })).toBe('sin')
    expect(sujetoValido({ desde: 0, hasta: 3, sujeto: { ...S, arranca_s: 0.5 } })).toBe('desordenado')
    expect(sujetoValido({ desde: 0, hasta: 3, sujeto: { ...S, frena_s: 0.8 } })).toBe('desordenado')
    expect(sujetoValido({ desde: 3, hasta: 6, sujeto: { ...S, frena_s: 3.5 } })).toBe('fuera')
    expect(sujetoValido({ desde: 0, hasta: 3, sujeto: { ...S, anticipa_s: -1 } })).toBe('fuera')
  })
  it('🔴 cada falta se nombra con su plano; completas: nada', () => {
    const p = (n: number, o: object = {}) => ({ n, desde: 0, hasta: 3, sujeto: S, punto_de_luz: L, ...o })
    expect(faltasDeLasPistas([p(1), p(2)], { sujeto: [], luz: [] })).toEqual([])
    const f = faltasDeLasPistas([p(1, { sujeto: undefined }), p(2, { punto_de_luz: undefined }), p(3, { sujeto: { ...S, arranca_s: 3 } }), p(4, { sujeto: { ...S, frena_s: 9 } }), p(5, { sujeto: undefined, punto_de_luz: undefined })], { sujeto: [5], luz: [5] })
    expect(f).toEqual([
      'el plano 1 no dice «Sujeto:» (qué hace · anticipa <s> · arranca <s> · frena <s>)',
      'el plano 5 no escribe «Sujeto:» como «qué hace · anticipa <s> · arranca <s> · frena <s>»',
      'en el plano 3 los momentos del sujeto no van en orden (anticipa, después arranca, después frena)',
      'en el plano 4 los momentos del sujeto se salen del plano (de 0 a 3 s)',
      'el plano 2 no dice «Punto de luz:» (fuente · desde dónde · qué ilumina)',
      'el plano 5 no escribe «Punto de luz:» con sus 3 partes (fuente · desde dónde · qué ilumina)',
    ])
    expect(faltasDeLasPistas([p(1, { sujeto: undefined, punto_de_luz: undefined }), p(2, { sujeto: undefined, punto_de_luz: undefined })], { sujeto: [], luz: [] })).toEqual([
      'los planos 1, 2 no dicen «Sujeto:» (qué hace · anticipa <s> · arranca <s> · frena <s>)',
      'los planos 1, 2 no dicen «Punto de luz:» (fuente · desde dónde · qué ilumina)',
    ])
  })
})

describe('S4-01 · la hoja (traducirGuion)', () => {
  it('🔴 encendido: cada plano trae su sujeto y su punto de luz; la cámara y «Luz:» quedan como hoy', () => {
    const g = traducirGuion(HOJA(), { pistasDelPlano: true })
    expect(g.ok).toBe(true)
    expect(g.planos.map((p) => p.sujeto)).toEqual(SUJETOS.map((s) => leerSujeto(s)))
    expect(g.planos.map((p) => p.punto_de_luz)).toEqual(LUCES.map((s) => leerPuntoDeLuz(s)))
    expect(g.planos.every((p) => p.movimiento === 'acercamiento lento' && p.luz === 'cálida de la mañana')).toBe(true)
    expect(g.avisos.some((a) => a.startsWith('pistas del plano'))).toBe(false)
  })
  it('🔴 apagado (sin opción o no `true`): la hoja con pistas se lee igual que sin ellas', () => {
    const hoy = traducirGuion(HOJA({ 1: { sujeto: null, luz: null }, 2: { sujeto: null, luz: null }, 3: { sujeto: null, luz: null } }))
    for (const o of [{}, { pistasDelPlano: 'true' as unknown as boolean }]) {
      const g = traducirGuion(HOJA(), o)
      expect(g.planos.some((p) => p.sujeto || p.punto_de_luz)).toBe(false)
      expect(g.planos).toEqual(hoy.planos)
    }
  })
  it('🔴 incompleta con preguntas: vuelve a la mesa nombrando el plano', () => {
    const g = traducirGuion(HOJA({ 2: { sujeto: null }, 3: { luz: 'la ventana' } }), { pistasDelPlano: true })
    expect(g.ok).toBe(false)
    expect(g.pregunta).toContain('Las pistas de los planos están incompletas')
    expect(g.pregunta).toContain('el plano 2 no dice «Sujeto:»')
    expect(g.pregunta).toContain('el plano 3 no escribe «Punto de luz:»')
  })
  it('🔴 momentos fuera del plano (con los tiempos ya fijados): pregunta; sin preguntas, aviso y ese plano va sin sujeto (la luz se queda)', () => {
    const hoja = HOJA({ 2: { sujeto: 'el vapor sube · anticipa 1 · arranca 2 · frena 4' } })
    expect(traducirGuion(hoja, { pistasDelPlano: true }).pregunta).toContain('en el plano 2 los momentos del sujeto se salen del plano (de 0 a 3 s)')
    const g = traducirGuion(hoja, { pistasDelPlano: true, maxPreguntas: 0 })
    expect(g.ok).toBe(true)
    expect(g.avisos).toContain('pistas del plano: en el plano 2 los momentos del sujeto se salen del plano (de 0 a 3 s); ese plano va sin esa pista')
    expect(g.planos[1].sujeto).toBeUndefined()
    expect(g.planos[1].punto_de_luz).toEqual(leerPuntoDeLuz(LUCES[1]))
    expect(g.planos[0].sujeto).toEqual(leerSujeto(SUJETOS[0]))
  })
  it('🔴 sin preguntas y desordenado o ilegible: aviso y sin esa pista', () => {
    const g = traducirGuion(HOJA({ 1: { sujeto: 'gira · anticipa 2 · arranca 1 · frena 3' }, 3: { sujeto: 'gira · anticipa 1' } }), { pistasDelPlano: true, maxPreguntas: 0 })
    expect(g.planos[0].sujeto).toBeUndefined()
    expect(g.planos[2].sujeto).toBeUndefined()
    expect(g.avisos).toContain('pistas del plano: en el plano 1 los momentos del sujeto no van en orden (anticipa, después arranca, después frena); ese plano va sin esa pista')
    expect(g.avisos.some((a) => a.includes('el plano 3 no escribe «Sujeto:»'))).toBe(true)
  })
  it('🔴 también «Movimiento del sujeto:» y «Fuente de luz:»; «Luz:» sola NO es el punto de luz', () => {
    const hoja = HOJA().replace('Sujeto: la mano', 'Movimiento del sujeto: la mano').replace('Punto de luz: la ventana · desde la izquierda · la mano', 'Fuente de luz: la ventana · desde la izquierda · la mano')
    const g = traducirGuion(hoja, { pistasDelPlano: true })
    expect(g.planos[0].sujeto).toEqual(leerSujeto(SUJETOS[0]))
    expect(g.planos[0].punto_de_luz).toEqual(leerPuntoDeLuz(LUCES[0]))
    const soloLuz = traducirGuion(HOJA({ 1: { luz: null } }), { pistasDelPlano: true })
    expect(soloLuz.pregunta).toContain('el plano 1 no dice «Punto de luz:»')
  })
})

describe('S4-01 · la convención de la hoja', () => {
  const v = (o: Partial<ParametrosDelVideo>): ParametrosDelVideo => ({ segundos_min: 6, segundos_max: 15, propuestas: 1, ...o })
  it('🔴 encendida: cada plano de la hoja pide «Sujeto:» y «Punto de luz:» (una y varias propuestas); apagada, no', () => {
    for (const propuestas of [1, 3]) {
      const on = convencionDelGuion(v({ propuestas, pistas_del_plano: true }))
      for (const l of LINEAS_DE_PISTAS_DE_LA_HOJA) expect(on, String(propuestas)).toContain(l)
      expect(convencionDelGuion(v({ propuestas })).includes('Punto de luz:')).toBe(false)
    }
  })
  it('🔴 S4-06 (b) · encendida, el director lee la tabla intención → curva entera, una sola vez, fuera del bloque de la hoja y sin reglas de uso; apagada, no', () => {
    for (const propuestas of [1, 3]) {
      const on = convencionDelGuion(v({ propuestas, pistas_del_plano: true }))
      expect(on, String(propuestas)).toContain(guiaDeCurvasEnTexto())
      expect(on.split('### Curvas de movimiento').length - 1).toBe(1)
      // 29-dic · Lenovo 07:17Z (informe S4 de CC7) · la guía solo describe: ni «usa esta curva» ni «nómbrala y di por qué» (principio de Emilio, 23-dic)
      expect(on).not.toContain('usa esta curva')
      const seccion = on.slice(on.indexOf('### Curvas de movimiento')).split('\n').slice(0, guiaDeCurvasEnTexto().split('\n').length).join('\n')
      expect(seccion).not.toMatch(/nómbrala|di por qué|regla/)
      // y nada se pega entre la guía y lo que sigue (una regla agregada al lado tampoco entra)
      expect(on).toContain(guiaDeCurvasEnTexto() + '\n' + RELEER_LA_HOJA)
      expect(on.indexOf(guiaDeCurvasEnTexto())).toBeGreaterThan(on.lastIndexOf('```'))
      // 23-dic · principio de Lenovo 05:32Z · el director ve cada curva CON su descripción (cómo se ve), no solo el nombre
      for (const c of CURVAS_POR_INTENCION) expect(on).toContain(`- **${c.intencion}** · curva \`${c.curva}\`: ${c.como_se_ve}.`)
      expect(convencionDelGuion(v({ propuestas })).includes('Curvas de movimiento')).toBe(false)
    }
  })
  it('🔴 la plantilla: solo `true` exacto pasa a los parámetros del video', () => {
    const pl = (x: unknown) => ({ limites: { video: { pistas_del_plano: x } } }) as never
    expect(parametrosDelVideo(pl(true)).pistas_del_plano).toBe(true)
    for (const x of ['true', 1, undefined]) expect(parametrosDelVideo(pl(x)).pistas_del_plano, String(x)).toBeUndefined()
  })
})

describe('S4-01 (e) · el clip sale de las columnas', () => {
  const S = { que: 'la mano toma la taza', anticipa_s: 0.5, arranca_s: 1, frena_s: 2.5 }
  const L = { fuente: 'la ventana', desde: 'la izquierda', ilumina: 'la mano' }
  const P: Plano = { n: 1, desde: 0, hasta: 3, se_ve: 'una taza', movimiento: 'acercamiento lento', estado_final: 'la taza en el aire', prompt_video: '[0–3 s] slow push-in', sujeto: S, punto_de_luz: L }
  it('🔴 sujeto, cámara, luz, cómo termina y lo libre debajo; luego el audio', () => {
    expect(columnasDelClip(P)).toBe([
      'Subject motion: la mano toma la taza — anticipation at 0.5 s, start at 1 s, stop at 2.5 s.',
      'Camera: acercamiento lento.',
      'Single light source: la ventana, from la izquierda, lighting la mano.',
      'Ends on: la taza en el aire.',
      'Detail: [0–3 s] slow push-in',
    ].join(SALTO))
    expect(promptDelClip(P, 'cucharita')).toBe(`${columnasDelClip(P)}${SALTO}Audio: cucharita`)
    expect(promptDelClip(P, '')).toContain('Audio: música o sonido ambiente acorde a la escena.')
    // sin «Prompt de video» (o sin imagen clave: `promptDelPlano`): lo que se ve + las columnas, sin «Detail»
    expect(promptDelClip({ ...P, prompt_video: undefined }, 'x')).toBe(['una taza', lineaDelSujeto(S), 'Camera: acercamiento lento.', lineaDelPuntoDeLuz(L), 'Ends on: la taza en el aire.', 'Audio: x'].join(SALTO))
    expect(promptDelPlano(P, 'x')).not.toContain('Detail')
  })
  it('🔴 con solo una de las dos pistas, también; sin ninguna: el clip de hoy', () => {
    expect(columnasDelClip({ ...P, punto_de_luz: undefined })).not.toContain('Single light source')
    expect(columnasDelClip({ ...P, sujeto: undefined })).toContain(lineaDelPuntoDeLuz(L))
    const hoy = { ...P, sujeto: undefined, punto_de_luz: undefined }
    expect(columnasDelClip(hoy)).toBeNull()
    expect(promptDelClip(hoy, 'cucharita')).toBe('[0–3 s] slow push-in Audio: cucharita')
  })
  it('🔴 la imagen clave lleva el punto de luz (también con «Prompt de imagen»); sin él, como hoy', () => {
    const o = { total: 3, proporcion: '9:16' }
    const conPrompt = { ...P, prompt_imagen: 'a cup on a table' } as PlanoDeLaHoja
    expect(promptDeImagenClave(conPrompt, o)).toContain(lineaDelPuntoDeLuz(L))
    expect(promptDeImagenClave({ ...P } as PlanoDeLaHoja, o)).toContain(lineaDelPuntoDeLuz(L))
    expect(promptDeImagenClave({ ...conPrompt, punto_de_luz: undefined }, o)).not.toContain('Single light source')
  })
  it('🔴 de la hoja al pedido: encendido, cada clip y cada imagen clave llevan sus columnas; apagado, no', () => {
    for (const on of [true, false]) {
      const g = traducirGuion(HOJA(), on ? { pistasDelPlano: true } : {})
      const r = pedidosPorPlano({ guion: g, brief: { formato: 'reel', red: 'Instagram' } as never, fotos: [], clave: 'k' })
      if (!r.ok) throw new Error('los planos no forman pedido')
      r.pedidos.forEach((q, i) => expect(q.prompt.includes(lineaDelSujeto(leerSujeto(SUJETOS[i]) as never)), `${on} ${i}`).toBe(on))
      const ic = pedidosDeImagenClave({ planos: g.planos as PlanoDeLaHoja[], aptas: [], proporcion: '9:16' }).pedidos
      ic.forEach((q, i) => expect(q.prompt.includes(lineaDelPuntoDeLuz(leerPuntoDeLuz(LUCES[i]) as never)), `${on} ${i}`).toBe(on))
    }
  })
  it('🔴 las propuestas traducen con las pistas solo si se lo piden', () => {
    const md = ['# Propuesta 1 · La taza', 'Concepto: la taza', 'Duración: 9 s · Red: instagram · Objetivo: que vengan', HOJA({ 2: { sujeto: null } })].join(SALTO)
    const on = traducirPropuestas(md, { objetivo: 1, pistasDelPlano: true }), off = traducirPropuestas(md, { objetivo: 1 })
    if (!on.ok || !off.ok) throw new Error('la propuesta no se lee')
    expect(on.resultado.propuestas[0].guion.planos[0].sujeto).toEqual(leerSujeto(SUJETOS[0]))
    expect(on.resultado.propuestas[0].guion.avisos.join(' ')).toContain('el plano 2 no dice «Sujeto:»')
    expect(off.resultado.propuestas[0].guion.planos.some((p) => p.sujeto)).toBe(false)
  })
})

describe('S4-01 · por la puerta y la mesa reales', () => {
  const conPistas = (on: unknown, extra: Record<string, unknown> = {}): Record<string, unknown> => ({ ...(VIDEO_MESA.limites.video as Record<string, unknown>), ...extra, ...(on !== undefined ? { pistas_del_plano: on } : {}) })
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
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: la taza.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: la mano.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [texto, '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé'].join(SALTO) }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  it('🔴 la mesa de UNA pieza: encendida, la hoja sin pistas vuelve con la pregunta; apagada, no', async () => {
    const falta = 'Las pistas de los planos están incompletas'
    const hoja = [HOJA({ 1: { sujeto: null } }), '## Pie', 'Pie.', '## Etiquetas', '#cafe'].join(SALTO)
    for (const on of [true, false]) {
      const { M, a, id } = await abrir({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: conPistas(on ? true : undefined) } })
      const vistos: string[] = []
      await jugar(M, id, a, responder(hoja, vistos), 120)
      expect(vistos.some((t) => t.includes(falta)), String(on)).toBe(on)
    }
  })
  it('🔴 propuestas → borradores: encendida, cada clip sale de sus columnas; apagada (o «true» en texto), como hoy', async () => {
    const PASO_IC = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
    const PASO_APROBAR: Paso = {
      clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
      vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
    }
    const plantilla = (on: unknown): Plantilla => {
      const sin = VIDEO_MESA.pasos.filter((p) => p.clave !== PASO_IMAGENES_CLAVE && p.clave !== PASO_REVISAR_IMAGENES_CLAVE)
      const i = sin.findIndex((p) => p.clave === 'mesa')
      return { ...VIDEO_MESA, pasos: [...sin.slice(0, i + 1), PASO_IC, pasoDelBorradorDeVideo(10), PASO_APROBAR, ...sin.slice(i + 1)], limites: { ...VIDEO_MESA.limites, tope_encargo_usd: 70, video: conPistas(on, { segundos_min: 6, segundos_max: 15, propuestas: 2 }) } }
    }
    const PROPUESTA = (n: number, nombre: string) => [`# Propuesta ${n} · ${nombre}`, `Concepto: ${nombre}`, 'Duración: 9 s · Red: instagram · Objetivo: que vengan', 'Por qué: la taza', HOJA(), '## Pie', `Pie de ${nombre}.`, '## Etiquetas', '#cafe'].join(SALTO)
    const texto = [PROPUESTA(1, 'La taza'), PROPUESTA(2, 'El vapor')].join(SALTO)
    const borrador = async (on: unknown) => {
      const { M, a, id } = await abrir(plantilla(on))
      await jugar(M, id, a, responder(texto), 120)
      const e = M.encargos.get(id)!.estado_del_motor
      return {
        clips: (e.artefactos[ARTEFACTO_PEDIDO_BORRADOR]?.datos as { planos: PedidoDePlano[] }).planos,
        ic: (e.artefactos[PASO_IMAGENES_CLAVE]?.datos as { propuestas: Array<{ planos: Array<{ prompt: string }> }> }).propuestas.flatMap((x) => x.planos),
      }
    }
    const on = await borrador(true)
    expect(on.clips.length).toBeGreaterThanOrEqual(3)
    expect(on.clips.every((q) => q.prompt.includes('Subject motion: ') && q.prompt.includes('Single light source: '))).toBe(true)
    expect(on.ic.every((q) => q.prompt.includes('Single light source: '))).toBe(true)
    for (const x of [undefined, 'true']) {
      const off = await borrador(x)
      expect(off.clips.some((q) => q.prompt.includes('Subject motion'))).toBe(false)
      expect(off.ic.some((q) => q.prompt.includes('Single light source'))).toBe(false)
    }
  })
})

// 22-dic · 🟡 de CC7 a #1405 (`mutantes-cc7-s401.py`): c08, c14, c11, c12 y c15 vivían
describe('S4-01 · lo que pidió CC7 (c08, c14, c11, c12, c15)', () => {
  const S = { que: 'la mano toma la taza', anticipa_s: 0.5, arranca_s: 1, frena_s: 2.5 }
  const P: Plano = { n: 1, desde: 0, hasta: 3, se_ve: 'una taza', movimiento: 'acercamiento lento', prompt_video: '[0–3 s] slow push-in', sujeto: S }
  it('🔴 c08 · con pistas, «Prompt de video» y música propia, el clip sigue saliendo de las columnas (lo libre va como «Detail»), con el audio de la música propia', () => {
    const clip = promptDelClip(P, 'cucharita', undefined, true)
    expect(clip).toBe([columnasDelClip(P), lineaDeAudio('cucharita', true)].join(SALTO))
    expect(clip.startsWith('Subject motion: la mano toma la taza')).toBe(true)
    expect(clip).toContain('Detail: [0–3 s] slow push-in')
    expect(clip).not.toContain('Audio: cucharita')
  })
  it('🔴 c14 · arrancar y frenar en el mismo segundo no es un movimiento: desordenado', () => {
    expect(sujetoValido({ desde: 0, hasta: 3, sujeto: { que: 'gira', anticipa_s: 0.5, arranca_s: 2, frena_s: 2 } })).toBe('desordenado')
    expect(sujetoValido({ desde: 0, hasta: 3, sujeto: { que: 'gira', anticipa_s: 0.5, arranca_s: 2, frena_s: 2.5 } })).toBe('ok')
  })
  it('🔴 c11 · una parte vacía del punto de luz no cuenta: «la ventana ·  · la cara» es ilegible', () => {
    expect(leerPuntoDeLuz('la ventana ·  · la cara')).toBe('ilegible')
    expect(leerPuntoDeLuz('la ventana · · la cara')).toBe('ilegible')
  })
  it('🔴 c12 · los momentos se leen con mayúscula o sin ella', () => {
    expect(leerSujeto('gira · Anticipa 0,5 · ARRANCA 1 · Frena en 2 s')).toEqual({ que: 'gira', anticipa_s: 0.5, arranca_s: 1, frena_s: 2 })
  })
  it('🔴 c15 · el sujeto que la mesa escribe con negrita o entre comillas de código se lee limpio en la hoja (la misma limpieza que los otros campos)', () => {
    for (const sujeto of ['**la mano toma la taza** · anticipa 0,5 · arranca 1 · frena 2,5', '`la mano toma la taza` · anticipa 0,5 · arranca 1 · frena 2,5', '__la mano toma la taza__ · anticipa 0,5 · arranca 1 · frena 2,5']) {
      const g = traducirGuion(HOJA({ 1: { sujeto } }), { pistasDelPlano: true })
      expect(g.ok, sujeto).toBe(true)
      expect(g.planos[0].sujeto, sujeto).toEqual(leerSujeto(SUJETOS[0]))
    }
  })
  // 22-dic · 🟡 de CC6 (x38): el gemelo de c15 en «Punto de luz:»
  it('🔴 x38 · el punto de luz que la mesa escribe con negrita o comillas de código se lee limpio en la hoja', () => {
    for (const luz of ['**la ventana** · desde la izquierda · la cara', '`la ventana` · desde la izquierda · la cara', '__la ventana__ · desde la izquierda · la cara']) {
      const g = traducirGuion(HOJA({ 1: { luz } }), { pistasDelPlano: true })
      expect(g.ok, luz).toBe(true)
      expect(g.planos[0].punto_de_luz, luz).toEqual({ fuente: 'la ventana', desde: 'desde la izquierda', ilumina: 'la cara' })
    }
  })
})
