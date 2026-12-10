/**
 * SPRINT 3 · M9 · LA REVISIÓN MÁS FINA, HECHA CON CÓDIGO (29-nov · GO Lenovo a CC2 · informe de mejoras M9 🟢 CC6 · reels 04, 12 y 20 · OpenMontage A5).
 * El código mide lo EXACTO (con ffmpeg, US$ 0) y el agente juzga el resto:
 *  · el CUADRO 0: no puede ser negro ni un fundido (en redes el primer cuadro es la portada y el gancho);
 *  · fallas CUADRO A CUADRO: saltos de brillo dentro de un plano (parpadeo, objetos que saltan, imagen que «hierve»), fuera de los cortes;
 *  · el AUDIO: que haya pista, que no sature (pico de −1 dBFS o más), que el volumen ande por los −14 LUFS de redes y que no haya silencio donde la hoja pide voz;
 *  · la PROMESA cumplida: si el plano pidió movimiento de cámara, que no haya quedado quieto (OpenMontage: no caer a una foto sin aprobación).
 * Cada medida es un DATO para el agente y una ficha de SUGERENCIA (nunca frena: sin rejas). Puro salvo los filtros, que corre `cuadros.ts`.
 * 10-dic · fila #19 (CC1): contrastado con `calesthio/generative-media-skills` · `audio-mixing-mastering` (MIT, commit 8c85352). Para video de redes con voz
 *   propone −16 a −14 LUFS y techo de −1 a −2 dBTP, y que la voz mande bajando la música; la unión ya lo hace (`video-unir.ts`: −14 LUFS, techo −1,5,
 *   la música baja sola con la voz) y esta revisión mide contra eso. No cambia ninguna cifra.
 */
import { SIN_VOZ, type Plano } from './guion'

/** la pasada de luz: brillo medio (YAVG) y cambio de brillo contra el cuadro anterior (YDIF) de CADA cuadro */
export const FILTROS_DE_LUZ = 'signalstats,metadata=mode=print:key=lavfi.signalstats.YAVG,metadata=mode=print:key=lavfi.signalstats.YDIF'
/** la pasada de audio: volumen integrado y pico verdadero (EBU R128) y los silencios */
export const FILTROS_DE_AUDIO = 'ebur128=peak=true,silencedetect=noise=-45dB:d=0.4'

/** el volumen de redes (el que normaliza la unión) y su margen */
export const LUFS_OBJETIVO = -14
export const LUFS_MARGEN = 2
/** desde este pico (dBFS) el audio satura o está al borde */
export const PICO_MAX_DBFS = -1
/** brillo medio (0–255) por debajo del cual el cuadro es negro */
export const YAVG_NEGRO = 24
/** un salto de brillo cuenta si pasa este valor Y cuatro veces el habitual del plano */
export const YDIF_MIN = 6
export const YDIF_VECES = 4
/** dos saltos o más dentro del mismo plano ya no son un accidente de compresión */
export const SALTOS_PARA_AVISAR = 2
/** lejos de un corte o del borde del plano (s): ahí un salto es la transición */
const MARGEN_DE_CORTE_S = 0.15

export interface CuadroDeLuz { t: number; yavg?: number; ydif?: number }
export interface AudioDelPlano { plano: number; silencio_s: number }
export interface AudioDelVideo {
  hay_audio: boolean
  lufs: number | null
  pico_dbfs: number | null
  por_plano: AudioDelPlano[]
}
export interface MedidasDelVideo {
  /** el cuadro 0: su brillo y si es negro o arranca con un fundido */
  arranque: { yavg: number | null; negro: boolean; fundido: boolean } | null
  /** los saltos de brillo dentro de cada plano (fuera de cortes y bordes), con sus segundos */
  saltos_por_plano: Array<{ plano: number; saltos: number[] }>
  audio: AudioDelVideo | null
}

const redondo = (x: number) => Math.round(x * 100) / 100
const numero = (s: string | undefined): number | null => { const n = Number(s); return s !== undefined && Number.isFinite(n) ? n : null }

