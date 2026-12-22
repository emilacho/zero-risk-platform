/**
 * 22-dic · Sprint 4 · S4-06 (a) · LOS DESFASES ENTRE LO QUE SE OYE Y LO QUE SE DIBUJA, con su segundo (CC5). Sin Gemini: código exacto, US$ 0.
 * Pedido (MEJORAS S4-06 (a)): «revisión de calidad (13) que junta el oído (palabras con tiempo) con lo dibujado (texto/subtítulos) para hallar desfases con su
 * segundo» · el ejemplo del reel: «00:04 caption shows up before the line».
 * Regla del sprint: verificar lo exacto es del código. Aquí solo se MIDE contra el reloj:
 *  · SUBTÍTULOS · cada palabra dibujada contra la misma palabra oída (en orden): si entra más de `TOLERANCIA_SUBTITULO_S` antes o después, desfase.
 *  · TEXTO EN PANTALLA · solo si la voz DICE ese texto (sus palabras seguidas en lo oído): si aparece más de `TEXTO_ANTES_MAX_S` antes de que la voz lo diga,
 *    más de `TEXTO_DESPUES_MAX_S` después, o se va antes de que lo diga, desfase. Un texto que la voz no dice no se mide (no se adivina a qué frase va).
 * Todo es ficha de SUGERENCIA (como las demás medidas): nunca frena. Detrás de `limites.video.revision_de_desfases` (solo `true`). Puro.
 */
import type { GrupoDeSubtitulo, TextoDelPlano } from '../../../../packages/carousel-engine/src/video-html'
import type { Plantilla } from '../tipos'
import type { FichaDeMedida } from './medidas'
import { nucleo } from './subtitulado'

/** un subtítulo que entra más lejos que esto de su palabra oída está desfasado (s) */
export const TOLERANCIA_SUBTITULO_S = 0.25
/** un texto en pantalla puede adelantarse a la voz hasta esto (s) */
export const TEXTO_ANTES_MAX_S = 1
/** y atrasarse hasta esto (s) */
export const TEXTO_DESPUES_MAX_S = 0.5
/** cuántas palabras oídas hacia adelante se busca la pareja de una palabra dibujada (lo dibujado puede saltarse alguna) */
export const VENTANA_DE_PAREJA = 5
/** fichas de desfase como máximo; las demás se cuentan en la última */
export const MAX_FICHAS_DE_DESFASE = 5

export const revisionDeDesfasesEncendida = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { revision_de_desfases?: unknown }).revision_de_desfases === true

const CONTRA = 'lo que se oye en el video (palabras con su segundo) contra lo que se dibuja'
/** la palabra para comparar: sin signos, sin mayúsculas, sin tildes */
const clave = (t: string): string => nucleo(String(t ?? '')).normalize('NFD').replace(/\p{M}/gu, '')
const ok = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const r1 = (x: number) => Math.round(x * 10) / 10
/** 4.25 → «00:04.3» · 64 → «01:04» */
export function reloj(s: number): string {
  const d = r1(Math.max(0, s))
  const m = Math.floor(d / 60)
  const seg = r1(d - m * 60)
  const [e, f] = String(seg).split('.')
  return `${String(m).padStart(2, '0')}:${e.padStart(2, '0')}${f ? `.${f}` : ''}`
}

interface Oida { k: string; desde: number }
const oidasValidas = (oidas: ReadonlyArray<{ texto: string; desde: number }>): Oida[] =>
  oidas.filter((o) => ok(o.desde) && clave(o.texto)).map((o) => ({ k: clave(o.texto), desde: o.desde }))

