/**
 * 23-dic · SPRINT DE CONEXIÓN (Lenovo 12:03Z) · CC5 (a)+(d) · S4-14 (2) · la limpieza de voz, CONECTADA en el camino grabado.
 * Punta a punta EN SECO (proveedor falso, sin red, sin base, US$ 0), con la plantilla del grabado + el paso de CC3 (`conLaLimpiezaDeVoz`) y el interruptor encendido:
 *   limpieza_de_voz (CC3, mide) → montar: el editor VE la medida de cada toma → su respuesta: la sala LEE y verifica su elección → verificar_cortes la conserva
 *   → el corte REAL (`cortar_y_componer`, CC4, cableado por CC5 con su visto) pone el audio elegido y el unidor lo recibe en su pedido.
 * Los tres eslabones: el agente la ve (pedido), alguien la lee (lista y corte) y está en el camino (plantilla con el paso). Más el control: apagado, nada cambia.
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, ejecutarCodigoV, procesarValorV, rangoDelGrabado } from '../orquestador-video'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { PASO_MONTAR } from '../video/montajista'
import { conLaLimpiezaDeVoz, FUNCION_LIMPIEZA_DE_VOZ } from '../video/limpieza-de-voz'
import { audiosParaElCorte, FICHA_DE_LA_LIMPIEZA, RAZON_SIN_ELECCION } from '../video/eleccion-de-limpieza'
import FILA_VIVA from './fixtures/video-grabado-fila-viva-2026-12-30.json'
import { ESQUEMAS, validar } from '../salida'
import type { Puertos } from '../puertos'
import type { Estado, Plantilla } from '../tipos'

const base = VIDEO_GRABADO_BORRADOR
const plConLimpieza = (encendida: boolean): Plantilla => ({
  ...base,
  pasos: conLaLimpiezaDeVoz(base.pasos),
  limites: { ...base.limites, video: { ...(base.limites.video ?? {}), limpiar_voz: encendida } },
}) as Plantilla
const pasoDe = (pl: Plantilla, clave: string) => pl.pasos.find((p) => p.clave === clave)!

const ALM = 'https://almacen.invalid'
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'Contar que ya hay entrega a domicilio.' }
const CLIPS = [
  { video_id: 'v1', nombre: 'toma 1', url: 'https://x.invalid/v1.mov', duracion_s: 40, tiene_audio: true, huella_del_original: 'a'.repeat(64) },
  { video_id: 'v2', nombre: 'plato', url: 'https://x.invalid/v2.mov', duracion_s: 9, tiene_audio: true, huella_del_original: 'b'.repeat(64) },
  { video_id: 'v3', nombre: 'pantalla', url: 'https://x.invalid/v3.mp4', duracion_s: 60, tiene_audio: false, huella_del_original: 'c'.repeat(64) },
]
const TRANS = { v1: { version: 'transcripcion.v1', transcripcion: [{ desde: 2, hasta: 6.5, texto: 'Ya llegó a la ciudad.' }, { desde: 8, hasta: 33, texto: 'Te lo traen a la puerta de tu casa.' }], palabras: [{ desde: 2, hasta: 2.4, texto: 'Ya' }], texto_oido: 'ya llegó a la ciudad' } }
const DESC = { v2: { version: 'descripcion.v1', descripcion: [{ desde: 0, hasta: 9, texto: 'plato servido' }], resumen: 'el plato', etiquetas: ['plato servido'], calidad: [] } }
const estado = (pl: Plantilla, extra: Record<string, unknown> = {}): Estado => ({
  artefactos: {
    encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } },
    material_grabado: { version: 1, datos: { clips: CLIPS, faltantes: [], rango: rangoDelGrabado(pl) } },
    transcripciones: { version: 1, datos: { por_clip: TRANS, sin_transcribir: [] } },
    descripciones: { version: 1, datos: { por_clip: DESC, sin_describir: [] } },
    ...extra,
  },
  gasto_usd: 0, pasos_ejecutados: 4, fichas: [], vueltas: {}, ultimo: -1,
}) as unknown as Estado
const enc = (e: Estado, dry_run = false) => ({ id: 'enc1', client_id: 'cli1', brief_id: brief.id, familia: 'video_grabado', dry_run, estado_del_motor: e }) as never
const conArtefacto = (e: Estado, nombre: string, datos: unknown): Estado => ({ ...e, artefactos: { ...e.artefactos, [nombre]: { version: 1, datos } } }) as unknown as Estado

/** el proveedor falso de la limpieza (el unidor de Railway en la vida real) y el almacén falso */
const puertos = (unidos: Array<{ clips: Array<Record<string, unknown>> }> = []): Puertos => ({
  ahora: () => new Date('2026-12-23T12:00:00Z'),
  video: {
    // el unidor falso: guarda el pedido que le llega (lo que de verdad saldría a Railway)
    async unir(p: { clips: Array<Record<string, unknown>> }) { unidos.push(p); return { ok: true as const, bytes: Buffer.from('mp4') } },
    async limpiarVoz(p: { url: string }) {
      const id = p.url.split('/').pop()!.split('.')[0]
      const fondo = id === 'v1' ? -31.4 : -24.9
      return { ok: true as const, version: 'deep-filter 0.5.6', huella: 'd'.repeat(64), medida: { fondo_db: fondo, voz_db: -12.1, distancia_db: Math.round((-12.1 - fondo) * 10) / 10, picos_del_fondo: id === 'v2' ? 7 : 1, nota_de_picos: id === 'v2' ? 'fondo tonal' : 'fondo plano' }, salidas: { suave: Buffer.from(`s-${id}`), limpia: Buffer.from(`l-${id}`) } }
    },
  },
  async guardarArchivos(ruta: string, a: Array<{ nombre: string }>) { return { ok: true as const, urls: Object.fromEntries(a.map((x) => [x.nombre, `${ALM}/${ruta}/${x.nombre}`])) } },
}) as unknown as Puertos

