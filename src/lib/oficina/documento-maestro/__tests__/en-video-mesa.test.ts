/**
 * Fila 29 · el documento maestro dentro de `video_mesa` (`en-video-mesa.ts`) · CC1 · 1-ene-2027. Puro, US$ 0 (las respuestas del director son simuladas).
 * La plantilla es la foto viva v28 de `video_mesa` (31-dic, la misma que usan las filas 8 y 11).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import viva from '../../__tests__/fixtures/video-mesa-fila-viva-v28-2026-12-31-critica-dura.json'
import type { Estado, Paso, Plantilla } from '../../tipos'
import { validarPlantilla } from '../../plantilla'
import { TOPE_DEL_TEXTO_DEL_CLIP } from '../../video/planos'
import {
  abrirDocumentoDelVideo,
  ARTEFACTO_DOCUMENTO_MAESTRO,
  conDocumentoMaestroEncendido,
  documentoDelEncargo,
  OMITIDO_EN_ENSAYO,
  esTurnoDelDocumento,
  FUNCION_ABRIR_DOCUMENTO,
  integrarTurno,
  notasDelDirectorPorPlano,
  PASO_DIRECTOR_PLANOS,
  PASO_DIRECTOR_VISION,
  PASO_DOCUMENTO_PLANOS,
  PASO_DOCUMENTO_VISION,
  pedidoDelDocumento,
  pasosDelDocumento,
  planosConLaDireccion,
  respuestaIlegibleDelDirector,
  RESERVA_POR_PIEZA_DEL_DOCUMENTO_USD,
  TOPE_DEL_TURNO_DEL_DOCUMENTO_USD,
  type DocumentoDelEncargo,
} from '../en-video-mesa'

const plViva = viva as unknown as Plantilla
const encendida = { ...plViva, limites: { ...plViva.limites, documento_maestro: true } } as unknown as Plantilla
const art = (datos: Record<string, unknown>) => ({ datos, version: 1 }) as never

const base: Record<string, unknown> = {
  encargo: { brief: { red: 'Instagram' }, proporcion: '9:16', formato_video: 'reel', F: { fotos: [{ id: 'f1', origen: 'propia' }], manual_texto: 'Tono cercano. Colores cálidos.', plan_texto: null } },
  guion: { segundos: 8, planos: [{ n: 1, desde: 0, hasta: 4, se_ve: 'la mano toma el producto' }, { n: 2, desde: 4, hasta: 8, se_ve: 'el cierre' }] },
  aprobacion_propuestas: { estado: 'aprobada', propuesta_id: 'P2', ronda: 1 },
  imagenes_clave: { fase: 'borrador', planos: [], propuestas: [{ id: 'P1', planos: [{ n: 1, url: 'https://x/p1-1.png' }] }, { id: 'P2', planos: [{ n: 1, url: 'https://x/p2-1.png' }, { n: 2, url: 'https://x/p2-2.png' }] }] },
  animatic_sonido: { propuestas: [{ id: 'P2', planos: [{ n: 1, desde: 0, hasta: 3.5 }, { n: 2, desde: 3.5, hasta: 8 }], mezcla: { voz: [], musica: null } }] },
  animatic: { propuestas: [{ id: 'P2', url: 'https://x/p2-animatic.mp4' }] },
}
const estado = (extra: Record<string, unknown> = {}): Estado =>
  ({ ultimo: 0, pasos_ejecutados: 9, gasto_usd: 0, vueltas: {}, fichas: [], artefactos: Object.fromEntries(Object.entries({ ...base, ...extra }).map(([k, v]) => [k, art(v as Record<string, unknown>)])) }) as unknown as Estado
const abrir = (e: Estado, pl = encendida) => abrirDocumentoDelVideo(e, pl).res.artefacto as unknown as DocumentoDelEncargo
const paso = (clave: string): Paso => ({ clave, tipo: 'agente', quien: 'creative-director-mesa', entrada: [], salida_artefacto: clave, tope_usd: 1.5, condicion: { tipo: 'siempre' } }) as Paso

const vision = {
  tratamiento: { objetivo: 'vender', publico: 'vecinos', idea: 'lo hecho a mano', tono: 'cercano', estilo_visual: 'cálido', sonido: 'ambiente', fuentes: [{ que: 'el tono', origen: 'manual' }], casting: [{ papel: 'la mano', tipo: 'personaje_creado' }], vestuario: 'delantal', direccion_de_arte: { locacion: 'taller', utileria: 'mesa', ambientacion: 'luz de tarde' } },
  referencias: { elementos: [{ id: 'prod', tipo: 'producto', nombre: 'el producto', origen: 'material_del_dueno', detalle: 'foto f1', estado: 'fijada' }] },
}
const fila = (plano: number, d: number) => ({ plano, encuadre: 'plano medio', movimiento: 'paneo lento', accion: `acción ${plano}`, duracion_s: d, dialogo_o_sonido: 'ambiente', herramienta: 'A6', insumos: [{ que: 'la foto', origen: 'material_del_dueno' }], referencias: ['prod'], quien_ejecuta: 'la sala', entrega: 'clip', sigue_a: plano === 1 ? 'nada' : 'plano 1', si_falla: 'se vuelve a pedir' })
const planos = { lista_de_planos: { filas: [fila(1, 3.5), fila(2, 4.5)] }, faltantes: [{ que: 'el horario', origen: 'falta_dato', a_quien_se_pide: 'el dueño' }] }

describe('fila 29 · abrir el documento (US$ 0)', () => {
  it('apagada (la viva de hoy): no hay documento y no gasta', () => {
    const r = abrirDocumentoDelVideo(estado(), plViva)
    expect(r.res.costo_usd).toBe(0)
    expect(r.res.artefacto).toEqual({ abierto: false, omitido: 'apagado' })
  })

  it('encendida: el documento es el de la propuesta APROBADA (su storyboard, su animatic), con la ficha del encargo', () => {
    const d = abrir(estado())
    expect(d.abierto).toBe(true)
    expect(d.propuesta_id).toBe('P2')
    const s = d.documento!.secciones
    expect(s.ficha).toMatchObject({ red: 'Instagram', formato: '9:16', grabada_o_generada: 'generada', tope_usd: plViva.limites.tope_encargo_usd })
    expect(s.storyboard).toEqual({ cuadros: [{ plano: 1, imagen: 'https://x/p2-1.png' }, { plano: 2, imagen: 'https://x/p2-2.png' }] })
    expect(s.animatic).toMatchObject({ duraciones: [{ plano: 1, duracion_s: 3.5 }, { plano: 2, duracion_s: 4.5 }], video: 'https://x/p2-animatic.mp4' })
    expect(s.inventario?.materiales.map((m) => m.id)).toEqual(['f1'])
    expect(s.tratamiento).toBeUndefined()
  })

  it('en ensayo (dry_run) no se abre: los turnos del director se saltan y no hace falta molde simulado', () => {
    expect(abrirDocumentoDelVideo(estado(), encendida, true).res.artefacto).toEqual({ abierto: false, omitido: OMITIDO_EN_ENSAYO })
    expect(abrirDocumentoDelVideo(estado(), encendida, false).res.artefacto).toMatchObject({ abierto: true })
  })

  it('sin la ficha esencial no abre y los turnos del director no corren (no hay pedido)', () => {
    const e = estado({ encargo: { brief: { red: '' }, proporcion: '9:16' } })
    expect(abrir(e)).toEqual({ abierto: false, omitido: expect.stringContaining('la red') })
    expect(pedidoDelDocumento(paso(PASO_DIRECTOR_VISION), e)).toBeNull()
  })
})

describe('fila 29 · los turnos del director', () => {
  const abierto = () => estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()) })

  it('el pedido de la visión es el turno «visión» del contrato, con el manual del cliente; el de los planos, con los tiempos del animatic', () => {
    const v = pedidoDelDocumento(paso(PASO_DIRECTOR_VISION), abierto())!
    expect(v.esquema).toBe('documento_vision.v1')
    expect(v.images).toEqual([])
    expect(v.task).toContain('la sección 2 (tratamiento) y la 4 (referencias fijas)')
    expect(v.task).toContain('Tono cercano. Colores cálidos.')
    const p = pedidoDelDocumento(paso(PASO_DIRECTOR_PLANOS), abierto())!
    expect(p.esquema).toBe('documento_planos.v1')
    expect(p.task).toContain('plano 2 · 4.5 s')
    expect(pedidoDelDocumento(paso('otro'), abierto())).toBeNull()
    expect(pedidoDelDocumento(paso(PASO_DIRECTOR_VISION), abierto(), 'falta $.referencias')!.task).toContain('no cumplió el formato: falta $.referencias')
  })

  it('k6 (CC5 01:01Z) · el pedido de la lista de planos NO lleva el storyboard: ni imágenes ni sus direcciones, con o sin las finales (la 5 cambia al integrar)', () => {
    const finales = { fase: 'final', planos: [{ n: 1, url: 'https://x/final-1.png' }, { n: 2, url: 'https://x/final-2.png' }], hay_imagenes: true }
    const sin = pedidoDelDocumento(paso(PASO_DIRECTOR_PLANOS), abierto())!
    const con = pedidoDelDocumento(paso(PASO_DIRECTOR_PLANOS), estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()), imagenes_clave_final: finales }))!
    expect(con).toEqual(sin)
    expect(con.images).toEqual([])
    for (const u of ['https://x/final-1.png', 'https://x/p2-1.png']) expect(con.task).not.toContain(u)
  })

  it('integrar la visión: entra SOLO la 2 y la 4, y queda el turno anotado', () => {
    const e = estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()), [PASO_DIRECTOR_VISION]: { ...vision, guion: { planos: [] } } })
    const d = integrarTurno(e, encendida, 'vision').res.artefacto as unknown as DocumentoDelEncargo
    expect(d.turnos).toEqual(['vision'])
    expect(d.problemas ?? []).toEqual([])
    expect(d.documento!.secciones.tratamiento?.idea).toBe('lo hecho a mano')
    expect(d.documento!.secciones.guion?.planos).toHaveLength(2) // el guion no lo pisa el director
  })

  it('una visión que no valida deja el documento como estaba y los problemas a la vista; la pieza sigue (no falla)', () => {
    const e = estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()), [PASO_DIRECTOR_VISION]: { tratamiento: { ...vision.tratamiento, fuentes: [] }, referencias: vision.referencias } })
    const r = integrarTurno(e, encendida, 'vision')
    const d = r.res.artefacto as unknown as DocumentoDelEncargo
    expect((r as { fallido?: string }).fallido).toBeUndefined()
    expect(d.turnos).toEqual([])
    expect(d.documento!.secciones.tratamiento).toBeUndefined()
    expect(d.problemas).toEqual(expect.arrayContaining([expect.stringContaining('vision: 2 · el tratamiento no dice de dónde salió')]))
  })

  it('sin la respuesta del director, queda anotado', () => {
    const d = integrarTurno(estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()) }), encendida, 'vision').res.artefacto as unknown as DocumentoDelEncargo
    expect(d.problemas).toContain('el director no entregó su turno «vision»')
  })

  it('una respuesta que el motor guardó como ilegible queda anotada con sus errores', () => {
    const d = integrarTurno(estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()), [PASO_DIRECTOR_VISION]: respuestaIlegibleDelDirector(['$: no es JSON']) }), encendida, 'vision').res.artefacto as unknown as DocumentoDelEncargo
    expect(d.problemas).toEqual(['el director entregó su turno «vision» ilegible: $: no es JSON'])
    expect(d.turnos ?? []).toEqual([])
    expect(esTurnoDelDocumento(PASO_DIRECTOR_VISION) && esTurnoDelDocumento(PASO_DIRECTOR_PLANOS) && !esTurnoDelDocumento(PASO_DOCUMENTO_VISION)).toBe(true)
  })

  it('con la llave apagada no integra aunque haya un documento abierto y una visión válida (apagar a mitad de camino deja el documento como estaba)', () => {
    const d0 = abrir(estado())
    const d = integrarTurno(estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: d0, [PASO_DIRECTOR_VISION]: vision }), plViva, 'vision').res.artefacto as unknown as DocumentoDelEncargo
    expect(d).toEqual(d0)
  })

  it('apagada, integrar pasa de largo sin documento', () => {
    expect(integrarTurno(estado(), plViva, 'vision').res.artefacto).toEqual({ abierto: false, omitido: 'apagado' })
  })

  it('integrar los planos: la 8, los faltantes dentro de la 1 y la 5 con las imágenes clave FINALES; y de ahí salen las notas para el video', () => {
    const conVision = integrarTurno(estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()), [PASO_DIRECTOR_VISION]: vision }), encendida, 'vision').res.artefacto as Record<string, unknown>
    const finales = { fase: 'final', planos: [{ n: 1, url: 'https://x/final-1.png' }, { n: 2, url: 'https://x/final-2.png' }], hay_imagenes: true }
    const e = estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: conVision, imagenes_clave_final: finales, [PASO_DIRECTOR_PLANOS]: planos })
    const d = integrarTurno(e, encendida, 'planos').res.artefacto as unknown as DocumentoDelEncargo
    expect(d.problemas ?? []).toEqual([])
    expect(d.turnos).toEqual(['vision', 'planos'])
    expect(d.documento!.secciones.storyboard).toEqual({ cuadros: [{ plano: 1, imagen: 'https://x/final-1.png' }, { plano: 2, imagen: 'https://x/final-2.png' }] })
    expect(d.documento!.secciones.inventario?.faltantes).toEqual(planos.faltantes)
    expect(d.documento!.secciones.inventario?.materiales.map((m) => m.id)).toEqual(['f1'])
    const e2 = estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: d as unknown as Record<string, unknown> })
    expect(documentoDelEncargo(e2)?.secciones.lista_de_planos?.filas).toHaveLength(2)
    expect(notasDelDirectorPorPlano(e2).get(2)).toBe('Dirección del plano (lista de planos): encuadre plano medio · movimiento paneo lento · acción: acción 2.')
  })

  it('sin el turno de los planos integrado no hay notas (la visión sola no dirige el video)', () => {
    const conVision = integrarTurno(estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: abrir(estado()), [PASO_DIRECTOR_VISION]: vision }), encendida, 'vision').res.artefacto as Record<string, unknown>
    expect(notasDelDirectorPorPlano(estado({ [ARTEFACTO_DOCUMENTO_MAESTRO]: conVision })).size).toBe(0)
    expect(notasDelDirectorPorPlano(estado()).size).toBe(0)
  })
})

describe('fila 29 · el video usa la dirección de la lista de planos', () => {
  it('la nota va al final del texto de su plano; la que no entra en el tope del clip no se pone y se anota', () => {
    const ps = [{ n: 1, prompt: 'plano uno' }, { n: 2, prompt: 'x'.repeat(TOPE_DEL_TEXTO_DEL_CLIP - 5) }, { n: 3, prompt: 'plano tres' }]
    const r = planosConLaDireccion(ps, new Map([[1, 'nota 1'], [2, 'nota 2 larga']]))
    expect(r.planos[0].prompt).toBe('plano uno\n\nnota 1')
    expect(r.planos[1]).toBe(ps[1])
    expect(r.planos[2]).toBe(ps[2])
    expect(r.sin_entrar).toEqual([2])
    expect(planosConLaDireccion(ps, new Map()).planos).toEqual(ps)
  })
})

describe('fila 29 · encender en la plantilla viva', () => {
  it('mete los 5 pasos en su lugar, pone la llave y sube margen, tope y reserva; la plantilla sigue válida', () => {
    const on = conDocumentoMaestroEncendido(plViva)
    const claves = on.pasos.map((p) => p.clave)
    const i = claves.indexOf('aprobar_propuestas')
    expect(claves.slice(i, i + 7)).toEqual(['aprobar_propuestas', FUNCION_ABRIR_DOCUMENTO, PASO_DIRECTOR_VISION, PASO_DOCUMENTO_VISION, 'imagenes_clave_final', PASO_DIRECTOR_PLANOS, PASO_DOCUMENTO_PLANOS])
    expect(on.pasos).toHaveLength(plViva.pasos.length + 5)
    expect((on.limites as unknown as Record<string, unknown>).documento_maestro).toBe(true)
    expect(on.limites.tope_encargo_usd).toBeCloseTo(plViva.limites.tope_encargo_usd + 2 * TOPE_DEL_TURNO_DEL_DOCUMENTO_USD, 6)
    // 10 pasadas en la viva: la primera + las vueltas posteriores a aprobar que vuelven antes de las finales (1 + 1 + 1 + 1 + 6)
    expect(on.limites.margen).toBe(plViva.limites.margen + 5 * 10)
    expect((on.limites as unknown as { reserva_por_pieza_usd: number }).reserva_por_pieza_usd).toBeCloseTo(35.8 + 0.6, 6)
    for (const k of [PASO_DIRECTOR_VISION, PASO_DIRECTOR_PLANOS]) expect(on.pasos.find((p) => p.clave === k)).toMatchObject({ tipo: 'agente', quien: 'creative-director-mesa', tope_usd: TOPE_DEL_TURNO_DEL_DOCUMENTO_USD, condicion: { tipo: 'si_artefacto', artefacto: 'documento_maestro', campo: 'abierto', igual: true } })
    // el validador general ya da 3 avisos con la viva (funciones del video que registra otro cargador); encender no suma ninguno
    expect(validarPlantilla(on)).toEqual(validarPlantilla(plViva))
    // lo demás no cambia
    expect(on.pasos.filter((p) => !/documento|director_vision|director_lista/.test(p.clave))).toEqual(plViva.pasos)
  })

  it('se niega dos veces y sin la parada o las imágenes finales', () => {
    expect(() => conDocumentoMaestroEncendido(conDocumentoMaestroEncendido(plViva))).toThrow(/ya tiene el documento maestro/)
    expect(() => conDocumentoMaestroEncendido(encendida)).toThrow(/ya tiene el documento maestro/)
    expect(() => conDocumentoMaestroEncendido({ ...plViva, pasos: plViva.pasos.filter((p) => p.clave !== 'imagenes_clave_final') })).toThrow(/no tiene/)
  })
})

describe('fila 29 · la migración 202701012130 y su gemela en código (ensayada en pglite: 36/36, raw/evidencia/2027-01-01-cc1-fila29-documento-maestro/)', () => {
  const RAIZ = path.resolve(__dirname, '..', '..', '..', '..', '..')
  const NOMBRE = '202701012130_oficina_video_mesa_enciende_documento_maestro'
  const sin = (s: string) => s.replace(/--.*$/gm, '')
  const ida = sin(fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8'))
  const rev = sin(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))

  it('los 5 pasos de la migración son IGUALES a los del código, en el mismo orden', () => {
    const literales = [...ida.matchAll(/\('(\{"clave":[^']*\})'::jsonb, (-?\d+)\)/g)].map((m) => ({ p: JSON.parse(m[1]), d: Number(m[2]) }))
    const { antesDeLasFinales, despuesDeLasFinales } = pasosDelDocumento()
    expect(literales.sort((a, b) => a.d - b.d).map((x) => x.p)).toEqual([...antesDeLasFinales, ...despuesDeLasFinales])
    expect(literales.filter((x) => x.d < 0)).toHaveLength(antesDeLasFinales.length)
  })

  it('las dos se niegan con cualquier encargo vivo (también el que espera al dueño), con la tabla bloqueada y la condición dentro del UPDATE', () => {
    for (const s of [ida, rev]) {
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE')
      expect(s).toMatch(/FOR UPDATE/)
      expect(s).toMatch(/AND NOT EXISTS \(SELECT 1 FROM public\.oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)\);\s*GET DIAGNOSTICS filas = ROW_COUNT;\s*IF filas <> 1 THEN\s*RAISE EXCEPTION/)
      expect(s).not.toMatch(/familia\s*=\s*'video_mesa'\s*AND\s*e\.estado|esperando_al_dueno|NOT IN \('esperando/)
    }
  })

  it('tope y reserva suben lo mismo que en el código; el margen, 5 por pasada', () => {
    expect(ida).toContain(`(t.limites->>'tope_encargo_usd')::numeric + ${(2 * TOPE_DEL_TURNO_DEL_DOCUMENTO_USD).toFixed(1)}`)
    expect(ida).toContain(`(t.limites->>'reserva_por_pieza_usd')::numeric + ${RESERVA_POR_PIEZA_DEL_DOCUMENTO_USD}`)
    expect(ida).toContain(`5 * (SELECT pasadas FROM pasadas_202701012130)`)
    expect(rev).toContain(`(t.limites->>'tope_encargo_usd')::numeric - ${(2 * TOPE_DEL_TURNO_DEL_DOCUMENTO_USD).toFixed(1)}`)
    expect(rev).toContain(`5 * (SELECT pasadas FROM pasadas_202701012130r)`)
  })
})
