/**
 * 30-nov · Sprint 3 · M6 (CC3, con las reglas de CC1 · COORDINACION 2026-11-30 audio del clip) · el «Audio» que se le pide al modelo cuando la pieza trae MÚSICA PROPIA:
 * la música va una sola vez sobre el video unido (M6c), así que cada clip pide solo el sonido de su escena, en positivo, sin instrumentos ni géneros y en inglés.
 * Apagado (por omisión) todo queda igual: mismo texto y misma huella (los clips ya pagados se siguen reusando). US$ 0, sin red.
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { AUDIO_POR_OMISION, AUDIO_SOLO_DE_LA_ESCENA, audioSoloDeLaEscena, lineaDeAudio, musicaPropiaEncendida } from '../video/audio-del-clip'
import { promptDelGuion, type TraduccionDeGuion } from '../video/guion'
import { armarPedidoDeLaOficina } from '../video/pedido'
import { pedidosPorPlano, promptDelClip, promptDelPlano, type PedidoDePlano } from '../video/planos'
import type { Paso, Plantilla } from '../tipos'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { ARTEFACTO_PEDIDO_BORRADOR, pasoDelBorradorDeVideo, pedidosDeLosBorradores } from '../video/borradores'
import { PASO_IMAGENES_CLAVE, PASO_IMAGENES_CLAVE_FINAL, PASO_REVISAR_IMAGENES_CLAVE } from '../video/imagen-clave'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'
import { brazo, hecho } from './s2-4-arnes'

const MUSICA_DE_LA_HOJA = 'lo-fi suave con guitarra, música alegre'
const BRIEF = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'brief' }
const PLANOS = [
  { n: 1, desde: 0, hasta: 3, se_ve: 'Fachada al amanecer', prompt_video: '[0–3 s] slow push-in on the door, the sizzle of the grill inside' },
  { n: 2, desde: 3, hasta: 7, se_ve: 'Olla hirviendo' },
]
const GUION = { ok: true, segundos: 7, audio: MUSICA_DE_LA_HOJA, pie_de_foto: 'pie', hashtags: ['#a'], fotos_ids: [], avisos: [], texto: 'guion', planos: PLANOS } as unknown as TraduccionDeGuion
const IC = [{ n: 1, url: 'https://img.test/ic-1.png' }, { n: 2, url: 'https://img.test/ic-2.png' }]
const porPlano = (musica_propia?: boolean) => pedidosPorPlano({ guion: GUION, brief: BRIEF as never, fotos: [], clave: 'enc1:F1:v1', relacion: '9:16', imagenesClave: IC, ...(musica_propia === undefined ? {} : { musica_propia }) })
const pedidos = (r: ReturnType<typeof porPlano>): PedidoDePlano[] => { if (!r.ok) throw new Error(r.errores.join(' · ')); return r.pedidos }

describe('el renglón «Audio»', () => {
  it('apagado: el de siempre, con el «## Audio» de la hoja o el de por omisión', () => {
    expect(lineaDeAudio('olas')).toBe('Audio: olas')
    expect(lineaDeAudio('olas', false)).toBe('Audio: olas')
    expect(lineaDeAudio('')).toBe('Audio: música o sonido ambiente acorde a la escena.')
    expect(AUDIO_POR_OMISION).toBe('Audio: música o sonido ambiente acorde a la escena.')
  })
  it('con música propia: solo el sonido de la escena, sea cual sea el «## Audio» de la hoja', () => {
    expect(lineaDeAudio(MUSICA_DE_LA_HOJA, true)).toBe(AUDIO_SOLO_DE_LA_ESCENA)
    expect(lineaDeAudio('', true)).toBe(AUDIO_SOLO_DE_LA_ESCENA)
  })
  it('las reglas de la skill: en positivo (sin «no»/«without»/«sin»), sin nombrar música, instrumentos ni géneros, y en inglés', () => {
    expect(AUDIO_SOLO_DE_LA_ESCENA).toMatch(/^Audio: /)
    expect(AUDIO_SOLO_DE_LA_ESCENA).not.toMatch(/\b(no|not|without|sin|none)\b/i)
    expect(AUDIO_SOLO_DE_LA_ESCENA).not.toMatch(/m[uú]sic|song|melod|guitar|piano|beat|lo-?fi|jazz|pop\b|rock|track|soundtrack|instrument/i)
    expect(AUDIO_SOLO_DE_LA_ESCENA).not.toMatch(/[áéíóúñ¿¡]/i)
    expect(AUDIO_SOLO_DE_LA_ESCENA).toMatch(/sound of what is on screen/)
  })
})

describe('la plantilla la enciende', () => {
  const con = (v: unknown): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), musica_propia: v } } })
  it('solo con `true` de verdad; la de siempre la trae apagada', () => {
    expect(musicaPropiaEncendida(VIDEO_MESA)).toBe(false)
    expect(musicaPropiaEncendida(con(true))).toBe(true)
    for (const v of ['true', 1, 'sí', {}, null, false]) expect(musicaPropiaEncendida(con(v)), String(v)).toBe(false)
    expect(musicaPropiaEncendida({ limites: { ...VIDEO_MESA.limites, video: undefined } })).toBe(false)
  })
  // 21-dic · M5 · 🟡 de CC6 a #1389: con locución propia el clip tampoco habla (si no, se oyen dos voces)
  it('M5 · el clip pide solo el sonido de la escena con música propia O con locución propia (solo `true` de verdad)', () => {
    const v = (o: Record<string, unknown>): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), ...o } } })
    expect(audioSoloDeLaEscena(VIDEO_MESA)).toBe(false)
    expect(audioSoloDeLaEscena(v({ musica_propia: true }))).toBe(true)
    expect(audioSoloDeLaEscena(v({ locucion: true }))).toBe(true)
    expect(audioSoloDeLaEscena(v({ locucion: true, musica_propia: true }))).toBe(true)
    for (const x of ['true', 1, {}, null, false]) expect(audioSoloDeLaEscena(v({ locucion: x })), String(x)).toBe(false)
    expect(audioSoloDeLaEscena({ limites: { ...VIDEO_MESA.limites, video: undefined } })).toBe(false)
  })
})

describe('el texto de cada clip', () => {
  const [p1, p2] = PLANOS as unknown as Parameters<typeof promptDelPlano>[0][]
  it('con «Prompt de video»: el tramo de la hoja (con el sonido de su escena) queda entero y el «Audio» cambia', () => {
    expect(promptDelClip(p1, MUSICA_DE_LA_HOJA)).toBe(`${PLANOS[0].prompt_video} Audio: ${MUSICA_DE_LA_HOJA}`)
    expect(promptDelClip(p1, MUSICA_DE_LA_HOJA, 3600, true)).toBe(`${PLANOS[0].prompt_video} ${AUDIO_SOLO_DE_LA_ESCENA}`)
  })
  it('con música propia el tramo no se corta callado (G9): sale entero y, si no cabe, lo frena el tope del pedido', () => {
    const largo = { ...p1, prompt_video: `[0–3 s] ${'slow push-in on the door '.repeat(150)}` }
    const t = promptDelClip(largo, MUSICA_DE_LA_HOJA, 3600, true)
    expect(t.length).toBeGreaterThan(3600)
    expect(t.endsWith(AUDIO_SOLO_DE_LA_ESCENA)).toBe(true)
  })
  it('sin «Prompt de video»: lo que se ve y el «Audio» de la escena', () => {
    expect(promptDelPlano(p2, MUSICA_DE_LA_HOJA)).toBe(`Olla hirviendo Audio: ${MUSICA_DE_LA_HOJA}`)
    expect(promptDelPlano(p2, MUSICA_DE_LA_HOJA, 3600, true)).toBe(`Olla hirviendo ${AUDIO_SOLO_DE_LA_ESCENA}`)
    expect(promptDelClip(p2, MUSICA_DE_LA_HOJA, 3600, true)).toBe(`Olla hirviendo ${AUDIO_SOLO_DE_LA_ESCENA}`)
  })
})

describe('los pedidos por plano', () => {
  it('apagado: idénticos a no decir nada (mismo texto y misma huella: los clips pagados se siguen reusando)', () => {
    const nada = pedidos(porPlano())
    expect(pedidos(porPlano(false))).toEqual(nada)
    for (const p of nada) expect(p.prompt).toContain(`Audio: ${MUSICA_DE_LA_HOJA}`)
  })
  it('con música propia: ningún clip pide la música de la hoja; todos piden el sonido de su escena; la huella cambia', () => {
    const nada = pedidos(porPlano())
    const mp = pedidos(porPlano(true))
    expect(mp.map((p) => p.n)).toEqual([1, 2])
    for (const p of mp) {
      expect(p.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA)
      expect(p.prompt).not.toContain(MUSICA_DE_LA_HOJA)
    }
    expect(mp[0].prompt).toContain(PLANOS[0].prompt_video)
    expect(mp.map((p) => p.huella)).not.toEqual(nada.map((p) => p.huella))
    expect(mp.map((p) => p.prompt.replace(AUDIO_SOLO_DE_LA_ESCENA, `Audio: ${MUSICA_DE_LA_HOJA}`))).toEqual(nada.map((p) => p.prompt))
  })
})

describe('el pedido de una toma', () => {
  it('apagado: el de siempre; con música propia: el sonido de la escena', () => {
    expect(promptDelGuion(GUION).prompt).toContain(`Audio: ${MUSICA_DE_LA_HOJA}`)
    expect(promptDelGuion(GUION, 3600, false).prompt).toBe(promptDelGuion(GUION).prompt)
    const mp = promptDelGuion(GUION, 3600, true).prompt
    expect(mp).toContain(AUDIO_SOLO_DE_LA_ESCENA)
    expect(mp).not.toContain(MUSICA_DE_LA_HOJA)
    const a = armarPedidoDeLaOficina({ guion: GUION, brief: BRIEF as never, fotos: [], clave: 'k', musica_propia: true })
    const b = armarPedidoDeLaOficina({ guion: GUION, brief: BRIEF as never, fotos: [], clave: 'k' })
    expect(a.ok && a.pedido.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA)
    expect(b.ok && b.pedido.prompt).toContain(`Audio: ${MUSICA_DE_LA_HOJA}`)
  })
})

describe('los borradores de cada propuesta', () => {
  const e = { artefactos: { propuestas_video: { version: 1, version_consumida: 0, datos: { ronda: 1, propuestas: [{ id: 'P1', guion: { planos: PLANOS, audio: MUSICA_DE_LA_HOJA } }] } } } }
  const arm = (musica_propia?: boolean) => pedidosDeLosBorradores({ e: e as never, enc: { id: 'e1', brief_id: 'F1-S1-ig-r1' }, brief: BRIEF as never, fotos: [], relacion: '9:16', resolucion: '480p', ...(musica_propia === undefined ? {} : { musica_propia }) })
  it('pasan el dato a cada plano; apagado, igual que siempre', () => {
    expect(arm(false)).toEqual(arm())
    for (const p of arm().pedidos) expect(p.prompt).toContain(`Audio: ${MUSICA_DE_LA_HOJA}`)
    const mp = arm(true)
    expect(mp.pedidos.length).toBe(2)
    for (const p of mp.pedidos) { expect(p.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA); expect(p.prompt).not.toContain(MUSICA_DE_LA_HOJA) }
  })
})

describe('el paso «pedido» de la sala lee la plantilla', () => {
  const pl = (o: Record<string, unknown>): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as object), ...o } } })
  const enc = { id: 'enc1', client_id: 'cli1', brief_id: BRIEF.id, familia: 'video_mesa', dry_run: false, estado_del_motor: {
    artefactos: {
      encargo: { version: 1, datos: { brief: BRIEF, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
      guion: { version: 1, datos: { ...GUION, planos: PLANOS.map(({ prompt_video: _pv, ...p }) => p) } },
    },
    gasto_usd: 0, pasos_ejecutados: 3, fichas: [],
  } }
  const pasoPedido = VIDEO_MESA.pasos.find((p) => p.clave === 'pedido')!
  const correr = async (o: Record<string, unknown>) => {
    const r = await ejecutarCodigoV({} as never, structuredClone(enc) as never, pl(o), pasoPedido)
    expect(r.fallido).toBeUndefined()
    return r.res.artefacto as { pedido: { prompt: string }; planos?: PedidoDePlano[] }
  }
  it('apagada: la toma y los planos piden el «Audio» de la hoja', async () => {
    const a = await correr({ plano_por_plano: true })
    expect(a.pedido.prompt).toContain(`Audio: ${MUSICA_DE_LA_HOJA}`)
    expect(a.planos!.length).toBe(2)
    for (const p of a.planos!) expect(p.prompt).toContain(`Audio: ${MUSICA_DE_LA_HOJA}`)
  })
  it('M5 · con locución propia: la toma y cada plano piden solo el sonido de la escena (la voz entra una vez, en la mezcla)', async () => {
    const a = await correr({ plano_por_plano: true, locucion: true })
    expect(a.pedido.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA)
    expect(a.pedido.prompt).not.toContain(MUSICA_DE_LA_HOJA)
    for (const p of a.planos!) { expect(p.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA); expect(p.prompt).not.toContain(MUSICA_DE_LA_HOJA) }
  })
  it('encendida: la toma y cada plano piden solo el sonido de la escena', async () => {
    const a = await correr({ plano_por_plano: true, musica_propia: true })
    expect(a.pedido.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA)
    expect(a.pedido.prompt).not.toContain(MUSICA_DE_LA_HOJA)
    expect(a.planos!.length).toBe(2)
    for (const p of a.planos!) { expect(p.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA); expect(p.prompt).not.toContain(MUSICA_DE_LA_HOJA) }
  })
})

// el borrador en video, de punta a punta, con el mismo montaje que s2-4-borradores (la mesa, las imágenes clave de borrador y el brazo falso): el paso lee la plantilla
describe('el paso del borrador en video lee la plantilla', () => {
  const PASO_IC = VIDEO_MESA.pasos.find((p) => p.clave === PASO_IMAGENES_CLAVE)!
  const PASO_FINAL: Paso = { ...PASO_IC, clave: PASO_IMAGENES_CLAVE_FINAL, salida_artefacto: PASO_IMAGENES_CLAVE_FINAL }
  const PASO_APROBAR: Paso = {
    clave: 'aprobar_propuestas', tipo: 'codigo', quien: 'sala', funcion: 'aprobar_propuestas', condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'aprobacion_propuestas', tope_usd: 0,
    vuelve_a: { paso: 'mesa', max: 2, si: { tipo: 'si_artefacto', artefacto: 'aprobacion_propuestas', campo: 'vuelve_a_la_mesa', igual: true } },
  }
  const PASO_BORRADOR = pasoDelBorradorDeVideo(10)
  const plantilla = (musica_propia: boolean, locucion = false): Plantilla => {
    const sin = VIDEO_MESA.pasos.filter((p) => p.clave !== PASO_IMAGENES_CLAVE && p.clave !== PASO_REVISAR_IMAGENES_CLAVE)
    const rev = VIDEO_MESA.pasos.find((p) => p.clave === PASO_REVISAR_IMAGENES_CLAVE)!
    const i = sin.findIndex((p) => p.clave === 'mesa')
    const revFinal: Paso = { ...rev, condicion: { tipo: 'si_artefacto', artefacto: PASO_IMAGENES_CLAVE_FINAL, campo: 'hay_imagenes', igual: true }, entrada: [PASO_IMAGENES_CLAVE_FINAL, 'guion'] }
    return {
      ...VIDEO_MESA,
      pasos: [...sin.slice(0, i + 1), PASO_IC, PASO_BORRADOR, PASO_APROBAR, PASO_FINAL, revFinal, ...sin.slice(i + 1)],
      limites: { ...VIDEO_MESA.limites, tope_encargo_usd: 70, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), segundos_min: 6, segundos_max: 15, propuestas: 3, ...(musica_propia ? { musica_propia: true } : {}), ...(locucion ? { locucion: true } : {}) } },
    }
  }
  const planosDelBorrador = async (musica_propia: boolean, locucion = false): Promise<PedidoDePlano[]> => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: plantilla(musica_propia, locucion) })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    const responder = (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [PROPUESTA(1, 'El vapor', 12), PROPUESTA(2, 'La mesa larga', 15), PROPUESTA(3, 'La puerta', 10), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
      return { texto: `Respuesta de ${t.agente}.` }
    }
    await jugar(M, id, a, responder, 120)
    const pb = M.encargos.get(id)!.estado_del_motor.artefactos[ARTEFACTO_PEDIDO_BORRADOR]?.datos as { planos: PedidoDePlano[] } | undefined
    if (!pb?.planos?.length) throw new Error('el borrador no armó planos')
    return pb.planos
  }
  it('apagada: los clips del borrador piden el «Audio» de siempre; encendida: solo el sonido de la escena', async () => {
    const off = await planosDelBorrador(false)
    for (const p of off) expect(p.prompt).not.toContain(AUDIO_SOLO_DE_LA_ESCENA)
    const on = await planosDelBorrador(true)
    expect(on.length).toBe(off.length)
    for (const p of on) expect(p.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA)
    // 21-dic · M5 · con locución propia, el borrador tampoco habla
    const voz = await planosDelBorrador(false, true)
    expect(voz.length).toBe(off.length)
    for (const p of voz) expect(p.prompt).toContain(AUDIO_SOLO_DE_LA_ESCENA)
  })
})
