/**
 * 10-dic · E2 · paso 2 (CC4 · encargo «subtítulos: los hace el agente», firma de Emilio 17:32Z) · los pasos en la plantilla y el motor.
 * Con `limites.video.subtitulado: true` y una pieza con subtítulos, el paso que une oye la voz y NO rinde: deja el borrador del oído;
 * `subtitular` (agente) lo corrige con la Locución y las palabras de la marca; `componer_subtitulos` valida lo del agente y rinde con esas palabras (US$ 0,
 * sin pagar los clips otra vez). Apagado, o sin subtítulos, la pieza compone como siempre. El camino ENTERO con la mesa, el brazo falso y un servicio de render falso.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { datos } from '../ayudas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, avanzar, recibirResultado } from '../orquestador'
import { estadoParaRearmar, lineaGuardada } from '../rearmar'
import { revisarLineaEditada } from '../video/linea-editada'
import { armarPedidoV, sondearVideos, type VideoDelEncargo } from '../orquestador-video'
import { CONTRATOS_EN_TEXTO } from '../pedidos'
import { ESQUEMAS, quitarNulosOpcionales, validar } from '../salida'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo, EstadoDelTrabajoDeRender } from '../puertos'
import type { Paso, Plantilla } from '../tipos'
import { conDirector, PASO_UNIR_DIRIGIDO } from '../video/director'
import { componerConPalabras, empezarComposicion, pasoDeComposicion, type ComposicionGuardada, type ContextoDeComposicion, type InfoDelCompuesto, type VideoUnido } from '../video/motor-composicion'
import { aplicarTopesPorDuracion } from '../topes-por-duracion'
import { puertoDeComposicionDeVideo } from '../adaptadores'
import {
  AGENTE_QUE_SUBTITULA, ARTEFACTO_SUBTITULADO, conSubtitulado, ESQUEMA_SUBTITULADO, locucionDeLaPieza, palabrasParaComponer, PASO_COMPONER_SUBTITULOS, PASO_SUBTITULAR,
  pasosDelSubtitulado, subtituladoEncendido, tareaDelSubtitulado, TOPE_DEL_SUBTITULADO_POR_SEGUNDO_USD, TOPE_DEL_TURNO_DEL_SUBTITULADO_USD, VOCABULARIO_MAX, vocabularioDeLaMarca, type OidoDeLaPieza,
} from '../video/subtitulado'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { disenoDeAnuncio } from '../composicion'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho, PLANTILLA_B } from './s2-4-arnes'

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const claves = (pl: Pick<Plantilla, 'pasos'>) => pl.pasos.map((p) => p.clave)
const x0 = (v: unknown) => (v ?? {}) as Record<string, unknown>

// lo que oyó el oído (pasada 1, con tiempos) y la segunda escucha · el oído partió «náufrago» en dos y oyó «hoy.» con punto
const OIDAS = [{ text: 'Pasa,', start: 0.6, end: 0.9 }, { text: 'naufra', start: 1.0, end: 1.3 }, { text: 'go', start: 1.3, end: 1.5 }, { text: 'eh', start: 1.6, end: 1.7 }, { text: 'hoy.', start: 1.8, end: 2.2 }]
const TEXTO_OIDO = 'Pasa, náufrago, eh, hoy.'
const LOCUCION = 'Pasa, Náufrago hoy.'
const BIEN = { palabras: [{ texto: 'Pasa,', de: [0], motivo: null }, { texto: 'Náufrago', de: [1, 2], motivo: 'el oído la partió en dos' }, { texto: 'hoy', de: [4], motivo: null }] }

/** el servicio de render falso: el análisis da OIDAS con la segunda escucha; cada render queda listo a la primera */
function servicio(o: { texto_oido?: string | null; palabras?: unknown[] } = {}) {
  const reg = { analizar: [] as Array<Record<string, unknown>>, rendir: [] as PedidoDeVideoCompuesto[], archivos: [] as Array<Array<{ nombre: string; url: string }>> }
  const S: PuertoDeComposicionDeVideo = {
    async analizar(p) { reg.analizar.push(p as unknown as Record<string, unknown>); return { ok: true, id: `an-${reg.analizar.length}` } },
    async analisis() {
      return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, resultado: { palabras: (o.palabras ?? OIDAS) as typeof OIDAS, inicio_de_voz: 0.6, motor: 'whisper.cpp large-v3-turbo', golpes: null, bpm: null, confianza: null, avisos: [], texto_oido: o.texto_oido === undefined ? TEXTO_OIDO : o.texto_oido } }
    },
    async rendir(p) { reg.rendir.push(p.pedido); reg.archivos.push(p.archivos); return { ok: true, id: `r-${reg.rendir.length}`, fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, segundos_de_render: 42 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  return { S, reg }
}

const PLANTILLA_C: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), componer: true } } }
const ENCENDIDA = conSubtitulado(PLANTILLA_C)
const guion = (o: { subtitulos?: boolean; locucion?: boolean } = {}) => [
  '## Plano 1 · 0–4 s', 'Rol: captar', 'Se ve: el pan recién salido del horno', 'Producto: sí', 'Movimiento: acercamiento lento', 'Texto en pantalla: Pan del día', 'Foto: ninguna', ...(o.locucion === false ? [] : ['Locución: Pasa,']),
  '## Plano 2 · 4–8 s', 'Rol: informar', 'Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', ...(o.locucion === false ? [] : ['Locución: Náufrago hoy.']),
  '## Plano 3 · 8–12 s', 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no', 'Movimiento: cámara fija', 'Texto en pantalla: Reserva hoy', 'Foto: ninguna',
  '## Audio', 'voz en off que invita a pasar', ...(o.subtitulos === false ? [] : ['## Subtítulos', 'sí · Energía: conversacion']), '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
  '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join('\n')

async function hastaElBrazo(o: { plantilla?: Plantilla; guion?: string } = {}) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  const s = servicio()
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: o.plantilla ?? ENCENDIDA })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = s.S
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const g = o.guion ?? guion()
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: g }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
  const enc = () => M.encargos.get(id)!
  const video = () => datos(enc().estado_del_motor, 'video') as unknown as (VideoDelEncargo & { compuesto?: InfoDelCompuesto }) | undefined
  const T0 = new Date('2026-12-10T20:00:00Z').getTime()
  /** una vuelta del vigía sobre el turno `brazo` abierto (el de `video` o el de `componer_subtitulos`) a los `min` minutos */
  const vuelta = async (min: number) => {
    const t = await M.P.almacen.turnoAbierto(id)
    if (!t || t.tipo !== 'brazo') throw new Error(`no hay turno del brazo abierto (hay ${t?.paso ?? 'nada'})`)
    return sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: new Date(T0 - 60_000).toISOString() }], new Date(T0 + min * 60_000))
  }
  /** el turno del agente que subtitula (abierto) y su respuesta */
  const responder = async (texto: string, costo = 0.04) => {
    const t = await M.P.almacen.turnoAbierto(id)
    if (!t || t.paso !== PASO_SUBTITULAR) throw new Error(`no está abierto el turno del agente (hay ${t?.paso ?? 'nada'})`)
    return recibirResultado(M.P, id, t.n, { texto, workflow_execution_id: `ex-${t.n}`, costo_usd: costo })
  }
  return { M, id, b, s, enc, video, vuelta, responder }
}

