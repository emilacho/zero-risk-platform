/**
 * 23-dic · SPRINT DE CONEXIÓN · punto 3 de la lista de CC5 · S4-14 (3) la guía de corte en la GRABADA, de PUNTA A PUNTA por el motor (memoria, ensayo, US$ 0).
 * La prueba de camino real (`cc5-s4-14-3-guia-de-corte-camino-real.test.ts`) llega hasta el turno de montar; esta sigue hasta el CIERRE: con la guía encendida
 * el montajista la recibe, monta, se une el video y el encargo se cierra igual que sin ella (la guía es guía, no regla: no frena nada).
 * Recorrido copiado de `video-grabado-con-mesa-oficina.test.ts` (sin tocar ese archivo).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { abrirEncargo, avanzar, recibirResultado } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { PuertoDeComposicionDeVideo, EstadoDelTrabajoDeRender } from '../puertos'
import type { Estado, Plantilla } from '../tipos'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { crearMesaEnMemoria } from './mesa-memoria'
import { brazo, hecho } from './s2-4-arnes'

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
const H = (c: string) => c.repeat(64)
// v1 con palabras con tiempo y un hueco de 1,5 s entre «puerta.» y «Lo»; v2 sin palabras (no se mide)
const PALABRAS_V1 = [{ desde: 0, hasta: 0.4, texto: 'Desde' }, { desde: 0.4, hasta: 0.7, texto: 'hoy' }, { desde: 0.7, hasta: 3.5, texto: 'puerta.' }, { desde: 5, hasta: 12, texto: 'Lo' }, { desde: 12, hasta: 20, texto: 'traemos.' }]
const trans = (id: string, fr: Array<[number, number, string]>, dur: number, palabras: unknown[]) => ({
  video_id: id, huella_del_original: H(id === 'v1' ? 'a' : 'b'), duracion_s: dur, tiene_audio: true,
  texto: JSON.stringify({ version: 'transcripcion.v1', video_id: id, huella_del_original: H(id === 'v1' ? 'a' : 'b'), duracion_s: dur, tiene_audio: true, transcripcion: fr.map(([desde, hasta, texto]) => ({ desde, hasta, texto })), palabras, texto_oido: fr.map((f) => f[2]).join(' ') }),
})
const TRANS = [trans('v1', [[0, 5, 'Desde hoy llegamos a tu puerta.'], [5, 20, 'Lo preparamos y te lo traemos.']], 22, PALABRAS_V1), trans('v2', [[0, 8, 'Cada plato sale recién hecho.']], 18, [])]
const CLIPS = TRANS.map((t) => ({ video_id: t.video_id, nombre: `toma ${t.video_id}`, url: `https://seco.invalid/${t.video_id}.mov`, duracion_s: t.duracion_s, tiene_audio: true, huella_del_original: t.huella_del_original }))
const GUION = (citas: string) => [
  '## Plano 1 · 0–12 s', 'Rol: captar', 'Dice: Desde hoy llegamos a tu puerta.', 'Se ve: la persona habla a cámara en el local', 'Material: v1 0–12 s', 'Producto: no',
  '## Plano 2 · 12–20 s', 'Rol: informar', 'Dice: Lo preparamos y te lo traemos.', 'Se ve: la persona señala el teléfono', 'Material: v1 12–20 s', 'Producto: no',
  '## Plano 3 · 20–36 s', 'Rol: llamado', 'Dice: Cada plato sale recién hecho.', 'Se ve: el plato servido', 'Material: v2 0–16 s', 'Producto: sí',
  '## Pie', 'Desde hoy llegamos a tu puerta.', '## Etiquetas', '#adomicilio', '## Citas', citas,
].join('\n')
const LISTA = {
  duracion_s: 36,
  linea: [{ orden: 1, video_id: 'v1', desde: 0, hasta: 12, para_que: 'plano 1' }, { orden: 2, video_id: 'v1', desde: 12, hasta: 20, para_que: 'plano 2' }, { orden: 3, video_id: 'v2', desde: 0, hasta: 16, para_que: 'plano 3' }],
  encima: [], gancho: { en_s: 0, texto: 'Desde hoy llegamos a tu puerta' }, cierre: { texto: 'Pide por mensaje' }, notas: [], faltantes: [],
}
const TITULO = '## Guía de corte (guía, no regla: tú decides cuándo sirve)'
const conGuia = (v: unknown): Plantilla => ({ ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), ...(v === undefined ? {} : { guia_de_corte: v }) } } } as Plantilla)

/** recorre el encargo entero (hasta el cierre) y devuelve el pedido del montajista y cómo terminó */
async function recorrer(plantilla: Plantilla) {
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4))) })
  M.P.video = { ...b.v, unir: async () => ({ ok: true as const, bytes: MP4 }) } as never
  const S: PuertoDeComposicionDeVideo = {
    async analizar() { return { ok: true, id: 'an-1' } },
    async analisis() { return { ok: false, reintentar: false, error: 'no debería oírse' } as never },
    async rendir() { return { ok: true, id: 'r-1', fonts_faltantes: [] } },
    async render() { return { ok: true, estado: 'listo' as EstadoDelTrabajoDeRender, error: null, segundos_de_render: 20 } },
    async bajar() { return { ok: true, mp4: MP4 } },
  }
  M.P.componerVideo = S
  const P = M.P as unknown as Record<string, unknown>
  P.materialGrabado = async () => ({ clips: CLIPS })
  P.derivados = { leer: async (p: { video_ids: string[]; tipo: string }) => ({ ok: true, derivados: p.tipo === 'transcripcion' ? TRANS.filter((x) => p.video_ids.includes(x.video_id)).map((x) => ({ video_id: x.video_id, texto: x.texto })) : [] }) }

  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_grabado' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR, permitir_apagada: true })
  const id = String(a.cuerpo.encargo_id ?? '')
  const turnos: Array<{ paso: string; task: string }> = []
  let aportes = 0
  let ultima = await avanzar(M.P, id)
  const T0 = Date.now()
  for (let i = 0; i < 80; i++) {
    const t = await M.P.almacen.turnoAbierto(id)
    if (!t) { if (ultima.cuerpo?.accion === 'esperar') { ultima = await avanzar(M.P, id); continue } break }
    let task = String((ultima.cuerpo?.turno as { pedido?: { task?: string } } | undefined)?.pedido?.task ?? '')
    // el turno que abrió el motor por dentro: su pedido llega en la reentrega, como la recibe el proceso operativo
    if (!task && t.tipo === 'agente') task = String(((await avanzar(M.P, id)).cuerpo?.turno as { pedido?: { task?: string } } | undefined)?.pedido?.task ?? '')
    turnos.push({ paso: t.paso, task })
    const tipo = t.paso.split(':')[1] ?? t.paso
    let texto: string | null = null
    if (t.paso.startsWith('mesa:')) {
      if (tipo === 'dirigir') texto = 'Idea rectora: la entrega a domicilio contada por quien cocina.'
      else if (tipo === 'integrar' || tipo === 'devolver_citas') texto = GUION(Array.from({ length: aportes }, (_, k) => `A${k + 2} usé: lo tomé tal cual para el guion`).join('\n'))
      else { aportes++; texto = `Aporte de ${t.agente}: qué toma abre y por qué.` }
    } else if (t.paso === 'montar') texto = JSON.stringify(LISTA)
    else if (t.paso === 'subtitular') texto = JSON.stringify({ palabras: [...task.matchAll(/^(\d+) · (\S+) · /gm)].map((m) => ({ texto: m[2], de: [Number(m[1])], motivo: null })) })
    else if (t.paso === 'mirar_video') texto = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: [1, 2, 3].map((plano) => ({ plano, se_ve: 'la persona hablando' })), para_la_mesa: '' })
    if (texto !== null) ultima = await recibirResultado(M.P, id, t.n, { texto, workflow_execution_id: `ex-${t.n}`, costo_usd: 0 })
    else {
      await sondearVideos(M.P, [{ encargo_id: id, n: t.n, paso: t.paso, inicio: new Date(T0 - 60_000).toISOString() }], new Date(T0 + (i + 1) * 60_000))
      ultima = { estado: 200, cuerpo: { accion: 'esperar' } } as never
    }
  }
  const enc = M.encargos.get(id)!
  return { e: enc.estado_del_motor as Estado, enc, ultima, montar: turnos.find((x) => x.paso === 'montar'), turnos }
}

