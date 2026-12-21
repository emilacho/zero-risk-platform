/**
 * 21-dic · SPRINT IMPLEMENTAR · CC1 b) · M1 «corregir para que quede como el video» (decisión de Emilio 21:21Z, raw/refs/RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO-2026-12-21-LENOVO.md).
 *  (1) «fotos del cliente con su papel «úsala solo para X, no copies Y» (no «cópiala igual»)» · reel 10: «Image 1 is a location and boat reference only».
 *  (2) «ficha técnica con proporción y cuadros por segundo» · reel 10: «13 seconds, 4:3, 24fps» · Lenovo 22:30Z: 30 fps, los de la entrega.
 *  (5) «bloque fijo de estilo/lugar obligatorio, no opcional» · Lenovo 22:30Z: también con un solo plano.
 * Todo detrás de `limites.video.pedido_como_el_video` (apagado = el texto de siempre y la misma huella). US$ 0: puro.
 */
import { describe, expect, it } from 'vitest'
import { faltasDelPedidoComoElVideo, leerPapelesDeLasFotos, traducirGuion } from '../video/guion'
import { pedidosDeImagenClave, type PlanoDeLaHoja } from '../video/imagen-clave'
import { CUADROS_POR_SEGUNDO_DEL_CLIP, fichaTecnicaDelClip, pedidosPorPlano } from '../video/planos'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import { LINEA_DE_FOTO_CON_PAPEL, TITULO_DE_LO_QUE_NO_CAMBIA_OBLIGATORIO, VIDEO_POR_OMISION, convencionDelGuion } from '../mesa/pedidos'
import { FPS } from '../../../../services/agent-runner/src/lib/video-unir'

const URL = (id: string) => `https://almacen.example/fotos/${id}.jpg`
const PROPIAS = ['local001', 'plato002', 'gente003'].map((id) => ({ id, url: URL(id) }))
const FIJO = ['## Lo que no cambia', 'Lugar: una terraza de madera frente al mar · Luz: tarde dorada · Paleta: madera, azul, blanco']
const PLANO_2 = (foto: string) => ['## Plano 2 · 4–8 s', 'Rol: prueba', 'Se ve: el plato servido en la mesa', 'Producto: sí', `Foto: ${foto}`]
const HOJA = (foto: string, fijo = true) => [...(fijo ? FIJO : []), '## Plano 1 · 0–4 s', 'Rol: captar', 'Se ve: la terraza vacía al atardecer', 'Foto: ninguna', ...PLANO_2(foto), '## Audio', 'olas'].join('\n')
const CON_PAPEL = 'foto:plato002 (úsala para: el plato y su color · no copies: el mantel ni la vajilla), foto:local001 (úsala solo para: el lugar y la luz · no copies: la gente ni los letreros)'

describe('M1 (1) · el papel de cada foto en la hoja', () => {
  it('se lee «foto:<id> (úsala para: … · no copies: …)», también con «solo»; el id sigue siendo el de siempre', () => {
    expect(leerPapelesDeLasFotos(CON_PAPEL)).toEqual([
      { foto_id: 'plato002', para: 'el plato y su color', no_copiar: 'el mantel ni la vajilla' },
      { foto_id: 'local001', para: 'el lugar y la luz', no_copiar: 'la gente ni los letreros' },
    ])
    const g = traducirGuion(HOJA(CON_PAPEL))
    expect(g.ok && g.planos[1]).toMatchObject({ foto_id: 'plato002', fotos_extra: ['local001'], papeles_de_las_fotos: [{ foto_id: 'plato002' }, { foto_id: 'local001' }] })
  })
  it('g2 de CC7 · una foto escrita dos veces lleva su papel una sola vez (el primero)', () => {
    expect(leerPapelesDeLasFotos('foto:plato002 (úsala para: el plato · no copies: el mantel), foto:plato002 (úsala para: otra cosa · no copies: nada)')).toEqual([
      { foto_id: 'plato002', para: 'el plato', no_copiar: 'el mantel' },
    ])
  })
  it('sin los dos lados (para y no copies), no hay papel; la forma vieja «· por qué» tampoco', () => {
    expect(leerPapelesDeLasFotos('foto:plato002 (úsala para: el plato)')).toEqual([])
    expect(leerPapelesDeLasFotos('foto:plato002 (no copies: el mantel)')).toEqual([])
    expect(leerPapelesDeLasFotos('foto:plato002 (úsala para:  · no copies: x)')).toEqual([])
    expect(leerPapelesDeLasFotos('foto:plato002 (úsala para: el plato · no copies:  )')).toEqual([])
    expect(leerPapelesDeLasFotos('foto:plato002 · porque muestra el plato real')).toEqual([])
    const g = traducirGuion(HOJA('foto:plato002 · porque muestra el plato real'))
    expect(g.ok && g.planos[1].papeles_de_las_fotos).toBeUndefined()
  })
  it('la convención de la hoja pide el papel solo con el interruptor', () => {
    const encendido = convencionDelGuion({ ...VIDEO_POR_OMISION, pedido_como_el_video: true })
    expect(encendido).toContain(LINEA_DE_FOTO_CON_PAPEL)
    expect(convencionDelGuion(VIDEO_POR_OMISION)).not.toContain('úsala para')
    // con varias propuestas, igual
    expect(convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas: 2, pedido_como_el_video: true })).toContain(LINEA_DE_FOTO_CON_PAPEL)
  })
})