// ───────────────────────────────────────────── la plantilla
describe('E2 · los pasos en la plantilla (`conSubtitulado`, la gemela de la migración)', () => {
  it('🔴 los 2 pasos van JUSTO después de `video`; los demás no cambian ni de orden; la llave queda encendida', () => {
    const k = claves(ENCENDIDA)
    const i = k.indexOf('video')
    expect(k.slice(i, i + 3)).toEqual(['video', PASO_SUBTITULAR, PASO_COMPONER_SUBTITULOS])
    expect(ENCENDIDA.pasos.filter((p) => p.clave !== PASO_SUBTITULAR && p.clave !== PASO_COMPONER_SUBTITULOS)).toEqual(PLANTILLA_C.pasos)
    expect(subtituladoEncendido(PLANTILLA_C)).toBe(false)
    expect(subtituladoEncendido(ENCENDIDA)).toBe(true)
    const { subtitulado, ...resto } = ENCENDIDA.limites.video as Record<string, unknown>
    expect(subtitulado).toBe(true)
    expect(resto).toEqual(PLANTILLA_C.limites.video)
  })
  it('🔴 con el director, van después de `unir_dirigido` (el paso que de verdad une y compone)', () => {
    const d = conSubtitulado(conDirector(PLANTILLA_C))
    const k = claves(d)
    expect(k.slice(k.indexOf(PASO_UNIR_DIRIGIDO), k.indexOf(PASO_UNIR_DIRIGIDO) + 3)).toEqual([PASO_UNIR_DIRIGIDO, PASO_SUBTITULAR, PASO_COMPONER_SUBTITULOS])
  })
  it('🔴 el margen sube 2 × lo que pueden repetirse: los `max` de los pasos POSTERIORES que vuelven a uno anterior o igual al que une', () => {
    const k = claves(PLANTILLA_C)
    const iv = k.indexOf('video')
    const esperado = PLANTILLA_C.pasos.reduce((s, p, j) => s + (j > iv && p.vuelve_a && k.indexOf(p.vuelve_a.paso) <= iv ? Number(p.vuelve_a.max) : 0), 0)
    expect(esperado).toBeGreaterThan(0)
    expect(ENCENDIDA.limites.margen - PLANTILLA_C.limites.margen).toBe(2 * esperado)
    // una vuelta ANTERIOR al paso que une no los repite (todavía no corrieron)
    const sinVueltas = { ...PLANTILLA_C, pasos: PLANTILLA_C.pasos.map((p) => { const { vuelve_a: _v, ...x } = p; return x as Paso }) }
    const antes = structuredClone(sinVueltas)
    antes.pasos[k.indexOf('pedido')] = { ...antes.pasos[k.indexOf('pedido')], vuelve_a: { paso: 'mesa', max: 9, si: { tipo: 'siempre' } } }
    expect(conSubtitulado(antes).limites.margen - antes.limites.margen).toBe(0)
    // una vuelta al MISMO paso que une sí los repite (vuelve a unir, a oír y a corregir)
    const alMismo = structuredClone(sinVueltas)
    const j = alMismo.pasos.findIndex((_, q) => q > iv)
    alMismo.pasos[j] = { ...alMismo.pasos[j], vuelve_a: { paso: 'video', max: 2, si: { tipo: 'siempre' } } }
    expect(conSubtitulado(alMismo).limites.margen - alMismo.limites.margen).toBe(4)
  })
  it('🔴 el agente corrige con su turno, su tope y su contrato; componer es un paso `video` de US$ 0; los dos corren solo con el borrador del oído', () => {
    const [sub, comp] = pasosDelSubtitulado()
    expect(sub).toMatchObject({ clave: PASO_SUBTITULAR, tipo: 'agente', quien: AGENTE_QUE_SUBTITULA, tope_usd: TOPE_DEL_TURNO_DEL_SUBTITULADO_USD, salida: { esquema: ESQUEMA_SUBTITULADO, reintento_formato: 1 }, salida_artefacto: ARTEFACTO_SUBTITULADO })
    expect(comp).toMatchObject({ clave: PASO_COMPONER_SUBTITULOS, tipo: 'codigo', funcion: 'video', tope_usd: 0, salida_artefacto: 'video' })
    for (const p of [sub, comp]) expect(p.condicion).toEqual({ tipo: 'si_artefacto', artefacto: 'video', campo: 'por_subtitular', igual: true })
  })
  it('🔴 no se enciende dos veces ni sin el paso que une', () => {
    expect(() => conSubtitulado(ENCENDIDA)).toThrow(/ya tiene los pasos/)
    const soloLlave = { ...PLANTILLA_C, limites: { ...PLANTILLA_C.limites, video: { ...(PLANTILLA_C.limites.video as object), subtitulado: false } } } as Plantilla
    expect(() => conSubtitulado(soloLlave)).toThrow(/limites\.video\.subtitulado/)
    expect(() => conSubtitulado({ ...PLANTILLA_C, pasos: PLANTILLA_C.pasos.filter((p) => p.clave !== 'video') })).toThrow(/paso que une/)
  })
})

