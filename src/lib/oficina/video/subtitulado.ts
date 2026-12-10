/**
 * EL AGENTE CORRIGE LOS SUBTÍTULOS · 10-dic · E2 (CC4 · encargo «subtítulos: los hace el agente», firma de Emilio 17:32Z).
 *
 * El oído (servicio de render, whisper) entrega un BORRADOR: las palabras con sus tiempos (pasada 1, con detector de voz) y el texto oído
 * completo (pasada 2). Un agente de la oficina lo corrige con la Locución del guion y el vocabulario de la marca, y devuelve
 * `subtitulado.v1`: cada palabra final con los números de las palabras del oído de las que sale (`de`).
 *
 * JUZGA EL AGENTE (qué se dijo, cómo se escribe); este archivo solo VERIFICA lo exacto, y si algo no cumple salen las palabras del oído con aviso:
 *  · nada inventado: con Locución, las palabras salen de la Locución y en su orden; sin Locución, de lo oído o del vocabulario de la marca;
 *  · los signos van con su palabra, nunca pegando dos («Oye,¿y»);
 *  · los TIEMPOS son siempre los del oído (nunca los del agente): ninguna palabra antes de que empiece la voz;
 *  · un aviso por cada palabra que cambió y por cada palabra del oído que se quitó;
 *  · los subtítulos no llevan el PUNTO final de la palabra (como el hito del 10-dic): comas, preguntas y exclamaciones se quedan.
 * Puro: sin red, sin base, sin modelo. Agnóstico: no sabe de idiomas ni de clientes.
 */
import type { PalabraConTiempo } from '../../../../packages/carousel-engine/src/video-html'

export const ESQUEMA_SUBTITULADO = 'subtitulado.v1'
/** el paso de la plantilla donde el agente corrige */
export const PASO_SUBTITULAR = 'subtitular'
/** palabras que acepta el contrato (un reel de 90 s habla ≈ 250) */
export const PALABRAS_MAX_DEL_SUBTITULADO = 600
/** avisos por palabra que se listan; el resto se cuenta en uno */
export const AVISOS_MAX_DEL_SUBTITULADO = 40

export interface PalabraDelAgente { texto: string; de: number[]; motivo?: string | null }
export interface EntradaDelSubtitulado {
  /** pasada 1: las palabras con tiempo (segundos del video) */
  oidas: Array<{ texto: string; desde: number; hasta: number }>
  /** pasada 2: el texto oído completo · null si no hubo */
  texto_oido: string | null
  /** la Locución del guion (lo que se subtitula) · null si la pieza no la trae */
  locucion: string | null
  /** las palabras de la marca */
  vocabulario: string[]
}
export type ResultadoDelSubtitulado =
  | { ok: true; palabras: PalabraConTiempo[]; avisos: string[] }
  | { ok: false; motivo: string; palabras: PalabraConTiempo[]; avisos: string[] }