/** lee la salida de `metadata=mode=print` (YAVG e YDIF por cuadro). Puro */
export function luzDeLaSalida(salida: string): CuadroDeLuz[] {
  const porT = new Map<number, CuadroDeLuz>()
  let t: number | null = null
  for (const l of salida.split(/\r?\n/)) {
    const f = /pts_time:\s*([\d.]+)/.exec(l)
    if (f && /frame:\s*\d+/.test(l)) { t = Number(f[1]); if (!porT.has(t)) porT.set(t, { t }); continue }
    const m = /lavfi\.signalstats\.(YAVG|YDIF)=([\d.]+)/.exec(l)
    if (m && t !== null) { const c = porT.get(t)!; if (m[1] === 'YAVG') c.yavg = Number(m[2]); else c.ydif = Number(m[2]) }
  }
  return [...porT.values()].sort((a, b) => a.t - b.t)
}

/** el cuadro 0: negro si su brillo es casi nulo; fundido si arranca a menos de la mitad del brillo que tiene medio segundo después */
export function arranqueDelVideo(luz: CuadroDeLuz[]): MedidasDelVideo['arranque'] {
  const c0 = luz.find((c) => typeof c.yavg === 'number')
  if (!c0 || typeof c0.yavg !== 'number') return null
  const despues = luz.find((c) => c.t >= c0.t + 0.5 && typeof c.yavg === 'number')?.yavg
  const negro = c0.yavg < YAVG_NEGRO
  // 30-nov · 🟡 de CC6 (m10): sin `despues > 40`, que nunca decidía nada; como el cuadro 0 no es negro (brillo ≥ 24), ser menos de la mitad ya exige después > 48
  const fundido = !negro && typeof despues === 'number' && c0.yavg < despues * 0.5
  return { yavg: redondo(c0.yavg), negro, fundido }
}

const mediana = (xs: number[]) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }

/**
 * los saltos de brillo DENTRO de cada plano: el cuadro cuyo cambio contra el anterior pasa `YDIF_MIN` y `YDIF_VECES` veces lo habitual del plano,
 * lejos de los cortes que vio ffmpeg y de los bordes del plano (eso es la transición). Puro.
 */
export function saltosPorPlano(luz: CuadroDeLuz[], planos: Array<Pick<Plano, 'n' | 'desde' | 'hasta'>>, cortes: number[] = []): MedidasDelVideo['saltos_por_plano'] {
  const out: MedidasDelVideo['saltos_por_plano'] = []
  for (const p of planos) {
    const desde = Number(p.desde), hasta = Number(p.hasta)
    if (!Number.isFinite(desde) || !Number.isFinite(hasta) || hasta <= desde) continue
    const del = luz.filter((c) => typeof c.ydif === 'number' && c.t > desde + MARGEN_DE_CORTE_S && c.t < hasta - MARGEN_DE_CORTE_S)
    const umbral = Math.max(YDIF_MIN, YDIF_VECES * mediana(del.map((c) => c.ydif as number)))
    const saltos = del.filter((c) => (c.ydif as number) > umbral && !cortes.some((k) => Math.abs(k - c.t) <= MARGEN_DE_CORTE_S)).map((c) => redondo(c.t))
    out.push({ plano: p.n, saltos })
  }
  return out
}

/** lee la salida de `ebur128` + `silencedetect` y reparte el silencio por plano; sin pista de audio, lo dice. Puro */
export function audioDeLaSalida(salida: string, planos: Array<Pick<Plano, 'n' | 'desde' | 'hasta'>>, duracion_s: number | null, hay_audio: boolean): AudioDelVideo {
  if (!hay_audio) return { hay_audio: false, lufs: null, pico_dbfs: null, por_plano: [] }
  const resumen = salida.slice(Math.max(0, salida.lastIndexOf('Summary:')))
  const lufs = numero(/I:\s*(-?[\d.]+)\s*LUFS/.exec(resumen)?.[1])
  const pico = numero(/Peak:\s*(-?[\d.]+|-inf)\s*dBFS/.exec(resumen)?.[1])
  const ini = [...salida.matchAll(/silence_start:\s*(-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])))
  const fin = [...salida.matchAll(/silence_end:\s*([\d.]+)/g)].map((m) => Number(m[1]))
  const tramos = ini.map((a, i) => [a, fin.find((f) => f >= a) ?? fin[i] ?? duracion_s ?? a] as [number, number]).filter(([a, b]) => b > a)
  const por_plano = planos
    .filter((p) => Number.isFinite(Number(p.desde)) && Number.isFinite(Number(p.hasta)) && Number(p.hasta) > Number(p.desde))
    .map((p) => ({ plano: p.n, silencio_s: redondo(tramos.reduce((s, [a, b]) => s + Math.max(0, Math.min(b, Number(p.hasta)) - Math.max(a, Number(p.desde))), 0)) }))
  return { hay_audio: true, lufs, pico_dbfs: pico, por_plano }
}

