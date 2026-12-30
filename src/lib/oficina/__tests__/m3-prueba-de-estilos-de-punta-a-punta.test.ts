/**
 * 29-dic · M3 · LA VARA DE 3 ESLABONES de la prueba de estilos (CC2 · Lenovo 29-dic 06:30Z «las 9 sin vara: cada dueño las conecta YA») · certifica CC6/CC7.
 * Por el MOTOR, con la plantilla VIVA (`VIDEO_MESA_ENCENDIDA`: mesa → imagenes_clave → borrador → aprobar_propuestas → imagenes_clave_final → revisar → pedido → video)
 * y proveedores falsos. US$ 0. Sin `dry_run`: en seco las imágenes salen simuladas y la prueba no se dibuja (eso también se fija abajo).
 *  · LO VE (el dueño): la tarjeta de propuestas que lee el tablero (`propuestasDeLaDecision`) trae el mismo plano en los 3 estilos, con su imagen;
 *  · LO LEE (el generador y el brazo): el dueño aprueba por la MISMA ruta del tablero (`propuestas-aprobar`) con OTRO estilo → cada imagen clave FINAL
 *    se pide con la capa de ese estilo y la escena igual, y cada clip del brazo arranca de esa imagen clave;
 *  · CADA CAMINO: apagada (como nace), igual que hoy aunque el dueño mande un estilo; mismo estilo que la propuesta, igual que hoy; en seco, sin prueba.
 * Lo que falta fuera del código: la pantalla que muestra la prueba y manda `estilo` (espera el boceto que Emilio apruebe · CC5).
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { propuestasDeLaDecision } from '@/lib/direccion/decisiones-propuestas'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo, type Respuesta } from '../orquestador'
import { recibirVideo } from '../orquestador-video'
import { VIDEO_MESA_ENCENDIDA } from '../plantillas/video-mesa'
import type { PuertoDeVideo } from '../puertos'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { propuestasAprobar } from '../tablero/propuestas'
import type { Plantilla } from '../tipos'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { CALIDAD_DE_IMAGEN_CLAVE, PASO_IMAGENES_CLAVE_FINAL, PASO_REVISAR_IMAGENES_CLAVE, type ImagenesClave } from '../video/imagen-clave'
import { PASO_MIRAR_VIDEO } from '../video/mirada'
import type { PedidoDePlano } from '../video/planos'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { PROPUESTA } from './sprint2-hoja-de-planos-y-propuestas.test'
import { ALMACEN } from './s2-4-arnes'

const receta = (clave: string) => CATALOGO_DE_ESTILOS.find((x) => x.clave === clave)!.receta.trim()
// la plantilla viva, con la prueba encendida (o no) y sin el borrador en video (gasta y no es lo que se mide aquí)
const plantilla = (prueba: boolean): Plantilla => {
  const L = VIDEO_MESA_ENCENDIDA.limites as unknown as Record<string, unknown>
  return {
    ...VIDEO_MESA_ENCENDIDA,
    limites: {
      ...VIDEO_MESA_ENCENDIDA.limites,
      imagen_clave: { ...((L.imagen_clave ?? {}) as Record<string, unknown>), prueba_de_estilos: { encendido: prueba } },
      video: { ...((L.video ?? {}) as Record<string, unknown>), borrador: { ...(((L.video as Record<string, unknown>)?.borrador ?? {}) as Record<string, unknown>), activo: false } },
    },
  } as Plantilla
}
// cada propuesta con su estilo del catálogo (la mesa pone uno distinto por propuesta)
const conEstilo = (md: string, clave: string) => md.replace('## Audio', `## Estilo\nEstilo: ${clave}\n## Audio`)
const TRES = [conEstilo(PROPUESTA(1, 'El vapor', 12), 'cine'), conEstilo(PROPUESTA(2, 'La mesa larga', 15), 'documental'), conEstilo(PROPUESTA(3, 'La puerta', 10), 'foto_producto')].join('\n')
const REV_BIEN = JSON.stringify({ coincide: true, por_plano: [{ plano: 1, coincide: true, correccion: '' }, { plano: 2, coincide: true, correccion: '' }], para_la_mesa: '' })
const MIRADA_BIEN = JSON.stringify({ coincide: true, orden_respetado: true, faltantes: [], por_plano: [{ plano: 1, se_ve: 'el pan' }, { plano: 2, se_ve: 'la puerta' }], para_la_mesa: '' })

async function hastaElDueno(prueba: boolean, dry_run = false) {
  const pl = plantilla(prueba)
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  const pedidos: PedidoDePlano[] = []
  const encuadres: string[] = []
  let k = 0
  const brazo: PuertoDeVideo = {
    async cotizar() { return { ok: true, costo_estimado_usd: 1.06, costo_lista_usd: 1.06 } },
    async enviar(p) { k++; pedidos.push(p.pedido as unknown as PedidoDePlano); return { ok: true, request_id: `req-${k}`, status: 'queued', costo_estimado_usd: 1.06, simulado: false } },
    async estado(id) { return { ok: true, terminal: true, status: 'completed', video_url: `${ALMACEN}/videos/${id}.mp4`, url_proveedor: null, costo_usd: 1.06, expires_at: null, copia: 'bucket', aviso: null } as never },
    async encuadrar(p) { encuadres.push(p.url); return { ok: true as const, bytes: Buffer.from('jpg') } },
    async unir() { return { ok: true as const, bytes: Buffer.from('mp4') } },
  }
  M.P.video = brazo
  M.P.sacarCuadros = async () => ({ duracion_s: 12, cuadros: [], senales: undefined }) as never
  M.P.jefatura = async () => ({ estado: 'esperando', review_id: 'rev-1' }) as never
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const responder = (t: Turno) => {
    if (t.paso === PASO_REVISAR_IMAGENES_CLAVE) return { texto: REV_BIEN, costo_usd: 0.11 }
    if (t.paso === PASO_MIRAR_VIDEO) return { texto: MIRADA_BIEN, costo_usd: 0.12 }
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: tres caminos para el pan.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: [TRES, '# Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé'].join('\n') }
    return { texto: `Respuesta de ${t.agente}.` }
  }
  const { ultima } = await jugar(M, id, a, responder, 120)
  const motor = () => M.encargos.get(id)!.estado_del_motor
  const tarjeta = () => propuestasDeLaDecision({ id, brief_id: 'F1-S1-ig-r1' }, motor() as never, pl.pasos as never)!
  const prompts = () => M.llamadas.imagenCalidades.map((x) => ({ prompt: x.prompt, quality: x.quality }))
  // el dueño aprueba por la MISMA ruta del tablero y el encargo sigue hasta la jefatura (el brazo contesta en el acto)
  const aprobar = async (cuerpo: Record<string, unknown>) => {
    const desde = M.llamadas.imagenCalidades.length
    const ctx = { db: { from: () => { throw new Error('el tablero no lee la base aquí') } }, puertos: () => M.P, ahora: () => new Date('2026-12-29T08:00:00Z') }
    const s = await propuestasAprobar(ctx as never, { cuerpo: { encargo_id: id, ronda: 1, ...cuerpo }, reviewer: 'emilio' } as never)
    expect(s.status).toBe(200)
    let r = (s.despertar ? { status: 200, cuerpo: { accion: 'esperar', turno: s.despertar.turno } } : { status: 200, cuerpo: { accion: 'nada' } }) as Respuesta
    r = (await jugar(M, id, r, responder, 60)).ultima
    for (let vez = 0; vez < 3 && r.cuerpo.accion === 'esperar_brazo'; vez++) {
      const n = Number((r.cuerpo.turno as { n: number }).n)
      r = await recibirVideo(M.P, id, n, { ok: true, status: 'completed', video_url: `${ALMACEN}/videos/final-${vez}.mp4`, url_proveedor: null, costo_usd: 2.12, expires_at: null, copia: 'bucket', aviso: null })
      r = (await jugar(M, id, r, responder, 60)).ultima
    }
    return { finales: M.llamadas.imagenCalidades.slice(desde).map((x) => ({ prompt: x.prompt, quality: x.quality })), fin: r }
  }
  return { M, id, ultima, motor, tarjeta, prompts, aprobar, pedidos, encuadres }
}

describe('M3 · la vara de 3 eslabones por el motor, con la plantilla viva', () => {
  it('🔴 LO VE el dueño: el borrador para en el dueño y la tarjeta del tablero trae el plano 1 de P1 en los 3 estilos de las propuestas, cada uno con su imagen', async () => {
    const T = await hastaElDueno(true)
    expect(T.ultima.cuerpo).toMatchObject({ accion: 'esperar_dueno' })
    expect(await T.M.P.almacen.turnoAbierto(T.id)).toMatchObject({ tipo: 'dueno', paso: 'aprobar_propuestas' })
    const pe = T.tarjeta().prueba_de_estilos!
    expect(pe).toMatchObject({ propuesta: 'P1', plano: 1 })
    expect(pe.versiones.map((v) => [v.clave, v.propuesta])).toEqual([['cine', 'P1'], ['documental', 'P2'], ['foto_producto', 'P3']])
    expect(pe.versiones.every((v) => /^https:\/\//.test(v.imagen_url))).toBe(true)
    // las 3 versiones son 3 pedidos al generador: la MISMA escena, la capa de cada estilo, a la calidad del borrador
    const prueba = T.prompts().filter((x) => x.prompt.includes('Style layer:'))
    expect(prueba.map((x) => /Style layer: (.*)/.exec(x.prompt)?.[1])).toEqual([receta('cine'), receta('documental'), receta('foto_producto')])
    expect(prueba.every((x) => x.quality === CALIDAD_DE_IMAGEN_CLAVE.borrador.quality)).toBe(true)
    expect(new Set(prueba.map((x) => /Scene: (.*)/.exec(x.prompt)?.[1])).size).toBe(1)
  })
  it('🔴 LO LEE el generador y el brazo: aprueba P1 (cine) eligiendo DOCUMENTAL → cada imagen clave final lleva la capa de documental y cada clip arranca de esa imagen clave', async () => {
    const T = await hastaElDueno(true)
    const { finales, fin } = await T.aprobar({ propuesta_id: 'P1', estilo: 'documental' })
    expect(T.motor().artefactos.aprobacion_propuestas?.datos).toMatchObject({ estado: 'aprobada', propuesta_id: 'P1', estilo: 'documental' })
    expect(finales.length).toBe(2)
    for (const x of finales) {
      expect(x.quality).toBe(CALIDAD_DE_IMAGEN_CLAVE.final.quality)
      expect(x.prompt).toContain(`Style layer: ${receta('documental')}`)
      expect(x.prompt).not.toContain(receta('cine'))
      expect(x.prompt).toMatch(/^Scene: /m)
    }
    const ic = T.motor().artefactos[PASO_IMAGENES_CLAVE_FINAL]?.datos as unknown as ImagenesClave
    expect(ic.fase).toBe('final')
    expect(ic.planos.map((p) => !!p.url)).toEqual([true, true])
    // cada clip arranca de SU imagen clave final (la que se pidió con la capa de documental): el brazo la recibe encuadrada como su foto
    expect(T.pedidos.length).toBe(2)
    expect(T.encuadres.slice(-2)).toEqual(ic.planos.map((p) => p.url))
    expect(T.pedidos.every((p) => p.fotos.length === 1 && p.fotos[0].includes('/encuadres/p'))).toBe(true)
    expect(fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 CAMINO · eligió el MISMO estilo de su propuesta: las imágenes finales son las de hoy (el prompt de la mesa, sin capa nueva)', async () => {
    const hoy = await hastaElDueno(true)
    const sin = await hoy.aprobar({ propuesta_id: 'P1' })
    const igual = await (await hastaElDueno(true)).aprobar({ propuesta_id: 'P1', estilo: 'cine' })
    expect(igual.finales).toEqual(sin.finales)
    expect(igual.finales.some((x) => x.prompt.includes('Style layer:'))).toBe(false)
  })
  it('🔴 CAMINO · APAGADA (como nace): no hay prueba en la tarjeta ni pedidos de más, y lo que mande el dueño se ignora: las finales salen como hoy', async () => {
    const T = await hastaElDueno(false)
    expect(T.tarjeta().prueba_de_estilos).toBeUndefined()
    expect(T.prompts().some((x) => x.prompt.includes('Style layer:'))).toBe(false)
    const conEstiloElegido = await T.aprobar({ propuesta_id: 'P1', estilo: 'documental' })
    const sinElegir = await (await hastaElDueno(false)).aprobar({ propuesta_id: 'P1' })
    expect(conEstiloElegido.finales).toEqual(sinElegir.finales)
    expect(conEstiloElegido.fin.cuerpo.accion).toBe('esperar_jefatura')
  })
  it('🔴 CAMINO · en seco: la prueba sale entera con imágenes SIMULADAS, a US$ 0, y la tarjeta la muestra igual (así se ensaya la pantalla sin gastar)', async () => {
    const T = await hastaElDueno(true, true)
    const pe = T.tarjeta().prueba_de_estilos!
    expect(pe.versiones.map((v) => v.clave)).toEqual(['cine', 'documental', 'foto_producto'])
    expect(pe.versiones.every((v) => v.imagen_url.startsWith('https://dry.test/'))).toBe(true)
    expect((T.motor().artefactos.imagenes_clave?.datos as unknown as { prueba_de_estilos: { costo_usd: number } }).prueba_de_estilos.costo_usd).toBe(0)
    expect(T.M.gastos.filter((g) => g.concepto === 'imagen').reduce((s, g) => s + (Number(g.cost_usd) || 0), 0)).toBe(0)
  })
})
