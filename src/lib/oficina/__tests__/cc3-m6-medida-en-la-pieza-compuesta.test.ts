/**
 * 22-dic · M6 (CC3) · 🟡 k27 de CC7 a #1404: la medida del sonido también queda en el artefacto cuando la pieza se COMPONE
 * (textos, cierre o subtítulos). Ese camino pasa por `sondearPlanos` → `empezarComposicion` → `pasoDeComposicion`, y las pruebas
 * solo recorrían el unido sin componer. El encargo entero con la mesa, el brazo falso (su `unir` devuelve la medida) y un servicio de render falso. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { datos } from '../ayudas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo } from '../puertos'
import type { Plantilla } from '../tipos'
import type { MedidaDelSonido } from '../video/mezcla'
import type { InfoDelCompuesto } from '../video/motor-composicion'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PLANTILLA_B, brazo, hecho } from './s2-4-arnes'

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const MEDIDA: MedidaDelSonido = {
  abajo_db: 6, video_lufs: -18,
  efectos: [{ i: 0, en_s: 1, toma_lufs: -20, referencia: { lufs: -16, de: 'voz' }, ganancia_db: 0, alcanza: true, medido: { efecto_lufs: -22, referencia_lufs: -16, debajo_db: 6, en_rango: true } }],
}

/** el servicio de render falso: todo sale bien a la primera */
const SERVICIO: PuertoDeComposicionDeVideo = {
  async analizar() { return { ok: true, id: 'an-1' } },
  async analisis() { return { ok: true, estado: 'listo', error: null, resultado: { palabras: [], inicio_de_voz: null, motor: 'whisper', golpes: null, bpm: null, confianza: null, avisos: [] } } },
  async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
  async render() { return { ok: true, estado: 'listo', error: null, segundos_de_render: 42 } },
  async bajar() { return { ok: true, mp4: MP4 } },
} as PuertoDeComposicionDeVideo

const PLANTILLA_C: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), componer: true } } }
const GUION = [
  '## Plano 1 · 0–4 s', 'Rol: captar', 'Se ve: el pan recién salido del horno', 'Producto: sí', 'Movimiento: acercamiento lento', 'Texto en pantalla: Pan del día', 'Foto: ninguna',
  '## Plano 2 · 4–8 s', 'Rol: informar', 'Se ve: una mano parte el pan', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna',
  '## Plano 3 · 8–12 s', 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no', 'Movimiento: cámara fija', 'Texto en pantalla: Reserva hoy', 'Foto: ninguna',
  '## Audio', 'voz en off que invita a pasar', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan',
  '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join('\n')

async function piezaCompuesta(medida: MedidaDelSonido | undefined) {
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  // el unidor devuelve la medida junto con el video (lo que hace el adaptador al leer la cabecera)
  const unir = b.v.unir!
  b.v.unir = async (p) => { const r = await unir(p); return r.ok && medida ? { ...r, medida } : r }
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: PLANTILLA_C })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  M.P.componerVideo = SERVICIO
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: GUION }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  expect(ultima.cuerpo).toMatchObject({ accion: 'esperar_brazo' })
  const n = Number((ultima.cuerpo.turno as { n: number }).n)
  const T0 = new Date('2026-11-18T03:00:00Z').getTime()
  for (const min of [1, 2]) await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-18T02:58:00Z' }], new Date(T0 + min * 60_000))
  return datos(M.encargos.get(id)!.estado_del_motor, 'video') as unknown as { compuesto?: InfoDelCompuesto; medida_del_sonido?: MedidaDelSonido }
}

describe('M6 · la medida en la pieza COMPUESTA (🟡 k27 de CC7)', () => {
  it('🔴 con textos, la pieza pasa por la composición y el artefacto del video conserva la medida que devolvió el unidor', async () => {
    const v = await piezaCompuesta(MEDIDA)
    expect(v.compuesto).toMatchObject({ compuesto: true })
    expect(v.medida_del_sonido).toEqual(MEDIDA)
  })
  it('🔴 sin medida del unidor, compuesta igual y sin la llave', async () => {
    const v = await piezaCompuesta(undefined)
    expect(v.compuesto).toMatchObject({ compuesto: true })
    expect('medida_del_sonido' in v).toBe(false)
  })
})
