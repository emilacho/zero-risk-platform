/**
 * 29-dic · M6 A (CC3) · CADA EFECTO EN SU CUADRO, MIRANDO EL VIDEO TERMINADO · diseño v4, 🟢 CC6 08:28Z.
 * Diseño: `zr-vault/raw/evidencia/2026-12-29-m6a-efectos-mirando/DISENO-M6A-EFECTOS-MIRANDO-CC3.md`. Sin red y a US$ 0.
 *  · lo ve: el pedido del agente lleva las tiras (una imagen por trozo), el nombre y el segundo de cada cuadro, y cada efecto con su papel y dónde se ve hoy;
 *  · lo lee: `leerColocacion` acepta lo exacto y deja en la hoja lo demás; `poner_efectos` usa lo aceptado;
 *  · cada camino: apagado · ensayo · sin tiras · sin respuesta · ilegible · fuera de su plano · encimado · quitar sin motivo · lotes · unión que falla · sin cambios;
 *  · por el MOTOR (su `siguientePaso` y `registrarPaso`, con los pasos de verdad y proveedores falsos): las vueltas de los lotes y el video final.
 */
import { describe, expect, it } from 'vitest'
import { datos } from '../ayudas'
import { avanzar, pedidoDe, recibirResultado } from '../orquestador'
import { crearMemoria } from './memoria'
import { armarPedidoV, ejecutarCodigoV, juntarLaColocacion, procesarValorV, sinColocacionV, tirasDeLaPasada } from '../orquestador-video'
import { estadoParaRearmar } from '../rearmar'
import { coberturaDelTope, costoDeVolver } from '../topes-por-duracion'
import { siguientePaso, registrarPaso } from '../motor'
import { validarPlantilla } from '../plantilla'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { VIDEO_MESA_ANTES_DE_S2_3 as VIDEO_MESA_PL } from './video-mesa-antes-de-s2-3'
import type { Puertos } from '../puertos'
import type { Estado, Plantilla } from '../tipos'
import { VERSION_DE_LA_LISTA_DE_CORTES } from '../video/cortes'
import {
  artefactoDeColocar, CONTRATO_DE_LA_COLOCACION, INDICACION_DE_LA_COLOCACION, conEfectosMirando, efectosAColocar, efectosMirandoEncendido, efectosQueSuenan, efectosVanDespues,
  imagenesDeLaVentana, leerColocacion, lotesDeLasTiras, mezclaDeLosColocados, pasoDeColocar, PASO_PONER_EFECTOS, PASO_TIRAS_DE_EFECTOS,
  tareaDeLaColocacion, type EfectoAColocar,
} from '../video/efectos-mirando'
import { mezclaDeLaPieza, mezclaDeLosEfectos } from '../video/mezcla'
import { argumentosDeLaTira, sacarTiras } from '../video/tiras'
import { ejecutarReal, rutaDeFfmpeg } from '@/lib/portero-alimenta/videos-del-cerebro'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cortarYComponer } from '../video/paso-grabado'
import type { LockDelKit } from '../../voz/kit'

const ALM = 'https://abcd.supabase.co/storage/v1/object/public/oficina'
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const LOCK: LockDelKit = {
  hit: { offset_ms: 40, level_db: -9, min_gap_ms: 300, tomas: ['hit_1.wav', 'hit_2.wav'] },
  pop: { offset_ms: 0, level_db: -3, min_gap_ms: 300, tomas: ['pop_1.wav'] },
}
const URLS = Object.fromEntries(['hit_1.wav', 'hit_2.wav', 'pop_1.wav'].map((x) => [x, `${ALM}/kit/${x}`]))
const urlDeToma = (a: string) => URLS[a]

/** la plantilla del grabado con la colocación ENCENDIDA (como la dejaría su migración de encendido, que es decisión de Emilio) */
const encendida = (sonido = true): Plantilla => {
  const c = conEfectosMirando(VIDEO_GRABADO_BORRADOR, 'video-editor')
  return { ...c, limites: { ...c.limites, video: { ...(c.limites.video ?? {}), sonido, efectos_mirando: true } } }
}

describe('el costo (🟡 CC6 v4.1 a): cada lote es un paso con SU tope; la cuenta del motor ya los suma', () => {
  // la mesa encendida con un tope de práctica de 0,05 por lote (el de verdad lo pone la migración de encendido, decisión de Emilio)
  const conTope = (t: number): Plantilla => { const c = conEfectosMirando(VIDEO_MESA_PL, 'creative-director-mesa'); return { ...c, pasos: c.pasos.map((p) => (p.clave.startsWith('colocar_efectos_') ? { ...p, tope_usd: t } : p)) } }
  it('🔴 lo requerido al abrir sube 3 × el tope (una pasada: los 3 lotes a su tope), no 1 ×', () => {
    expect(+(coberturaDelTope(conTope(0.05), 100).requerido - coberturaDelTope(conTope(0), 100).requerido).toFixed(6)).toBe(0.15)
  })
  it('🔴 la vuelta de la mirada a la mesa cuenta los 3 lotes (la guarda de las vueltas solo vuelve si caben: nunca cierra el encargo por un lote)', () => {
    const pl = conTope(0.05)
    const mirar = pl.pasos.find((p) => p.clave === 'mirar_video')!
    expect(+(costoDeVolver(pl, mirar) - costoDeVolver(conTope(0), mirar)).toFixed(6)).toBe(0.15)
  })
  it('🔴 el pedido de cada lote lleva SU tope (el freno del motor ya garantiza que no pasa de lo que le queda al encargo)', () => {
    const e = encGrabado().estado_del_motor
    const pl = conTope(0.05)
    const paso = pl.pasos.find((p) => p.clave === pasoDeColocar(1))!
    expect(pedidoDe({ id: 'enc-1', client_id: 'c', dry_run: false } as never, pl, paso, paso.quien, { task: 't', images: [], esquema: 'colocacion_efectos.v1' }, e).max_budget_usd).toBe(0.05)
    const freno = siguientePaso({ ...e, ultimo: pl.pasos.indexOf(paso) - 1, gasto_usd: pl.limites.tope_encargo_usd - 0.04, artefactos: { ...e.artefactos, [PASO_TIRAS_DE_EFECTOS]: { version: 1, version_consumida: 0, datos: { hay_tiras: true, lote_2: true } } } }, pl)
    expect(freno).toMatchObject({ accion: 'cierre_por_tope', razon: 'tope_de_gasto' })
  })
})

