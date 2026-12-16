/**
 * Sprint 4 · CC2 · la descripción de un clip grabado (`video/descripcion-de-clip.ts`) y lo medido por ffmpeg (`video/cuadros-del-clip.ts`).
 * El agente juzga; aquí se prueba solo lo exacto: instantes, pedido, lectura, verificación, entrega por la puerta y la cuenta del costo.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AGENTE_QUE_DESCRIBE_EL_CLIP, armarDescripcion, costoDelPedido, cuerpoDelDerivado, errorDeLaVerificacion, instantesDelClip, leerDescripcion,
  tareaDeLaDescripcion, tokensDeUnaImagen, verificarDescripcion, VERSION_DESCRIPCION,
} from '../video/descripcion-de-clip'
import { cortesDeLaSalida, medidasDelJpeg, medirElClip } from '../video/cuadros-del-clip'

const HUELLA = 'a'.repeat(64)
const VIDEO = '11111111-2222-4333-8444-555555555555'
const CLIENTE = '99999999-8888-4777-8666-555555555555'

describe('instantesDelClip · qué momentos se miran', () => {
  it('un clip corto sin cortes: el arranque y uno cada 2 s', () => {
    expect(instantesDelClip(5)).toEqual([0.2, 1, 3])
  })
  it('un cambio de escena entra como momento propio, un poco después del corte', () => {
    // el regular del segundo 3 cae a menos de 0,5 s del cambio (2,55): es el mismo momento y manda el cambio de escena
    expect(instantesDelClip(5, [2.4])).toEqual([0.2, 1, 2.55])
  })
  it('dos instantes a menos de 0,5 s son el mismo momento', () => {
    const s = instantesDelClip(10, [1.0, 3.05])
    for (let i = 1; i < s.length; i++) expect(s[i] - s[i - 1]).toBeGreaterThanOrEqual(0.5)
  })
  it('con más momentos que el tope se reparten parejo y van el primero y el último', () => {
    const todos = instantesDelClip(296, [], Number.MAX_SAFE_INTEGER)
    const s = instantesDelClip(296, [], 20)
    expect(s).toHaveLength(20)
    expect(s[0]).toBe(todos[0])
    expect(s[19]).toBe(todos[todos.length - 1])
  })
  it('nunca se sale del clip, ni con un corte al final', () => {
    const s = instantesDelClip(3, [2.98])
    expect(Math.max(...s)).toBeLessThanOrEqual(2.9)
    expect(Math.min(...s)).toBeGreaterThanOrEqual(0)
  })
  it('sin duración válida no hay momentos', () => {
    expect(instantesDelClip(0)).toEqual([])
    expect(instantesDelClip(Number.NaN)).toEqual([])
    expect(instantesDelClip(10, [], 0)).toEqual([])
  })
  it('un clip de menos de 0,4 s da un solo momento', () => {
    expect(instantesDelClip(0.3)).toEqual([0.15])
  })
})

describe('tareaDeLaDescripcion · el pedido al agente', () => {
  const t = tareaDeLaDescripcion({ nombre: 'IMG_8554.MOV', duracion_s: 12.345, tiene_audio: false, cortes: [4.2, 99], cuadros: [{ segundo: 5, url: 'u5' }, { segundo: 1, url: 'u1' }] })
  it('las imágenes van en orden de segundo y cada una dice su segundo', () => {
    expect(t.images).toEqual(['u1', 'u5'])
    expect(t.task).toContain('- imagen 1: segundo 1')
    expect(t.task).toContain('- imagen 2: segundo 5')
  })
  it('dice lo medido: duración, sin audio y los cortes dentro del clip', () => {
    expect(t.task).toContain('Dura 12.35 s (medido)')
    expect(t.task).toContain('NO tiene pista de audio')
    expect(t.task).toContain('segundos: 4.2.')
    expect(t.task).not.toContain('99')
  })
  it('sin cortes dice que es una toma continua', () => {
    expect(tareaDeLaDescripcion({ nombre: 'x', duracion_s: 3, tiene_audio: true, cuadros: [] }).task).toContain('ninguno (toma continua)')
  })
  it('con la vuelta lleva el motivo para corregir', () => {
    expect(tareaDeLaDescripcion({ nombre: 'x', duracion_s: 3, tiene_audio: true, cuadros: [], errorDeFormato: 'MOTIVO-X' }).task).toContain('## Corrige\nMOTIVO-X')
  })
  it('nunca pide más de 20 imágenes', () => {
    const cuadros = Array.from({ length: 25 }, (_, i) => ({ segundo: i, url: `u${i}` }))
    expect(tareaDeLaDescripcion({ nombre: 'x', duracion_s: 30, tiene_audio: true, cuadros }).images).toHaveLength(20)
    // repartidas parejo: el primero y el ÚLTIMO van (antes se perdía el final del clip)
    const imgs = tareaDeLaDescripcion({ nombre: 'x', duracion_s: 30, tiene_audio: true, cuadros }).images
    expect(imgs[0]).toBe('u0')
    expect(imgs[19]).toBe('u24')
  })
})

describe('leerDescripcion y verificarDescripcion · lo exacto', () => {
  const bueno = {
    resumen: 'Encebollado servido con limón',
    descripcion: [{ desde: 0, hasta: 4.5, texto: 'plato de encebollado' }, { desde: 4.5, hasta: 12, texto: 'mano exprime limón' }],
    etiquetas: ['encebollado servido', 'limón exprimido', 'encebollado servido', ''],
    caras: [{ desde: 0, hasta: 3, zona: 'Arriba' }],
    calidad: [{ desde: 10, hasta: 12, nota: 'movido' }],
  }
  it('lee lo bueno, sin etiquetas repetidas ni vacías, y la zona en minúscula', () => {
    const l = leerDescripcion(bueno)
    expect(l.etiquetas).toEqual(['encebollado servido', 'limón exprimido'])
    expect(l.caras).toEqual([{ desde: 0, hasta: 3, zona: 'arriba' }])
    expect(verificarDescripcion(bueno, l, 12)).toEqual([])
  })
  it('un tramo que se sale del clip no pasa', () => {
    const c = { ...bueno, descripcion: [{ desde: 0, hasta: 13, texto: 'x' }] }
    expect(verificarDescripcion(c, leerDescripcion(c), 12).join(' ')).toContain('se sale del clip')
  })
  it('la holgura de redondeo deja pasar 12,04 en un clip de 12', () => {
    const c = { ...bueno, descripcion: [{ desde: 0, hasta: 12.04, texto: 'x' }] }
    expect(verificarDescripcion(c, leerDescripcion(c), 12)).toEqual([])
  })
  it('hasta tiene que ser mayor que desde', () => {
    const c = { ...bueno, descripcion: [{ desde: 5, hasta: 5, texto: 'x' }] }
    expect(verificarDescripcion(c, leerDescripcion(c), 12).join(' ')).toContain('«hasta» tiene que ser mayor')
  })
  it('los tramos fuera de orden o que se pisan no pasan', () => {
    const desorden = { ...bueno, descripcion: [{ desde: 5, hasta: 8, texto: 'a' }, { desde: 1, hasta: 3, texto: 'b' }] }
    expect(verificarDescripcion(desorden, leerDescripcion(desorden), 12).join(' ')).toContain('van en orden')
    const pisan = { ...bueno, descripcion: [{ desde: 0, hasta: 6, texto: 'a' }, { desde: 4, hasta: 8, texto: 'b' }] }
    expect(verificarDescripcion(pisan, leerDescripcion(pisan), 12).join(' ')).toContain('se pisan')
  })
  it('una zona de cara inválida o un tramo sin texto se nota (no se pierde callado)', () => {
    const c = { ...bueno, caras: [{ desde: 0, hasta: 3, zona: 'izquierda' }], descripcion: [...bueno.descripcion, { desde: 12, hasta: 12, texto: '' }] }
    const m = verificarDescripcion(c, leerDescripcion(c), 12).join(' ')
    expect(m).toContain('en «caras» 1 de 1 no se pudieron leer')
    expect(m).toContain('en «descripcion» 1 de 3 no se pudieron leer')
  })
  it('sin resumen ni tramos no pasa', () => {
    const m = verificarDescripcion({}, leerDescripcion({}), 12)
    expect(m.join(' ')).toContain('falta «resumen»')
    expect(m.join(' ')).toContain('falta «descripcion»')
  })
  it('las caras y la calidad también deben caer dentro del clip', () => {
    const c = { ...bueno, caras: [{ desde: 0, hasta: 20, zona: 'abajo' }], calidad: [{ desde: -1, hasta: 2, nota: 'x' }] }
    const m = verificarDescripcion(c, leerDescripcion(c), 12).join(' ')
    expect(m).toContain('la cara 1')
    expect(m).toContain('la nota de calidad 1')
  })
  it('la vuelta al agente lleva cada motivo en su línea', () => {
    expect(errorDeLaVerificacion(['uno', 'dos'])).toMatch(/\n- uno\n- dos$/)
  })
})

describe('armarDescripcion y cuerpoDelDerivado · lo que se entrega', () => {
  const leida = leerDescripcion({ resumen: 'r', descripcion: [{ desde: 0, hasta: 2, texto: 't' }] })
  const d = armarDescripcion({ video_id: VIDEO, huella_del_original: HUELLA.toUpperCase(), duracion_s: 2.004, tiene_audio: true, cuadros_vistos: [0.2, 1], leida, recortados: 3, motivos_sin_resolver: ['m'] })
  it('lleva la versión, quién lo sacó, lo medido y los avisos', () => {
    expect(d).toMatchObject({ version: VERSION_DESCRIPCION, video_id: VIDEO, huella_del_original: HUELLA, sacado_por: { oficina: 'estudio', agente: AGENTE_QUE_DESCRIBE_EL_CLIP }, duracion_s: 2, tiene_audio: true, resumen: 'r' })
    expect(d.avisos[0]).toContain('se miraron 2')
    expect(d.avisos[0]).toContain('3 quedaron sin ver')
    expect(d.avisos[1]).toBe('sin resolver tras la vuelta: m')
  })
  it('el cuerpo de la puerta lleva el texto ENTERO y el tipo descripcion', () => {
    const c = cuerpoDelDerivado({ client_id: CLIENTE, descripcion: d, dry_run: true })
    expect(c).toEqual({ client_id: CLIENTE, video_id: VIDEO, tipo_derivado: 'descripcion', texto: JSON.stringify(d), huella_del_original: HUELLA, sacado_por: d.sacado_por, dry_run: true })
    expect(JSON.parse(String(c.texto))).toEqual(d)
  })
  it('con dry_run=false lleva la firma de la corrida', () => {
    expect(cuerpoDelDerivado({ client_id: CLIENTE, descripcion: d, dry_run: false, workflow_id: 'wf', workflow_execution_id: 'ex' })).toMatchObject({ dry_run: false, workflow_id: 'wf', workflow_execution_id: 'ex' })
  })
})

describe('el costo en seco', () => {
  it('una imagen chica cuesta ancho × alto / 750', () => {
    expect(tokensDeUnaImagen(512, 910)).toBe(Math.ceil((512 * 910) / 750))
  })
  it('una imagen grande se achica antes de contar', () => {
    expect(tokensDeUnaImagen(2160, 3840)).toBeLessThanOrEqual(1534)
    expect(tokensDeUnaImagen(2160, 3840)).toBeGreaterThan(1400)
    expect(tokensDeUnaImagen(0, 10)).toBe(0)
  })
  it('el pedido suma texto e imágenes y aplica los precios por millón', () => {
    const c = costoDelPedido({ tokens_texto: 1000, imagenes: [{ ancho: 750, alto: 1000 }], tokens_salida: 500, precio_entrada_millon: 3, precio_salida_millon: 15 })
    expect(c.tokens_entrada).toBe(2000)
    expect(c.usd).toBe(0.0135)
  })
})

describe('cuadros-del-clip · lo que mide ffmpeg', () => {
  it('lee los cortes de showinfo', () => {
    expect(cortesDeLaSalida('[Parsed_showinfo_1 @ x] n:0 pts:1 pts_time:2.4567 \n[Parsed_showinfo_1 @ x] n:1 pts_time:7 ')).toEqual([2.46, 7])
  })
  it('lee ancho y alto de un JPEG', () => {
    const sof = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x8e, 0x02, 0x00, 0x03, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(medidasDelJpeg(sof)).toEqual({ alto: 910, ancho: 512 })
    expect(medidasDelJpeg(Buffer.from([0xff, 0xd8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull()
  })
  it('sin ffmpeg no lanza: vuelve la causa', async () => {
    expect(await medirElClip({ ruta: 'x.mov', ffmpeg: null })).toMatchObject({ cuadros: [], causa: 'ffmpeg no está disponible en este servidor' })
  })
  it('sin duración legible no lanza: vuelve la causa y si había audio', async () => {
    const r = await medirElClip({ ruta: 'x.mov', ffmpeg: 'ff', ejecutar: async () => ({ ok: false, salida: 'Stream #0:1: Audio: aac' }) })
    expect(r).toMatchObject({ duracion_s: null, tiene_audio: true, causa: 'ffmpeg no pudo leer la duración del clip' })
  })
  it('con la duración y los cortes pide un cuadro por instante elegido', async () => {
    const pedidos: string[][] = []
    const r = await medirElClip({ ruta: 'x.mov', ffmpeg: 'ff', max: 2, ejecutar: async (_c, args) => {
      pedidos.push(args)
      if (args.includes('-vf') && String(args[args.indexOf('-vf') + 1]).startsWith('select')) return { ok: true, salida: '[Parsed_showinfo_1 @ x] pts_time:3.0' }
      return { ok: true, salida: 'Duration: 00:00:10.00, start\nStream #0:0: Video: h264' }
    } })
    expect(r.duracion_s).toBe(10)
    expect(r.tiene_audio).toBe(false)
    expect(r.cortes).toEqual([3])
    expect(r.momentos).toBe(instantesDelClip(10, [3], Number.MAX_SAFE_INTEGER).length)
    const deCuadros = pedidos.filter((a) => a.includes('-frames:v'))
    expect(deCuadros).toHaveLength(2)
    expect(deCuadros[0]).toContain('scale=512:-2')
    expect(r.causa).toBe('ffmpeg no sacó ningún cuadro del clip')
  })
})

describe('#1360 · reparos de CC5 · medirElClip y la cuenta de imágenes', () => {
  /** un JPEG mínimo con su marcador SOF (alto × ancho), relleno hasta `bytes` */
  const jpeg = (ancho: number, alto: number, bytes: number) => {
    const b = Buffer.alloc(bytes)
    Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08]).copy(b, 0)
    b.writeUInt16BE(alto, 7); b.writeUInt16BE(ancho, 9)
    return b
  }
  const ejecutarFalso = (porCuadro: Array<'falla' | Buffer>, vistos: { dir?: string; existia?: boolean; args: string[][] }) => async (_c: string, args: string[]) => {
    vistos.args.push(args)
    if (args.includes('-frames:v')) {
      const salida = args[args.length - 1]
      vistos.dir = path.dirname(salida)
      vistos.existia = fs.existsSync(vistos.dir)
      const k = Number(/c-(\d+)\.jpg$/.exec(salida)?.[1])
      const que = porCuadro[k]
      if (!que || que === 'falla') return { ok: false, salida: '' }
      fs.writeFileSync(salida, que)
      return { ok: true, salida: '' }
    }
    if (args.includes('-vf')) return { ok: true, salida: '' }
    return { ok: true, salida: 'Duration: 00:00:06.00, start\nStream #0:0: Video: h264' }
  }

  it('m33 · la carpeta temporal se borra al terminar, también cuando un cuadro falla (no quedan cuadros del cliente en el disco)', async () => {
    const vistos: { dir?: string; existia?: boolean; args: string[][] } = { args: [] }
    const r = await medirElClip({ ruta: 'x.mov', ffmpeg: 'ff', max: 3, ejecutar: ejecutarFalso(['falla', jpeg(512, 910, 1200), 'falla'], vistos) })
    expect(vistos.existia).toBe(true)
    expect(fs.existsSync(vistos.dir!)).toBe(false)
    expect(r.cuadros).toHaveLength(1)
  })
  it('m31 + m32 · un cuadro casi vacío (≤ 1000 bytes) no se acepta; el ancho pedido llega a ffmpeg y las medidas salen del JPEG', async () => {
    const vistos: { dir?: string; existia?: boolean; args: string[][] } = { args: [] }
    const r = await medirElClip({ ruta: 'x.mov', ffmpeg: 'ff', max: 2, ancho: 256, ejecutar: ejecutarFalso([jpeg(256, 455, 900), jpeg(256, 455, 1500)], vistos) })
    expect(r.cuadros.map((c) => [c.ancho, c.alto, c.bytes.length])).toEqual([[256, 455, 1500]])
    expect(vistos.args.filter((a) => a.includes('-frames:v')).every((a) => a.includes('scale=256:-2'))).toBe(true)
    expect(fs.existsSync(vistos.dir!)).toBe(false)
  })
  it('m20 · una imagen larga y fina se achica primero por el lado de 1568 px (4000×300 → 247 fichas, no 1536)', () => {
    expect(tokensDeUnaImagen(4000, 300)).toBe(247)
  })
})
