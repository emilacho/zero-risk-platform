/**
 * 21-dic · SPRINT IMPLEMENTAR · CC1 b) · M1 «corregir para que quede como el video» (decisión de Emilio 21:21Z, raw/refs/RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO-2026-12-21-LENOVO.md).
 * Parte (4): «"no copies este tramo" y enlace figura de color → personaje». Cómo se usa (reel 10): «… from 0:08.4 to 0:10.2. Do not copy that…» y el «Mapa de color a personaje».
 * Todo detrás de `limites.video.pedido_como_el_video` (apagado): apagado, el pedido del clip es el de siempre. US$ 0: puro.
 */
import { describe, expect, it } from 'vitest'
import { traducirGuion } from '../video/guion'
import { ensayoDelPlano, pedidosPorPlano, referenciaComoElVideo } from '../video/planos'
import { textoDelVideoDeReferencia, type VideoDeReferencia } from '../video/video-de-referencia'
import { COLOR_EN_INGLES, revisarEscena, type EscenaDelPlano } from '../video/ensayo-3d'
import { REFERENCIA_DEL_ENSAYO } from '../video/ensayo-del-plano'

const V = (n: number) => `https://almacen.example/ensayos/p${n}.mp4`
const ESCENA: EscenaDelPlano = {
  plano: 1,
  figuras: [
    { es: 'the waitress', color: 'azul', desde: { x: 0, y: 3 }, hasta: { x: 1, y: 2 } },
    { es: 'the client', color: 'amarillo', desde: { x: -1, y: 4 } },
  ],
  camara: { desde: { x: 0, y: -2, z: 1.6 }, mira: { x: 0, y: 3, z: 1.2 } },
  no_copiar: [{ desde_s: 2.5, hasta_s: 3.5, que: 'the camera sees only the back of the blue figure' }],
}

describe('M1 (4) · el texto del video de referencia: qué figura es quién y el tramo que no se copia', () => {
  it('«Mapa de color a personaje»: una frase con cada figura, después de lo que nunca se dibuja', () => {
    const t = textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, figuras: [{ color: 'blue', es: 'the waitress' }, { color: 'yellow', es: 'the client.' }] })
    expect(t).toEqual({ ok: true, texto: expect.stringContaining('Never render its flat-coloured mannequins, its plain boxes and shapes and its grey floor and walls. In Video 1, the blue figure is the waitress and the yellow figure is the client.') })
  })
  it('dos figuras del mismo color, una sin color o una sin a quién representa: no sale', () => {
    expect(textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, figuras: [{ color: 'blue', es: 'a' }, { color: 'Blue', es: 'b' }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('mismo color')] })
    expect(textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, figuras: [{ color: ' ', es: 'a' }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('le falta su color')] })
    expect(textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, figuras: [{ color: 'red', es: ' . ' }] })).toMatchObject({ ok: false, errores: [expect.stringContaining('no dice a quién representa')] })
  })
  it('un tramo que no se copia termina dentro del video; justo en el borde, sale', () => {
    const tramo = (hasta_s: number): VideoDeReferencia => ({ ...REFERENCIA_DEL_ENSAYO, duracion_s: 4, no_copiar: [{ desde_s: 1, hasta_s, que: 'x' }] })
    expect(textoDelVideoDeReferencia(tramo(4)).ok).toBe(true)
    expect(textoDelVideoDeReferencia(tramo(4.2))).toMatchObject({ ok: false, errores: [expect.stringContaining('termina después del video (4 s)')] })
  })
  it('sin figuras ni duración, el texto es el de siempre (#1305)', () => {
    const t = textoDelVideoDeReferencia(REFERENCIA_DEL_ENSAYO)
    expect(t.ok && t.texto).toBe('Video 1 is a grey 3D blocking previs. Use it only for the camera path, timing, framing, staging and the movement of what moves. Never render its flat-coloured mannequins, its plain boxes and shapes and its grey floor and walls.')
  })
})