const ms = (x: number) => Math.round(x * 1000) / 1000
/** dos palabras pegadas por un signo: letra o número, signos, letra o número («Oye,¿y», «casa.¿Sabes?») */
const PEGADAS = /[\p{L}\p{N}][^\p{L}\p{N}\s'’-]+[\p{L}\p{N}]/u
/** el núcleo de una palabra para comparar sin mayúsculas ni signos de los bordes */
export const nucleo = (t: string): string => t.normalize('NFC').toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')

/**
 * las palabras de un texto, con los signos pegados a su palabra y separadas de la vecina: «Oye,¿y cómo» → «Oye,» «¿y» «cómo».
 * Un signo de apertura (¿ ¡ « ( “) después de un signo de cierre abre palabra nueva.
 */
export function palabrasDelTexto(texto: string | null | undefined): string[] {
  if (!texto) return []
  return texto.normalize('NFC').split(/\s+/).flatMap((t) => t.replace(/([^\p{L}\p{N}\s¿¡«(“])([¿¡«(“])/gu, '$1 $2').split(' ')).filter((t) => nucleo(t) !== '')
}

/** el subtítulo sin el punto final de la palabra («casa.» → «casa»; «allá?», «aquí,» y «...» quedan) */
export const sinPuntoFinal = (t: string): string => t.replace(/([\p{L}\p{N}])\.$/u, '$1')

/** las palabras del oído tal cual, como subtítulos (la salida cuando el agente no cumple) */
export const palabrasDelOido = (oidas: EntradaDelSubtitulado['oidas']): PalabraConTiempo[] => oidas.map((o) => ({ texto: sinPuntoFinal(o.texto), desde: ms(o.desde), hasta: ms(Math.max(o.desde, o.hasta)) }))

const listaDeAvisos = (xs: string[]): string[] => (xs.length <= AVISOS_MAX_DEL_SUBTITULADO ? xs : [...xs.slice(0, AVISOS_MAX_DEL_SUBTITULADO), `y ${xs.length - AVISOS_MAX_DEL_SUBTITULADO} cambios más en los subtítulos`])

/** lee y valida lo que devolvió el agente; si no cumple, las palabras del oído con el motivo */
export function validarSubtitulado(e: EntradaDelSubtitulado, respuesta: unknown): ResultadoDelSubtitulado {
  const fallo = (motivo: string): ResultadoDelSubtitulado => ({ ok: false, motivo, palabras: palabrasDelOido(e.oidas), avisos: [`subtítulos con las palabras del oído: ${motivo}`] })
  const crudas = (respuesta && typeof respuesta === 'object' ? (respuesta as { palabras?: unknown }).palabras : undefined)
  if (!Array.isArray(crudas) || !crudas.length) return fallo('el agente no devolvió palabras')
  if (crudas.length > PALABRAS_MAX_DEL_SUBTITULADO) return fallo(`el agente devolvió ${crudas.length} palabras (máximo ${PALABRAS_MAX_DEL_SUBTITULADO})`)
  if (!e.oidas.length) return fallo('el oído no trajo palabras con tiempo')
  const n = e.oidas.length
  const palabras: PalabraDelAgente[] = []
  for (const [i, c] of crudas.entries()) {
    const texto = typeof (c as PalabraDelAgente)?.texto === 'string' ? (c as PalabraDelAgente).texto.normalize('NFC').trim() : ''
    const de = (c as PalabraDelAgente)?.de
    if (!texto || /\s/.test(texto)) return fallo(`la palabra ${i + 1} no es una sola palabra («${texto}»)`)
    if (PEGADAS.test(texto)) return fallo(`«${texto}» pega dos palabras con un signo`)
    if (!Array.isArray(de) || de.some((x) => !Number.isInteger(x) || x < 0 || x >= n)) return fallo(`«${texto}» no dice bien de qué palabras del oído sale`)
    const motivo = typeof (c as PalabraDelAgente).motivo === 'string' ? (c as PalabraDelAgente).motivo!.trim() : ''
    palabras.push({ texto: sinPuntoFinal(texto), de: [...de], motivo: motivo || null })
  }
  // cada palabra del oído se usa una vez, en orden, y las de una palabra van seguidas
  let ultimo = -1
  for (const p of palabras) {
    for (const [k, x] of p.de.entries()) {
      if (x <= ultimo) return fallo(`«${p.texto}» usa la palabra ${x} del oído fuera de orden o repetida`)
      if (k > 0 && x !== p.de[k - 1] + 1) return fallo(`«${p.texto}» junta palabras del oído que no van seguidas`)
      ultimo = x
    }
  }
  if (!palabras.some((p) => p.de.length)) return fallo('ninguna palabra sale del oído: no hay tiempos')

  // nada inventado
  const avisos: string[] = []
  if (e.locucion && palabrasDelTexto(e.locucion).length) {
    const loc = palabrasDelTexto(e.locucion).map(sinPuntoFinal)
    let j = 0
    for (const p of palabras) {
      const desde = j
      while (j < loc.length && loc[j] !== p.texto) j++
      if (j >= loc.length) return fallo(`«${p.texto}» no está en la Locución (o está fuera de orden)`)
      for (const salteada of loc.slice(desde, j)) avisos.push(`la Locución dice «${salteada}» y no quedó en los subtítulos`)
      j++
    }
    for (const salteada of loc.slice(j)) avisos.push(`la Locución dice «${salteada}» y no quedó en los subtítulos`)
  } else {
    const permitidas = new Set([...e.oidas.map((o) => o.texto), ...palabrasDelTexto(e.texto_oido), ...e.vocabulario.flatMap((v) => palabrasDelTexto(v))].map(nucleo))
    for (const p of palabras) if (!permitidas.has(nucleo(p.texto))) return fallo(`«${p.texto}» no se oyó ni está en el vocabulario de la marca`)
  }

  // los tiempos: los del oído; una palabra sin `de` (la oyó solo la pasada 2) se reparte el hueco entre sus vecinas
  const salida: PalabraConTiempo[] = new Array(palabras.length)
  for (const [i, p] of palabras.entries()) if (p.de.length) salida[i] = { texto: p.texto, desde: ms(e.oidas[p.de[0]].desde), hasta: ms(Math.max(e.oidas[p.de[0]].desde, e.oidas[p.de[p.de.length - 1]].hasta)) }
  for (let i = 0; i < palabras.length; ) {
    if (salida[i]) { i++; continue }
    let k = i
    while (k < palabras.length && !salida[k]) k++
    const a = i > 0 ? salida[i - 1].hasta : e.oidas[0].desde
    const b = k < palabras.length ? salida[k].desde : Math.max(a, e.oidas[n - 1].hasta)
    const paso = (Math.max(a, b) - a) / (k - i)
    for (let x = i; x < k; x++) salida[x] = { texto: palabras[x].texto, desde: ms(a + paso * (x - i)), hasta: ms(a + paso * (x - i + 1)) }
    i = k
  }

  // un aviso por palabra cambiada y por palabra del oído que se quitó
  const usadas = new Set(palabras.flatMap((p) => p.de))
  for (const p of palabras) {
    const oido = p.de.map((x) => e.oidas[x].texto).join(' ')
    const porque = p.motivo ? ` (${p.motivo})` : ''
    if (!p.de.length) avisos.push(`subtítulo «${p.texto}» agregado: el oído no le dio tiempo propio${porque}`)
    else if (sinPuntoFinal(oido) !== p.texto) avisos.push(`subtítulo «${oido}» → «${p.texto}»${porque}`)
  }
  for (const [x, o] of e.oidas.entries()) if (!usadas.has(x)) avisos.push(`subtítulo «${o.texto}» (${ms(o.desde)} s) quitado: no va en los subtítulos`)
  return { ok: true, palabras: salida, avisos: listaDeAvisos(avisos) }
}
