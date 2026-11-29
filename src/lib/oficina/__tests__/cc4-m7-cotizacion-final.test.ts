/**
 * Sprint 3 · M7 (CC4 · OK de Emilio al boceto 29-nov 14:07Z) · el dueño aprueba sabiendo cuánto costará el video FINAL de cada propuesta.
 * Reglas que se prueban:
 *  · cada plano de cada propuesta se cotiza en `dry_run` (estimación gratis, etiqueta «:cotizar-final:»), la propuesta suma los suyos;
 *  · un plano que no se cotiza deja a SU propuesta sin cifra (null, con el motivo) y no toca a las demás: nunca se suma a medias ni se adivina;
 *  · nunca lanza (un brazo que revienta = sin cifra);
 *  · la tarjeta lee la cifra de `borrador_video.cotizacion_final` por id; sin ella, «Final —» como hasta hoy.
 */
import { describe, expect, it } from 'vitest'
import { cotizarElFinal, ejecucionDeLaCotizacionFinal } from '../video/cotizacion-final'
import type { PedidoDePlano } from '../video/planos'
import type { Puertos } from '../puertos'
import { propuestasDeLaDecision } from '../../direccion/decisiones-propuestas'

const plano = (propuesta: string, n: number, segundos = 4): PedidoDePlano => ({ n, propuesta, prompt: `plano ${n}`, formato: 'video', segundos, cortar_a_s: segundos, resolucion: '720p', relacion: '9:16', audio: true, fotos: [], foto_no_hallada: null, plano: true, clave: `e1:F1:r1:${propuesta}:final:p${n}`, primer_cuadro: 'texto' } as unknown as PedidoDePlano)
const ENC = { id: 'e1', client_id: 'c1', familia: 'video_mesa' }

type Llamada = { clave: string; ejecucion: string; workflow: string; tope: number }
function brazo(precio: (p: { clave: string; segundos: number }) => number | string | Error) {
  const llamadas: Llamada[] = []
  const P = {
    video: {
      async cotizar(p: { pedido: { clave: string; segundos: number }; tope_usd: number; workflow_id: string; workflow_execution_id: string }) {
        llamadas.push({ clave: p.pedido.clave, ejecucion: p.workflow_execution_id, workflow: p.workflow_id, tope: p.tope_usd })
        const x = precio(p.pedido)
        if (x instanceof Error) throw x
        return typeof x === 'string' ? { ok: false as const, error: x } : { ok: true as const, costo_estimado_usd: x }
      },
    },
  } as unknown as Pick<Puertos, 'video'>
  return { P, llamadas }
}

