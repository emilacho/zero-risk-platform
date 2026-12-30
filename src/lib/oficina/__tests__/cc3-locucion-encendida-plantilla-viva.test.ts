/**
 * 30-dic · ENCENDER LA LOCUCIÓN en `video_mesa` (Emilio dice sí, 18:49 de su hora · Lenovo 17:50Z, ORDEN del 29-dic) · CC3.
 * Condición de Emilio: que el director SEPA que la voz en off está en su caja, cómo y cuándo usarla (la ficha de 5 líneas), y que la use
 * según la pieza, no en todo por obligación. Vara de 3 eslabones, en seco y con la PLANTILLA VIVA (foto de la fila de producción del 30-dic,
 * versión 13, leída solo con GET) más lo que hace la migración `202612212300` (su gemela en código, `conLocucionEncendida`):
 *   1. el director la VE: su pedido de integrar trae la ficha y la línea «Locución:» de cada plano (y nada de eso con la llave apagada);
 *   2. alguien la LEE: lo que escribe en «Locución:» llega a la propuesta y el paso de la voz lo toma (en seco no graba, y lo dice);
 *   3. está en el CAMINO: los dos pasos entran donde la migración los pone sobre la plantilla viva, y sus condiciones se cumplen en ella.
 * Decide el director: una pieza con «Locución: ninguna» en todos sus planos sale sin voz y sin ficha de aviso. US$ 0 · sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { FICHA_DE_LA_LOCUCION, VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Plantilla } from '../tipos'
import { conLocucionEncendida, FUNCION_LOCUCION_PROPUESTAS, type LocucionDeLasPropuestas } from '../video/locucion-de-las-propuestas'
import type { PropuestasDelVideo } from '../video/propuestas'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'
import { brazo, hecho } from './s2-4-arnes'

const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'video-mesa-fila-viva-2026-12-30.json'), 'utf8')) as Plantilla
const ENCENDIDA = conLocucionEncendida(structuredClone(VIVA))!
const funciones = (pl: Plantilla) => pl.pasos.map((p) => p.funcion)

const LINEA_DEL_PLANO = 'Locución: «…» (las palabras EXACTAS que dice la voz en off en este plano'
const CON_VOZ = 'Locución: «Te esperamos con la mesa puesta.»'
/** cada propuesta: con voz en su plano 2, o con «ninguna» (el director decide pieza por pieza) */
const propuesta = (n: number, nombre: string, segundos: number, voz: boolean) =>
  PROPUESTA(n, nombre, segundos).replace('Rol: llamado', `Rol: llamado\n${voz ? CON_VOZ : 'Locución: ninguna'}`)

async function correr(pl: Plantilla, voces: [boolean, boolean, boolean]) {
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: structuredClone(pl) })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = brazo({ estados: (x) => hecho(Number(x.replace('req-', ''))) }).v
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const integrar: string[] = []
  await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') {
      // el pedido de la HOJA es el de integrar (devolver_citas solo pide las citas que faltan, sin la convención)
      if (t.tipo === 'integrar') integrar.push(t.task)
      return { texto: [propuesta(1, 'El vapor', 12, voces[0]), propuesta(2, 'La mesa larga', 15, voces[1]), propuesta(3, 'La puerta', 10, voces[2]), '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
    }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 160)
  const e = M.encargos.get(id)!.estado_del_motor
  return {
    integrar,
    pv: e.artefactos.propuestas_video?.datos as unknown as PropuestasDelVideo | undefined,
    voz: e.artefactos[FUNCION_LOCUCION_PROPUESTAS]?.datos as unknown as LocucionDeLasPropuestas | undefined,
    fichasDeLaVoz: e.fichas.filter((f) => /locuci/i.test(`${f.donde ?? ''} ${f.que ?? ''}`)),
  }
}