describe('M1 (1) · la imagen clave dice el papel de la foto (no «cópiala igual»)', () => {
  const pedidos = (como?: boolean) => {
    const g = traducirGuion(HOJA(CON_PAPEL))
    if (!g.ok) throw new Error('la hoja debía leerse')
    return pedidosDeImagenClave({ planos: g.planos as PlanoDeLaHoja[], aptas: PROPIAS, proporcion: '9:16', propias: PROPIAS, ...(como === undefined ? {} : { pedido_como_el_video: como }) }).pedidos
  }
  it('encendido: «Image N is a reference of the client used only for X. Do not copy Y.» por cada foto, en su orden', () => {
    const p = pedidos(true)[1]
    expect(p.prompt).toContain('Image 1 is a reference of the client used only for el plato y su color. Do not copy el mantel ni la vajilla.')
    expect(p.prompt).toContain('Image 2 is a reference of the client used only for el lugar y la luz. Do not copy la gente ni los letreros.')
    expect(p.prompt).not.toContain('keep it exactly as in the photo')
  })
  it('apagado (o sin dato): el texto de siempre, aunque la hoja traiga el papel', () => {
    const hoy = pedidos(), apagado = pedidos(false)
    expect(apagado).toEqual(hoy)
    expect(hoy[1].prompt).toContain('keep it exactly as in the photo')
    expect(hoy[1].prompt).not.toContain('used only for')
  })
  it('una sola foto con papel también lo dice (antes, una foto sola no llevaba rol)', () => {
    const g = traducirGuion(HOJA('foto:plato002 (úsala para: el plato · no copies: el mantel)'))
    if (!g.ok) throw new Error('hoja')
    const [, p] = pedidosDeImagenClave({ planos: g.planos as PlanoDeLaHoja[], aptas: PROPIAS, proporcion: '9:16', propias: PROPIAS, pedido_como_el_video: true }).pedidos
    expect(p.prompt).toContain('Image 1 is a reference of the client used only for el plato. Do not copy el mantel.')
    const [, sin] = pedidosDeImagenClave({ planos: g.planos as PlanoDeLaHoja[], aptas: PROPIAS, proporcion: '9:16', propias: PROPIAS }).pedidos
    expect(sin.prompt).not.toContain('Image 1 is')
  })
})

