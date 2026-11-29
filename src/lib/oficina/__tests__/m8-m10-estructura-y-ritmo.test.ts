/**
 * 29-nov · Sprint 3 · M8 (bloques con tiempo) + M10 (planos cortos encadenados y series por etapas) + A3 de OpenMontage (apertura, momento clave, cierre, un solo sello) · CC1.
 * La hoja pide «## Estructura» antes de los planos y una guía de ritmo cuyo largo mínimo de plano sale de la ficha del modelo (nunca pide planos que se paguen de más).
 * Los 3 ganchos como texto de M8 NO van aquí: chocan con la FIRMA «una sola voz de gancho» y esperan la decisión de Lenovo/Emilio. US$ 0: puro.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, REGLA_DEL_GANCHO, ritmoYContinuidad, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { fichaPorOmision } from '../../video/parametros'
import { traducirGuion } from '../video/guion'

const ESTRUCTURA = 'Bloques: Gancho 0–3 s · Problema 3–6 s · Solución 6–12 s · Llamado 12–15 s\nApertura: la olla tapada · Momento clave: plano 3 · Cierre: el bowl servido\nSello: el vapor en espiral · en planos: 1 y 4'
const hoja = (titulo = '## Estructura') => [
  titulo,
  ESTRUCTURA,
  '## Plano 1 · 0–4 s',
  'Se ve: la olla tapada',
  '## Plano 2 · 4–8 s',
  'Se ve: la olla abierta',
  '## Audio', 'olas', '## Pie', 'pie', '## Etiquetas', '#a',
].join('\n')

describe('M8 · la hoja trae «## Estructura»', () => {
  it('🔴 el traductor la guarda tal cual y NO la cuenta como plano', () => {
    const g = traducirGuion(hoja())
    expect(g.ok).toBe(true)
    expect(g.planos).toHaveLength(2)
    expect(g.estructura).toBe(ESTRUCTURA)
  })
  it('acepta «## Arco»; sin la sección no se inventa', () => {
    expect(traducirGuion(hoja('## Arco de la pieza')).estructura).toBe(ESTRUCTURA)
    const sin = traducirGuion(hoja().replace(`## Estructura\n${ESTRUCTURA}\n`, ''))
    expect(sin.ok).toBe(true)
    expect(sin.estructura).toBeUndefined()
  })
})

describe('la convención del guion', () => {
  for (const propuestas of [1, 3]) {
    const c = convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas })
    it(`🔴 ${propuestas} propuesta(s): pide bloques con segundos, apertura/momento clave/cierre y UN sello en 1 o 2 planos, antes del primer plano`, () => {
      expect(c).toContain('## Estructura')
      expect(c).toContain('Bloques: Gancho 0–3 s · Problema … · Solución … · Llamado …')
      expect(c).toContain('Apertura: <la primera imagen> · Momento clave: <el plano de la revelación> · Cierre: <la última imagen>')
      expect(c).toContain('Sello: <UN recurso visual propio de esta pieza, que no sea genérico> · en planos: <1 o 2, no en todos>')
      // el encabezado de la sección (la frase de arranque también nombra «## Estructura»)
      const seccion = c.indexOf('## Estructura   (el arco')
      expect(seccion).toBeGreaterThan(-1)
      expect(seccion).toBeLessThan(c.indexOf('## Plano 1 · 0–3 s'))
      expect(c).toContain(ritmoYContinuidad())
    })
  }
  it('🔴 la regla del gancho único sigue intacta (los ganchos de reserva esperan decisión)', () => {
    const c = convencionDelGuion()
    expect(c).toContain('El Plano 1 es el gancho y hay UNO solo')
    expect(REGLA_DEL_GANCHO).toContain('el guion lleva un solo gancho')
  })
})

describe('M10 · ritmo y continuidad', () => {
  it('🔴 el largo de plano que se pide sale de la ficha del modelo: nunca menos que su mínimo', () => {
    const min = fichaPorOmision().segundos_min
    const t = ritmoYContinuidad()
    expect(t).toContain(`planos cortos encadenados de ${min} a ${min + 1} s`)
    expect(t).toContain(`menos de ${min} s por plano se paga igual que ${min} s`)
  })
  it('con otro modelo (otro mínimo), la guía cambia sola', () => {
    expect(ritmoYContinuidad(5)).toContain('de 5 a 6 s')
    expect(ritmoYContinuidad(5)).not.toContain('de 4 a 5 s')
  })
  it('pide la serie por etapas con el mismo «Se ve:» de base y el ritmo del video corto', () => {
    const t = ritmoYContinuidad()
    expect(t).toContain('serie por etapas: la misma escena en planos seguidos, con el mismo «Se ve:» de base')
    expect(t).toContain('un cambio visual cada 1 a 3 s')
    expect(t).toContain('primer medio segundo')
  })
  it('la guía de etapas no rompe el traductor: «etapa 2 de 4: …» dentro de «Se ve:» llega entero', () => {
    const g = traducirGuion(hoja().replace('Se ve: la olla abierta', 'Se ve: la olla en la hornilla, etapa 2 de 4: el agua hierve'))
    expect(g.planos[1].se_ve).toBe('la olla en la hornilla, etapa 2 de 4: el agua hierve')
  })
})