describe('M1 (4) · la escena del ensayo trae los tramos que no se copian (lo escribe la mesa)', () => {
  it('los colores de la escena tienen su nombre en inglés, uno por color', () => {
    expect(Object.keys(COLOR_EN_INGLES).sort()).toEqual(['amarillo', 'azul', 'blanco', 'morado', 'naranja', 'rojo', 'verde'])
    expect(new Set(Object.values(COLOR_EN_INGLES)).size).toBe(7)
  })
  it('un tramo bien escrito pasa; mal escrito, la escena no vale (el plano va sin ensayo, como siempre)', () => {
    expect(revisarEscena(ESCENA, [1]).ok).toBe(true)
    expect(revisarEscena({ ...ESCENA, no_copiar: 'todo' }, [1])).toMatchObject({ ok: false, errores: [expect.stringContaining('«no_copiar» es una lista')] })
    expect(revisarEscena({ ...ESCENA, no_copiar: [{ desde_s: 3, hasta_s: 2, que: 'x' }] }, [1])).toMatchObject({ ok: false, errores: [expect.stringContaining('va de un segundo a otro mayor')] })
    expect(revisarEscena({ ...ESCENA, no_copiar: [{ desde_s: 2, hasta_s: 2, que: 'x' }] }, [1])).toMatchObject({ ok: false, errores: [expect.stringContaining('va de un segundo a otro mayor')] })
    expect(revisarEscena({ ...ESCENA, no_copiar: [{ desde_s: -1, hasta_s: 2, que: 'x' }] }, [1])).toMatchObject({ ok: false })
    expect(revisarEscena({ ...ESCENA, no_copiar: [{ desde_s: 1, hasta_s: 2, que: ' ' }] }, [1])).toMatchObject({ ok: false, errores: [expect.stringContaining('falta qué pasa en él')] })
  })
  it('la referencia como el video: el color en inglés → a quién representa, los tramos de la escena y la duración del ensayo', () => {
    expect(referenciaComoElVideo(REFERENCIA_DEL_ENSAYO, ESCENA, 5)).toEqual({
      ...REFERENCIA_DEL_ENSAYO,
      figuras: [{ color: 'blue', es: 'the waitress' }, { color: 'yellow', es: 'the client' }],
      no_copiar: [{ desde_s: 2.5, hasta_s: 3.5, que: 'the camera sees only the back of the blue figure' }],
      duracion_s: 5,
    })
    // una escena sin figuras ni tramos no agrega nada más que la duración
    expect(referenciaComoElVideo(REFERENCIA_DEL_ENSAYO, { ...ESCENA, figuras: [], no_copiar: undefined }, 5)).toEqual({ ...REFERENCIA_DEL_ENSAYO, duracion_s: 5 })
  })
})

describe('M1 (4) · el pedido del clip, con el interruptor', () => {
  const ensayos = [{ n: 1, url: V(1), segundos: 5, referencia: REFERENCIA_DEL_ENSAYO }]
  it('ensayoDelPlano: sin la escena (apagado) el texto de siempre; con ella, las figuras y el tramo', () => {
    const sin = ensayoDelPlano(1, ensayos)
    const con = ensayoDelPlano(1, ensayos, ESCENA)
    const deSiempre = textoDelVideoDeReferencia({ ...REFERENCIA_DEL_ENSAYO, indice: 1 })
    expect(sin && sin.ok && deSiempre.ok && sin.texto).toBe(deSiempre.ok && deSiempre.texto)
    expect(con && con.ok && con.texto).toContain('In Video 1, the blue figure is the waitress and the yellow figure is the client. In Video 1, from 0:02.5 to 0:03.5, the camera sees only the back of the blue figure. Do not copy that.')
  })
  it('un tramo de la escena que pasa el largo del ensayo frena el plano (no sale a medias)', () => {
    const r = ensayoDelPlano(1, ensayos, { ...ESCENA, no_copiar: [{ desde_s: 4, hasta_s: 6, que: 'x' }] })
    expect(r).toMatchObject({ ok: false, errores: [expect.stringContaining('termina después del video (5 s)')] })
  })
  it('pedidosPorPlano: apagado (o sin dato), el pedido es idéntico al de hoy; encendido, lleva la figura y el tramo', () => {
    const g = traducirGuion(['## Plano 1 · 0–5 s', 'Se ve: la mesera camina hacia la mesa', '## Plano 2 · 5–9 s', 'Se ve: el plato de cerca', '## Audio', 'olas'].join('\n'))
    const guion = { ...g, planos: g.planos.map((p) => (p.n === 1 ? { ...p, ensayo: ESCENA } : p)) }
    const arma = (como?: boolean) => pedidosPorPlano({ guion, brief: { formato: 'reel', red: 'Instagram' }, fotos: [], clave: 'k', relacion: '9:16', ensayos, ...(como === undefined ? {} : { pedido_como_el_video: como }) })
    const hoy = arma(), apagado = arma(false), encendido = arma(true)
    if (!hoy.ok || !apagado.ok || !encendido.ok) throw new Error('debía armarse')
    expect(apagado.pedidos).toEqual(hoy.pedidos)
    expect(hoy.pedidos[0].prompt).not.toContain('the blue figure is')
    expect(encendido.pedidos[0].prompt).toContain('the blue figure is the waitress')
    expect(encendido.pedidos[0].prompt).toContain('from 0:02.5 to 0:03.5, the camera sees only the back of the blue figure. Do not copy that.')
    // el texto cambió: la huella también (un clip pagado con el texto viejo no se reutiliza para el nuevo); el plano sin ensayo no lleva figuras ni tramos
    // (sí cambia su ficha técnica, que es la parte (2) de M1: ver m1-pedido-como-el-video-fotos-ficha-bloque)
    expect(encendido.pedidos[0].huella).not.toBe(hoy.pedidos[0].huella)
    expect(encendido.pedidos[1].prompt).not.toMatch(/figure is|Do not copy that/)
    expect(encendido.pedidos[1].videos ?? []).toEqual([])
  })
})