describe('M1 (1)(5) · lo que falta vuelve a la mesa', () => {
  it('una foto sin papel: la hoja vuelve con una pregunta que dice el plano; sin preguntas, queda el aviso', () => {
    const md = HOJA('foto:plato002 (úsala para: el plato · no copies: el mantel), foto:local001')
    const vuelve = traducirGuion(md, { pedidoComoElVideo: true })
    expect(vuelve).toMatchObject({ ok: false, pregunta: expect.stringContaining('En el plano 2 hay una foto sin su papel') })
    const sinPreguntas = traducirGuion(md, { pedidoComoElVideo: true, preguntasHechas: 1, maxPreguntas: 1 })
    expect(sinPreguntas.ok).toBe(true)
    expect(sinPreguntas.avisos).toContainEqual(expect.stringContaining('En el plano 2 hay una foto sin su papel'))
    // apagado, la misma hoja pasa como siempre
    expect(traducirGuion(md).ok).toBe(true)
  })
  it('«## Lo que no cambia» obligatorio, también con un solo plano', () => {
    const uno = ['## Plano 1 · 0–6 s', 'Rol: captar', 'Se ve: la terraza vacía al atardecer', 'Foto: ninguna', '## Audio', 'olas'].join('\n')
    expect(traducirGuion(uno, { pedidoComoElVideo: true })).toMatchObject({ ok: false, pregunta: expect.stringContaining('Falta «## Lo que no cambia»: es obligatorio, también con un solo plano.') })
    expect(traducirGuion([...FIJO, uno].join('\n'), { pedidoComoElVideo: true }).ok).toBe(true)
    expect(traducirGuion(uno).ok).toBe(true)
    expect(faltasDelPedidoComoElVideo([], '  ')).toEqual(['Falta «## Lo que no cambia»: es obligatorio, también con un solo plano.'])
  })
  it('la hoja completa pasa sin avisos de M1; las dos faltas juntas van en una sola pregunta', () => {
    const bien = traducirGuion(HOJA(CON_PAPEL), { pedidoComoElVideo: true })
    expect(bien.ok).toBe(true)
    expect(bien.avisos.filter((a) => /papel|Lo que no cambia/.test(a))).toEqual([])
    const r = traducirGuion(HOJA('foto:plato002', false), { pedidoComoElVideo: true })
    expect(r.pregunta).toMatch(/sin su papel.*Falta «## Lo que no cambia»/)
  })
  it('en las propuestas (sin preguntas) cada propuesta lleva su aviso', () => {
    const md = ['## Propuesta 1 · El plato', HOJA('foto:plato002', false)].join('\n')
    const r = traducirPropuestas(md, { objetivo: 1, pedidoComoElVideo: true })
    expect(r.ok && r.resultado.propuestas[0].guion.avisos).toContainEqual(expect.stringContaining('sin su papel'))
  })
  it('la convención marca el bloque fijo como obligatorio solo con el interruptor', () => {
    expect(convencionDelGuion({ ...VIDEO_POR_OMISION, pedido_como_el_video: true })).toContain(TITULO_DE_LO_QUE_NO_CAMBIA_OBLIGATORIO)
    expect(convencionDelGuion(VIDEO_POR_OMISION)).toContain('## Lo que no cambia   (opcional, recomendado si hay más de un plano')
    expect(convencionDelGuion(VIDEO_POR_OMISION)).not.toContain('OBLIGATORIO')
  })
  it('el interruptor se lee de la plantilla solo con `true` exacto', () => {
    expect(parametrosDelVideo({ limites: { video: { pedido_como_el_video: true } } } as never).pedido_como_el_video).toBe(true)
    for (const x of ['true', 1, 'sí', undefined]) expect(parametrosDelVideo({ limites: { video: { pedido_como_el_video: x } } } as never).pedido_como_el_video).toBeUndefined()
  })
})

describe('M1 (2) · la ficha técnica con proporción y cuadros por segundo', () => {
  it('los cuadros por segundo son los de la entrega (el unidor)', () => {
    expect(CUADROS_POR_SEGUNDO_DEL_CLIP).toBe(FPS)
    expect(fichaTecnicaDelClip({ n: 1 }, { total: 3, segundos: 4, relacion: '9:16', fps: 30 })).toBe('Shot 1 of 3 · 4 s · 9:16 · 30 fps · one continuous take, no cuts inside this shot.')
    expect(fichaTecnicaDelClip({ n: 1 }, { total: 3, segundos: 4 })).toBe('Shot 1 of 3 · 4 s · one continuous take, no cuts inside this shot.')
  })
  const g = traducirGuion(HOJA('ninguna'))
  const arma = (o: { como?: boolean; relacion?: string }) => pedidosPorPlano({ guion: g, brief: { formato: 'reel', red: 'Instagram' }, fotos: [], clave: 'k', ...(o.relacion ? { relacion: o.relacion } : {}), ...(o.como === undefined ? {} : { pedido_como_el_video: o.como }) })
  it('encendido: la proporción del texto es la MISMA que la del pedido (una sola verdad), con y sin relación dada', () => {
    for (const relacion of ['4:3', undefined]) {
      const r = arma({ como: true, relacion })
      if (!r.ok) throw new Error('debía armarse')
      for (const p of r.pedidos) expect(p.prompt).toContain(`· ${p.relacion} · 30 fps · one continuous take`)
    }
  })
  it('apagado (o sin dato): los pedidos y sus huellas son los de hoy', () => {
    const hoy = arma({ relacion: '9:16' }), apagado = arma({ como: false, relacion: '9:16' }), encendido = arma({ como: true, relacion: '9:16' })
    if (!hoy.ok || !apagado.ok || !encendido.ok) throw new Error('debía armarse')
    expect(apagado.pedidos).toEqual(hoy.pedidos)
    expect(hoy.pedidos[0].prompt).not.toContain('fps')
    expect(encendido.pedidos[0].huella).not.toBe(hoy.pedidos[0].huella)
  })
})