const LISTA = {
  duracion_s: 32,
  linea: [{ orden: 1, video_id: 'v1', desde: 2, hasta: 6.5, para_que: 'gancho' }, { orden: 2, video_id: 'v1', desde: 8, hasta: 33, para_que: 'promesa' }, { orden: 3, video_id: 'v2', desde: 0, hasta: 2.5, para_que: 'cierre' }],
  encima: [{ video_id: 'v3', desde: 0, hasta: 3, en_s: 10, para_que: 'la videollamada' }],
  gancho: { en_s: 0, texto: 'Ya llegó' }, cierre: { texto: 'Pide el tuyo' }, notas: [], faltantes: [],
}
const ELECCION = [
  { toma: 'v1', eleccion: 'suave', razon: 'la voz ya está 19 dB arriba del fondo; quito lo justo y queda el ambiente de la calle' },
  { toma: 'v2', eleccion: 'limpia', razon: 'el fondo es tonal (música del local) y tapa la frase del cierre' },
]

/** corre el camino desde la medida hasta el pedido del corte; devuelve cada tramo para mirarlo */
async function camino(pl: Plantilla, respuesta: Record<string, unknown>, o: { dry_run?: boolean } = {}) {
  const unidos: Array<{ clips: Array<Record<string, unknown>> }> = []
  const P = puertos(unidos)
  let e = estado(pl)
  const pasoLimpieza = pl.pasos.find((p) => p.funcion === FUNCION_LIMPIEZA_DE_VOZ)
  let medida: Record<string, unknown> | undefined
  if (pasoLimpieza) {
    const r = await ejecutarCodigoV(P, enc(e, o.dry_run), pl, pasoLimpieza)
    expect(r.fallido).toBeUndefined()
    medida = r.res.artefacto as Record<string, unknown>
    e = conArtefacto(e, pasoLimpieza.salida_artefacto!, medida)
  }
  const pedido = armarPedidoV(pasoDe(pl, PASO_MONTAR), e)!
  expect(validar(ESQUEMAS['lista_de_cortes.v1'], respuesta)).toEqual([])
  const montada = procesarValorV(pasoDe(pl, PASO_MONTAR), respuesta, e, pl)!.res.artefacto as Record<string, unknown>
  e = conArtefacto(e, 'lista_de_cortes', montada)
  const v = await ejecutarCodigoV(P, enc(e), pl, pasoDe(pl, 'verificar_cortes'))
  const verificada = v.res.artefacto as Record<string, unknown>
  // el corte REAL (CC4): `cortar_y_componer` lee la lista verificada y la medida, compone y manda al unidor; se mira lo que le llega
  e = conArtefacto(e, 'lista_de_cortes', verificada)
  const k = await ejecutarCodigoV(P, enc(e), pl, pasoDe(pl, 'cortar_y_componer'))
  expect(k.fallido).toBeUndefined()
  expect(unidos).toHaveLength(1)
  const clips = unidos[0].clips
  return { medida, pedido, montada, verificada, clips, e }
}