// ───────────────────────────────────────────── el pedido, el contrato y las piezas puras
const OIDO: OidoDeLaPieza = { palabras: OIDAS.map((x) => ({ texto: x.text, desde: x.start, hasta: x.end })), texto_oido: TEXTO_OIDO, inicio_de_voz: 0.6 }

describe('E2 · el pedido del agente y su contrato', () => {
  it('🔴 el pedido trae el borrador NUMERADO, la segunda escucha, la Locución, las palabras de la marca y el contrato; sin imágenes', () => {
    const t = tareaDelSubtitulado({ oido: OIDO, locucion: LOCUCION, vocabulario: ['Náufrago', 'Guayaquil'], contrato: CONTRATOS_EN_TEXTO[ESQUEMA_SUBTITULADO] })
    expect(t.images).toEqual([])
    expect(t.task).toContain('0 · Pasa, · 0.60–0.90 s')
    expect(t.task).toContain('2 · go · 1.30–1.50 s')
    expect(t.task).toContain(`## Locución del guion\n${LOCUCION}`)
    expect(t.task).toContain(`## Texto oído completo (segunda escucha, sin tiempos)\n${TEXTO_OIDO}`)
    expect(t.task).toContain('## Vocabulario de la marca\nNáufrago, Guayaquil')
    expect(t.task).toContain('Hay Locución')
    expect(t.task).toContain(CONTRATOS_EN_TEXTO[ESQUEMA_SUBTITULADO])
    expect(t.task).not.toContain('## Corrige el formato')
    expect(tareaDelSubtitulado({ oido: OIDO, locucion: LOCUCION, vocabulario: [], contrato: 'c', errorDeFormato: 'falta palabras' }).task).toContain('## Corrige el formato\nfalta palabras')
  })
  it('🔴 sin Locución, la regla es la otra (corrige con lo oído y la marca, nada que no se oiga)', () => {
    const t = tareaDelSubtitulado({ oido: { ...OIDO, texto_oido: null }, locucion: null, vocabulario: [], contrato: 'c' })
    expect(t.task).toContain('No hay Locución')
    expect(t.task).not.toContain('Hay Locución')
    expect(t.task).toContain('(la pieza no trae Locución)')
    expect(t.task).toContain('(no hubo segunda escucha)')
    expect(t.task).toContain('## Vocabulario de la marca\n(ninguno)')
  })
  it('🔴 el ejemplo del contrato cumple el esquema; el esquema exige palabras con texto y `de`', () => {
    const ejemplo = JSON.parse(CONTRATOS_EN_TEXTO[ESQUEMA_SUBTITULADO].split('  (una entrada')[0])
    const E = ESQUEMAS[ESQUEMA_SUBTITULADO]
    // como en el camino real: un `motivo` en null es AUSENTE (campo opcional) y se quita antes de validar
    expect(validar(E, quitarNulosOpcionales(E, ejemplo))).toEqual([])
    expect(validar(E, quitarNulosOpcionales(E, BIEN))).toEqual([])
    expect(validar(ESQUEMAS[ESQUEMA_SUBTITULADO], { palabras: [] }).length).toBeGreaterThan(0)
    expect(validar(ESQUEMAS[ESQUEMA_SUBTITULADO], { palabras: [{ texto: 'x' }] }).length).toBeGreaterThan(0)
  })
  it('🔴 la Locución de la pieza: la de cada plano EN SU ORDEN, sin vacíos; null si ninguno la trae', () => {
    expect(locucionDeLaPieza([{ n: 2, locucion: 'Náufrago hoy.' }, { n: 1, locucion: ' Pasa, ' }, { n: 3, locucion: '' }, { n: 4 }])).toBe('Pasa, Náufrago hoy.')
    expect(locucionDeLaPieza([{ n: 1 }, { n: 2, locucion: '   ' }])).toBeNull()
    expect(locucionDeLaPieza(undefined)).toBeNull()
  })
  it('🔴 las palabras de la marca: el cliente, su usuario sin @ y sus productos, sin repetidos (sin importar mayúsculas), como mucho el tope', () => {
    expect(vocabularioDeLaMarca({ cliente_nombre: 'El Náufrago', marca: { brand_handle: '@elnaufrago' }, vocabulario_de_productos: ['encebollado', 'EL NÁUFRAGO', ' ceviche  mixto '] })).toEqual(['El Náufrago', 'elnaufrago', 'encebollado', 'ceviche mixto'])
    expect(vocabularioDeLaMarca(null)).toEqual([])
    const muchos = Array.from({ length: VOCABULARIO_MAX + 10 }, (_, i) => `p${i}`)
    expect(vocabularioDeLaMarca({ vocabulario_de_productos: muchos })).toEqual(muchos.filter((_, i) => i < VOCABULARIO_MAX))
  })
  it('🔴 las palabras con que se compone: las del agente si cumplen contra ESE oído; si no, las del oído con el aviso', () => {
    const o = { locucion: LOCUCION, vocabulario: [] }
    const bien = palabrasParaComponer(OIDO, { respuesta: BIEN, del_video: 'u1' }, 'u1', o)
    expect(bien.ok).toBe(true)
    expect(bien.palabras.map((p) => p.texto)).toEqual(['Pasa,', 'Náufrago', 'hoy'])
    expect(bien.palabras[1]).toEqual({ texto: 'Náufrago', desde: 1, hasta: 1.5 })
    const otro = palabrasParaComponer(OIDO, { respuesta: BIEN, del_video: 'u0' }, 'u1', o)
    expect(otro).toMatchObject({ ok: false, avisos: ['subtítulos con las palabras del oído: el agente no corrigió este video'] })
    expect(otro.palabras.map((p) => p.texto)).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy'])
    expect(palabrasParaComponer(OIDO, null, 'u1', o).ok).toBe(false)
    const ilegible = palabrasParaComponer(OIDO, { respuesta: null, del_video: 'u1', sin_lectura: true, motivo: 'la respuesta del agente no se pudo leer (x)' }, 'u1', o)
    expect(ilegible).toMatchObject({ ok: false, avisos: ['subtítulos con las palabras del oído: la respuesta del agente no se pudo leer (x)'] })
    const inventa = palabrasParaComponer(OIDO, { respuesta: { palabras: [...BIEN.palabras, { texto: 'gratis', de: [] }] }, del_video: 'u1' }, 'u1', o)
    expect(inventa.ok).toBe(false)
    expect(inventa.palabras.map((p) => p.texto)).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy'])
  })
})

