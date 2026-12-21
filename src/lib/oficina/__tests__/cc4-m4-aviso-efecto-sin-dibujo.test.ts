/**
 * 21-dic · SPRINT IMPLEMENTAR · M4 (2) · CC4 · decisión de Emilio 21:24Z (raw/refs/RECUPERAR-MEJORAS-SPRINT3-DECISIONES-EMILIO-2026-12-21-LENOVO.md):
 * «mientras un efecto no se dibuje, avisar (nada en silencio)».
 * Auditoría de CC6 (21-dic): «la mesa puede escribir "Efecto: Corte de navaja", el director lo juzga y la tarjeta M7 lo muestra con ✦, pero al componer
 * se ignora sin aviso porque no está en EFECTOS_QUE_SE_DIBUJAN».
 * Ahora cada efecto pedido que no sale en el video deja su aviso en la pieza, una vez por plano y con su motivo. Lo que sí se dibuja no cambia.
 * Agnóstico: dos clientes de rubros distintos (panadería, taller).
 */
import { describe, expect, it } from 'vitest'
import { avisosDeLoQueNoSeDibuja, movimientosDeLaPieza, type PlanoConMovimiento } from '../video/recetas-de-movimiento'
import { armarVideoCompuesto, type EntradaDelVideoCompuesto } from '../video/composicion-del-video'
import { CATALOGO_DE_EFECTOS, EFECTOS_QUE_SE_DIBUJAN, esperaAM12 } from '../video/efectos'
import { disenoDeAnuncio } from '../composicion'

const plano = (n: number, desde: number, hasta: number, ...ids: string[]): PlanoConMovimiento => ({ n, desde, hasta, efectos: ids.map((id) => ({ id })) })

describe('M4 (2) · nada en silencio: lo que no se dibuja se avisa', () => {
  it('🔴 cada efecto del catálogo sin dibujo deja su aviso con el motivo correcto (los 33 de los reels)', () => {
    const sinDibujo = CATALOGO_DE_EFECTOS.filter((r) => !EFECTOS_QUE_SE_DIBUJAN.has(r.id))
    expect(sinDibujo).toHaveLength(33)
    for (const r of sinDibujo) {
      const a = avisosDeLoQueNoSeDibuja({ n: 4, efectos: [{ id: r.id }] })
      expect(a).toHaveLength(1)
      expect(a[0].startsWith(`plano 4: «${r.nombre}»`)).toBe(true)
      expect(a[0]).toContain(esperaAM12(r) ? '(M12): no sale en el video' : 'todavía no tiene dibujo: no sale en el video')
    }
  })
  it('🔴 los motivos: sin dibujo, espera a M12 (separar a la persona o ubicar la cara) y fuera del catálogo', () => {
    expect(avisosDeLoQueNoSeDibuja({ n: 2, efectos: [{ id: 'Blade slice' }, { id: 'Rack focus' }, { id: 'Impact frame' }, { id: 'Confeti dorado' }] })).toEqual([
      'plano 2: «Corte de navaja» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
      'plano 2: «Foco que cambia» necesita separar a la persona del fondo (M12): no sale en el video',
      'plano 2: «Cuadro de impacto» necesita ubicar la cara (M12): no sale en el video',
      'plano 2: el efecto «Confeti dorado» no está en el catálogo: no sale en el video',
    ])
  })
  it('🔴 lo que sí se dibuja no se avisa; el mismo efecto dos veces en el plano (por su id o por su nombre del reel) se avisa una sola vez', () => {
    expect(avisosDeLoQueNoSeDibuja({ n: 1, efectos: [{ id: 'respira' }, { id: 'tipeo' }] })).toEqual([])
    expect(avisosDeLoQueNoSeDibuja({ n: 1, efectos: [{ id: 'billete' }, { id: 'Banknote' }, { id: 'Billete' }] })).toEqual([
      'plano 1: «Billete» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
    ])
    expect(avisosDeLoQueNoSeDibuja({ n: 1 })).toEqual([])
  })
  it('🔴 en la pieza: el aviso va junto a los movimientos que sí salen, plano por plano; el aviso de una receta (efecto con dibujo) queda aparte', () => {
    const m = movimientosDeLaPieza([plano(1, 0, 3, 'respira', 'portada_de_diario'), plano(2, 3, 6, 'palabra_gigante', 'anillo')], [])
    expect(m.dibujados).toEqual([{ n: 1, id: 'respira' }])
    expect(m.avisos).toEqual([
      'plano 1: «Portada de diario» está en el catálogo pero todavía no tiene dibujo: no sale en el video',
      'plano 2: «Palabra gigante» no se dibuja: el plano no tiene texto en pantalla',
      'plano 2: «Anillo que gira» necesita separar a la persona del fondo (M12): no sale en el video',
    ])
    expect(m.animaciones.length).toBeGreaterThan(0)
  })
  it('🔴 llega a los avisos del video compuesto (lo que ve la pieza), en dos rubros distintos', () => {
    for (const [marca, efecto] of [['Panadería La Espiga', 'Comentario que cae'], ['Taller Ruedas', 'Papel que se rasga']] as const) {
      const x: EntradaDelVideoCompuesto = {
        planos: [{ n: 1, texto_en_pantalla: 'Recién hecho', efectos: [{ id: efecto }] }],
        clips: [{ n: 1, cortar_a_s: 5 }],
        relacion: '9:16', resolucion: '720p', nombre_del_video: 'unido.mp4',
        logo: null, firma: marca, subtitulos: null,
        diseno: disenoDeAnuncio({ colors: { primary: '#3D2466', secondary: '#2d1135', accent: '#51d4b4' }, fonts: { family: 'Inter', headline_family: 'Inter' }, brand_handle: marca }, 'semilla'),
      }
      const r = armarVideoCompuesto(x)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      expect(r.avisos).toContain(`plano 1: «${efecto}» está en el catálogo pero todavía no tiene dibujo: no sale en el video`)
      expect(r.pedido.animaciones).toBeUndefined()
    }
  })
})
