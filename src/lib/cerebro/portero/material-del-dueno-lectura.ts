/**
 * EL MATERIAL DEL DUEÑO · lectura por el portero (encargo 19 · Fase B · visto de Emilio 01-dic). SOLO LECTURA, US$ 0, sin modelo.
 * Índice y entrega por número, junto a `portero/videos`: el estudio pide la lista numerada o UN clip por número y recibe el original
 * ENTERO (dirección firmada que caduca) con sus derivados (transcripción · descripción) — los vigentes con su texto completo y los
 * retirados DECLARADOS con su motivo (el que lee sabe si el derivado es de la versión viva del clip).
 * Cliente sin material: lista vacía y LO DICE (no se frena nada: el estudio produce con IA). La regla de personas viaja en cada clip.
 */
import type { Consulta, Fila } from '../consulta'

export const TIPO_DE_MATERIAL_DUENO = 'material_dueno'
export const CLASE_DE_DERIVADO_DE_CLIP = 'derivado_de_clip'
export const LIMITE_DE_MATERIAL = 500

export interface DerivadoVisto {
  ficha_id: string
  tipo: string
  vigente: boolean
  retirado_en: string | null
  motivo_retirada: string | null
  sacado_por: { oficina: string | null; agente: string | null }
  cuando: string | null
  huella_del_original: string | null
  /** el texto ENTERO viaja solo en la entrega por número (en el índice sería un muro) */
  texto?: string
}

export interface ClipDelDueno {
  numero: number
  video_id: string
  nombre: string
  fecha_grabacion: string | null
  fecha_entrega: string | null
  bytes: number | null
  duracion_s: number | null
  nota: string | null
  huella: string | null
  regla_personas: string | null
  archivo_url: string | null
  archivo_url_detalle?: string
  derivados: DerivadoVisto[]
  derivados_retirados: number
}

const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const numero = (v: unknown): number | null => { const n = Number(v); return Number.isFinite(n) ? n : null }

const COLUMNAS = ['id', 'post_id', 'posted_at', 'created_at', 'bytes', 'duracion_s', 'caption', 'hash_archivo', 'path', 'metricas', 'estado']
const COLUMNAS_DE_DERIVADO = ['id', 'atributo', 'contenido', 'retirada_en', 'motivo_retirada', 'observado_en', 'provenance_tag']

function derivadoDe(f: Fila, conTexto: boolean): { videoId: string; d: DerivadoVisto } | null {
  const m = String(f.atributo ?? '').match(/^clip:([0-9a-f-]{36}):(\w+)$/i)
  if (!m) return null
  const prov = (f.provenance_tag as Fila | null) ?? {}
  const datos = ((prov as Fila).datos ?? {}) as Fila
  const sacado = (datos.sacado_por ?? {}) as Fila
  const d: DerivadoVisto = {
    ficha_id: String(f.id), tipo: m[2], vigente: !f.retirada_en,
    retirado_en: texto(f.retirada_en), motivo_retirada: texto(f.motivo_retirada),
    sacado_por: { oficina: texto(sacado.oficina), agente: texto(sacado.agente) },
    cuando: texto(f.observado_en), huella_del_original: texto(datos.huella_del_original),
  }
  if (conTexto) d.texto = typeof f.contenido === 'string' ? f.contenido : ''
  return { videoId: m[1].toLowerCase(), d }
}

