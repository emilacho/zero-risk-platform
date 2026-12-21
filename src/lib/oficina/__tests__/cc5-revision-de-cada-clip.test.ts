/**
 * REVISIÓN DE CADA CLIP · partes 2-4, lo puro (pedido, lectura de los 3 veredictos, fichas) · sprint IMPLEMENTAR · CC5. Certifican CC6 y CC7.
 * Decisión de Emilio (20:26Z): «revisa cada clip apenas sale, contra su imagen del storyboard y sus referencias → pasa / se vuelve a generar (con tope de intentos) /
 * revisión humana». Lenovo 22:05Z: tope 1 · sin parada nueva (la pieza llega bloqueada con la ficha del clip). Nombres de la sección 11 (CC1).
 * El cableado (una llamada por ronda o una por clip) espera la respuesta de Lenovo a las 22:08Z: aquí solo lo que sirve para ambos. US$ 0, sin red.
 */
import { describe, expect, it } from 'vitest'
import { procesarSalida } from '../salida'
import { CONTRATOS_EN_TEXTO } from '../pedidos'
import { ESQUEMAS_REGISTRADOS } from '../plantilla'
import {
  ESQUEMA_REVISION_DE_CLIPS, fichasDeLaRevisionDeClips, leerRevisionDeClips, notaParaVolverAGenerar, revisionLegible, tareaDeLaRevisionDeClips,
  TOPE_DE_REPETICIONES_POR_CLIP, type ClipParaRevisar,
} from '../video/cada-clip'
import type { Plano } from '../video/guion'

const PLANOS: Plano[] = [
  { n: 1, desde: 0, hasta: 3, se_ve: 'la mano que abre la caja', rol: 'captar' },
  { n: 2, desde: 3, hasta: 8, se_ve: 'la persona frustrada', rol: 'problema', movimiento: 'travelling lento' },
  { n: 3, desde: 8, hasta: 13, se_ve: 'el producto encendido', rol: 'solución' },
]
const clip = (n: number, lamina = true): ClipParaRevisar => ({
  n, lamina: lamina ? `https://x.test/lamina-${n}.jpg` : null,
  cuadros: (['inicio', 'medio', 'final'] as const).map((parte, i) => ({ parte, segundo: i, url: `https://x.test/c${n}-${parte}.jpg` })),
  medidas: n === 1 ? { arranque: { yavg: 3, negro: true, fundido: false }, saltos_por_plano: [], audio: null } : null,
})
const CLIPS = [clip(3), clip(1), clip(2, false)]
const contrato = CONTRATOS_EN_TEXTO[ESQUEMA_REVISION_DE_CLIPS]

describe('el pedido', () => {
  it('🔴 el esquema está registrado y tiene contrato en texto', () => {
    expect(ESQUEMAS_REGISTRADOS).toContain(ESQUEMA_REVISION_DE_CLIPS)
    expect(contrato).toContain('volver_a_generar')
  })
  it('🔴 cada clip con su lámina (la imagen del storyboard) y sus 3 cuadros, en el orden del guion; las medidas van como DATO', () => {
    const t = tareaDeLaRevisionDeClips({ planos: PLANOS, clips: CLIPS, red: 'instagram', formato: 'reel', contrato, intento: 0 })
    expect(t.images).toEqual([
      'https://x.test/lamina-1.jpg', 'https://x.test/c1-inicio.jpg', 'https://x.test/c1-medio.jpg', 'https://x.test/c1-final.jpg',
      'https://x.test/c2-inicio.jpg', 'https://x.test/c2-medio.jpg', 'https://x.test/c2-final.jpg',
      'https://x.test/lamina-3.jpg', 'https://x.test/c3-inicio.jpg', 'https://x.test/c3-medio.jpg', 'https://x.test/c3-final.jpg',
    ])
    expect(t.task).toContain('- imagen 1: LÁMINA APROBADA del plano 1')
    expect(t.task).toContain('Lo que midió ffmpeg en el clip 1:')
    expect(t.task).toContain('NEGRO')
    expect(t.task).toContain('· cámara: travelling lento')
    expect(t.task).toContain('`volver_a_generar`')
    expect(t.task).not.toContain('SEGUNDA revisión')
  })
  it('🔴 segunda revisión: solo los clips que se volvieron a generar, y ya no se ofrece volver a generar', () => {
    const t = tareaDeLaRevisionDeClips({ planos: PLANOS, clips: [clip(2)], red: 'instagram', formato: 'reel', contrato, intento: 1 })
    expect(t.task).toContain('SEGUNDA revisión')
    expect(t.task).not.toContain('- `volver_a_generar`:')
    expect(t.task).toContain('- Clip 2 (plano 2')
    expect(t.task).not.toContain('- Clip 1 (plano 1')
  })
  it('🔴 con más imágenes que el tope: cada clip conserva su lámina, inicio y final; si ni así cabe, el pedido lo dice', () => {
    const muchos = Array.from({ length: 6 }, (_, i) => clip(i + 1))
    const t = tareaDeLaRevisionDeClips({ planos: PLANOS, clips: muchos, red: 'x', formato: 'reel', contrato, intento: 0, max: 18 })
    expect(t.images).toHaveLength(18)
    expect(t.images).not.toContain('https://x.test/c1-medio.jpg')
    expect(t.images).toContain('https://x.test/c6-final.jpg')
    expect(t.task).toContain('van el inicio y el final, sin el medio')
    const chico = tareaDeLaRevisionDeClips({ planos: PLANOS, clips: muchos, red: 'x', formato: 'reel', contrato, intento: 0, max: 7 })
    expect(chico.images).toHaveLength(7)
    expect(chico.task).toContain('no cupo ninguna imagen de los clips 4, 5, 6')
  })
})