describe('el interruptor y la plantilla', () => {
  it('🔴 solo `efectos_mirando: true` exacto, con los efectos encendidos y el paso que los pone', () => {
    const pl = encendida()
    expect(efectosMirandoEncendido(pl)).toBe(true)
    expect(efectosVanDespues(pl, true)).toBe(true)
    expect(efectosVanDespues(pl, false)).toBe(false)
    const conTexto = { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video ?? {}), efectos_mirando: 'true' } } } as Plantilla
    expect(efectosVanDespues(conTexto, true)).toBe(false)
    // encendida pero SIN el paso que los pone: los efectos van en la primera unión, como hoy (nunca una pieza sin efectos por una llave a medias)
    const sinPaso = { ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), efectos_mirando: true } } } as Plantilla
    expect(efectosVanDespues(sinPaso, true)).toBe(false)
  })
  it('🔴 los 5 pasos van justo antes de `cuadros_video`, el margen baja en 5 (el tope de pasos queda igual) y la plantilla sigue válida (sin vueltas anidadas)', () => {
    const c = conEfectosMirando(VIDEO_GRABADO_BORRADOR, 'video-editor')
    const claves = c.pasos.map((p) => p.clave)
    const i = claves.indexOf('cuadros_video')
    expect(claves.slice(i - 5, i)).toEqual([PASO_TIRAS_DE_EFECTOS, 'colocar_efectos_1', 'colocar_efectos_2', 'colocar_efectos_3', PASO_PONER_EFECTOS])
    expect(c.limites.margen).toBe(VIDEO_GRABADO_BORRADOR.limites.margen - 5)
    expect(c.pasos.length + c.limites.margen).toBe(VIDEO_GRABADO_BORRADOR.pasos.length + VIDEO_GRABADO_BORRADOR.limites.margen)
    expect(conEfectosMirando(c, 'otro')).toBe(c)
    expect(validarPlantilla(c)).toEqual(validarPlantilla(VIDEO_GRABADO_BORRADOR))
    for (const k of [0, 1, 2]) {
      expect(c.pasos.find((p) => p.clave === pasoDeColocar(k))).toMatchObject({ tipo: 'agente', quien: 'video-editor', tope_usd: 0, salida_artefacto: artefactoDeColocar(k), salida: { esquema: 'colocacion_efectos.v1', reintento_formato: 1 },
        condicion: { tipo: 'si_artefacto', artefacto: PASO_TIRAS_DE_EFECTOS, campo: `lote_${k + 1}`, igual: true } })
    }
    expect(c.pasos.some((p) => p.vuelve_a && [PASO_TIRAS_DE_EFECTOS, PASO_PONER_EFECTOS, ...[0, 1, 2].map(pasoDeColocar)].includes(p.clave))).toBe(false)
    // y con la de la mesa (que trae la vuelta de `mirar_video` a la mesa): tampoco se anidan
    expect(validarPlantilla(conEfectosMirando(VIDEO_MESA_PL, 'creative-director-mesa'))).toEqual(validarPlantilla(VIDEO_MESA_PL))
    // la indicación de quien coloca se SUMA a las del editor (no las pisa) y no se duplica
    const ed = VIDEO_GRABADO_BORRADOR.indicaciones['video-editor']
    expect(c.indicaciones['video-editor']).toEqual([...ed, ...INDICACION_DE_LA_COLOCACION])
    expect(conEfectosMirando({ ...VIDEO_GRABADO_BORRADOR, indicaciones: { ...VIDEO_GRABADO_BORRADOR.indicaciones, 'video-editor': [...ed, ...INDICACION_DE_LA_COLOCACION] } }, 'video-editor').indicaciones['video-editor']).toHaveLength(ed.length + 2)
  })
})

// planos de 1,2 s y 2,2 s: hit en 0,5 s del 1 y pop en 1 s del 2
const PLANOS = [{ n: 1, sonido: [{ papel: 'hit' as const, en_s: 0.5, para: 'el cuchillo' }] }, { n: 2, sonido: [{ papel: 'pop' as const, en_s: 1 }] }]
const CLIPS = [{ n: 1, cortar_a_s: 1.2 }, { n: 2, cortar_a_s: 2.2 }]

describe('qué se coloca y las tiras', () => {
  it('🔴 dónde se VE hoy cada efecto (sin el adelanto) y la ventana del plano entero ± 0,25 s, sin salir del video', () => {
    const a = efectosAColocar(PLANOS, CLIPS, 3.4)
    expect(a.efectos).toEqual([
      { id: 'p1-0', plano: 1, i: 0, papel: 'hit', visto_s: 0.5, para: 'el cuchillo' },
      { id: 'p2-0', plano: 2, i: 0, papel: 'pop', visto_s: 2.2 },
    ])
    expect(a.ventanas).toEqual([{ plano: 1, desde: 0, hasta: 1.45 }, { plano: 2, desde: 0.95, hasta: 3.4 }])
  })
  it('🔴 un plano que no está en el video o un efecto después de su plano no se colocan (la mezcla tampoco los usaría)', () => {
    const a = efectosAColocar([{ n: 1, sonido: [{ papel: 'hit', en_s: 3 }] }, { n: 9, sonido: [{ papel: 'pop', en_s: 0 }] }], CLIPS, 3.4)
    expect(a.efectos).toEqual([])
    expect(a.ventanas).toEqual([])
  })
  it('🔴 la tira de un plano de 5 s: 3 imágenes (2 + 2 + 1 s), 8 cuadros por segundo, con su nombre y su segundo', () => {
    const im = imagenesDeLaVentana({ plano: 3, desde: 10, hasta: 15 })
    expect(im.map((x) => [x.k, x.de, x.desde, x.hasta, x.cuadros.length])).toEqual([[1, 3, 10, 12, 16], [2, 3, 12, 14, 16], [3, 3, 14, 15, 8]])
    expect(im[0].cuadros[0]).toEqual({ id: 'P3-I1-C1', segundo: 10 })
    expect(im[0].cuadros[7]).toEqual({ id: 'P3-I1-C8', segundo: 10.875 })
    expect(im[2].cuadros[7]).toEqual({ id: 'P3-I3-C8', segundo: 14.875 })
  })
  it('🔴 (🟡 CC6 2) lotes de hasta 20 imágenes con planos ENTEROS; el que no cabe solo (más de 40 s) o el que sobra del último lote, con aviso', () => {
    const v = (plano: number, s: number) => ({ plano, desde: 0, hasta: s })
    const l = lotesDeLasTiras([v(1, 18), v(2, 6), v(3, 41), v(4, 30)])
    expect(l.lotes.map((x) => [x.planos, x.imagenes.length])).toEqual([[[1, 2], 12], [[4], 15]])
    expect(l.fuera).toEqual([3])
    expect(l.avisos.join(' ')).toContain('plano 3: dura más de 40 s')
    const muchos = lotesDeLasTiras([v(1, 39), v(2, 39), v(3, 39), v(4, 39)])
    expect(muchos.lotes).toHaveLength(3)
    expect(muchos.fuera).toEqual([4])
    expect(muchos.avisos.join(' ')).toContain('plano 4: no cabe en los 3 pedidos')
  })
  it('la tira de ffmpeg: desde su segundo, lo que dura, 8 por segundo, grilla de 4 columnas', () => {
    expect(argumentosDeLaTira('v.mp4', { plano: 1, k: 1, desde: 0.95, hasta: 2.95, cuadros: 16 }, 't.jpg')).toEqual(['-v', 'error', '-ss', '0.95', '-t', '2', '-i', 'v.mp4', '-vf', 'fps=8,scale=240:-2,tile=4x4:padding=4:color=black', '-frames:v', '1', '-q:v', '3', '-y', 't.jpg'])
    expect(argumentosDeLaTira('v.mp4', { plano: 1, k: 3, desde: 14, hasta: 15, cuadros: 8 }, 't.jpg')).toContain('fps=8,scale=240:-2,tile=4x2:padding=4:color=black')
  })
})

