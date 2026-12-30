/**
 * 13-dic · Sprint 4 «editor de material grabado» (CC4) · une el material grabado según la lista de cortes ya verificada (`componerCortes`) y guarda
 * el mp4 en el almacén de la oficina. Es el par de `unirClips` (motor-planos) para el material del cliente: los cortes van con `desde`, las tomas
 * de apoyo `encima` y la `cola_s` de la placa. Misma regla del sonido (M6d): si la unión CON la mezcla falla, se une otra vez SIN ella y vuelve el aviso.
 */
import type { Puertos } from '../puertos'
import type { PedidoDeCortes } from './cortes'
import type { MezclaDelUnidor } from './mezcla'

export const VIDEO_SIMULADO_DEL_GRABADO = 'https://dry.invalid/grabado-unido.mp4'

/** 16-dic · en seco = TODO el material (la línea y lo que va encima) es de práctica; con uno real, se une de verdad. La misma regla en el paso (el kit sonoro) */
export function esMaterialDePractica(pedido: Pick<PedidoDeCortes, 'clips' | 'encima'>): boolean {
  const todas = [...pedido.clips.map((c) => c.url), ...pedido.encima.map((e) => e.url)]
  return todas.length > 0 && todas.every((u) => u.startsWith('https://dry.invalid/'))
}

export async function unirElGrabado(
  P: Pick<Puertos, 'video' | 'guardarArchivos'>,
  enc: { id: string; client_id: string },
  pedido: PedidoDeCortes,
  relacion: string,
  resolucion: string,
  ahoraMs: number,
  mezcla?: MezclaDelUnidor,
  /** 22-dic · `limites.video.cuadro_exacto` (APAGADO) */
  cuadro_exacto = false,
): Promise<{ ok: true; video_url: string; aviso_de_sonido?: string } | { ok: false; error: string }> {
  if (esMaterialDePractica(pedido)) return { ok: true, video_url: VIDEO_SIMULADO_DEL_GRABADO }
  if (!P.video?.unir) return { ok: false, error: 'el unidor de video no está conectado' }
  const base = {
    clips: pedido.clips.map((c) => ({ url: c.url, desde: c.desde, segundos: c.segundos, ...(c.audio ? { audio: c.audio } : {}) })),
    relacion,
    resolucion,
    ...(pedido.encima.length ? { encima: pedido.encima } : {}),
    ...(pedido.cola_s > 0 ? { cola_s: pedido.cola_s } : {}),
    ...(cuadro_exacto ? { cuadro_exacto: true as const } : {}),
  }
  const conMezcla = !!mezcla && (mezcla.efectos.length > 0 || mezcla.voz.length > 0 || mezcla.musica !== null)
  let u = await P.video.unir(conMezcla ? { ...base, mezcla } : base)
  let aviso_de_sonido: string | undefined
  if (!u.ok && conMezcla) {
    aviso_de_sonido = `el video sale con el sonido de las tomas, sin los efectos: la mezcla falló (${u.error})`
    u = await P.video.unir(base)
  }
  if (!u.ok) return { ok: false, error: `no se pudo cortar y unir el material grabado: ${u.error}` }
  const nombre = `grabado-unido-${ahoraMs}.mp4`
  const g = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}`, [{ nombre, bytes: u.bytes, tipo: 'video/mp4' }])
  if (!g.ok) return { ok: false, error: `no se pudo guardar el video unido: ${g.error}` }
  return { ok: true, video_url: g.urls[nombre], ...(aviso_de_sonido ? { aviso_de_sonido } : {}) }
}