// ───────────────────────────────────────────── la máquina de la composición
const UNIDO: VideoUnido = { ok: true, status: 'completed', video_url: 'https://x/unido.mp4', url_proveedor: null, costo_usd: 3.5, expires_at: null, copia: 'bucket', aviso: null, planos: [{ n: 1, request_id: 'req-1', costo_usd: 1.5, video_url: 'https://x/1.mp4' }, { n: 2, request_id: 'req-2', costo_usd: 2, video_url: 'https://x/2.mp4' }] }
const ctx = (o: Partial<ContextoDeComposicion> = {}): ContextoDeComposicion => ({ planos: [], relacion: '9:16', resolucion: '720p', subtitulos: 'conversacion', idioma: 'es', async marca() { return { logo: null, firma: '@marca', diseno: disenoDeAnuncio({ colors: { primary: '#1a0828' }, fonts: { family: 'Inter' } }, 's'), avisos: [] } }, ...o })
const AHORA = new Date('2026-12-10T20:00:00Z')

describe('E2 · la composición: con el agente, el paso que une oye y NO rinde', () => {
  it('🔴 `para_el_agente`: termina con el borrador del oído (palabras, segunda escucha, inicio de la voz) y la composición pendiente, sin pedir render', async () => {
    const s = servicio()
    const c0: ComposicionGuardada = { ...empezarComposicion(UNIDO, [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }], true, AHORA), para_el_agente: true }
    const p1 = await pasoDeComposicion({ componerVideo: s.S, guardarArchivos: async () => ({ ok: false, error: 'no' }) }, { id: 'e', client_id: 'c' }, c0, ctx({ vocabulario: ['Náufrago'] }), AHORA)
    if (!('sigue' in p1)) throw new Error('debía pedir el análisis')
    expect(s.reg.analizar[0]).toMatchObject({ vocabulario: ['Náufrago'], idioma: 'es' })
    const p2 = await pasoDeComposicion({ componerVideo: s.S, guardarArchivos: async () => ({ ok: false, error: 'no' }) }, { id: 'e', client_id: 'c' }, p1.sigue, ctx(), AHORA)
    if (!('fin' in p2) || !('por_subtitular' in p2.fin)) throw new Error('debía terminar con el borrador')
    expect(s.reg.rendir).toHaveLength(0)
    expect(p2.alarma).toBeNull()
    expect(p2.fin).toMatchObject({ video_url: UNIDO.video_url, costo_usd: 3.5, por_subtitular: true })
    expect(p2.fin.oido).toEqual(OIDO)
    expect(p2.fin.subtitulado_pendiente).toMatchObject({ fase: 'rindiendo', subtitulos: null, render_id: null, pedidos_de_render: 0, unido: UNIDO })
    expect(p2.fin.subtitulado_pendiente).not.toHaveProperty('para_el_agente')
    expect(p2.fin.compuesto).toBeUndefined()
  })
  it('🔴 sin vocabulario, el pedido al oído no trae la llave; sin `para_el_agente`, rinde en la misma vuelta como siempre', async () => {
    const s = servicio()
    const c0 = empezarComposicion(UNIDO, [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }], true, AHORA)
    const P = { componerVideo: s.S, guardarArchivos: async () => ({ ok: false as const, error: 'no' }) }
    const p1 = await pasoDeComposicion(P, { id: 'e', client_id: 'c' }, c0, ctx(), AHORA)
    expect(s.reg.analizar[0]).not.toHaveProperty('vocabulario')
    if (!('sigue' in p1)) throw new Error('debía pedir el análisis')
    const p2 = await pasoDeComposicion(P, { id: 'e', client_id: 'c' }, p1.sigue, ctx(), AHORA)
    if (!('sigue' in p2)) throw new Error(JSON.stringify(p2).slice(0, 600))
    expect(p2.sigue.render_id).toBe('r-1')
    expect(s.reg.rendir[0].subtitulos?.flatMap((g) => g.palabras.map((p) => p.texto))).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy.'])
  })
  it('🔴 `componerConPalabras`: la pendiente sigue a rendir con las palabras dadas; el video cuesta US$ 0 (los clips ya se pagaron) y los avisos se suman', () => {
    const pend: ComposicionGuardada = { ...empezarComposicion(UNIDO, [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }], true, AHORA), fase: 'rindiendo', avisos: ['a'] }
    const c = componerConPalabras(pend, [{ texto: 'Pasa,', desde: 0.6, hasta: 0.9 }, { texto: 'Náufrago', desde: 1, hasta: 1.5 }], ['b'], { energia: 'conversacion', relacion: '9:16' }, new Date('2026-12-10T21:00:00Z'))
    expect(c).toMatchObject({ fase: 'rindiendo', render_id: null, pedidos_de_render: 0, desde: '2026-12-10T21:00:00.000Z', avisos: ['a', 'b'] })
    expect(c.subtitulos?.flatMap((g) => g.palabras.map((p) => p.texto))).toEqual(['Pasa,', 'Náufrago'])
    expect(c.unido.costo_usd).toBe(0)
    expect(c.unido.planos?.map((p) => p.costo_usd)).toEqual([0, 0])
    expect(c.unido.planos?.map((p) => p.video_url)).toEqual(['https://x/1.mp4', 'https://x/2.mp4'])
    const vacio = componerConPalabras(pend, [], [], { energia: null, relacion: '9:16' }, AHORA)
    expect(vacio.subtitulos).toBeNull()
    expect(vacio.avisos).toContain('el video sale sin subtítulos: no quedaron palabras que subtitular')
  })
})