/** SUBTÍTULOS: las palabras dibujadas, en orden, contra su pareja oída; las desfasadas seguidas forman UNA ficha (con su primer segundo y el peor desfase) */
export function desfasesDeSubtitulos(oidas: ReadonlyArray<{ texto: string; desde: number }>, grupos: ReadonlyArray<GrupoDeSubtitulo> | null | undefined): FichaDeMedida[] {
  const o = oidasValidas(oidas)
  const dibujadas = (grupos ?? []).flatMap((g) => (Array.isArray(g?.palabras) ? g.palabras : [])).filter((p) => ok(p.desde) && clave(p.texto))
  const tramos: Array<{ desde: number; palabras: string[]; peor: number }> = []
  let j = 0
  let abierto = false
  for (const p of dibujadas) {
    const k = clave(p.texto)
    let h = -1
    for (let i = j; i < Math.min(o.length, j + VENTANA_DE_PAREJA); i++) if (o[i].k === k) { h = i; break }
    if (h < 0) { abierto = false; continue }
    j = h + 1
    const delta = p.desde - o[h].desde
    if (Math.abs(delta) <= TOLERANCIA_SUBTITULO_S) { abierto = false; continue }
    const ultimo = tramos[tramos.length - 1]
    if (abierto && ultimo && Math.sign(ultimo.peor) === Math.sign(delta)) {
      ultimo.palabras.push(p.texto)
      if (Math.abs(delta) > Math.abs(ultimo.peor)) ultimo.peor = delta
    } else tramos.push({ desde: p.desde, palabras: [p.texto], peor: delta })
    abierto = true
  }
  return tramos.map((t) => ({
    que: `en ${reloj(t.desde)} el subtítulo «${t.palabras.join(' ')}» aparece ${r1(Math.abs(t.peor))} s ${t.peor < 0 ? 'antes' : 'después'} de que se oiga`,
    contra: CONTRA,
    propuesta: 'revisar la composición de los subtítulos: cada palabra entra cuando suena',
  }))
}

/** dónde dice la voz este texto: sus palabras SEGUIDAS en lo oído (la primera aparición); null = la voz no lo dice */
function cuandoLoDice(o: Oida[], texto: string): number | null {
  const ks = texto.normalize('NFC').split(/\s+/).map(clave).filter(Boolean)
  if (!ks.length) return null
  for (let i = 0; i + ks.length <= o.length; i++) if (ks.every((k, n) => o[i + n].k === k)) return o[i].desde
  return null
}

/** TEXTO EN PANTALLA: solo el que la voz dice; antes de más, después de más, o se va antes de que lo diga */
export function desfasesDeTextos(oidas: ReadonlyArray<{ texto: string; desde: number }>, textos: ReadonlyArray<TextoDelPlano> | null | undefined): FichaDeMedida[] {
  const o = oidasValidas(oidas)
  const out: FichaDeMedida[] = []
  for (const t of textos ?? []) {
    if (!t || !ok(t.desde) || !ok(t.hasta) || !String(t.texto ?? '').trim()) continue
    const voz = cuandoLoDice(o, t.texto)
    if (voz === null) continue
    const txt = String(t.texto).trim()
    const propuesta = `que el texto entre con la voz, en ${reloj(voz)}`
    if (t.hasta <= voz) out.push({ que: `en ${reloj(t.hasta)} el texto «${txt}» ya se fue y la voz lo dice recién en ${reloj(voz)}`, contra: CONTRA, propuesta })
    else if (voz - t.desde > TEXTO_ANTES_MAX_S) out.push({ que: `en ${reloj(t.desde)} el texto «${txt}» aparece ${r1(voz - t.desde)} s antes de que la voz lo diga (en ${reloj(voz)})`, contra: CONTRA, propuesta })
    else if (t.desde - voz > TEXTO_DESPUES_MAX_S) out.push({ que: `en ${reloj(t.desde)} el texto «${txt}» aparece ${r1(t.desde - voz)} s después de que la voz lo diga (en ${reloj(voz)})`, contra: CONTRA, propuesta })
  }
  return out
}

/** las dos medidas juntas, en orden de segundo y con tope: la última cuenta las que no entran */
export function desfasesDeLoDibujado(o: { oidas: ReadonlyArray<{ texto: string; desde: number }> | null | undefined; textos?: ReadonlyArray<TextoDelPlano> | null; subtitulos?: ReadonlyArray<GrupoDeSubtitulo> | null }): FichaDeMedida[] {
  const oidas = Array.isArray(o.oidas) ? o.oidas : []
  if (!oidas.length) return []
  const segundo = (f: FichaDeMedida) => { const m = /^en (\d+):(\d+(?:\.\d)?)/.exec(f.que); return m ? Number(m[1]) * 60 + Number(m[2]) : 0 }
  const todas = [...desfasesDeTextos(oidas, o.textos), ...desfasesDeSubtitulos(oidas, o.subtitulos)].sort((a, b) => segundo(a) - segundo(b))
  if (todas.length <= MAX_FICHAS_DE_DESFASE) return todas
  const resto = todas.length - (MAX_FICHAS_DE_DESFASE - 1)
  return [...todas.slice(0, MAX_FICHAS_DE_DESFASE - 1), { que: `${resto} desfases más entre lo que se oye y lo que se dibuja (el primero: ${todas[MAX_FICHAS_DE_DESFASE - 1].que})`, contra: CONTRA, propuesta: 'revisar la composición completa contra la voz' }]
}