describe('locución encendida sobre la plantilla viva · 1. el director la VE en su caja', () => {
  it('🔴 encendida: el pedido de integrar trae la ficha de 5 líneas (qué, para qué, cómo, resultado, quién) y la línea «Locución:» del plano', async () => {
    const { integrar } = await correr(ENCENDIDA, [true, false, false])
    expect(integrar.length).toBeGreaterThan(0)
    for (const tarea of integrar) {
      expect(tarea).toContain(FICHA_DE_LA_LOCUCION)
      expect(tarea).toContain(LINEA_DEL_PLANO)
    }
    for (const linea of ['- Qué es:', '- Para qué sirve:', '- Cómo se usa normalmente:', '- Qué resultado da:', '- Quién la ejecuta:']) expect(FICHA_DE_LA_LOCUCION).toContain(linea)
  })
  it('🔴 la ficha describe y no obliga: dice que la pieza puede ir sin voz y no trae reglas de uso', () => {
    expect(FICHA_DE_LA_LOCUCION).toContain('Una pieza también puede ir sin voz')
    expect(FICHA_DE_LA_LOCUCION).not.toMatch(/obligatori|\bsiempre\b|\bdebe|nunca|solo en|di por qué|decide tú si/i)
  })
  it('🔴 apagada (la plantilla viva tal como está hoy): ni la ficha ni la línea «Locución:»', async () => {
    const { integrar } = await correr(VIVA, [true, false, false])
    expect(integrar.length).toBeGreaterThan(0)
    for (const tarea of integrar) {
      expect(tarea).not.toContain(FICHA_DE_LA_LOCUCION)
      expect(tarea).not.toContain(LINEA_DEL_PLANO)
    }
  })
  it('🔴 la llave enciende solo con `true` exacto: «true» escrito, 1 o false no la muestran', async () => {
    for (const valor of ['true', 1, false]) {
      const pl = { ...VIVA, limites: { ...VIVA.limites, video: { ...(VIVA.limites.video as Record<string, unknown>), locucion: valor } } } as Plantilla
      const { integrar } = await correr(pl, [true, false, false])
      expect(integrar.length, String(valor)).toBeGreaterThan(0)
      for (const tarea of integrar) expect(tarea, String(valor)).not.toContain(FICHA_DE_LA_LOCUCION)
    }
  })
})

describe('locución encendida sobre la plantilla viva · 2. alguien la LEE y el director decide pieza por pieza', () => {
  it('🔴 lo que el director escribe en «Locución:» llega a su propuesta; la que dice «ninguna», no lleva voz', async () => {
    const { pv } = await correr(ENCENDIDA, [true, false, false])
    expect(pv?.propuestas).toHaveLength(3)
    const voces = pv!.propuestas.map((p) => p.guion.planos.map((x) => x.locucion ?? null))
    expect(voces[0]).toContain('Te esperamos con la mesa puesta.')
    expect(voces[1].filter(Boolean)).toEqual([])
    expect(voces[2].filter(Boolean)).toEqual([])
  })
  it('🔴 el paso de la voz la toma: en seco no graba y lo dice (no «ninguna propuesta trae locución»)', async () => {
    const { voz } = await correr(ENCENDIDA, [true, false, false])
    expect(voz).toMatchObject({ hay_locucion: false, causa: 'en seco no se graba la voz', simulado: true })
  })
  it('🔴 todas con «ninguna»: la pieza va sin voz, sin aviso y sin ficha (no se narra por obligación)', async () => {
    const { voz, fichasDeLaVoz } = await correr(ENCENDIDA, [false, false, false])
    expect(voz).toMatchObject({ hay_locucion: false, causa: 'ninguna propuesta trae locución' })
    expect(voz?.simulado).toBeUndefined()
    expect(fichasDeLaVoz).toEqual([])
  })
})

describe('locución encendida sobre la plantilla viva · 3. está en el CAMINO (lo que hace `202612212300`)', () => {
  it('🔴 las condiciones de la migración se cumplen en la plantilla viva', () => {
    const f = funciones(VIVA)
    const video = VIVA.limites.video as Record<string, unknown>
    expect(typeof video).toBe('object')
    expect('locucion' in video).toBe(false)
    expect(f.filter((x) => x === 'locucion' || x === FUNCION_LOCUCION_PROPUESTAS)).toEqual([])
    expect(f.filter((x) => x === 'borrador_video')).toHaveLength(1)
    expect(f.filter((x) => x === 'aprobar_propuestas')).toHaveLength(1)
    expect(f.indexOf('imagenes_clave')).toBeLessThan(f.indexOf('borrador_video'))
    expect(f.indexOf('borrador_video')).toBeLessThan(f.indexOf('aprobar_propuestas'))
  })
  it('🔴 la voz de las propuestas va justo antes del borrador y la final justo después de la aprobación; lo demás queda igual', () => {
    const f = funciones(ENCENDIDA)
    expect(f[f.indexOf('borrador_video') - 1]).toBe(FUNCION_LOCUCION_PROPUESTAS)
    expect(f[f.indexOf('aprobar_propuestas') + 1]).toBe('locucion')
    expect(f.filter((x) => x !== 'locucion' && x !== FUNCION_LOCUCION_PROPUESTAS)).toEqual(funciones(VIVA))
    expect(ENCENDIDA.pasos.filter((p) => p.funcion === 'locucion' || p.funcion === FUNCION_LOCUCION_PROPUESTAS).map((p) => p.tope_usd)).toEqual([0, 0])
    expect((ENCENDIDA.limites.video as Record<string, unknown>).locucion).toBe(true)
    const { locucion: _l, ...resto } = ENCENDIDA.limites.video as Record<string, unknown>
    expect(resto).toEqual(VIVA.limites.video)
  })
})