// ───────────────────────────────────────────── el camino entero
describe('E2 · por el camino entero (mesa → brazo falso → vigía → agente → componer)', () => {
  it('🔴 el paso `video` oye y se registra con el borrador (sin render, con el gasto de los clips UNA vez); el agente recibe su pedido', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1)
    expect(x.s.reg.analizar).toHaveLength(1)
    const F = (datos(x.enc().estado_del_motor, 'encargo') as { F?: Parameters<typeof vocabularioDeLaMarca>[0] }).F
    expect(x.s.reg.analizar[0].vocabulario ?? []).toEqual(vocabularioDeLaMarca(F))
    await x.vuelta(2)
    expect(x.s.reg.rendir).toHaveLength(0)
    const v = x.video()!
    expect(v).toMatchObject({ por_subtitular: true, oido: OIDO })
    expect(v.subtitulado_pendiente?.fase).toBe('rindiendo')
    const gastosDeVideo = x.M.gastos.filter((g) => g.concepto === 'video')
    expect(gastosDeVideo.length).toBe(3)
    // el motor siguió al agente: su turno abierto, con el pedido armado desde el oído y la Locución del guion
    const t = await x.M.P.almacen.turnoAbierto(x.id)
    expect(t).toMatchObject({ paso: PASO_SUBTITULAR, tipo: 'agente', agente: AGENTE_QUE_SUBTITULA })
    const paso = ENCENDIDA.pasos.find((p) => p.clave === PASO_SUBTITULAR)!
    const ped = armarPedidoV(paso, x.enc().estado_del_motor)!
    expect(ped.esquema).toBe(ESQUEMA_SUBTITULADO)
    expect(ped.task).toContain('1 · naufra · 1.00–1.30 s')
    expect(ped.task).toContain(`## Locución del guion\n${LOCUCION}`)
    expect(ped.task).toContain(TEXTO_OIDO)
  })
  it('🔴 la respuesta del agente → `componer_subtitulos` rinde con SUS palabras y los tiempos del oído; no paga clips ni cuenta el video dos veces', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    const gastoAntes = x.enc().estado_del_motor.gasto_usd
    const videosAntes = x.M.gastos.filter((g) => g.concepto === 'video').length
    const r = await x.responder(JSON.stringify(BIEN))
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: PASO_COMPONER_SUBTITULOS, tipo: 'brazo' }, video: { costo_estimado_usd: 0, subtitulos: 'del_agente' } })
    expect(x.b.reg.enviados).toHaveLength(3)
    // el turno de componer reutiliza los clips: ninguno se cotiza otra vez
    const envio = (datos(x.enc().estado_del_motor, 'pedido_video') as { envio?: { planos?: Array<{ costo_estimado_usd: number; reutilizado?: unknown }> } }).envio
    expect(envio?.planos?.length).toBeGreaterThan(0)
    for (const p of envio?.planos ?? []) expect(p).toMatchObject({ costo_estimado_usd: 0, reutilizado: expect.anything() })
    // tal cual llegó (el `motivo` en null ya viene quitado: campo opcional), con el video que corrigió
    expect(datos(x.enc().estado_del_motor, ARTEFACTO_SUBTITULADO)).toEqual({ respuesta: { palabras: [{ texto: 'Pasa,', de: [0] }, { texto: 'Náufrago', de: [1, 2], motivo: 'el oído la partió en dos' }, { texto: 'hoy', de: [4] }] }, del_video: x.video()!.video_url })
    await x.vuelta(3)
    expect(x.s.reg.rendir).toHaveLength(1)
    expect(x.s.reg.analizar).toHaveLength(1)
    const sub = x.s.reg.rendir[0].subtitulos!.flatMap((g) => g.palabras)
    expect(sub).toEqual([{ texto: 'Pasa,', desde: 0.6, hasta: 0.9 }, { texto: 'Náufrago', desde: 1, hasta: 1.5 }, { texto: 'hoy', desde: 1.8, hasta: 2.2 }])
    // con texto animado: el guion sigue dibujándose (textos y cierre), y el video de debajo es el unido
    expect(x.s.reg.rendir[0].textos.length).toBeGreaterThan(0)
    expect(x.s.reg.archivos[0][0].url).toBe(x.video()!.video_url)
    await x.vuelta(4)
    const v = x.video()!
    expect(v.compuesto).toMatchObject({ compuesto: true, subtitulos: x.s.reg.rendir[0].subtitulos!.length })
    expect(v.por_subtitular).toBeUndefined()
    if (v.compuesto?.compuesto) {
      expect(v.compuesto.avisos).toEqual(expect.arrayContaining(['subtítulo «naufra go» → «Náufrago» (el oído la partió en dos)', 'subtítulo «eh» (1.6 s) quitado: no va en los subtítulos']))
      expect(v.compuesto.linea?.subtitulos?.flatMap((g) => g.palabras.map((p) => p.texto))).toEqual(['Pasa,', 'Náufrago', 'hoy'])
    }
    expect(v.costo_usd).toBe(0)
    expect(x.M.gastos.filter((g) => g.concepto === 'video').length).toBe(videosAntes)
    expect(+(x.enc().estado_del_motor.gasto_usd - gastoAntes).toFixed(4)).toBe(0.04)
  })
  it('🔴 el agente inventa una palabra: se compone igual, con las palabras del oído y el aviso de por qué', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    const r = await x.responder(JSON.stringify({ palabras: [...BIEN.palabras, { texto: 'gratis', de: [] }] }))
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { subtitulos: 'del_oido' } })
    await x.vuelta(3)
    expect(x.s.reg.rendir[0].subtitulos!.flatMap((g) => g.palabras.map((p) => p.texto))).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy'])
    await x.vuelta(4)
    const v = x.video()!
    expect(v.compuesto?.compuesto).toBe(true)
    expect(v.compuesto?.avisos.some((a) => a.startsWith('subtítulos con las palabras del oído:'))).toBe(true)
  })
  it('🔴 la respuesta ilegible dos veces NO tumba el encargo: se compone con las palabras del oído', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    const r1 = await x.responder('esto no es json')
    expect(r1.cuerpo).toMatchObject({ accion: 'esperar', reintento_de_formato: true })
    const r2 = await x.responder('tampoco')
    expect(r2.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { subtitulos: 'del_oido' } })
    expect(x.enc().estado).not.toBe('fallido')
    expect(datos(x.enc().estado_del_motor, ARTEFACTO_SUBTITULADO)).toMatchObject({ sin_lectura: true, respuesta: null })
    // o10 de CC6 · el aviso de la pieza nombra la causa REAL («no se pudo leer»), no «el agente no corrigió este video»
    await x.vuelta(3); await x.vuelta(4)
    const av = x.video()?.compuesto?.avisos ?? []
    expect(av.some((a) => a.startsWith('subtítulos con las palabras del oído: la respuesta del agente no se pudo leer'))).toBe(true)
    expect(av.some((a) => a.includes('no corrigió este video'))).toBe(false)
  })
  it('🔴 apagado: el mismo camino de antes (rinde en la vuelta 2 con las palabras del oído; ni agente ni componer)', async () => {
    const x = await hastaElBrazo({ plantilla: PLANTILLA_C })
    await x.vuelta(1); await x.vuelta(2)
    expect(x.s.reg.rendir).toHaveLength(1)
    expect(x.s.reg.analizar[0].vocabulario ?? []).toEqual(vocabularioDeLaMarca((datos(x.enc().estado_del_motor, 'encargo') as { F?: Parameters<typeof vocabularioDeLaMarca>[0] }).F))
    await x.vuelta(3)
    expect(x.video()?.compuesto?.compuesto).toBe(true)
    expect(x.video()?.por_subtitular).toBeUndefined()
    expect(claves(PLANTILLA_C)).not.toContain(PASO_SUBTITULAR)
  })
  it('🔴 la versión REARMADA no llama al agente (decisión de Emilio 29-nov: el rearmado sigue sin agentes); sus subtítulos salen del oído', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    await x.responder(JSON.stringify(BIEN))
    await x.vuelta(3); await x.vuelta(4)
    const original = lineaGuardada(x.enc().estado_del_motor)!
    expect(original.clips.length).toBeGreaterThan(1)
    const rev = revisarLineaEditada(original, { ...original, clips: [...original.clips].reverse() })
    if (!rev.ok) throw new Error(rev.errores.join('; '))
    const sem = estadoParaRearmar(ENCENDIDA, x.enc().estado_del_motor, rev.linea, x.id)
    if (!sem.ok) throw new Error(sem.error)
    const e0 = x.enc()
    const c = await x.M.P.almacen.crearEncargo({ client_id: e0.client_id, parte_id: e0.parte_id, brief_id: e0.brief_id, tipo_de_grupo: e0.tipo_de_grupo, familia: e0.familia, tope_usd: e0.tope_usd, dry_run: false, prueba: false, sala_ref: null, estado_del_motor: sem.estado, rearmado: { desde_encargo: x.id, desde_hitl: 'h', pedido_por: 'emilio' } })
    if (!c.ok) throw new Error(c.error)
    const id2 = c.encargo.id
    const r = await avanzar(x.M.P, id2)
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { rearmado: true } })
    const rendirAntes = x.s.reg.rendir.length
    const n2 = Number((r.cuerpo.turno as { n: number }).n)
    for (let m = 10; m < 16; m++) await sondearVideos(x.M.P, [{ encargo_id: id2, n: n2, paso: 'video', inicio: '2026-12-10T19:00:00Z' }], new Date(new Date('2026-12-10T20:00:00Z').getTime() + m * 60_000))
    const v2 = x0(datos(x.M.encargos.get(id2)!.estado_del_motor, 'video'))
    expect(v2).not.toHaveProperty('por_subtitular')
    expect(v2.compuesto).toMatchObject({ compuesto: true })
    expect(x.s.reg.rendir.length).toBe(rendirAntes + 1)
    expect(x.s.reg.rendir.at(-1)!.subtitulos?.flatMap((g) => g.palabras.map((p) => p.texto))).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy.'])
    const pasos = [...(x.M.turnos.get(id2)?.values() ?? [])].map((t) => t.paso)
    expect(pasos).not.toContain(PASO_SUBTITULAR)
  })
  it('🔴 en ensayo el agente no corre (por eso su formato no necesita molde simulado): el video simulado no se compone y nunca queda por subtitular', async () => {
    const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
    const s = servicio()
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: ENCENDIDA })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    M.P.video = b.v
    M.P.componerVideo = s.S
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id)
    await jugar(M, id, a, (t: Turno) => {
      if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
      if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
      if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: guion() }
      return { texto: `Respuesta de ${t.agente}.` }
    }, 120)
    const pasos = [...(M.turnos.get(id)?.values() ?? [])].map((t) => t.paso)
    expect(pasos).toContain('video')
    expect(pasos).not.toContain(PASO_SUBTITULAR)
    expect(pasos).not.toContain(PASO_COMPONER_SUBTITULOS)
    expect(s.reg.analizar).toHaveLength(0)
    expect(x0(datos(M.encargos.get(id)!.estado_del_motor, 'video'))).toMatchObject({ simulado: true })
    expect(x0(datos(M.encargos.get(id)!.estado_del_motor, 'video'))).not.toHaveProperty('por_subtitular')
  })
  it('🔴 encendido pero la pieza SIN subtítulos: compone como siempre, sin oír ni llamar al agente', async () => {
    const x = await hastaElBrazo({ guion: guion({ subtitulos: false }) })
    await x.vuelta(1)
    expect(x.s.reg.analizar).toHaveLength(0)
    expect(x.s.reg.rendir).toHaveLength(1)
    await x.vuelta(2)
    expect(x.video()?.compuesto?.compuesto).toBe(true)
    const t = await x.M.P.almacen.turnoAbierto(x.id)
    expect(t?.paso).not.toBe(PASO_SUBTITULAR)
  })
})