/** la salida de `ffmpeg -i` dice si el archivo trae pista de audio */
export const hayPistaDeAudio = (salidaDeLaEntrada: string): boolean => /Stream #\d+:\d+[^\n]*:\s*Audio:/.test(salidaDeLaEntrada)

const sinTildesM = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const VOZ = /\b(voz|voces|locucion|locutor|narra|narracion|dialogo|habla|dice a camara|testimonio|voice ?over)\b/
/** 30-nov · 🟡 de CC6 (adelanto #1304): la palabra de voz NEGADA antes en su mismo trozo («sin voz», «no lleva voz en off», «sin locución: solo música») no pide voz */
const VOZ_NEGADA = new RegExp(String.raw`\b(sin|no lleva|no hay|no tiene|no va|ningun[ao]?|nada de|cero)\b.*` + VOZ.source)
/** 30-nov · 🟡 de CC6 (#1304 `ba8deaf`): «Voz: no», «Locución: ninguna», «Voz en off: no lleva», «Locución: —» o el campo vacío dicen que NO hay voz.
 *  El valor se mide con `SIN_VOZ` de la locución (M5), la misma lista que decide qué no se lee en voz alta, más «no lleva / no hay / no va / no tiene» */
const ETIQUETA_DE_VOZ = /\b(voz(?: en off)?|voces|locucion|locutor|narracion|dialogo|voice ?over)\s*:\s*([^,.;·\n()]*)/g
const valorSinVoz = (v: string) => v === '' || SIN_VOZ.test(v) || /^no (lleva|hay|va|tiene)$/.test(v)
const sinEtiquetasVacias = (t: string) => t.replace(ETIQUETA_DE_VOZ, (todo, _e: string, valor: string) => (valorSinVoz(valor.trim()) ? ' ' : todo))
/** la hoja pide voz (locución, diálogo, narración) en su «## Audio»: se mira por trozos (entre comas, puntos, dos puntos o paréntesis) */
export const laHojaPideVoz = (audio: string): boolean => sinEtiquetasVacias(sinTildesM(audio)).split(/[,.;:()·/\n]+/).some((trozo) => VOZ.test(trozo) && !VOZ_NEGADA.test(trozo))
/** el plano pidió movimiento de cámara (no «fija», «estática», «quieta», «sin movimiento», «ninguno», «nada», «no», «—» ni «n/a») */
export const pideMovimiento = (movimiento: string | undefined): boolean => {
  const m = sinTildesM(movimiento ?? '').trim()
  return m !== '' && !/\b(fij[ao]|estatic[ao]|quiet[ao]|sin movimiento|tripode|ningun[oa]?|nada)\b/.test(m) && !/^(no|n\/?a|[—–-]+)\s*\.?$/.test(m)
}

export interface FichaDeMedida { que: string; contra: string; propuesta: string }

/**
 * lo exacto que se avisa (sugerencia: nunca frena). `congelado_por_plano` sale de la pasada de señales de siempre (`freezedetect`).
 * Juzgar si una falla importa para la pieza es del agente que mira el video y de la JEFATURA, no de aquí.
 */