const FF = process.env.FFMPEG_PATH || rutaDeFfmpeg()
describe('las tiras con ffmpeg REAL', () => {
  it.skipIf(!FF)('🔴 un video de 3,4 s: la imagen de 2 s (4 × 4) y la de 1,45 s (12 cuadros, grilla 4 × 3) salen como JPEG del tamaño de su grilla; la duración se mide', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tiras-prueba-'))
    try {
      const v = join(dir, 'v.mp4')
      execFileSync(FF as string, ['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=360x640:rate=30:duration=3.4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', v])
      const ims = [{ plano: 1, k: 1, desde: 0, hasta: 2, cuadros: 16 }, { plano: 2, k: 2, desde: 1.95, hasta: 3.4, cuadros: 12 }]
      const r = await sacarTiras({ bytes: readFileSync(v), imagenes: ims, ffmpeg: FF as string, ejecutar: ejecutarReal })
      expect(r.causa).toBeUndefined()
      expect(r.tiras.map((t) => [t.plano, t.k])).toEqual([[1, 1], [2, 2]])
      expect(Math.abs((r.duracion_s ?? 0) - 3.4)).toBeLessThan(0.1)
      // el alto de cada grilla: 4 filas de 240 × 427 (+ el borde) para 16 cuadros, 3 filas para 12
      const alto = (b: Buffer) => { for (let i = 2; i < b.length - 9; i++) if (b[i] === 0xff && (b[i + 1] === 0xc0 || b[i + 1] === 0xc2)) return b.readUInt16BE(i + 5); return 0 }
      const [a1, a2] = r.tiras.map((t) => alto(t.bytes))
      expect(a1).toBeGreaterThan(4 * 420)
      expect(a2).toBeGreaterThan(3 * 420)
      expect(a2).toBeLessThan(4 * 420)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }, 60_000)
})

const A = efectosAColocar(PLANOS, CLIPS, 3.4)
const LOTE = lotesDeLasTiras(A.ventanas).lotes[0]

describe('el pedido y la respuesta (juzga el agente)', () => {
  it('🔴 lo ve: cada imagen con su plano y sus cuadros (nombre = segundo), cada efecto con su papel, su «para» y dónde se ve hoy; sin recortes', () => {
    const t = tareaDeLaColocacion({ lote: LOTE, n_lote: 1, de_lotes: 1, efectos: A.efectos, red: 'instagram', formato: 'reel', contrato: CONTRATO_DE_LA_COLOCACION, segundos: 3.4 })
    expect(t).toContain('- Imagen 1: plano 1 (1 de 1), de 0 s a 1.45 s del video.')
    expect(t).toContain('P1-I1-C7 = 0.75 s')
    expect(t).toContain('P2-I2-C4 = 3.325 s')
    expect(t).toContain('- p1-0 · plano 1 · papel «hit»')
    expect(t).toContain('para qué lo pidió la mesa: «el cuchillo» · hoy se ve en 0.5 s')
    expect(t).toContain('el adelanto propio de cada sonido lo suma la sala')
    // todas las imágenes del lote, con todos sus cuadros
    for (const im of LOTE.imagenes) for (const c of im.cuadros) expect(t).toContain(`${c.id} = `)
  })
  it('🔴 el ejemplo del diseño (§1): la hoja dice 0,5 s, el golpe se ve en 0,75 s → se mueve al segundo del CUADRO elegido', () => {
    const l = leerColocacion({ efectos: [{ id: 'p1-0', accion: 'mover', cuadro: 'P1-I1-C7', golpe_s: 0.75, motivo: 'el cuchillo toca la tabla' }, { id: 'p2-0', accion: 'dejar' }] }, LOTE, A.efectos, 3.4)
    expect(l.decisiones).toEqual([{ id: 'p1-0', accion: 'mover', golpe_s: 0.75, cuadro: 'P1-I1-C7', motivo: 'el cuchillo toca la tabla' }, { id: 'p2-0', accion: 'dejar', motivo: '' }])
    expect(l.rechazados).toEqual([])
  })
  it('🔴 lo exacto: cuadro de OTRO plano, segundo que no es el del cuadro, quitar sin motivo, acción inválida → quedan en la hoja; id ajeno se ignora; repetido, el primero', () => {
    const l = leerColocacion({ efectos: [
      { id: 'p1-0', accion: 'mover', cuadro: 'P2-I1-C1', motivo: 'x' },
      { id: 'p1-0', accion: 'quitar', motivo: 'repetido: no cuenta' },
      { id: 'p2-0', accion: 'quitar' },
      { id: 'p9-0', accion: 'quitar', motivo: 'no existe' },
    ] }, LOTE, A.efectos, 3.4)
    expect(l.decisiones).toEqual([])
    expect(l.rechazados).toEqual([{ id: 'p1-0', motivo: 'el cuadro «P2-I1-C1» no está en la tira del plano 1' }, { id: 'p2-0', motivo: '«quitar» sin motivo: no se quita' }])
    const m = leerColocacion({ efectos: [{ id: 'p1-0', accion: 'mover', cuadro: 'P1-I1-C7', golpe_s: 1.2 }, { id: 'p2-0', accion: 'subir' }] }, LOTE, A.efectos, 3.4)
    expect(m.rechazados).toEqual([{ id: 'p1-0', motivo: 'el segundo 1.2 no es el del cuadro P1-I1-C7 (0.75 s)' }, { id: 'p2-0', motivo: 'la acción no es mover, dejar ni quitar' }])
    expect(leerColocacion(null, LOTE, A.efectos, 3.4)).toEqual({ decisiones: [], rechazados: [] })
  })
  it('🔴 un cuadro de la tira que cae después del final del video (menos 0,05 s) no se usa', () => {
    const l = leerColocacion({ efectos: [{ id: 'p2-0', accion: 'mover', cuadro: 'P2-I2-C4' }] }, LOTE, A.efectos, 3.35)
    expect(l.rechazados[0].motivo).toContain('cae fuera del video')
  })
})