describe('CC5 · conexión (a)+(d) · la limpieza de voz en el camino grabado, punta a punta en seco', () => {
  it('🔴 eslabón 3 · en el camino: el paso de CC3 va justo después de leer el material y antes de montar', () => {
    const fns = plConLimpieza(true).pasos.map((p) => p.funcion ?? p.clave)
    const i = fns.indexOf(FUNCION_LIMPIEZA_DE_VOZ)
    expect(i).toBeGreaterThan(-1)
    expect(fns[i - 1]).toBe('leer_material_grabado')
    expect(i).toBeLessThan(plConLimpieza(true).pasos.findIndex((p) => p.clave === PASO_MONTAR))
  })

  it('🔴 encendido: el editor VE la medida de cada toma con sonido; la sala LEE su elección; el corte pone la versión elegida', async () => {
    const r = await camino(plConLimpieza(true), { ...LISTA, limpieza: ELECCION })
    // 1 · ve
    expect(r.pedido.task).toContain('## La limpieza de la voz (una herramienta de tu caja; tú decides en cada toma)')
    expect(r.pedido.task).toContain('- v1 («toma 1»): fondo entre frases -31.4 dB · picos de voz -12.1 dB · distancia voz–fondo 19.3 dB · picos del fondo 1 (fondo plano)')
    expect(r.pedido.task).toContain('- v2 («plato»): fondo entre frases -24.9 dB')
    expect(r.pedido.task).not.toContain('- v3')
    expect(r.pedido.task).toContain('en el campo «limpieza»')
    // 2 · lee (y verificar_cortes lo conserva)
    expect(r.montada.limpieza).toEqual({ por_toma: ELECCION.map((x) => ({ ...x, del_agente: true })), descartes: [] })
    expect(r.verificada.verificada).toBe(true)
    expect(r.verificada.limpieza).toEqual(r.montada.limpieza)
    // y el corte: cada tramo de v1 con la suave, el de v2 con la limpia, desde el mismo segundo
    expect(r.clips).toEqual([
      { url: 'https://x.invalid/v1.mov', desde: 2, segundos: 4.5, audio: `${ALM}/limpieza-de-voz/enc1/v1-suave.m4a` },
      { url: 'https://x.invalid/v1.mov', desde: 8, segundos: 25, audio: `${ALM}/limpieza-de-voz/enc1/v1-suave.m4a` },
      { url: 'https://x.invalid/v2.mov', desde: 0, segundos: 2.5, audio: `${ALM}/limpieza-de-voz/enc1/v2-limpia.m4a` },
    ])
  })

  it('🔴 lo que el editor no elige bien queda en «nada» (su clip sin audio nuevo) y el descarte queda escrito', async () => {
    const r = await camino(plConLimpieza(true), { ...LISTA, limpieza: [{ toma: 'v1', eleccion: 'limpia', razon: '' }, { toma: 'v2', eleccion: 'limpia', razon: 'música del local' }, { toma: 'v3', eleccion: 'suave', razon: 'x' }] })
    const l = r.verificada.limpieza as { por_toma: Array<{ toma: string; eleccion: string; razon: string }>; descartes: string[] }
    expect(l.por_toma.map((x) => [x.toma, x.eleccion])).toEqual([['v1', 'nada'], ['v2', 'limpia']])
    expect(l.por_toma[0].razon).toBe(RAZON_SIN_ELECCION)
    expect(l.descartes).toEqual(['«v1»: sin razón escrita', '«v3»: no es una toma medida'])
    expect(r.clips.map((c) => (c as { audio?: string }).audio ?? null)).toEqual([null, null, `${ALM}/limpieza-de-voz/enc1/v2-limpia.m4a`])
  })

  it('🔴 la dirección del audio sale SIEMPRE de la medida de CC3: una dirección escrita en la lista no llega al corte', async () => {
    const r = await camino(plConLimpieza(true), { ...LISTA, limpieza: ELECCION })
    const trucada = { ...r.verificada, limpieza: { ...(r.verificada.limpieza as object), audios: { 'https://x.invalid/v1.mov': 'https://otro.invalid/x.m4a' } } }
    expect(Object.values(audiosParaElCorte(trucada, r.medida))).not.toContain('https://otro.invalid/x.m4a')
    expect(audiosParaElCorte(r.verificada, undefined)).toEqual({})
    // una elección guardada que no es de las tres no deja ni la llave (estricto: sin `undefined` colgando)
    const rara = { ...r.verificada, limpieza: { por_toma: [{ toma: 'v1', eleccion: 'fuerte' }, { toma: 'v2', eleccion: 'limpia' }] } }
    expect(audiosParaElCorte(rara, r.medida)).toStrictEqual({ 'https://x.invalid/v2.mov': `${ALM}/limpieza-de-voz/enc1/v2-limpia.m4a` })
  })

  it('🔴 el corte mira su propio interruptor: con la medida y la elección ya guardadas, si la plantilla está apagada al cortar, el unidor recibe el sonido de hoy', async () => {
    const r = await camino(plConLimpieza(true), { ...LISTA, limpieza: ELECCION })
    expect(r.clips.some((c) => 'audio' in c)).toBe(true)
    for (const v of [false, 'true', 1, undefined]) {
      const pl = { ...plConLimpieza(true), limites: { ...base.limites, video: { ...(base.limites.video ?? {}), limpiar_voz: v } } } as Plantilla
      const unidos: Array<{ clips: Array<Record<string, unknown>> }> = []
      const k = await ejecutarCodigoV(puertos(unidos), enc(r.e), pl, pasoDe(pl, 'cortar_y_componer'))
      expect(k.fallido, String(v)).toBeUndefined()
      expect(unidos[0].clips.some((c) => 'audio' in c), String(v)).toBe(false)
    }
  })

  it('🔴 control · apagado, en seco o sin el paso: el pedido, la lista y el corte quedan como hoy', async () => {
    const hoy = await camino(base, LISTA)
    // apagado · en seco (sin medida): ni el pedido ni la lista cambian, y aunque el editor escriba una elección, el corte queda igual que hoy
    for (const r of [await camino(plConLimpieza(false), LISTA), await camino(plConLimpieza(true), LISTA, { dry_run: true })]) {
      expect(r.pedido.task).not.toContain('La limpieza de la voz')
      expect(r.pedido.task).toBe(hoy.pedido.task)
      expect(r.montada).not.toHaveProperty('limpieza')
    }
    for (const r of [await camino(plConLimpieza(false), { ...LISTA, limpieza: ELECCION }), await camino(plConLimpieza(true), { ...LISTA, limpieza: ELECCION }, { dry_run: true }), await camino(plConLimpieza(true), LISTA)]) {
      expect(r.clips).toEqual(hoy.clips)
      expect(r.clips.some((c) => 'audio' in c)).toBe(false)
    }
  })
})