export function fichasDeLasMedidas(o: { medidas: MedidasDelVideo | null; planos: Plano[]; audio_de_la_hoja: string; congelado_por_plano?: Array<{ plano: number; congelado_s: number }> }): FichaDeMedida[] {
  const f: FichaDeMedida[] = []
  const m = o.medidas
  if (m?.arranque?.negro) f.push({ que: `el cuadro 0 del video es negro (brillo ${m.arranque.yavg}): en redes el primer cuadro es la portada y el gancho`, contra: 'el cuadro 0', propuesta: 'que el plano 1 arranque ya en su imagen (sin negro ni fundido)' })
  else if (m?.arranque?.fundido) f.push({ que: `el video arranca con un fundido (brillo ${m.arranque.yavg} en el cuadro 0): el primer cuadro sale oscuro`, contra: 'el cuadro 0', propuesta: 'que el plano 1 arranque ya en su imagen (sin negro ni fundido)' })
  for (const s of m?.saltos_por_plano ?? []) {
    if (s.saltos.length >= SALTOS_PARA_AVISAR) f.push({ que: `el plano ${s.plano} tiene ${s.saltos.length} saltos de brillo sin corte (s ${s.saltos.join(', ')}): parpadeo, algo que salta o imagen que «hierve»`, contra: `el plano ${s.plano} cuadro a cuadro`, propuesta: 'mirar esos segundos; si se nota, rehacer ese plano' })
  }
  const a = m?.audio
  if (a && !a.hay_audio) f.push({ que: 'el video no tiene pista de audio', contra: 'el audio del video', propuesta: 'publicar con sonido (la hoja dice qué suena)' })
  if (a?.hay_audio) {
    if (a.pico_dbfs !== null && a.pico_dbfs >= PICO_MAX_DBFS) f.push({ que: `el audio satura o está al borde (pico ${a.pico_dbfs} dBFS; hasta ${PICO_MAX_DBFS})`, contra: 'el audio del video', propuesta: 'bajar el nivel antes de publicar' })
    if (a.lufs !== null && Math.abs(a.lufs - LUFS_OBJETIVO) > LUFS_MARGEN) f.push({ que: `el volumen del video es ${a.lufs} LUFS y en redes se usa ${LUFS_OBJETIVO} (±${LUFS_MARGEN})`, contra: 'el audio del video', propuesta: `normalizar a ${LUFS_OBJETIVO} LUFS` })
    if (laHojaPideVoz(o.audio_de_la_hoja)) {
      for (const p of o.planos) {
        const dura = Number(p.hasta) - Number(p.desde)
        const s = a.por_plano.find((x) => x.plano === p.n)?.silencio_s ?? 0
        if (dura > 0 && s >= dura * 0.8) f.push({ que: `el plano ${p.n} está en silencio (${s} de ${redondo(dura)} s) y la hoja pide voz`, contra: `el audio del plano ${p.n}`, propuesta: 'revisar que la voz entre donde la hoja la pide' })
      }
    }
  }
  for (const p of o.planos) {
    if (!pideMovimiento(p.movimiento)) continue
    const dura = Number(p.hasta) - Number(p.desde)
    const c = o.congelado_por_plano?.find((x) => x.plano === p.n)?.congelado_s ?? 0
    if (dura > 0 && c >= dura * 0.6) f.push({ que: `el plano ${p.n} pidió movimiento («${p.movimiento!.trim()}») y quedó quieto ${c} de ${redondo(dura)} s: la promesa no se cumplió`, contra: `el plano ${p.n} contra la hoja aprobada`, propuesta: 'rehacer el plano con su movimiento; no se cambia por una imagen quieta sin aprobación' })
  }
  return f
}

/** las medidas, legibles para el agente que mira el video (una línea por cosa medida; vacío si no hay nada que decir) */
export function medidasLegibles(m: MedidasDelVideo | null | undefined): string {
  if (!m) return ''
  const l: string[] = []
  if (m.arranque) l.push(`- cuadro 0: brillo ${m.arranque.yavg}${m.arranque.negro ? ' · NEGRO' : m.arranque.fundido ? ' · arranca con fundido' : ' · arranca en imagen'}`)
  for (const s of m.saltos_por_plano) if (s.saltos.length) l.push(`- plano ${s.plano}: ${s.saltos.length} salto(s) de brillo sin corte (s ${s.saltos.join(', ')})`)
  if (m.audio) {
    if (!m.audio.hay_audio) l.push('- audio: el video no trae pista de audio')
    else {
      l.push(`- audio: ${m.audio.lufs ?? '?'} LUFS · pico ${m.audio.pico_dbfs ?? '?'} dBFS`)
      for (const p of m.audio.por_plano) if (p.silencio_s > 0) l.push(`- plano ${p.plano}: ${p.silencio_s} s de silencio`)
    }
  }
  return l.join('\n')
}