describe('dónde suena cada efecto (el adelanto UNA vez)', () => {
  const mover = (golpe_s: number) => [{ id: 'p1-0', accion: 'mover' as const, golpe_s, motivo: 'm' }]
  it('🔴 (🟡 CC6 3) con adelanto 40 ms suena en golpe + 0,04; con adelanto 0, en el golpe', () => {
    const q = efectosQueSuenan(A.efectos, mover(0.75), LOCK, 3.4)
    expect(q.colocados.find((c) => c.id === 'p1-0')).toMatchObject({ visto_s: 0.75, suena_s: 0.79, movido_de: 0.5 })
    expect(q.colocados.find((c) => c.id === 'p2-0')).toMatchObject({ visto_s: 2.2, suena_s: 2.2 })
    const sin = efectosQueSuenan(A.efectos, mover(0.75), { ...LOCK, hit: { ...LOCK.hit, offset_ms: 0 } }, 3.4)
    expect(sin.colocados.find((c) => c.id === 'p1-0')!.suena_s).toBe(0.75)
  })
  it('🔴 un efecto movido que se encima con otro vuelve al segundo de la hoja, con aviso', () => {
    const q = efectosQueSuenan(A.efectos, [{ id: 'p1-0', accion: 'mover', golpe_s: 2.1, motivo: 'm' }], LOCK, 3.4)
    expect(q.colocados.find((c) => c.id === 'p1-0')).toMatchObject({ visto_s: 0.5, suena_s: 0.54 })
    expect(q.colocados.find((c) => c.id === 'p1-0')!.movido_de).toBeUndefined()
    expect(q.avisos.join(' ')).toContain('p1-0: en 2.1 s se encima con otro efecto; queda en el segundo de la hoja (0.5 s)')
  })
  it('🔴 «quitar» con motivo lo saca; un papel que el kit no trae no entra (aviso)', () => {
    const q = efectosQueSuenan(A.efectos, [{ id: 'p2-0', accion: 'quitar', motivo: 'no hay nada que aparezca' }], LOCK, 3.4)
    expect(q.colocados.map((c) => c.id)).toEqual(['p1-0'])
    expect(q.quitados).toEqual([{ id: 'p2-0', motivo: 'no hay nada que aparezca' }])
    const sinPop = efectosQueSuenan(A.efectos, [], { hit: LOCK.hit }, 3.4)
    expect(sinPop.avisos.join(' ')).toContain('el kit del cliente no trae «pop»')
  })
  it('🔴 SIN cambios, lo que va al unidor es EXACTAMENTE lo de la mezcla de hoy (tomas, volúmenes y segundos)', () => {
    const planos = [{ n: 1, sonido: [{ papel: 'hit' as const, en_s: 0.5 }, { papel: 'hit' as const, en_s: 1.0 }] }, { n: 2, sonido: [{ papel: 'pop' as const, en_s: 1 }, { papel: 'hit' as const, en_s: 1.1 }] }]
    const a = efectosAColocar(planos, CLIPS, 3.4)
    const q = efectosQueSuenan(a.efectos, [], LOCK, 3.4)
    const nuestro = mezclaDeLosColocados(q.colocados, LOCK, urlDeToma)
    const hoy = mezclaDeLosEfectos(planos, CLIPS, LOCK, urlDeToma)
    expect(nuestro.efectos).toEqual(hoy.mezcla.efectos)
    expect(nuestro.avisos).toEqual(hoy.avisos)
  })
})