describe('M7 · la cotización gratis del final de cada propuesta', () => {
  it('cada plano se cotiza con su etiqueta de cotización y la propuesta suma los suyos (4 decimales)', async () => {
    const { P, llamadas } = brazo((p) => p.segundos * 0.26471)
    const c = await cotizarElFinal(P, ENC, { ids: ['P1', 'P2'], pedidos: [plano('P1', 1), plano('P1', 2, 5), plano('P2', 1, 6)], errores: [], resolucion: '720p', tope_usd: 30 })
    expect(c).toEqual({ resolucion: '720p', propuestas: [{ id: 'P1', final_usd: 2.3824, planos: 2 }, { id: 'P2', final_usd: 1.5883, planos: 1 }] })
    expect(llamadas.map((l) => l.ejecucion).sort()).toEqual(['e1:cotizar-final:P1:1', 'e1:cotizar-final:P1:2', 'e1:cotizar-final:P2:1'])
    expect(llamadas.every((l) => l.workflow === 'oficina:video_mesa' && l.tope === 30)).toBe(true)
    expect(ejecucionDeLaCotizacionFinal('e9', 'P3', 4)).toBe('e9:cotizar-final:P3:4')
  })
  it('un plano que no se cotiza deja a SU propuesta sin cifra, con el plano y el motivo; las demás siguen', async () => {
    const { P } = brazo((p) => (p.clave.endsWith('P1:final:p2') ? 'saldo insuficiente' : 1))
    const c = await cotizarElFinal(P, ENC, { ids: ['P1', 'P2'], pedidos: [plano('P1', 1), plano('P1', 2), plano('P2', 1)], errores: [], resolucion: '720p', tope_usd: 30 })
    expect(c.propuestas[0]).toEqual({ id: 'P1', final_usd: null, planos: 2, error: 'el plano 2 no se pudo cotizar: saldo insuficiente' })
    expect(c.propuestas[1]).toEqual({ id: 'P2', final_usd: 1, planos: 1 })
  })
  it('una propuesta sin pedido válido o sin planos queda sin cifra y no se cotiza', async () => {
    const { P, llamadas } = brazo(() => 1)
    const c = await cotizarElFinal(P, ENC, { ids: ['P1', 'P2', 'P3'], pedidos: [plano('P3', 1)], errores: [{ id: 'P1', error: 'los planos no forman un pedido válido: x' }], resolucion: '720p', tope_usd: 30 })
    expect(c.propuestas).toEqual([
      { id: 'P1', final_usd: null, planos: 0, error: 'los planos no forman un pedido válido: x' },
      { id: 'P2', final_usd: null, planos: 0, error: 'la propuesta no trae planos' },
      { id: 'P3', final_usd: 1, planos: 1 },
    ])
    expect(llamadas).toHaveLength(1)
  })
  it('nunca lanza: sin brazo, o con un brazo que revienta, la propuesta queda sin cifra', async () => {
    const sin = await cotizarElFinal({ video: undefined } as unknown as Pick<Puertos, 'video'>, ENC, { ids: ['P1'], pedidos: [plano('P1', 1)], errores: [], resolucion: '720p', tope_usd: 30 })
    expect(sin.propuestas[0]).toMatchObject({ id: 'P1', final_usd: null, error: expect.stringContaining('no está conectado') })
    const { P } = brazo(() => new Error('se cayó la red'))
    const roto = await cotizarElFinal(P, ENC, { ids: ['P1'], pedidos: [plano('P1', 1)], errores: [], resolucion: '720p', tope_usd: 30 })
    expect(roto.propuestas[0]).toEqual({ id: 'P1', final_usd: null, planos: 1, error: 'se cayó la red' })
  })
})

describe('M7 · la tarjeta del dueño lee el final cotizado', () => {
  const motor = (cotizacion_final: unknown) => ({
    artefactos: {
      propuestas_video: { version: 1, datos: { ronda: 1, propuestas: [{ id: 'P1', nombre: 'Uno', guion: { planos: [{ n: 1, desde: 0, hasta: 4 }] } }, { id: 'P2', nombre: 'Dos', guion: { planos: [{ n: 1, desde: 0, hasta: 4 }] } }] } },
      borrador_video: { version: 1, datos: { fase: 'borrador', resolucion: '480p', propuestas: [], costo_usd: 0, omitido: 'apagado', ...(cotizacion_final === undefined ? {} : { cotizacion_final }) } },
    },
  })
  const finales = (m: unknown) => propuestasDeLaDecision({ id: 'e1', brief_id: 'F1' }, m as never, null)!.lista.map((p) => [p.id, p.costo?.final_usd])
  it('por id: la que tiene cifra la muestra; la que quedó sin cifra, null', () => {
    expect(finales(motor({ resolucion: '720p', propuestas: [{ id: 'P2', final_usd: 6.35, planos: 6 }, { id: 'P1', final_usd: null, planos: 1, error: 'x' }] }))).toEqual([['P1', null], ['P2', 6.35]])
  })
  it('sin cotización (encargos de antes, o borrador encendido) o con datos raros: «Final —» (null), nunca una cifra inventada', () => {
    expect(finales(motor(undefined))).toEqual([['P1', null], ['P2', null]])
    expect(finales(motor({ propuestas: [{ id: 'P1', final_usd: '6.35' }] }))).toEqual([['P1', null], ['P2', null]])
    expect(finales(motor('raro'))).toEqual([['P1', null], ['P2', null]])
  })
})