export async function listarMaterialDelDueno(
  consulta: Consulta,
  opciones: { cliente: string; numero?: number | null; limite?: number },
  firmar?: (path: string) => Promise<string | null>,
): Promise<Record<string, unknown>> {
  const cliente = (opciones.cliente ?? '').trim()
  if (!cliente) return { ok: false, error: 'entrada_invalida', detalle: 'client_id es obligatorio' }
  const pedido = opciones.numero ?? null
  if (pedido !== null && (!Number.isInteger(pedido) || pedido < 1)) return { ok: false, error: 'entrada_invalida', detalle: 'numero debe ser un entero desde 1' }
  // un `limite` que no es número (p. ej. `limite=abc` en la ruta) NO se vuelve NaN: cae al tope por omisión (nota 4 de CC5 01-dic)
  const crudo = Number(opciones.limite)
  const limite = Number.isFinite(crudo) ? Math.min(Math.max(1, crudo), LIMITE_DE_MATERIAL) : LIMITE_DE_MATERIAL

  const v = await consulta({ tabla: 'client_videos', columnas: COLUMNAS, donde: { client_id: cliente, tipo: TIPO_DE_MATERIAL_DUENO }, orden: { columna: 'created_at', descendente: false }, limite })
  if (v.error) return { ok: false, error: 'error_de_lectura', detalle: `client_videos: ${v.error}` }
  if (!v.filas.length) {
    return { ok: true, cliente, sin_material: true, total: 0, clips: [], texto: 'Este cliente no tiene material grabado del dueño: la lista está vacía. No se frena nada: el estudio produce con IA según «Cómo se produce con IA».' }
  }

  const der = await consulta({ tabla: 'cerebro_fichas', columnas: COLUMNAS_DE_DERIVADO, donde: { client_id: cliente, clase: CLASE_DE_DERIVADO_DE_CLIP }, orden: { columna: 'observado_en', descendente: true }, limite: 1000 })
  // un fallo leyendo derivados NO tumba el índice del material: se entrega el original y se DICE
  const derivadosPorClip = new Map<string, DerivadoVisto[]>()
  if (!der.error) {
    for (const f of der.filas) {
      const x = derivadoDe(f, pedido !== null)
      if (!x) continue
      const bolsa = derivadosPorClip.get(x.videoId) ?? []
      bolsa.push(x.d)
      derivadosPorClip.set(x.videoId, bolsa)
    }
  }

  // el número es estable mientras no entre material nuevo: orden por llegada (created_at) y nombre como desempate
  const ordenadas = [...v.filas].sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) || String(a.post_id ?? '').localeCompare(String(b.post_id ?? '')))
  const clips: ClipDelDueno[] = []
  for (let i = 0; i < ordenadas.length; i++) {
    const f = ordenadas[i]
    if (pedido !== null && i + 1 !== pedido) continue
    const met = (f.metricas as Fila | null) ?? {}
    const todos = derivadosPorClip.get(String(f.id).toLowerCase()) ?? []
    const vigentes = todos.filter((d) => d.vigente)
    const retirados = todos.filter((d) => !d.vigente)
    const clip: ClipDelDueno = {
      numero: i + 1, video_id: String(f.id), nombre: String(f.post_id ?? ''),
      fecha_grabacion: texto(f.posted_at), fecha_entrega: texto((met as Fila).fecha_entrega) ?? texto(f.created_at),
      bytes: numero(f.bytes), duracion_s: numero(f.duracion_s), nota: texto(f.caption), huella: texto(f.hash_archivo),
      regla_personas: texto((met as Fila).regla_personas),
      archivo_url: null,
      derivados: pedido !== null ? [...vigentes, ...retirados] : vigentes,
      derivados_retirados: retirados.length,
    }
    // la dirección firmada caduca; solo se firma lo que se entrega (el índice entero no dispara 500 firmas)
    if (pedido !== null && firmar && texto(f.path)) {
      clip.archivo_url = await firmar(String(f.path)).catch(() => null)
      if (!clip.archivo_url) clip.archivo_url_detalle = 'no se pudo firmar la dirección del archivo: el original sigue en el almacén; reintenta o dilo'
    } else if (pedido !== null && !texto(f.path)) {
      clip.archivo_url_detalle = 'la fila no tiene ruta de archivo: regístralo de nuevo por la puerta del dueño'
    }
    clips.push(clip)
  }
  if (pedido !== null && !clips.length) return { ok: true, cliente, no_consta: true, total: ordenadas.length, detalle: `no hay clip con el número ${pedido}: hay ${ordenadas.length}` }

  return {
    ok: true, cliente, total: ordenadas.length, numero: pedido ?? undefined, clips,
    ...(der.error ? { derivados_detalle: `los derivados no se pudieron leer (${der.error}): se entrega el original igual` } : {}),
    regla_personas: 'los clips pueden mostrar personas privadas del negocio: se MARCA y el agente decide, sin borrar',
  }
}