// ───────────────────────────────────────────── 🟡 de CC6 21:01Z · el tope del agente y las 5 pruebas pedidas
describe('🟡 CC6 · el tope del turno crece con la pieza y pasarse NO tumba el encargo', () => {
  const MEDIDO_USD = 0.41 // aceptación del reel 2: 61 palabras, 35,7 s
  it('🔴 el tope es base + por segundo × la duración de la pieza (como los demás topes de video); con 35,7 s deja más del doble de lo medido', () => {
    const [sub] = pasosDelSubtitulado()
    expect(sub).toMatchObject({ tope_usd: 0.25, tope_usd_por_segundo: 0.02 })
    expect([TOPE_DEL_TURNO_DEL_SUBTITULADO_USD, TOPE_DEL_SUBTITULADO_POR_SEGUNDO_USD]).toEqual([0.25, 0.02])
    // la plantilla viva admite hasta 120 s (`limites.video.segundos_max`); la del arnés, menos
    const VIVA = { ...ENCENDIDA, limites: { ...ENCENDIDA.limites, video: { ...(ENCENDIDA.limites.video as Record<string, unknown>), segundos_max: 120 } } } as Plantilla
    const topeCon = (seg?: number) => aplicarTopesPorDuracion(VIVA, seg).plantilla.pasos.find((p) => p.clave === PASO_SUBTITULAR)!.tope_usd
    expect(aplicarTopesPorDuracion(VIVA, 35.7).errores).toEqual([])
    expect(topeCon(35.7)).toBeCloseTo(0.964, 4)
    expect(topeCon(35.7)).toBeGreaterThan(2 * MEDIDO_USD)
    expect(topeCon()).toBeCloseTo(2.65, 4)
    expect(topeCon(10_000)).toBeCloseTo(topeCon(), 6)
  })
  it('🔴 sin limites.video.segundos_max no se enciende (el tope por segundo no tendría techo)', () => {
    const { segundos_max: _sm, ...sinMax } = PLANTILLA_C.limites.video as Record<string, unknown>
    void _sm
    expect(() => conSubtitulado({ ...PLANTILLA_C, limites: { ...PLANTILLA_C.limites, video: sinMax } } as Plantilla)).toThrow(/segundos_max/)
  })
  it('🔴 el agente corta por su tope (error_max_budget_usd): el encargo NO cierra fallido, no se reintenta, y se compone con las palabras del oído y el porqué', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    const gastoAntes = x.enc().estado_del_motor.gasto_usd
    const t = (await x.M.P.almacen.turnoAbierto(x.id))!
    const corte = 'error_max_budget_usd · el empleado alcanzó el tope de gasto de la corrida (US$ 0.96) y se DETUVO · gastado ≈ US$ 0.9700 · lo escrito hasta ahí es PARCIAL y no se da por respuesta'
    const r = await recibirResultado(x.M.P, x.id, t.n, { error: corte, workflow_execution_id: `ex-${t.n}`, costo_usd: 0.97 })
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: PASO_COMPONER_SUBTITULOS }, video: { costo_estimado_usd: 0, subtitulos: 'del_oido' } })
    expect(x.enc().estado).not.toBe('fallido')
    expect(datos(x.enc().estado_del_motor, ARTEFACTO_SUBTITULADO)).toEqual({ respuesta: null, del_video: x.video()!.video_url, sin_lectura: true, motivo: 'el agente llegó a su tope de gasto antes de terminar' })
    // lo gastado se cuenta; el turno del agente queda hecho (con la causa) y no hay otro turno del agente
    expect(+(x.enc().estado_del_motor.gasto_usd - gastoAntes).toFixed(4)).toBe(0.97)
    const turnos = [...(x.M.turnos.get(x.id)?.values() ?? [])].filter((u) => u.paso === PASO_SUBTITULAR)
    expect(turnos).toHaveLength(1)
    expect(turnos[0]).toMatchObject({ estado: 'hecho', error: expect.stringContaining('sin respuesta del agente: error_max_budget_usd') })
    await x.vuelta(3)
    expect(x.s.reg.rendir[0].subtitulos!.flatMap((g) => g.palabras.map((p) => p.texto))).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy'])
    await x.vuelta(4)
    expect(x.video()?.compuesto?.compuesto).toBe(true)
    expect(x.video()?.compuesto?.avisos).toContain('subtítulos con las palabras del oído: el agente llegó a su tope de gasto antes de terminar')
  })
  it('🔴 n5 de CC6 · el agente vuelve SIN error y SIN texto: tampoco tumba el encargo; se compone con las del oído y «respuesta vacía»', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    const t = (await x.M.P.almacen.turnoAbierto(x.id))!
    const r = await recibirResultado(x.M.P, x.id, t.n, { texto: undefined, workflow_execution_id: `ex-${t.n}`, costo_usd: 0.02 } as unknown as Parameters<typeof recibirResultado>[3])
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', turno: { paso: PASO_COMPONER_SUBTITULOS }, video: { subtitulos: 'del_oido' } })
    expect(x.enc().estado).not.toBe('fallido')
    expect(datos(x.enc().estado_del_motor, ARTEFACTO_SUBTITULADO)).toMatchObject({ sin_lectura: true, motivo: 'el agente no respondió (respuesta vacía)' })
    await x.vuelta(3); await x.vuelta(4)
    expect(x.video()?.compuesto?.avisos).toContain('subtítulos con las palabras del oído: el agente no respondió (respuesta vacía)')
  })
  it('🔴 cualquier otro error del turno del agente (no externo) tampoco tumba el encargo: el aviso trae el error', async () => {
    const x = await hastaElBrazo()
    await x.vuelta(1); await x.vuelta(2)
    const t = (await x.M.P.almacen.turnoAbierto(x.id))!
    const r = await recibirResultado(x.M.P, x.id, t.n, { error: 'el SDK devolvió un error raro', workflow_execution_id: `ex-${t.n}`, costo_usd: 0.01 })
    expect(r.cuerpo).toMatchObject({ accion: 'esperar_brazo', video: { subtitulos: 'del_oido' } })
    expect(x.enc().estado).not.toBe('fallido')
    expect(datos(x.enc().estado_del_motor, ARTEFACTO_SUBTITULADO)).toMatchObject({ sin_lectura: true, motivo: 'el agente no respondió (el SDK devolvió un error raro)' })
  })
})

