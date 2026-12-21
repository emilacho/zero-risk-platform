/**
 * 21-dic · M6 (CC3) · EL NIVEL DE CADA EFECTO, POR MEDIDA. Lo usa el unidor solo si la mezcla trae `efectos_medidos` (la plataforma lo pide con
 * `limites.video.efectos_medidos`, APAGADO). Sin eso, la mezcla es la de siempre.
 * Emilio (21:27Z): «nivel de efectos fijado por medida estándar (unos dB bajo la voz, audibles) y medido en cada pieza — Emilio NO elige a oído».
 * Lenovo (22:55Z): P2 ✅ 6 dB bajo la voz, aceptable 3–9, sonoridad momentánea (400 ms) · P3 ✅ a Riesgos solo lo que queda fuera de rango;
 * todo se guarda en el artefacto.
 *
 * Dos tiempos:
 *  1. ANTES de unir (`nivelarLosEfectos`): se mide cada toma (su momentánea máxima) y la voz en la ventana del efecto; la ganancia deja el
 *     efecto `abajo_db` por debajo. Sin voz en esa ventana, por debajo del sonido del video entero (integrada). El compresor ya no lo baja.
 *  2. DESPUÉS de unir (`verificarLaMedida`): el unidor saca, en la misma pasada, la pista de los efectos ya con su ganancia y la de la voz;
 *     se mide cada efecto en su ventana contra la voz en la misma ventana. Es lo que suena en la pieza antes del volumen parejo del final
 *     (`loudnorm`), que sube o baja todo junto y no cambia la distancia entre los dos en una ventana de 1,5 s.
 * Nunca lanza y nunca inventa: lo que no se pudo medir queda null, con su causa, y el efecto conserva el volumen que traía.
 */
import { type EjecutarFfmpeg, gananciaDelEfecto, MARGEN_DE_LA_VOZ_S, medirSonoridad, referenciaDelEfecto, veredictoDeLaMedida } from './sonoridad'

/** lo que se mide DESPUÉS del segundo del efecto (antes, el margen de la voz): el golpe de un efecto cae en su primer segundo */
export const VENTANA_DEL_EFECTO_S = 1

export interface EfectoANivelar { en_s: number; volumen_db: number }
export interface NivelDelEfecto {
  /** el efecto i de la mezcla */
  i: number
  en_s: number
  toma_lufs: number | null
  referencia: { lufs: number; de: 'voz' | 'video' } | null
  /** el volumen con que entra a la mezcla (si no se pudo medir, el que traía) */
  ganancia_db: number
  /** false si la ganancia quedó en el techo o en el piso, o si no se pudo medir */
  alcanza: boolean
  causa?: string
}
export interface EfectoMedidoEnLaPieza extends NivelDelEfecto { medido: { efecto_lufs: number | null; referencia_lufs: number | null; debajo_db: number | null; en_rango: boolean } }
export interface MedidaDelSonido { abajo_db: number; video_lufs: number | null; efectos: EfectoMedidoEnLaPieza[] }

type Medir = typeof medirSonoridad

/** la ventana donde se compara el efecto con la voz */
export const ventanaDelEfecto = (en_s: number): { desde: number; dura: number } => {
  const desde = Math.max(0, en_s - MARGEN_DE_LA_VOZ_S)
  return { desde, dura: en_s + VENTANA_DEL_EFECTO_S - desde }
}

/** 1 · ANTES de unir: la ganancia de cada efecto. `ref` = la voz (o el sonido de los clips en la banda de la voz); `lecho` = el sonido entero sin efectos */
export async function nivelarLosEfectos(a: { bin: string; tomas: string[]; efectos: EfectoANivelar[]; abajo_db: number; ref: string | null; lecho: string | null; causa?: string }, medir: Medir = medirSonoridad, ejecutar?: EjecutarFfmpeg): Promise<{ niveles: NivelDelEfecto[]; video_lufs: number | null }> {
  const m = (ruta: string, o?: { desde?: number; dura?: number }) => (ejecutar ? medir(a.bin, ruta, o, ejecutar) : medir(a.bin, ruta, o))
  const video_lufs = a.lecho ? (await m(a.lecho)).integrada : null
  const niveles: NivelDelEfecto[] = []
  for (const [i, e] of a.efectos.entries()) {
    const toma_lufs = a.tomas[i] ? (await m(a.tomas[i])).momentanea_max : null
    const voz = a.ref ? (await m(a.ref, ventanaDelEfecto(e.en_s))).momentanea_max : null
    const referencia = referenciaDelEfecto(voz, video_lufs)
    if (toma_lufs === null || !referencia) {
      const causa = toma_lufs === null ? 'no se pudo medir la toma del efecto' : (a.causa ?? 'no hay voz ni sonido del video con qué comparar')
      niveles.push({ i, en_s: e.en_s, toma_lufs, referencia, ganancia_db: e.volumen_db, alcanza: false, causa })
      continue
    }
    const g = gananciaDelEfecto(toma_lufs, referencia.lufs, a.abajo_db)
    niveles.push({ i, en_s: e.en_s, toma_lufs, referencia, ganancia_db: g.ganancia_db, alcanza: g.alcanza, ...(g.alcanza ? {} : { causa: 'la toma no alcanza la distancia pedida ni con la ganancia máxima o mínima' }) })
  }
  return { niveles, video_lufs }
}

/** 2 · DESPUÉS de unir: cada efecto medido en la pieza (`fx` = la pista de los efectos con su ganancia; `ref` = la voz de la misma pasada) */
export async function verificarLaMedida(a: { bin: string; fx: string; ref: string; niveles: NivelDelEfecto[]; video_lufs: number | null; abajo_db: number }, medir: Medir = medirSonoridad, ejecutar?: EjecutarFfmpeg): Promise<MedidaDelSonido> {
  const m = (ruta: string, o?: { desde?: number; dura?: number }) => (ejecutar ? medir(a.bin, ruta, o, ejecutar) : medir(a.bin, ruta, o))
  const efectos: EfectoMedidoEnLaPieza[] = []
  for (const n of a.niveles) {
    const v = ventanaDelEfecto(n.en_s)
    const efecto_lufs = (await m(a.fx, v)).momentanea_max
    const referencia_lufs = referenciaDelEfecto((await m(a.ref, v)).momentanea_max, a.video_lufs)?.lufs ?? null
    efectos.push({ ...n, medido: { efecto_lufs, referencia_lufs, ...veredictoDeLaMedida(efecto_lufs, referencia_lufs) } })
  }
  return { abajo_db: a.abajo_db, video_lufs: a.video_lufs, efectos }
}