describe('la lectura: el agente juzga, el código cuenta', () => {
  const esq = (x: unknown) => procesarSalida(JSON.stringify(x), ESQUEMA_REVISION_DE_CLIPS, 0, 1)
  it('🔴 el esquema solo acepta los 3 veredictos de la sección 11 (ni `reparar` ni `rehacer`)', () => {
    expect(esq({ por_clip: [{ clip: 1, veredicto: 'pasa' }] }).ok).toBe(true)
    expect(esq({ por_clip: [{ clip: 1, veredicto: 'reparar' }] }).ok).toBe(false)
    expect(esq({ por_clip: [{ clip: 1, veredicto: 'rehacer' }] }).ok).toBe(false)
  })
  it('🔴 intento 0: se vuelve a generar SOLO lo marcado con motivo; sin motivo, revisión humana', () => {
    const r = leerRevisionDeClips({ por_clip: [
      { clip: 1, veredicto: 'volver_a_generar', motivo: 'arranca en negro: que abra con la mano en cuadro' },
      { clip: 2, veredicto: 'volver_a_generar', motivo: '' },
      { clip: 3, veredicto: 'pasa', motivo: 'ok' },
    ] }, [1, 2, 3], 0)
    expect(r.volver_a_generar).toEqual([1])
    expect(r.revision_humana).toEqual([2])
    expect(r.por_clip.find((x) => x.clip === 2)?.motivo).toBe('pidió volver a generarlo sin decir qué corregir')
    expect(r.por_clip.every((x) => x.intento === 0)).toBe(true)
    expect(notaParaVolverAGenerar(r.por_clip[0])).toBe('La revisión del clip anterior pidió corregir: arranca en negro: que abra con la mano en cuadro')
  })
  it('🔴 con el tope agotado (intento 1), lo que no pasa va a revisión humana: nunca «se une igual» en silencio', () => {
    expect(TOPE_DE_REPETICIONES_POR_CLIP).toBe(1)
    const r = leerRevisionDeClips({ por_clip: [{ clip: 1, veredicto: 'volver_a_generar', motivo: 'sigue en negro' }] }, [1], 1)
    expect(r.volver_a_generar).toEqual([])
    expect(r.revision_humana).toEqual([1])
    expect(r.por_clip[0].motivo).toBe('se agotó el tope de 1 repetición · sigue en negro')
  })
  it('🔴 un clip sin veredicto usable va a revisión humana; los veredictos de clips que no se revisaron se ignoran; el primero manda', () => {
    const r = leerRevisionDeClips({ por_clip: [{ clip: 9, veredicto: 'pasa' }, { clip: 1, veredicto: 'pasa' }, { clip: 1, veredicto: 'revision_humana' }, { clip: 2, veredicto: 'quizas' }] }, [1, 2], 0)
    expect(r.por_clip.map((x) => [x.clip, x.veredicto])).toEqual([[1, 'pasa'], [2, 'revision_humana']])
    expect(leerRevisionDeClips({}, [1], 0).revision_humana).toEqual([1])
  })
})

describe('las fichas: la pieza llega a la bandeja bloqueada con la ficha del clip (sin parada nueva)', () => {
  it('🔴 una ficha por clip en revisión humana, que lo nombra y dice por qué; todo pasa → ninguna', () => {
    const r = leerRevisionDeClips({ por_clip: [{ clip: 1, veredicto: 'pasa' }, { clip: 2, veredicto: 'revision_humana', motivo: 'la cara cambia a mitad del clip' }] }, [1, 2], 0)
    const f = fichasDeLaRevisionDeClips(r)
    expect(f).toHaveLength(1)
    expect(f[0].que).toBe('el clip 2 necesita revisión humana: la cara cambia a mitad del clip')
    expect(fichasDeLaRevisionDeClips(leerRevisionDeClips({ por_clip: [{ clip: 1, veredicto: 'pasa' }] }, [1], 0))).toEqual([])
    expect(revisionLegible(r)).toContain('- clip 2: revision_humana · la cara cambia a mitad del clip')
  })
})