describe('la primera unión va sin efectos cuando van al final', () => {
  it('🔴 `mezclaDeLaPieza` con `efectos_despues` no pide el kit ni arma mezcla', async () => {
    let kits = 0
    const kit = async () => { kits++; return { ok: true as const, lock: LOCK, urls: URLS } }
    const r = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, efectos_despues: true, planos: PLANOS, clips: CLIPS, kit })
    expect(r).toEqual({ avisos: [] })
    expect(kits).toBe(0)
    const hoy = await mezclaDeLaPieza({ encendido: true, musicaPropia: false, planos: PLANOS, clips: CLIPS, kit })
    expect(hoy.mezcla?.efectos).toHaveLength(2)
  })
  it('🔴 en el grabado: con la colocación encendida, `cortar_y_componer` une SIN mezcla; apagada, con ella', async () => {
    const unidos: Array<{ mezcla?: unknown }> = []
    const P = { ahora: () => new Date('2026-12-29T12:00:00Z'), video: { kitSonoro: async () => ({ ok: true, lock: LOCK, urls: URLS, carpeta: 'k', nuevo: false }), unir: async (p: { mezcla?: unknown }) => { unidos.push(p); return { ok: true as const, bytes: MP4 } } }, guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${ALM}/${a[0].nombre}` } }) } as never
    await cortarYComponer(P, encGrabado() as never, encendida())
    expect(unidos[0].mezcla).toBeUndefined()
    await cortarYComponer(P, encGrabado() as never, { ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), sonido: true } } })
    expect((unidos[1].mezcla as { efectos: unknown[] }).efectos).toHaveLength(2)
  })
})

// ───────────────────────── por el MOTOR: los 4 pasos de verdad, con `siguientePaso` y `registrarPaso`
const MATERIAL = { clips: [{ video_id: 'toma-2', nombre: 'IMG_2.MOV', url: `${ALM}/grabado/toma-2.mov`, duracion_s: 600, tiene_audio: true }], faltantes: [] }
const LISTA = (lineas: Array<{ dura: number; sonido?: string }>) => {
  let t = 10
  return {
    version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: +lineas.reduce((s, l) => s + l.dura, 0).toFixed(3), verificada: true,
    linea: lineas.map((l, i) => { const desde = t; t = +(t + l.dura).toFixed(3); return { orden: i + 1, video_id: 'toma-2', desde, hasta: t, para_que: `corte ${i + 1}`, dice: 'algo', ...(l.sonido ? { sonido: l.sonido } : {}) } }),
    encima: [], gancho: null, cierre: null,
  }
}
const DOS = [{ dura: 1.2, sonido: 'hit en 0.5 s' }, { dura: 2.2, sonido: 'pop en 1 s' }]
function encGrabado(lineas: Array<{ dura: number; sonido?: string }> = DOS, mas: Record<string, unknown> = {}, dry_run = false) {
  const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
  return {
    id: 'enc-1', client_id: 'cli-1', dry_run,
    estado_del_motor: {
      ultimo: -1, pasos_ejecutados: 20, gasto_usd: 0, fichas: [], vueltas: {},
      artefactos: {
        encargo: art({ brief: { texto: 'reel', red: 'instagram', formato: 'reel' }, F: {} }),
        lista_de_cortes: art(LISTA(lineas)), material_grabado: art(MATERIAL),
        video: art({ ok: true, video_url: `${ALM}/grabado/video-final.mp4`, compuesto: { compuesto: true }, aviso: null }),
        ...Object.fromEntries(Object.entries(mas).map(([k, v]) => [k, art(v)])),
      },
    } as unknown as Estado,
  }
}

interface Falsos { unidos: Array<Record<string, unknown>>; tiras: Array<Array<{ plano: number; k: number }>>; pedidos: Array<{ task: string; images: string[] }>; guardados: string[]; llamadas: Array<Record<string, unknown>> }
function puertos(o: { falla_unir?: boolean; sin_tiras?: boolean; sin_kit?: boolean; duracion?: number; /** la imagen que ffmpeg no saca */ falta?: { plano: number; k: number }; /** el nombre que el almacén no devuelve */ pierde?: string } = {}): { P: Puertos; f: Falsos } {
  const f: Falsos = { unidos: [], tiras: [], pedidos: [], guardados: [], llamadas: [] }
  const P = {
    ahora: () => new Date('2026-12-29T12:00:00Z'),
    descargar: async () => MP4,
    ...(o.sin_tiras ? {} : { sacarTiras: async (_b: Buffer, ims: Array<{ plano: number; k: number }>) => { f.tiras.push(ims.map((x) => ({ plano: x.plano, k: x.k }))); return { duracion_s: o.duracion ?? 3.4, tiras: ims.filter((x) => !(o.falta && x.plano === o.falta.plano && x.k === o.falta.k)).map((x) => ({ plano: x.plano, k: x.k, bytes: Buffer.from('jpg') })) } } }),
    guardarArchivos: async (c: string, a: Array<{ nombre: string }>) => { f.guardados.push(c); return { ok: true as const, urls: Object.fromEntries(a.filter((x) => x.nombre !== o.pierde).map((x) => [x.nombre, `${ALM}/${c}/${x.nombre}`])) } },
    video: {
      ...(o.sin_kit ? {} : { kitSonoro: async () => ({ ok: true, lock: LOCK, urls: URLS, carpeta: 'k', nuevo: false }) }),
      unir: async (p: Record<string, unknown>) => { f.unidos.push(p); return o.falla_unir ? { ok: false as const, error: 'ffmpeg 1' } : { ok: true as const, bytes: MP4 } },
    },
  } as unknown as Puertos
  return { P, f }
}

/** corre la plantilla desde los 4 pasos hasta `cuadros_video` con el MOTOR de verdad; el agente responde con `agente(n_lote, pedido)` (o null = sin respuesta) */
async function correr(o: { pl?: Plantilla; enc?: ReturnType<typeof encGrabado>; P: Puertos; f: Falsos; agente: (lote: number, p: { task: string; images: string[] }) => unknown | null }) {
  const pl = o.pl ?? encendida()
  const enc = o.enc ?? encGrabado()
  let e: Estado = { ...enc.estado_del_motor, ultimo: pl.pasos.findIndex((p) => p.clave === PASO_TIRAS_DE_EFECTOS) - 1 }
  let lote = 0
  const corridos: string[] = []
  for (let guarda = 0; guarda < 20; guarda++) {
    const sig = siguientePaso(e, pl)
    if (sig.accion !== 'ejecutar' || sig.paso.clave === 'cuadros_video') break
    const paso = sig.paso
    corridos.push(paso.clave)
    let res
    if (paso.tipo === 'agente') {
      const p = armarPedidoV(paso, e)!
      o.f.pedidos.push({ task: p.task, images: p.images })
      o.f.llamadas.push(pedidoDe({ ...enc, estado_del_motor: e } as never, pl, paso, paso.quien, p, e))
      const v = o.agente(lote++, p)
      res = v === null ? sinColocacionV(e, paso.clave, 'el agente no respondió (error_max_budget_usd)') : procesarValorV(paso, v as Record<string, unknown>, e, pl)!.res
    } else res = (await ejecutarCodigoV(o.P, { ...enc, estado_del_motor: e } as never, pl, paso)).res
    e = registrarPaso(e, pl, sig.indice, { ...res, ...(sig.vuelta ? { vuelta: sig.vuelta } : {}) })
  }
  return { e, corridos, video: datos(e, 'video') as Record<string, unknown>, fichas: e.fichas.filter((x) => x.donde === 'efectos' && x.estado === 'abierta') }
}
const MUEVE = { efectos: [{ id: 'p1-0', accion: 'mover', cuadro: 'P1-I1-C7', golpe_s: 0.75, motivo: 'el cuchillo toca la tabla' }, { id: 'p2-0', accion: 'dejar', motivo: 'ya cae bien' }] }

describe('por el motor · `video_grabado`', () => {
  it('🔴 punta a punta: tiras → el agente mueve → los efectos se ponen UNA vez sobre el video final (solo sonido), en golpe + adelanto', async () => {
    const { P, f } = puertos()
    const r = await correr({ P, f, agente: () => MUEVE })
    expect(r.corridos).toEqual([PASO_TIRAS_DE_EFECTOS, pasoDeColocar(0), PASO_PONER_EFECTOS])
    expect(f.pedidos[0].images).toEqual(f.tiras[0].map((x) => `${ALM}/oficina/cli-1/enc-1/tiras-20/tira-p${x.plano}-i${x.k}.jpg`))
    // lo ve: la llamada de verdad al agente lleva las tiras como imágenes, su indicación, el esquema y el tope del paso (0: apagado)
    expect(f.llamadas[0]).toMatchObject({ agent_name: 'video-editor', esquema: 'colocacion_efectos.v1', max_budget_usd: 0, images: f.pedidos[0].images.map((url) => ({ url })) })
    expect(String((f.llamadas[0].extra as { indicacion_oficina: string }).indicacion_oficina)).toContain(INDICACION_DE_LA_COLOCACION[0].regla)
    expect(f.unidos).toHaveLength(1)
    // (🟡 CC6 4) el unidor recibe UN clip: el video FINAL (no los cortes), entero, en modo solo sonido, sin desde/encima/cola
    expect(f.unidos[0]).toEqual({ clips: [{ url: `${ALM}/grabado/video-final.mp4`, segundos: 3.4 }], relacion: '9:16', resolucion: '720p', solo_sonido: true,
      mezcla: { voz: [], musica: null, efectos: [{ url: `${ALM}/kit/hit_1.wav`, en_s: 0.79, volumen_db: -15 }, { url: `${ALM}/kit/pop_1.wav`, en_s: 2.2, volumen_db: -9 }] } })
    expect(String(r.video.video_url)).toMatch(/con-efectos-\d+\.mp4$/)
    expect(r.video.compuesto).toEqual({ compuesto: true })
    const ec = r.video.efectos_colocados as { de_video: string; en_video: string; legible: string }
    expect(ec.de_video).toBe(`${ALM}/grabado/video-final.mp4`)
    expect(ec.en_video).toBe(r.video.video_url)
    expect(ec.legible).toContain('p1-0 («hit»): de 0.5 s a 0.75 s (suena en 0.79 s)')
    // CC6 al certificar: en el grabado sin M5, la ficha dice el dato de la llave
    expect(r.fichas).toHaveLength(1)
    expect(r.fichas[0]).toMatchObject({ gravedad: 'sugerencia' })
    expect(r.fichas[0].que).toContain('también bajan bajo la música del video')
  })
  // 30-dic · S4-14 (9) · 🟡 CC5 c12 · los efectos sobre el terminado de una vista previa de 540p se ponen a 540p (si no, el unidor la reescala a la de la pieza)
  it('🔴 S4-14 (9) · la vista previa de 540p: los efectos se ponen sobre el terminado a 540p; sin la marca, a la de la pieza', async () => {
    for (const [mas, esperada] of [[{ rearmado: { desde_encargo: 'e0', cambio: true, resolucion_de_la_vista_previa: '540p' } }, '540p'], [{}, '720p'], [{ rearmado: { desde_encargo: 'e0', cambio: true, resolucion_de_la_vista_previa: '1080p' } }, '720p']] as const) {
      const { P, f } = puertos()
      await correr({ P, f, enc: encGrabado(DOS, mas), agente: () => MUEVE })
      expect(f.unidos).toHaveLength(1)
      expect(f.unidos[0]).toMatchObject({ solo_sonido: true, resolucion: esperada })
    }
  })
  it('🔴 (🟡 CC6 2) lotes por el motor: 12 cortes de 4 s → 2 pedidos (un paso por lote), ningún plano partido, el agente ve los 12', async () => {
    const lineas = Array.from({ length: 12 }, () => ({ dura: 4, sonido: 'hit en 2 s' }))
    const { P, f } = puertos({ duracion: 48 })
    const r = await correr({ P, f, enc: encGrabado(lineas), agente: () => ({ efectos: [] }) })
    expect(r.corridos).toEqual([PASO_TIRAS_DE_EFECTOS, pasoDeColocar(0), pasoDeColocar(1), PASO_PONER_EFECTOS])
    expect(f.pedidos.map((p) => p.images.length)).toEqual([18, 18])
    const planosDe = (p: { task: string }) => [...p.task.matchAll(/^- (p\d+)-0 /gm)].map((m) => m[1])
    expect(planosDe(f.pedidos[0])).toEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6'])
    expect(planosDe(f.pedidos[1])).toEqual(['p7', 'p8', 'p9', 'p10', 'p11', 'p12'])
    expect((f.unidos[0].mezcla as { efectos: unknown[] }).efectos).toHaveLength(12)
  })
  it('🔴 un lote SIN respuesta: el encargo sigue; los suyos en la hoja, los del otro lote movidos', async () => {
    const lineas = Array.from({ length: 12 }, () => ({ dura: 4, sonido: 'hit en 2 s' }))
    const { P, f } = puertos({ duracion: 48 })
    const r = await correr({ P, f, enc: encGrabado(lineas), agente: (lote) => (lote === 0 ? null : { efectos: [{ id: 'p7-0', accion: 'mover', cuadro: 'P7-I1-C1', motivo: 'm' }] }) })
    const ec = r.video.efectos_colocados as { legible: string; colocados: Array<{ id: string; movido_de?: number }> }
    expect(ec.legible).toContain('pedido 1: no se pudo usar (el agente no respondió (error_max_budget_usd))')
    expect(ec.colocados.filter((c) => c.movido_de !== undefined).map((c) => c.id)).toEqual(['p7-0'])
    expect((f.unidos[0].mezcla as { efectos: unknown[] }).efectos).toHaveLength(12)
  })
  it('🔴 (🟡 CC6 v4.1 c) el lote 2 falla DESPUÉS de que el 1 movió: lo del 1 se queda, lo del 2 en la hoja', async () => {
    const lineas = Array.from({ length: 12 }, () => ({ dura: 4, sonido: 'hit en 2 s' }))
    const { P, f } = puertos({ duracion: 48 })
    const r = await correr({ P, f, enc: encGrabado(lineas), agente: (lote) => (lote === 0 ? { efectos: [{ id: 'p1-0', accion: 'mover', cuadro: 'P1-I1-C1', motivo: 'm' }] } : null) })
    const ec = r.video.efectos_colocados as { legible: string; colocados: Array<{ id: string; movido_de?: number }> }
    expect(ec.colocados.filter((c) => c.movido_de !== undefined).map((c) => c.id)).toEqual(['p1-0'])
    expect(ec.legible).toContain('pedido 2: no se pudo usar')
    expect(ec.legible).not.toContain('pedido 1: no se pudo usar')
  })
  it('🔴 (🟡 CC6 09:07Z m8) un plano que pierde UNA de sus imágenes no entra al lote: sus efectos en la hoja, con su aviso; los demás sí', async () => {
    const lineas = Array.from({ length: 3 }, () => ({ dura: 4, sonido: 'hit en 2 s' }))
    const { P, f } = puertos({ duracion: 12, falta: { plano: 1, k: 2 } })
    const r = await correr({ P, f, enc: encGrabado(lineas), agente: () => ({ efectos: [{ id: 'p1-0', accion: 'mover', cuadro: 'P1-I1-C1', motivo: 'm' }, { id: 'p2-0', accion: 'mover', cuadro: 'P2-I1-C1', motivo: 'm' }] }) })
    expect(f.tiras[0].filter((x) => x.plano === 1).length).toBeGreaterThan(1)
    expect(f.pedidos[0].images.some((u) => /tira-p1-/.test(u))).toBe(false)
    expect(f.pedidos[0].task).not.toContain('- p1-0 ')
    const ec = r.video.efectos_colocados as { legible: string; colocados: Array<{ id: string; movido_de?: number }> }
    expect(ec.legible).toContain('plano 1: no salió su tira completa; sus efectos quedan en el segundo de la hoja')
    expect(ec.colocados.filter((c) => c.movido_de !== undefined).map((c) => c.id)).toEqual(['p2-0'])
    expect(ec.colocados.map((c) => c.id)).toContain('p1-0')
  })
  it('🔴 (🟡 CC7 09:09Z b14) el ALMACÉN devuelve solo una de las dos imágenes del plano 1: el plano queda fuera con su aviso; ninguna imagen sin dirección', async () => {
    // plano 1 de 2 s: su tira (0 a 2,25 s) son DOS imágenes
    const lineas = Array.from({ length: 3 }, () => ({ dura: 2, sonido: 'hit en 1 s' }))
    const { P, f } = puertos({ duracion: 6, pierde: 'tira-p1-i2.jpg' })
    const r = await correr({ P, f, enc: encGrabado(lineas), agente: () => ({ efectos: [] }) })
    expect(f.tiras[0].filter((x) => x.plano === 1)).toHaveLength(2)
    expect(f.pedidos[0].images.every((u) => typeof u === 'string' && u.startsWith('https://'))).toBe(true)
    expect(f.pedidos[0].images.some((u) => /tira-p1-/.test(u))).toBe(false)
    expect(f.pedidos[0].images.some((u) => /tira-p2-/.test(u))).toBe(true)
    expect((r.video.efectos_colocados as { legible: string }).legible).toContain('plano 1: no salió su tira completa')
  })
  it('🔴 sin el sacador de tiras: no corre el agente y los efectos se ponen IGUAL, en el segundo de la hoja', async () => {
    const { P, f } = puertos({ sin_tiras: true })
    const r = await correr({ P, f, agente: () => MUEVE })
    expect(r.corridos).toEqual([PASO_TIRAS_DE_EFECTOS, PASO_PONER_EFECTOS])
    expect(f.pedidos).toEqual([])
    expect((f.unidos[0].mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)).toEqual([0.54, 2.2])
  })
  it('🔴 el unidor falla: queda el video de antes y la ficha lo dice (como hoy cuando falla la mezcla)', async () => {
    const { P, f } = puertos({ falla_unir: true })
    const r = await correr({ P, f, agente: () => MUEVE })
    expect(r.video.video_url).toBe(`${ALM}/grabado/video-final.mp4`)
    expect(r.fichas[0].que).toContain('el video sale sin los efectos: no se pudieron poner sobre el video terminado (ffmpeg 1)')
  })
  it('🔴 sin kit: el video queda sin efectos con su ficha; la hoja sin efectos: nada que poner, ni ficha ni unidor', async () => {
    const a = puertos({ sin_kit: true })
    const r = await correr({ P: a.P, f: a.f, agente: () => MUEVE })
    expect(r.fichas.map((x) => x.que).join(' ')).toContain('la biblioteca de efectos sonoros no está conectada')
    const b = puertos()
    const s = await correr({ P: b.P, f: b.f, enc: encGrabado([{ dura: 1.2 }, { dura: 2.2 }]), agente: () => MUEVE })
    expect(s.corridos).toEqual([PASO_TIRAS_DE_EFECTOS, PASO_PONER_EFECTOS])
    expect(b.f.unidos).toEqual([])
    expect(s.fichas).toEqual([])
  })
  it('🔴 apagada: ningún paso hace nada (ni tiras, ni unidor, ni ficha); en ensayo, tampoco', async () => {
    const off = conEfectosMirando(VIDEO_GRABADO_BORRADOR, 'video-editor')
    const a = puertos()
    const r = await correr({ P: a.P, f: a.f, pl: { ...off, limites: { ...off.limites, video: { ...(off.limites.video ?? {}), sonido: true } } }, agente: () => MUEVE })
    expect(a.f.tiras).toEqual([])
    expect(a.f.unidos).toEqual([])
    expect(r.fichas).toEqual([])
    const b = puertos()
    const s = await correr({ P: b.P, f: b.f, enc: encGrabado(DOS, {}, true), agente: () => MUEVE })
    expect(b.f.tiras).toEqual([])
    expect(b.f.unidos).toEqual([])
    expect(datos(s.e, PASO_TIRAS_DE_EFECTOS)).toEqual({ hay_tiras: false, simulado: true })
  })
  it('🔴 (🟡 CC6 5) dos pasadas: la colocación de la primera NO se usa en la segunda (otras tiras, otro video)', async () => {
    const { P, f } = puertos()
    const r1 = await correr({ P, f, agente: () => MUEVE })
    // la mesa devolvió la pieza: otro video final, el estado de la primera pasada sigue ahí; esta vez el agente no responde
    const otra = { ...encGrabado(), estado_del_motor: { ...r1.e, artefactos: { ...r1.e.artefactos, video: { version: 9, version_consumida: 0, datos: { ok: true, video_url: `${ALM}/grabado/video-final-2.mp4` } } } } }
    const r2 = await correr({ P, f, enc: otra as never, agente: () => null })
    const ec = r2.video.efectos_colocados as { colocados: Array<{ movido_de?: number }>; de_video: string }
    expect(ec.de_video).toBe(`${ALM}/grabado/video-final-2.mp4`)
    expect(ec.colocados.every((c) => c.movido_de === undefined)).toBe(true)
    expect((f.unidos[1].mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)).toEqual([0.54, 2.2])
  })
  it('🔴 (🟡 CC6 5) la junta solo usa la respuesta de ESTA pasada y de ESTE video: otra pasada u otro video = sin respuesta (sus efectos en la hoja)', async () => {
    const { P, f } = puertos()
    const r = await correr({ P, f, agente: () => MUEVE })
    const t = tirasDeLaPasada(r.e)!
    expect(juntarLaColocacion(r.e, t).decisiones.map((d) => d.id)).toEqual(['p1-0', 'p2-0'])
    const con = (cambio: Record<string, unknown>) => {
      const a = r.e.artefactos[artefactoDeColocar(0)]
      return { ...r.e, artefactos: { ...r.e.artefactos, [artefactoDeColocar(0)]: { ...a, datos: { ...a.datos, ...cambio } } } }
    }
    for (const cambio of [{ de_tiras: t.pasada - 3 }, { del_video: `${ALM}/grabado/otro.mp4` }, { lote: 1 }]) {
      const j = juntarLaColocacion(con(cambio), t)
      expect(j.decisiones).toEqual([])
      expect(j.fallidos).toEqual([{ lote: 1, motivo: 'el agente no respondió este pedido' }])
    }
  })
  it('🔴 el rearmado (salta al agente) NO hereda las tiras ni las colocaciones del encargo anterior', async () => {
    const { P, f } = puertos()
    const r = await correr({ P, f, agente: () => MUEVE })
    // se rearma la mesa (el grabado no tiene paso `video`): sus pasos de colocación van después de él
    const pl = conEfectosMirando(VIDEO_MESA_PL, 'creative-director-mesa')
    expect(pl.pasos.findIndex((p) => p.clave === 'video')).toBeLessThan(pl.pasos.findIndex((p) => p.clave === PASO_TIRAS_DE_EFECTOS))
    const anterior = { ...r.e, artefactos: { ...r.e.artefactos, pedido_video: { version: 1, version_consumida: 1, datos: { pedido: { relacion: '9:16' } } } } }
    const re = estadoParaRearmar(pl, anterior, { clips: [], relacion: '9:16', resolucion: '720p' } as never, 'enc-1')
    expect(re.ok).toBe(true)
    if (re.ok) expect(re.estado.artefactos.lista_de_cortes).toBeDefined() // lo de antes del video sí se hereda
    if (re.ok) for (const k of [PASO_TIRAS_DE_EFECTOS, artefactoDeColocar(0), artefactoDeColocar(1), artefactoDeColocar(2)]) expect(re.estado.artefactos[k]).toBeUndefined()
  })
  it('🔴 la respuesta ilegible tras el reintento: el lote queda en la hoja (la sala no tumba el encargo)', () => {
    const e = encGrabado().estado_del_motor
    expect(sinColocacionV(e, pasoDeColocar(1), 'la respuesta no se pudo leer: x').artefacto).toMatchObject({ respuesta: null, sin_respuesta: 'la respuesta no se pudo leer: x', lote: 1 })
  })
})

// el efecto que la mesa imagina en `video_mesa` sale del guion y de lo enviado (la misma entrada que la mezcla de `sondearPlanos`)
describe('`video_mesa` · la misma entrada que la mezcla de hoy', () => {
  it('🔴 los clips salen del envío (por número de plano) y los planos del guion', async () => {
    const { P, f } = puertos({ duracion: 3.4 })
    const pl = conEfectosMirando(VIDEO_GRABADO_BORRADOR, 'creative-director-mesa')
    const plE = { ...pl, limites: { ...pl.limites, video: { ...(pl.limites.video ?? {}), sonido: true, efectos_mirando: true } } }
    const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
    const base = encGrabado()
    const { lista_de_cortes: _l, ...sinLista } = base.estado_del_motor.artefactos as Record<string, unknown>
    void _l
    const enc = { ...base, estado_del_motor: { ...base.estado_del_motor, artefactos: { ...sinLista, guion: art({ planos: PLANOS }), pedido_video: art({ envio: { n: 3, planos: [{ n: 2, cortar_a_s: 2.2 }, { n: 1, cortar_a_s: 1.2 }] } }) } } }
    await correr({ P, f, pl: plE, enc: enc as never, agente: () => MUEVE })
    expect((f.unidos[0].mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)).toEqual([0.79, 2.2])
  })
})

// ───────────────────────── por el ORQUESTADOR de verdad: el turno del agente sale, vuelve sin respuesta (o ilegible) y el encargo NO se cae
describe('por el orquestador · el turno del agente', () => {
  /** la plantilla del grabado encendida, desde los 5 pasos hasta el final de los suyos (lo de después de `poner_efectos` no es de esta prueba) */
  const recortada = (): Plantilla => { const pl = encendida(); const i = pl.pasos.findIndex((p) => p.clave === PASO_PONER_EFECTOS); return { ...pl, pasos: pl.pasos.slice(0, i + 1) } }
  async function hasta(respuesta: { texto?: string; error?: string }) {
    const pl = recortada()
    const M = crearMemoria({ plantilla: pl })
    const { P, f } = puertos()
    Object.assign(M.P, { descargar: P.descargar, sacarTiras: P.sacarTiras, video: P.video, guardarArchivos: P.guardarArchivos })
    const base = encGrabado()
    const ini = pl.pasos.findIndex((p) => p.clave === PASO_TIRAS_DE_EFECTOS) - 1
    const enc = { ...base, parte_id: 'parte-1', brief_id: 'b-1', tipo_de_grupo: 'video', familia: pl.familia, version_encargo: 1, estado: 'en_paso', con_desacuerdo: false, imagen_generada: false, tope_usd: pl.limites.tope_encargo_usd, gasto_usd: 0, prueba: false, sala_ref: null, salida_output_id: null, hitl_queue_id: null,
      estado_del_motor: { ...base.estado_del_motor, ultimo: ini, pasos_ejecutados: ini + 1 } }
    M.encargos.set(enc.id, enc as never)
    const a = await avanzar(M.P, enc.id)
    expect(a.cuerpo.accion).toBe('esperar')
    const t = a.cuerpo.turno as { n: number; paso: string; pedido: { images: Array<{ url: string }>; extra: { indicacion_oficina: string } } }
    const fin = await recibirResultado(M.P, enc.id, t.n, { ...respuesta, workflow_execution_id: 'ex-1', costo_usd: 0 })
    return { t, fin, f, M, id: enc.id, enc: M.encargos.get(enc.id)! }
  }
  it('🔴 sale el turno de `colocar_efectos_1` con las tiras y la indicación; la respuesta buena mueve el efecto', async () => {
    const r = await hasta({ texto: JSON.stringify(MUEVE) })
    expect(r.t.paso).toBe(pasoDeColocar(0))
    expect(r.t.pedido.images).toHaveLength(r.f.tiras[0].length)
    expect(r.t.pedido.extra.indicacion_oficina).toContain(INDICACION_DE_LA_COLOCACION[0].regla)
    expect(r.enc.estado).not.toBe('fallido')
    expect((r.f.unidos[0].mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)).toEqual([0.79, 2.2])
  })
  it('🔴 SIN respuesta del agente: el encargo sigue y los efectos se ponen en el segundo de la hoja (con la ficha que lo dice)', async () => {
    const r = await hasta({ error: 'error_max_budget_usd' })
    expect(r.enc.estado).not.toBe('fallido')
    expect((r.f.unidos[0].mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)).toEqual([0.54, 2.2])
    expect(r.enc.estado_del_motor.fichas.find((x) => x.donde === 'efectos' && x.estado === 'abierta')?.que).toContain('pedido 1: no se pudo usar (el agente no respondió (error_max_budget_usd))')
  })
  it('🔴 respuesta ilegible (sin JSON): tras su reintento, el encargo sigue con los efectos en la hoja', async () => {
    const r = await hasta({ texto: 'no sé' })
    // el reintento de formato: otro turno del MISMO paso, con el motivo; tampoco se lee
    expect(r.fin.cuerpo.accion).toBe('esperar')
    const t2 = r.fin.cuerpo.turno as { n: number; paso: string; pedido: { task: string } }
    expect(t2.paso).toBe(pasoDeColocar(0))
    expect(r.f.unidos).toEqual([])
    await recibirResultado(r.M.P, r.id, t2.n, { texto: 'tampoco', workflow_execution_id: 'ex-2', costo_usd: 0 })
    const enc = r.M.encargos.get(r.id)!
    expect(enc.estado).not.toBe('fallido')
    expect((r.f.unidos[0].mezcla as { efectos: Array<{ en_s: number }> }).efectos.map((x) => x.en_s)).toEqual([0.54, 2.2])
    expect(enc.estado_del_motor.fichas.find((x) => x.donde === 'efectos' && x.estado === 'abierta')?.que).toContain('pedido 1: no se pudo usar (la respuesta no se pudo leer')
  })
})

export type { EfectoAColocar }