describe('🟡 CC6 · las 5 pruebas de los sabotajes que sobrevivían (s2, c4, o10, d1, a1)', () => {
  const o = { locucion: LOCUCION, vocabulario: [] }
  it('🔴 s2 · `de` con el número uno más que la última palabra del oído: no se lanza, sale con las del oído y el motivo', () => {
    const n = OIDO.palabras.length
    const con = (ultimo: number) => palabrasParaComponer(OIDO, { respuesta: { palabras: [{ texto: 'Pasa,', de: [0] }, { texto: 'Náufrago', de: [1, 2] }, { texto: 'hoy', de: [ultimo] }] }, del_video: 'u1' }, 'u1', o)
    const r = con(n)
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : r.motivo).toMatch(/«hoy» no dice bien de qué palabras del oído sale/)
    expect(r.palabras.map((p) => p.texto)).toEqual(['Pasa,', 'naufra', 'go', 'eh', 'hoy'])
    expect(con(n - 1).ok).toBe(true)
  })
  it('🔴 c4 · con `para_el_agente`, el aviso de las palabras sin tiempo válido llega a la composición pendiente', async () => {
    const s = servicio({ palabras: [...OIDAS, { text: 'suelta', start: null, end: null }] })
    const P = { componerVideo: s.S, guardarArchivos: async () => ({ ok: false as const, error: 'no' }) }
    const c0: ComposicionGuardada = { ...empezarComposicion(UNIDO, [{ n: 1, cortar_a_s: 4 }, { n: 2, cortar_a_s: 4 }], true, AHORA), para_el_agente: true }
    const p1 = await pasoDeComposicion(P, { id: 'e', client_id: 'c' }, c0, ctx(), AHORA)
    if (!('sigue' in p1)) throw new Error('debía pedir el análisis')
    const p2 = await pasoDeComposicion(P, { id: 'e', client_id: 'c' }, p1.sigue, ctx(), AHORA)
    if (!('fin' in p2) || !('por_subtitular' in p2.fin)) throw new Error('debía terminar con el borrador')
    expect(p2.fin.oido.palabras.map((p) => p.texto)).toEqual(OIDAS.map((x) => x.text))
    expect(p2.fin.subtitulado_pendiente?.avisos).toContain('la transcripción traía 1 palabra sin tiempo válido: no se muestran')
  })
  it('🔴 d1 · el adaptador real manda el vocabulario al servicio del oído (si no, en producción corre sin --prompt)', async () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: unknown, init?: { body?: unknown }) => {
      cuerpos.push(JSON.parse(String(init?.body)))
      return new Response(JSON.stringify({ id: 'an-1' }), { status: 202 })
    }) as unknown as typeof fetch
    const S = puertoDeComposicionDeVideo({ url: 'https://render.test', llave: 'k' }, f)
    expect(await S.analizar({ voz: { nombre: 'video-unido.mp4', url: 'https://x/v.mp4' }, musica: null, idioma: 'es', vocabulario: ['Náufrago'] })).toEqual({ ok: true, id: 'an-1' })
    expect(cuerpos[0]).toMatchObject({ vocabulario: ['Náufrago'], idioma: 'es' })
    await S.analizar({ voz: { nombre: 'video-unido.mp4', url: 'https://x/v.mp4' }, musica: null, idioma: 'es' })
    expect(cuerpos[1]).not.toHaveProperty('vocabulario')
  })
  it('16-dic (CC3) · el adaptador real manda el umbral del detector solo si viene (si no, el servicio usa el suyo)', async () => {
    const cuerpos: Array<Record<string, unknown>> = []
    const f = (async (_u: unknown, init?: { body?: unknown }) => {
      cuerpos.push(JSON.parse(String(init?.body)))
      return new Response(JSON.stringify({ id: 'an-1' }), { status: 202 })
    }) as unknown as typeof fetch
    const S = puertoDeComposicionDeVideo({ url: 'https://render.test', llave: 'k' }, f)
    await S.analizar({ voz: { nombre: 'toma.mp4', url: 'https://x/v.mp4' }, musica: null, idioma: 'es', umbral_vad: 0.35 })
    expect(cuerpos[0]).toMatchObject({ umbral_vad: 0.35 })
    await S.analizar({ voz: { nombre: 'toma.mp4', url: 'https://x/v.mp4' }, musica: null, idioma: 'es' })
    expect(cuerpos[1]).not.toHaveProperty('umbral_vad')
  })
  it('🔴 a1 · el esquema rechaza más de 600 palabras (600 pasa)', () => {
    const E = ESQUEMAS[ESQUEMA_SUBTITULADO]
    const de = (k: number) => Array.from({ length: k }, (_, i) => ({ texto: 'p', de: [i] }))
    expect(validar(E, { palabras: de(600) })).toEqual([])
    expect(validar(E, { palabras: de(601) }).length).toBeGreaterThan(0)
  })
})