/**
 * 30-dic · ENCENDER la limpieza (Emilio vía Lenovo 17:50Z · opción (a), CC7 18:11Z) · EN SECO con la FILA VIVA de `video_grabado`
 * (foto en solo lectura: `fixtures/video-grabado-fila-viva-2026-12-30.json` · v2 · 15 pasos · sin mesa: quien decide es el editor, paso `montar`).
 * Lo único que cambia al encender es `limites.video.limpiar_voz: true`: el editor ve la herramienta con su ficha de 5 líneas y decide toma por toma;
 * la que no lo necesita va en «nada» y sale tal cual. Apagada, el pedido es idéntico al de hoy.
 */
describe('CC5 · 30-dic · la limpieza encendida con la plantilla VIVA: el editor la ve con su ficha y decide', () => {
  const viva = FILA_VIVA as unknown as { familia: string; version: number; pasos: Plantilla['pasos']; limites: Plantilla['limites'] }
  const plViva = (llave: boolean | undefined): Plantilla => ({
    ...base,
    familia: viva.familia,
    pasos: viva.pasos,
    limites: { ...viva.limites, video: { ...(viva.limites.video ?? {}), ...(llave === undefined ? {} : { limpiar_voz: llave }) } },
  }) as Plantilla

  it('🔴 la foto es la fila viva: v2, el paso de la limpieza ya está antes de montar, montar lo hace el editor y hoy la llave no existe', () => {
    expect(viva.familia).toBe('video_grabado')
    expect(viva.version).toBe(2)
    const claves = viva.pasos.map((p) => p.clave)
    expect(claves.indexOf('limpieza_de_voz')).toBeGreaterThan(-1)
    expect(claves.indexOf('limpieza_de_voz')).toBeLessThan(claves.indexOf(PASO_MONTAR))
    expect(pasoDe(plViva(undefined), PASO_MONTAR).quien).toBe('video-editor')
    expect(claves).not.toContain('mesa')
    expect((viva.limites.video ?? {}) as Record<string, unknown>).not.toHaveProperty('limpiar_voz')
  })

  it('🔴 encendida: el editor VE la herramienta con su ficha de 5 líneas y la medida; la sala LEE lo que decide; el corte pone lo elegido y «nada» deja la toma tal cual', async () => {
    const DECIDE = [
      { toma: 'v1', eleccion: 'nada', razon: 'la voz ya está 19 dB arriba del fondo y el ruido de la calle es parte del video' },
      { toma: 'v2', eleccion: 'limpia', razon: 'el fondo es música del local y tapa la frase del cierre' },
    ]
    const r = await camino(plViva(true), { ...LISTA, limpieza: DECIDE })
    // 1 · ve: la herramienta en su caja, con la ficha entera y en orden, y la medida de cada toma
    expect(r.pedido.task).toContain('## La limpieza de la voz (una herramienta de tu caja; tú decides en cada toma)')
    expect(r.pedido.task).toContain(FICHA_DE_LA_LIMPIEZA.join('\n'))
    expect(r.pedido.task).toContain('- v1 («toma 1»): fondo entre frases -31.4 dB')
    // 2 · lee: la elección del editor, tal cual, incluida la omisión
    expect(r.montada.limpieza).toEqual({ por_toma: DECIDE.map((x) => ({ ...x, del_agente: true })), descartes: [] })
    // 3 · camino: el corte pone la limpia en v2 y v1 va con su audio original
    // los clips de la línea, en orden: v1, v1, v2 → v1 (en «nada») sin audio nuevo; v2 con la versión limpia
    expect(r.clips.map((c) => (c as { audio?: string }).audio ?? null)).toEqual([null, null, `${ALM}/limpieza-de-voz/enc1/v2-limpia.m4a`])
  })

  it('🔴 encendida y el editor deja TODO en «nada»: ningún clip lleva audio cambiado (se omite cuando no hace falta)', async () => {
    const hoy = await camino(plViva(undefined), LISTA)
    const r = await camino(plViva(true), { ...LISTA, limpieza: [{ toma: 'v1', eleccion: 'nada', razon: 'suena bien' }, { toma: 'v2', eleccion: 'nada', razon: 'el ambiente del local suma' }] })
    expect(r.pedido.task).toContain(FICHA_DE_LA_LIMPIEZA[0])
    expect(r.clips).toEqual(hoy.clips)
  })

  it('🔴 control · con la fila viva tal como está (sin llave) o apagada: el pedido del editor es idéntico y no trae la ficha', async () => {
    const hoy = await camino(plViva(undefined), LISTA)
    const apagada = await camino(plViva(false), LISTA)
    expect(hoy.pedido.task).not.toContain('La limpieza de la voz')
    expect(hoy.pedido.task).not.toContain(FICHA_DE_LA_LIMPIEZA[0])
    expect(apagada.pedido.task).toBe(hoy.pedido.task)
    expect(apagada.clips).toEqual(hoy.clips)
  })
})
