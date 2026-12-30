/**
 * 13-dic · Sprint 4 (CC4) · el paso `cortar_y_componer` del material grabado y los dos pasos de E2 detrás, por el MOTOR (puertos falsos, US$ 0):
 * la lista del montajista (verificada) → el unidor con `desde`/`encima`/`cola_s` → el artefacto `video` listo para E2 (oído movido, sin volver a
 * escuchar) → `subtitular` corrige contra los `dice` → `componer_subtitulos` rinde con el gancho, la placa y los subtítulos que no tapan la cara.
 * La plantilla de la prueba es mínima (la de verdad, `video_grabado`, es de CC1): un turno de agente antes del paso deja sembrar los artefactos.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { datos } from '../ayudas'
import { abrirEncargo, recibirResultado } from '../orquestador'
import { ejecutarCodigoV, locucionDelVideo, sondearVideos, type VideoDelEncargo } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo, EstadoDelTrabajoDeRender } from '../puertos'
import type { Estado, Paso, Plantilla } from '../tipos'
import { VERSION_DE_LA_LISTA_DE_CORTES, PLACA_FINAL_S, GANCHO_S } from '../video/cortes'
import { cortarYComponer, FUNCION_CORTAR_Y_COMPONER, type VideoDelGrabado } from '../video/paso-grabado'
import { AVISO_SIN_MUSICA } from '../video/mezcla'
import { leerListaDeCortes as leerListaDelMontajista } from '../video/montajista'
import { pasosDelSubtitulado, PASO_SUBTITULAR, PASO_COMPONER_SUBTITULOS } from '../video/subtitulado'
import type { InfoDelCompuesto } from '../video/motor-composicion'
import { agruparPalabras } from '../video/subtitulos'
import type { PedidoDeVideoCompuesto } from '../../../../packages/carousel-engine/src/video-html'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { INSUMOS } from './mesa-de-video-t8.test'
import { brazo, hecho, PLANTILLA_B } from './s2-4-arnes'

const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina/grabado'
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])

const MATERIAL = { clips: [
  { video_id: 'toma-2', nombre: 'IMG_2.MOV', url: `${ALM}/toma-2.mov`, duracion_s: 112.4, tiene_audio: true },
  { video_id: 'plato', nombre: 'IMG_9.MOV', url: `${ALM}/plato.mov`, duracion_s: 21, tiene_audio: true },
], faltantes: [] }
const TRANSCRIPCIONES = { sin_transcribir: [], por_clip: { 'toma-2': { version: 'transcripcion.v1', palabras: [
  { desde: 10.0, hasta: 10.3, texto: 'Oye,' }, { desde: 10.4, hasta: 10.7, texto: 'ya' }, { desde: 10.7, hasta: 11.0, texto: 'llego' },
  { desde: 30.2, hasta: 30.6, texto: 'con' }, { desde: 30.6, hasta: 31.0, texto: 'la' }, { desde: 31.0, hasta: 31.6, texto: 'brisa' },
] } } }
const DESCRIPCIONES = { sin_describir: [], por_clip: { 'toma-2': { version: 'descripcion.v1', caras: [{ desde: 0, hasta: 112.4, zona: 'centro' }] }, plato: { version: 'descripcion.v1', caras: [] } } }
const LISTA = {
  version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: 3.4, verificada: true,
  linea: [
    { orden: 1, video_id: 'toma-2', desde: 9.9, hasta: 11.1, para_que: 'el dato', dice: 'Oye, ya llegó' },
    { orden: 2, video_id: 'toma-2', desde: 30.1, hasta: 32.3, para_que: 'la promesa', dice: 'con la brisa' },
  ],
  encima: [{ video_id: 'plato', desde: 4, hasta: 5, en_s: 2.2, para_que: 'la comida cuando se nombra la brisa' }],
  gancho: { en_s: 0, texto: '¿Ya sabes?' }, cierre: { texto: 'Pide el tuyo' },
}

const CORTAR: Paso = { clave: FUNCION_CORTAR_Y_COMPONER, tipo: 'codigo', quien: 'sala', funcion: FUNCION_CORTAR_Y_COMPONER, condicion: { tipo: 'si_artefacto', artefacto: 'lista_de_cortes', campo: 'verificada', igual: true }, entrada: ['lista_de_cortes'], salida_artefacto: 'video', tope_usd: 0 }
const base = PLANTILLA_B
const abrir = base.pasos.find((p) => p.clave === 'abrir')!
const GRABADO: Plantilla = {
  ...base,
  pasos: [abrir, CORTAR, ...pasosDelSubtitulado()],
  limites: { ...base.limites, video: { ...(base.limites.video as Record<string, unknown>), componer: true, subtitulado: true, relacion: '4:5', resolucion: '1080p' } },
}

function servicio() {
  const reg = { analizar: 0, rendir: [] as PedidoDeVideoCompuesto[], archivos: [] as Array<Array<{ nombre: string; url: string }>> }
  const S: PuertoDeComposicionDeVideo = {
    async analizar() { reg.analizar++; return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: false, reintentar: false, error: 'no debería oírse' } as never },
    async rendir(p) { reg.rendir.push(p.pedido); reg.archivos.push(p.archivos); return { ok: true, id: `r-${reg.rendir.length}`, fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, segundos_de_render: 20 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  return { S, reg }
}

async function armar(plantilla: Plantilla = GRABADO, transcripciones: Record<string, unknown> = TRANSCRIPCIONES) {
  const s = servicio()
  const unidos: unknown[] = []
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
  // el brazo falso de las pruebas de video (cotiza al abrir), con el unidor que anota lo que recibe
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  M.P.video = { ...b.v, unir: async (p: unknown) => { unidos.push(p); return { ok: true as const, bytes: MP4 } } } as never
  M.P.componerVideo = s.S
  // lo que dejan los pasos de antes (leer_material, transcripciones, descripciones, montar + verificar_cortes): se siembra en el estado al guardarlo
  const sembrado: Record<string, Record<string, unknown>> = { lista_de_cortes: LISTA, material_grabado: MATERIAL, transcripciones, descripciones: DESCRIPCIONES }
  const guardar = M.P.almacen.guardar.bind(M.P.almacen)
  M.P.almacen.guardar = async (c) => {
    const e = c.estado_del_motor as Estado | undefined
    if (e) for (const [k, v] of Object.entries(sembrado)) if (!e.artefactos[k]) e.artefactos[k] = { version: 1, datos: v } as Estado['artefactos'][string]
    return guardar(c)
  }
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: GRABADO.familia }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const enc = () => M.encargos.get(id)!
  const turno = async () => M.P.almacen.turnoAbierto(id)
  const responder = async (texto: string) => { const t = await turno(); return recibirResultado(M.P, id, t!.n, { texto, workflow_execution_id: `ex-${t!.n}`, costo_usd: 0.01 }) }
  const video = () => datos(enc().estado_del_motor, 'video') as unknown as (VideoDelEncargo & VideoDelGrabado & { compuesto?: InfoDelCompuesto }) | undefined
  const T0 = new Date('2026-12-13T12:00:00Z').getTime()
  const vuelta = async (min: number) => { const t = await turno(); return sondearVideos(M.P, [{ encargo_id: id, n: t!.n, paso: t!.paso, inicio: new Date(T0 - 60_000).toISOString() }], new Date(T0 + min * 60_000)) }
  return { M, id, a, s, unidos, enc, turno, responder, video, vuelta }
}

describe('cortar_y_componer por el motor: del montaje a la pieza compuesta', () => {
  it('🔴 el camino entero: une con los cortes, el agente corrige contra los `dice`, se rinde con gancho, placa y subtítulos que no tapan la cara', async () => {
    const x = await armar()
    // 1 · el unidor recibió los cortes con su segundo, la toma encima y la placa
    expect(x.unidos).toEqual([{
      clips: [{ url: `${ALM}/toma-2.mov`, desde: 9.9, segundos: 1.2 }, { url: `${ALM}/toma-2.mov`, desde: 30.1, segundos: 2.2 }],
      relacion: '4:5', resolucion: '1080p', encima: [{ url: `${ALM}/plato.mov`, desde: 4, segundos: 1, en_s: 2.2 }], cola_s: PLACA_FINAL_S,
    }])
    // 2 · el video quedó listo para E2: el oído movido a la línea (sin volver a escuchar), los `dice` y las caras
    const v = x.video()!
    expect(v.por_subtitular).toBe(true)
    expect(v.oido.palabras.map((p) => p.texto)).toEqual(['Oye,', 'ya', 'llego', 'con', 'la', 'brisa'])
    expect(v.oido.palabras[3]).toEqual({ desde: 1.3, hasta: 1.7, texto: 'con' })
    expect(v.locucion).toBe('Oye, ya llegó con la brisa')
    expect(v.total_s).toBe(5.9)
    expect(x.s.reg.analizar).toBe(0)
    // 3 · el agente corrige: su pedido trae los `dice` como Locución
    const t = await x.turno()
    expect(t?.paso).toBe(PASO_SUBTITULAR)
    expect(locucionDelVideo(v, undefined)).toBe('Oye, ya llegó con la brisa')
    const tarea = String((x.a.cuerpo.turno as { pedido?: { task?: string } } | undefined)?.pedido?.task ?? '')
    expect(tarea).toContain('## Locución del guion\nOye, ya llegó con la brisa')
    expect(tarea).toContain('0 · Oye, · 0.10–0.40 s')
    const corregido = { palabras: [{ texto: 'Oye,', de: [0], motivo: null }, { texto: 'ya', de: [1], motivo: null }, { texto: 'llegó', de: [2], motivo: 'la Locución lleva tilde' }, { texto: 'con', de: [3], motivo: null }, { texto: 'la', de: [4], motivo: null }, { texto: 'brisa', de: [5], motivo: null }] }
    await x.responder(JSON.stringify(corregido))
    // 4 · componer_subtitulos: un turno del brazo que rinde (US$ 0, sin pagar clips)
    expect((await x.turno())?.paso).toBe(PASO_COMPONER_SUBTITULOS)
    await x.vuelta(1)
    await x.vuelta(2)
    expect(await x.turno()).toBeNull()
    const ped = x.s.reg.rendir[0]
    expect(ped).toBeDefined()
    // la relación y el largo de la plantilla (4:5), con la placa adentro
    expect(ped.ancho / ped.alto).toBeCloseTo(4 / 5, 2)
    expect(ped.segundos).toBe(5.9)
    expect(ped.textos).toEqual([{ desde: 0, hasta: GANCHO_S, texto: '¿Ya sabes?' }])
    expect(ped.cierre?.desde).toBe(3.4)
    expect(ped.cierre?.titular).toBe('Pide el tuyo')
    const palabras = (ped.subtitulos ?? []).flatMap((g) => g.palabras.map((p) => p.texto))
    expect(palabras).toContain('llegó')
    expect(palabras).not.toContain('llego')
    // la toma tiene la cara al centro mientras se ve (0–2,2 s); el gancho ocupa abajo sus primeros GANCHO_S: ahí los grupos SUBEN (no tapan ni la cara
    // ni el gancho · 16-dic, prueba de «Pedir cambios»); después del gancho, con la cara al centro, BAJAN
    const conCara = (ped.subtitulos ?? []).filter((g) => g.hasta <= 2.2)
    expect(conCara.length).toBeGreaterThan(0)
    expect(conCara.map((g) => g.zona)).toEqual(conCara.map((g) => (g.desde < GANCHO_S ? 'arriba' : 'abajo')))
    expect(conCara.some((g) => g.desde < GANCHO_S)).toBe(true)
    // se rinde sobre el video unido del grabado (no se vuelve a unir ni a pagar)
    expect(x.s.reg.archivos[0][0].url).toContain('grabado-unido-')
  })
})

describe('cortar_y_componer en horizontal (16:9)', () => {
  it('🔴 los subtítulos se agrupan como en horizontal (la relación sale del video, no hay pedido de video) y el cuadro es ancho', async () => {
    const H: Plantilla = { ...GRABADO, limites: { ...GRABADO.limites, video: { ...(GRABADO.limites.video as Record<string, unknown>), relacion: '16:9' } } }
    // el segundo corte dice una frase larga, sin pausas: en vertical va en bloques de pocas palabras, en horizontal en uno más largo
    const largas = [['con', 30.2, 30.5], ['la', 30.5, 30.7], ['brisa', 30.7, 31.0], ['del', 31.0, 31.2], ['mar', 31.2, 31.5], ['en', 31.5, 31.7], ['la', 31.7, 31.9], ['mesa', 31.9, 32.2]] as const
    const tr = { ...TRANSCRIPCIONES, por_clip: { 'toma-2': { version: 'transcripcion.v1', palabras: largas.map(([texto, desde, hasta]) => ({ texto, desde, hasta })) } } }
    const x = await armar(H, tr)
    expect(x.unidos[0]).toMatchObject({ relacion: '16:9' })
    const corregido = { palabras: largas.map(([texto], i) => ({ texto, de: [i], motivo: null })) }
    await x.responder(JSON.stringify(corregido))
    await x.vuelta(1)
    await x.vuelta(2)
    const ped = x.s.reg.rendir[0]
    expect(ped.ancho).toBeGreaterThan(ped.alto)
    const palabras = (ped.subtitulos ?? []).flatMap((g) => g.palabras)
    const enHorizontal = agruparPalabras(palabras, 'conversacion', { vertical: false }).map((g) => g.palabras.length)
    // la prueba solo sirve si las dos agrupaciones difieren con estas palabras
    expect(agruparPalabras(palabras, 'conversacion', { vertical: true }).map((g) => g.palabras.length)).not.toEqual(enHorizontal)
    expect((ped.subtitulos ?? []).map((g) => g.palabras.length)).toEqual(enHorizontal)
    // en horizontal los subtítulos no cambian de altura por las caras
    expect((ped.subtitulos ?? []).every((g) => g.zona === undefined || g.zona === 'abajo' || g.zona === 'arriba')).toBe(true)
  })
})

describe('cortar_y_componer: lo que no se ejecuta', () => {
  const P = (unidos: unknown[]) => ({ ahora: () => new Date('2026-12-13T12:00:00Z'), video: { unir: async (p: unknown) => { unidos.push(p); return { ok: true as const, bytes: MP4 } } }, guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } }) }) as never
  const enc = (art: Record<string, unknown>) => ({ id: 'e1', client_id: 'c1', estado_del_motor: { artefactos: Object.fromEntries(Object.entries(art).map(([k, v]) => [k, { version: 1, datos: v }])) } as unknown as Estado })
  const pl = { limites: { video: {} } } as never
  it('sin lista, o sin verificar: falla con el motivo y no une', async () => {
    const u: unknown[] = []
    expect((await cortarYComponer(P(u), enc({}), pl)).fallido).toBe('el encargo no tiene la lista de cortes')
    expect((await cortarYComponer(P(u), enc({ lista_de_cortes: { ...LISTA, verificada: false } }), pl)).fallido).toBe('la lista de cortes no pasó la verificación')
    expect(u).toEqual([])
  })
  it('un clip que no está en el material: falla con el motivo exacto y no une', async () => {
    const u: unknown[] = []
    const r = await cortarYComponer(P(u), enc({ lista_de_cortes: LISTA, material_grabado: { clips: [MATERIAL.clips[0]] } }), pl)
    expect(r.fallido).toContain('el clip «plato» no está en el material')
    expect(u).toEqual([])
  })
  it('sin relación ni resolución en la plantilla: 9:16 y 720p', async () => {
    const u: unknown[] = []
    const r = await cortarYComponer(P(u), enc({ lista_de_cortes: LISTA, material_grabado: MATERIAL }), pl)
    expect(r.fallido).toBeUndefined()
    expect(u[0]).toMatchObject({ relacion: '9:16', resolucion: '720p' })
    expect((r.res.artefacto as unknown as VideoDelGrabado).subtitulado_pendiente.editado?.cierre).toEqual({ desde: 3.4, titular: 'Pide el tuyo' })
  })
  // 30-dic · S4-14 (9) · CC2 · la vista previa de un cambio: con la marca del `rearmado` se une a 540p; sin ella (u otra cosa), la de la plantilla
  it('🔴 S4-14 (9) · la versión de un cambio marcada como vista previa se une a 540p (no a la 1080p de la plantilla)', async () => {
    const u: unknown[] = []
    const r = await cortarYComponer(P(u), enc({ lista_de_cortes: LISTA, material_grabado: MATERIAL, rearmado: { desde_encargo: 'e0', cambio: true, resolucion_de_la_vista_previa: '540p' } }), { limites: { video: { resolucion: '1080p' } } } as never)
    expect(r.fallido).toBeUndefined()
    expect(u[0]).toMatchObject({ resolucion: '540p' })
    expect((r.res.artefacto as unknown as VideoDelGrabado).resolucion).toBe('540p')
  })
  it('🔴 S4-14 (9) · sin la marca, o con otra cosa en ella: la resolución de la plantilla, como hoy', async () => {
    for (const marca of [undefined, '720p', true]) {
      const u: unknown[] = []
      const rea = marca === undefined ? {} : { rearmado: { desde_encargo: 'e0', cambio: true, resolucion_de_la_vista_previa: marca } }
      await cortarYComponer(P(u), enc({ lista_de_cortes: LISTA, material_grabado: MATERIAL, ...rea }), { limites: { video: { resolucion: '1080p' } } } as never)
      expect(u[0]).toMatchObject({ resolucion: '1080p' })
    }
  })
  it('en seco (material simulado): no sale al unidor y el video queda marcado como simulado', async () => {
    const u: unknown[] = []
    const seco = { clips: MATERIAL.clips.map((c) => ({ ...c, url: c.url.replace(ALM, 'https://dry.invalid') })), faltantes: [] }
    const r = await cortarYComponer(P(u), enc({ lista_de_cortes: LISTA, material_grabado: seco }), pl)
    const v = r.res.artefacto as unknown as VideoDelGrabado
    expect(u).toEqual([])
    expect(v).toMatchObject({ simulado: true, copia: 'simulada', video_url: 'https://dry.invalid/grabado-unido.mp4', por_subtitular: true })
    expect(v.subtitulado_pendiente.clips).toEqual([expect.objectContaining({ n: 1, cortar_a_s: 5.9 })])
  })
  it('🔴 c12 · una lista marcada `verificada` pero ilegible: falla con «no se puede leer» y no une (pedido de CC5)', async () => {
    const u: unknown[] = []
    const r = await cortarYComponer(P(u), enc({ lista_de_cortes: { verificada: true, version: VERSION_DE_LA_LISTA_DE_CORTES, linea: [] }, material_grabado: MATERIAL }), pl)
    expect(r.fallido).toContain('la lista de cortes no se puede leer')
    expect(u).toEqual([])
  })
  it('🔴 o5 · sin pedido de video, la composición usa la resolución del VIDEO del grabado (1080p), no 720p', async () => {
    const x = await armar()
    expect(x.video()!.resolucion).toBe('1080p')
    const corregido = { palabras: ['Oye,', 'ya', 'llegó', 'con', 'la', 'brisa'].map((texto, i) => ({ texto, de: [i], motivo: null })) }
    await x.responder(JSON.stringify(corregido))
    await x.vuelta(1)
    await x.vuelta(2)
    const ped = x.s.reg.rendir[0]
    expect(datos(x.enc().estado_del_motor, 'pedido_video')?.pedido).toBeUndefined()
    expect(Math.min(ped.ancho, ped.alto)).toBe(1080)
  })
  it('🔴 la lista tal como la guarda `verificar_cortes` (CC1): sin `version`, leída por el lector del montajista · se une; otra versión no se lee', async () => {
    const { version: _v, verificada: _ve, ...delAgente } = LISTA
    const guardada = { ...leerListaDelMontajista(delAgente as Record<string, unknown>), verificada: true, avisos: [] }
    expect('version' in guardada).toBe(false)
    const u: unknown[] = []
    const r = await cortarYComponer(P(u), enc({ lista_de_cortes: guardada, material_grabado: MATERIAL }), pl)
    expect(r.fallido).toBeUndefined()
    expect(u.length).toBe(1)
    const otra = await cortarYComponer(P(u), enc({ lista_de_cortes: { ...guardada, version: 'lista_de_cortes.v2' }, material_grabado: MATERIAL }), pl)
    expect(otra.fallido).toContain('`version` debe ser «lista_de_cortes.v1»')
    expect(u.length).toBe(1)
  })
  it('el motor lo llama por su función', async () => {
    const r = await ejecutarCodigoV(P([]) as never, enc({}) as never, GRABADO, CORTAR)
    expect(r.fallido).toBe('el encargo no tiene la lista de cortes')
  })
  it('la Locución de E2: la del video si la trae (aunque sea null); si no, la del guion', () => {
    expect(locucionDelVideo({ locucion: 'a b' }, { planos: [] })).toBe('a b')
    expect(locucionDelVideo({ locucion: null }, { planos: [{ n: 1, locucion: 'del guion' } as never] })).toBeNull()
    expect(locucionDelVideo({}, { planos: [{ n: 1, locucion: 'del guion' } as never] })).toBe('del guion')
  })
})

describe('el sonido del grabado (M6d · reparo c10 de CC5 a #1364)', () => {
  const KIT = { hit: { offset_ms: 0, level_db: -9, min_gap_ms: 300, tomas: ['hit_1.wav'] } }
  const enc = (lista: Record<string, unknown>) => ({ id: 'e1', client_id: 'c1', estado_del_motor: { artefactos: { lista_de_cortes: { version: 1, datos: lista }, material_grabado: { version: 1, datos: MATERIAL } } } as unknown as Estado })
  const conSonido = { limites: { video: { sonido: true } } } as never
  const lista = (sonido: string) => ({ ...LISTA, linea: [{ ...LISTA.linea[0], sonido }, LISTA.linea[1]] })
  const P = (unidos: unknown[], kit?: (client_id: string) => Promise<unknown>) => ({
    ahora: () => new Date('2026-12-13T12:00:00Z'),
    video: { unir: async (p: unknown) => { unidos.push(p); return { ok: true as const, bytes: MP4 } }, ...(kit ? { kitSonoro: kit } : {}) },
    guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } }),
  }) as never
  const kitBueno = async () => ({ ok: true, lock: KIT, urls: { 'hit_1.wav': `${ALM}/kit/hit_1.wav` }, carpeta: 'k', nuevo: false })
  const aviso = (r: Awaited<ReturnType<typeof cortarYComponer>>) => (r.res.artefacto as unknown as VideoDelGrabado).aviso

  it('🔴 el efecto de un corte viaja en la mezcla al unidor, en su segundo de la línea, con el kit del cliente', async () => {
    const u: unknown[] = []
    const r = await cortarYComponer(P(u, kitBueno), enc(lista('hit en 0.5 s · el dato')), conSonido)
    expect(r.fallido).toBeUndefined()
    expect((u[0] as { mezcla?: { efectos: Array<{ url: string; en_s: number }> } }).mezcla?.efectos).toEqual([expect.objectContaining({ url: `${ALM}/kit/hit_1.wav`, en_s: 0.5 })])
    expect(aviso(r)).toBeNull()
  })
  it('🔴 16-dic (CC3) · con `efectos_nivel` en la plantilla, la mezcla del grabado pide los efectos SIN bajar y su refuerzo; sin él, no', async () => {
    const u: unknown[] = []
    await cortarYComponer(P(u, kitBueno), enc(lista('hit en 0.5 s')), { limites: { video: { sonido: true, efectos_nivel: 'sin_bajar_mas6' } } } as never)
    expect((u[0] as { mezcla?: { efectos_sin_bajar?: unknown } }).mezcla?.efectos_sin_bajar).toEqual({ refuerzo_db: 6 })
    const v: unknown[] = []
    await cortarYComponer(P(v, kitBueno), enc(lista('hit en 0.5 s')), conSonido)
    expect('efectos_sin_bajar' in ((v[0] as { mezcla: object }).mezcla)).toBe(false)
  })
  it('🔴 sin kit conectado: se une con el sonido de las tomas y el AVISO llega al video', async () => {
    const u: unknown[] = []
    const r = await cortarYComponer(P(u), enc(lista('hit en 0.5 s')), conSonido)
    expect((u[0] as { mezcla?: unknown }).mezcla).toBeUndefined()
    expect(aviso(r)).toContain('la biblioteca de efectos sonoros no está conectada')
  })
  it('🔴 la mezcla que falla en el unidor: se une sin ella y el aviso «la mezcla falló» llega al video', async () => {
    const u: unknown[] = []
    let n = 0
    const Pf = { ...(P(u, kitBueno) as object), video: { kitSonoro: kitBueno, unir: async (p: unknown) => { u.push(p); return ++n === 1 ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: MP4 } } } } as never
    const r = await cortarYComponer(Pf, enc(lista('hit en 0.5 s')), conSonido)
    expect(u.length).toBe(2)
    expect(aviso(r)).toContain('la mezcla falló (ffmpeg 1)')
  })
  it('🔴 un efecto que no entra (papel que el kit no conoce, o fuera del corte) vuelve como aviso, sin tumbar la pieza', async () => {
    const r = await cortarYComponer(P([], kitBueno), enc(lista('trompeta en 0.2 s; hit en 9 s')), conSonido)
    expect(r.fallido).toBeUndefined()
    expect(aviso(r)).toContain('efecto(s) de la lista no entraron')
    expect(aviso(r)).toContain('«trompeta en 0.2 s»')
    expect(aviso(r)).toContain('fuera del plano')
  })
  it('🔴 s5 · el kit que se pide es el del cliente del encargo', async () => {
    const pedidos: string[] = []
    await cortarYComponer(P([], async (c: string) => { pedidos.push(c); return kitBueno() }), enc(lista('hit en 0.5 s')), conSonido)
    expect(pedidos).toEqual(['c1'])
  })
  it('🔴 s2/s10 · en seco no se pide el kit; con material mezclado (la línea real y la toma encima de práctica) sí, y se une', async () => {
    const pedidos: string[] = []
    const kit = async (c: string) => { pedidos.push(c); return kitBueno() }
    const seco = { clips: MATERIAL.clips.map((c) => ({ ...c, url: c.url.replace(ALM, 'https://dry.invalid') })) }
    const mezclado = { clips: [MATERIAL.clips[0], { ...MATERIAL.clips[1], url: MATERIAL.clips[1].url.replace(ALM, 'https://dry.invalid') }] }
    const con = (material: unknown) => ({ id: 'e1', client_id: 'c1', estado_del_motor: { artefactos: { lista_de_cortes: { version: 1, datos: lista('hit en 0.5 s') }, material_grabado: { version: 1, datos: material } } } as unknown as Estado })
    await cortarYComponer(P([], kit), con(seco), conSonido)
    expect(pedidos).toEqual([])
    const u: unknown[] = []
    await cortarYComponer(P(u, kit), con(mezclado), conSonido)
    expect(pedidos).toEqual(['c1'])
    expect(u.length).toBe(1)
    // y al revés: la línea de práctica y la toma encima real · también es material real (la misma regla que el unidor)
    const alReves = { clips: [{ ...MATERIAL.clips[0], url: MATERIAL.clips[0].url.replace(ALM, 'https://dry.invalid') }, MATERIAL.clips[1]] }
    await cortarYComponer(P(u, kit), con(alReves), conSonido)
    expect(pedidos).toEqual(['c1', 'c1'])
    expect(u.length).toBe(2)
  })
  it('🔴 s4 · con la música propia encendida, su aviso llega al video', async () => {
    const r = await cortarYComponer(P([], kitBueno), enc(lista('hit en 0.5 s')), { limites: { video: { sonido: true, musica_propia: true } } } as never)
    expect(aviso(r)).toContain(AVISO_SIN_MUSICA)
  })
  it('con el sonido apagado en la plantilla, o sin `sonido` en la lista, no se pide el kit', async () => {
    let pedidos = 0
    const kit = async () => { pedidos++; return kitBueno() }
    await cortarYComponer(P([], kit), enc(lista('hit en 0.5 s')), { limites: { video: {} } } as never)
    await cortarYComponer(P([], kit), enc(LISTA), conSonido)
    expect(pedidos).toBe(0)
  })
})
