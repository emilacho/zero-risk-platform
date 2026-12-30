/**
 * 13-dic · Sprint 4 «editor de material grabado» (CC4) · el paso de código `cortar_y_componer` de la plantilla `video_grabado` (de CC1).
 * Diseño acordado con CC1 en su PLAN (raw/tasks/2026-12-13-PLAN-CC1-sprint4-el-montajista.md, 13-dic):
 *  1. lee `lista_de_cortes` (verificada por `verificar_cortes`), `material_grabado`, `transcripciones` y `descripciones`;
 *  2. verifica lo exacto y arma el pedido (`componerCortes`) y une con el unidor (`unirElGrabado`), US$ 0;
 *  3. deja el artefacto `video` IGUAL que el paso que une de `video_mesa` con el subtitulado de E2 encendido (`por_subtitular` + `oido` +
 *     `subtitulado_pendiente`), así los dos pasos de E2 (`subtitular`, `componer_subtitulos`) corren tal cual. Lo propio del grabado va al lado:
 *     `locucion` (los `dice`: la referencia con la que corrige el agente), `caras` (para que los subtítulos no las tapen) y la relación.
 *  El gancho y la placa van como `editado` de la composición: se dibujan tal cual, sin leer un guion (el grabado no tiene).
 */
import { datos } from '../ayudas'
import type { ResultadoDePaso } from '../motor'
import type { Puertos } from '../puertos'
import type { Estado, Plantilla } from '../tipos'
import { componerCortes, leerListaDeCortes, materialDeLosArtefactos, sonidoDeLaLista, VERSION_DE_LA_LISTA_DE_CORTES, type CaraEnPantalla } from './cortes'
import { musicaPropiaEncendida } from './audio-del-clip'
import { cuadroExactoEncendido } from './cuadro-exacto'
import { mezclaDeLaPieza, refuerzoDeLosEfectos, sonidoEncendido } from './mezcla'
import { efectosVanDespues } from './efectos-mirando'
import { empezarComposicion, type ComposicionGuardada, type VideoUnido } from './motor-composicion'
import { esMaterialDePractica, unirElGrabado } from './motor-grabado'
import { audiosParaElCorte } from './eleccion-de-limpieza'
import { resolucionDeLaVersion } from './cambio'
import type { OidoDeLaPieza } from './subtitulado'

export const FUNCION_CORTAR_Y_COMPONER = 'cortar_y_componer'
export const ARTEFACTOS_DEL_GRABADO = { lista: 'lista_de_cortes', material: 'material_grabado', transcripciones: 'transcripciones', descripciones: 'descripciones' } as const
export const RELACION_DEL_GRABADO_POR_OMISION = '9:16'
export const RESOLUCION_DEL_GRABADO_POR_OMISION = '720p'

/** lo que el paso deja en el artefacto `video` (la forma de `VideoDelEncargo` del paso que une, más lo propio del grabado) */
export interface VideoDelGrabado {
  request_id: string
  status: 'completed'
  simulado: boolean
  video_url: string
  url_proveedor: null
  copia: 'bucket' | 'simulada'
  costo_usd: 0
  costo_estimado_usd: 0
  expires_at: null
  enviado_en: string
  terminado_en: string
  aviso: string | null
  planos: Array<{ n: number; request_id: string; costo_usd: number; video_url: string }>
  por_subtitular: true
  oido: OidoDeLaPieza
  subtitulado_pendiente: ComposicionGuardada
  /** lo que dice cada corte, en orden: la «Locución» del grabado */
  locucion: string | null
  /** las caras que se ven, en segundos del reel */
  caras: CaraEnPantalla[]
  relacion: string
  resolucion: string
  /** segundos de la línea y total con la placa */
  linea_s: number
  total_s: number
}

const texto = (x: unknown, defecto: string): string => (typeof x === 'string' && x.trim() ? x.trim() : defecto)