describe('CC5 · punto 3 · S4-14 (3) la guía de corte en la grabada, de punta a punta por el motor', () => {
  it('🔴 encendida: el montajista recibe la guía con los silencios medidos y el encargo llega al cierre (la guía no frena)', async () => {
    const r = await recorrer(conGuia(true))
    expect(r.montar, r.turnos.map((x) => x.paso).join(' > ')).toBeDefined()
    expect(r.montar!.task).toContain(TITULO)
    expect(r.montar!.task).toContain('- v1 · «toma v1»: 3.5–5 s, 20–22 s')
    expect(r.montar!.task).not.toContain('- v2 · «toma v2»:')
    // la guía va DESPUÉS del material (lo que se mide sale de él) y antes de «Tu trabajo»
    expect(r.montar!.task.indexOf('## El material')).toBeLessThan(r.montar!.task.indexOf(TITULO))
    for (const k of ['lista_de_cortes', 'video', 'chequeos', 'entrega']) expect(r.e.artefactos[k], k).toBeTruthy()
    expect((r.e.artefactos.lista_de_cortes.datos as { verificada?: boolean }).verificada).toBe(true)
    expect(r.enc.dry_run).toBe(true)
    expect(r.ultima.cuerpo).toMatchObject({ accion: 'cerrado' })
    expect(r.ultima.cuerpo?.estado).not.toBe('fallido')
  }, 120_000)
  it('🔴 control · apagada (o no `true`): el montajista recibe su pedido SIN la guía y el encargo cierra igual', async () => {
    for (const v of [undefined, false, 'true', 1]) {
      const r = await recorrer(conGuia(v))
      expect(r.montar?.task ?? '', String(v)).toContain('## El material (2 clips)')
      expect(r.montar?.task ?? '', String(v)).not.toContain('## Guía de corte')
      expect(r.ultima.cuerpo, String(v)).toMatchObject({ accion: 'cerrado' })
      expect(r.ultima.cuerpo?.estado, String(v)).not.toBe('fallido')
      expect(r.e.artefactos.video, String(v)).toBeTruthy()
    }
  }, 240_000)
})