export async function cortarYComponer(
  P: Pick<Puertos, 'video' | 'guardarArchivos' | 'ahora'>,
  enc: { id: string; client_id: string; estado_del_motor: Estado },
  pl: Pick<Plantilla, 'limites'>,
): Promise<{ res: ResultadoDePaso; fallido?: string }> {
  const e = enc.estado_del_motor
  const crudo = datos(e, ARTEFACTOS_DEL_GRABADO.lista)
  if (!crudo) return { res: { costo_usd: 0 }, fallido: 'el encargo no tiene la lista de cortes' }
  if (crudo.verificada !== true) return { res: { costo_usd: 0 }, fallido: 'la lista de cortes no pasó la verificación' }
  // 16-dic · la lista la guarda `verificar_cortes` (CC1) SIN `version`: el artefacto ES la lista v1. Si trae otra versión, esa gana y no se lee.
  const l = leerListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, ...crudo })
  if (!l.ok) return { res: { costo_usd: 0 }, fallido: `la lista de cortes no se puede leer: ${l.errores.join(' · ')}` }
  const material = materialDeLosArtefactos(datos(e, ARTEFACTOS_DEL_GRABADO.material), datos(e, ARTEFACTOS_DEL_GRABADO.transcripciones), datos(e, ARTEFACTOS_DEL_GRABADO.descripciones))
  const c = componerCortes(l.lista, material)
  if (!c.ok) return { res: { costo_usd: 0 }, fallido: `la lista de cortes no se puede ejecutar: ${c.errores.join(' · ')}` }
  // 23-dic · SPRINT DE CONEXIÓN (d) (CC5, visto de CC4 16:29Z) · la voz elegida por el editor: cada corte de una toma con «suave» o «limpia» lleva su
  // `audio` (la dirección sale SIEMPRE de la medida de CC3, nunca de la lista). Solo con `limites.video.limpiar_voz` en `true`; sin medida o sin elección, el
  // pedido queda igual que hoy. Import diferido: `limpieza-de-voz` ya importa este archivo.
  const lim = await import('./limpieza-de-voz')
  const porUrl = lim.limpiezaEncendida(pl) ? audiosParaElCorte(crudo, datos(e, lim.ARTEFACTO_LIMPIEZA_DE_VOZ)) : {}
  const k = Object.keys(porUrl).length ? { ...c.composicion, pedido: { ...c.composicion.pedido, clips: lim.conElAudioElegido(c.composicion.pedido.clips, porUrl) } } : c.composicion

  const lv = (pl.limites?.video ?? {}) as { relacion?: unknown; resolucion?: unknown }
  const relacion = texto(lv.relacion, RELACION_DEL_GRABADO_POR_OMISION)
  // 30-dic · S4-14 (9) · la vista previa de un cambio se arma a 540p (la marca viene en el `rearmado`)
  const resolucion = resolucionDeLaVersion(e, texto(lv.resolucion, RESOLUCION_DEL_GRABADO_POR_OMISION))
  const ahora = P.ahora()
  // 16-dic · M6d · el sonido del grabado: los efectos de cada corte (`sonido` de la lista) con el kit del cliente, igual que `video_mesa`.
  // En seco (material de práctica) no se pide el kit. Si la mezcla no se puede armar, se une con el sonido de las tomas y queda el aviso.
  const enSeco = esMaterialDePractica(k.pedido)
  const sd = sonidoDeLaLista(l.lista)
  const brazo = P.video
  const son = enSeco ? { avisos: [] as string[] } : await mezclaDeLaPieza({ encendido: sonidoEncendido(pl), musicaPropia: musicaPropiaEncendida(pl), refuerzo: refuerzoDeLosEfectos(pl), efectos_despues: efectosVanDespues(pl as Plantilla, sonidoEncendido(pl)), planos: sd.planos, clips: sd.clips, ...(brazo?.kitSonoro ? { kit: () => brazo.kitSonoro!(enc.client_id) } : {}) })
  const u = await unirElGrabado(P, enc, k.pedido, relacion, resolucion, ahora.getTime(), son.mezcla, cuadroExactoEncendido(pl))
  if (!u.ok) return { res: { costo_usd: 0 }, fallido: u.error }
  const aviso = avisoDelSonidoDelGrabado({ aviso: son.aviso, avisos: [...sd.avisos, ...son.avisos] }, u.aviso_de_sonido)

  const iso = ahora.toISOString()
  const request_id = `grabado-${enc.id}`
  const planos = [{ n: 1, request_id, costo_usd: 0, video_url: u.video_url }]
  const unido: VideoUnido = { ok: true, status: 'completed', video_url: u.video_url, url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso, planos }
  // la pieza entera es UN clip ya unido (con la placa): la composición lo dibuja con el gancho, la placa y los subtítulos que corrija el agente
  const pendiente: ComposicionGuardada = {
    ...empezarComposicion(unido, [{ n: 1, cortar_a_s: k.total_s }], false, ahora),
    editado: { textos: k.textos, cierre: k.cierre ? { desde: k.cierre.desde, titular: k.cierre.texto } : null },
  }
  const simulado = u.video_url.startsWith('https://dry.invalid/')
  const video: VideoDelGrabado = {
    request_id, status: 'completed', simulado, video_url: u.video_url, url_proveedor: null, copia: simulado ? 'simulada' : 'bucket',
    costo_usd: 0, costo_estimado_usd: 0, expires_at: null, enviado_en: iso, terminado_en: iso, aviso: unido.aviso, planos,
    por_subtitular: true, oido: k.oido, subtitulado_pendiente: pendiente,
    locucion: k.locucion, caras: k.caras, relacion, resolucion, linea_s: k.linea_s, total_s: k.total_s,
  }
  return { res: { costo_usd: 0, artefacto: video as unknown as Record<string, unknown> } }
}

/** lo que el dueño debe saber del sonido (la misma regla que `avisoDelSonido` de `video_mesa`; aquí aparte para no importar el orquestador) */
export function avisoDelSonidoDelGrabado(son: { aviso?: string; avisos: string[] }, falloAlUnir?: string): string | null {
  const partes = [falloAlUnir ?? son.aviso]
  if (son.avisos.length) partes.push(`${son.avisos.length} efecto(s) de la lista no entraron: ${son.avisos.join(' · ')}`)
  return partes.filter(Boolean).join(' · ') || null
}
