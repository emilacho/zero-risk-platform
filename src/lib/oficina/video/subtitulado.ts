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
import type { Condicion, Paso, Plantilla, ReglaDeIndicacion } from '../tipos'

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

const listaDeAvisos = (xs: string[]): string[] => (xs.length <= AVISOS_MAX_DEL_SUBTITULADO ? xs : [...xs.filter((_, i) => i < AVISOS_MAX_DEL_SUBTITULADO),`y ${xs.length - AVISOS_MAX_DEL_SUBTITULADO} cambios más en los subtítulos`])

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

// ───────────────────────── E2 · paso 2 · los pasos en la plantilla de video (lo mismo escribe la migración 202612102000)
/**
 * Cuando la pieza lleva subtítulos y el subtitulado está encendido (`limites.video.subtitulado: true`), el paso que une los clips (`video`, o
 * `unir_dirigido` con el director) oye la voz y NO rinde: deja en el artefacto `video` el borrador del oído (`por_subtitular: true`). Después:
 *  · `subtitular` (agente, con su turno, su workflow y su tope): corrige las palabras con la Locución y el vocabulario de la marca;
 *  · `componer_subtitulos` (un paso `video`: la misma máquina del brazo, US$ 0, no paga clips): valida lo del agente y rinde con esas palabras.
 * Sin subtítulos, o con el subtitulado apagado, la pieza compone como siempre y los dos pasos se saltan.
 */
/** el paso que compone con las palabras del agente */
export const PASO_COMPONER_SUBTITULOS = 'componer_subtitulos'
/** el artefacto con lo que devolvió el agente (lo lee `componer_subtitulos`, solo si es de ESTE video) */
export const ARTEFACTO_SUBTITULADO = 'subtitulado'
/** quién corrige (DATO: se cambia aquí y en la migración): el editor de video de la mesa, que escribió el guion y su Locución */
export const AGENTE_QUE_SUBTITULA = 'video-editor'
/**
 * el tope del turno: UNA llamada de solo texto, que crece con el largo de la pieza (la salida es un JSON por palabra).
 * Este tope también CORTA la corrida (`max_budget_usd` = tope del paso), así que se calcula como los demás topes de video:
 * base + US$ por segundo × la duración de la pieza (`aplicarTopesPorDuracion`, nunca más que `limites.video.segundos_max`).
 * Medida (aceptación del reel 2, 10-dic): 61 palabras en 35,7 s costaron US$ 0,41 (≈ 0,0115 por segundo) con el modelo del registro.
 * Con 0,25 + 0,02/s: 8 s → 0,41 · 35,7 s → 0,96 (2,3 × lo medido) · 120 s → 2,65. 🟡 de CC6 21:01Z: con 0,5 fijo un reel largo se pasaba.
 * Si aun así se pasa, el turno NO tumba el encargo: los subtítulos salen con las palabras del oído (`sinRespuestaDelSubtituladoV`).
 */
export const TOPE_DEL_TURNO_DEL_SUBTITULADO_USD = 0.25
export const TOPE_DEL_SUBTITULADO_POR_SEGUNDO_USD = 0.02
/** palabras de la marca que se mandan (al oído como `--prompt` y al agente) */
export const VOCABULARIO_MAX = 40

/** se enciende por dato (`limites.video.subtitulado: true`); apagado => los subtítulos salen del oído, como antes */
export const subtituladoEncendido = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { subtitulado?: unknown }).subtitulado === true

/** lo que el oído dejó para el agente (en el artefacto `video`, campo `oido`) */
export interface OidoDeLaPieza {
  /** pasada 1: las palabras con su tiempo, numeradas por su posición */
  palabras: Array<{ texto: string; desde: number; hasta: number }>
  /** pasada 2: el texto oído completo · null si no hubo */
  texto_oido: string | null
  inicio_de_voz: number | null
}

const porSubtitular: Condicion = { tipo: 'si_artefacto', artefacto: 'video', campo: 'por_subtitular', igual: true }

/** los 2 pasos, que van justo después del paso que une (`video`, o `unir_dirigido` si está el director) */
export function pasosDelSubtitulado(): Paso[] {
  return [
    { clave: PASO_SUBTITULAR, tipo: 'agente', quien: AGENTE_QUE_SUBTITULA, condicion: porSubtitular, entrada: ['video', 'guion'], salida_artefacto: ARTEFACTO_SUBTITULADO, tope_usd: TOPE_DEL_TURNO_DEL_SUBTITULADO_USD, tope_usd_por_segundo: TOPE_DEL_SUBTITULADO_POR_SEGUNDO_USD, salida: { esquema: ESQUEMA_SUBTITULADO, reintento_formato: 1 } },
    { clave: PASO_COMPONER_SUBTITULOS, tipo: 'codigo', quien: 'sala', funcion: 'video', condicion: porSubtitular, entrada: ['video', ARTEFACTO_SUBTITULADO], salida_artefacto: 'video', tope_usd: 0 },
  ]
}

/**
 * la plantilla con el subtitulado encendido (la gemela de la migración): los 2 pasos justo después del ÚLTIMO paso que une (`unir_dirigido` si existe, si no `video`),
 * `limites.video.subtitulado = true` y el margen sube lo que los 2 pasos pueden repetirse: por cada paso POSTERIOR que vuelve a uno anterior o igual al que une, su `max` × 2.
 */
/** la indicación de la sala para el agente que corrige (capa local encima de su identidad: la identidad no se edita) · la migración escribe estas mismas */
export const INDICACION_DEL_SUBTITULADO: ReglaDeIndicacion[] = [
  { regla: 'Cuando corriges los subtítulos de un video y hay Locución, la Locución manda: cada palabra del subtítulo es una palabra de la Locución, con su forma exacta aunque la voz la diga un poco distinta (singular o plural, otra persona del verbo), y nada que la Locución no traiga entra en los subtítulos.', aplica: 'guia' },
  { regla: 'Tu corrección de subtítulos cumple el contrato subtitulado.v1: cada palabra lleva los números del borrador de donde sale, en orden y cada número una sola vez; si no cumple, el video sale con las palabras del oído.', aplica: 'codigo:salida' },
]

export function conSubtitulado(pl: Plantilla): Plantilla {
  const claves0 = pl.pasos.map((p) => p.clave)
  const i = Math.max(claves0.lastIndexOf('video'), claves0.lastIndexOf('unir_dirigido'))
  if (i < 0) throw new Error(`la plantilla ${pl.familia} no tiene el paso que une los clips («video»)`)
  if (pl.pasos.some((p) => p.clave === PASO_SUBTITULAR || p.clave === PASO_COMPONER_SUBTITULOS)) throw new Error(`la plantilla ${pl.familia} ya tiene los pasos del subtitulado`)
  const video = (pl.limites.video ?? {}) as Record<string, unknown>
  if ('subtitulado' in video) throw new Error(`la plantilla ${pl.familia} ya tiene limites.video.subtitulado`)
  if (typeof pl.limites.margen !== 'number') throw new Error(`la plantilla ${pl.familia}: el margen no es un número`)
  // el tope del agente crece por segundo: sin el largo máximo de la plantilla no habría tope (`aplicarTopesPorDuracion` lo rechaza)
  if (!(typeof video.segundos_max === 'number' && video.segundos_max > 0)) throw new Error(`la plantilla ${pl.familia} no tiene limites.video.segundos_max: el tope del subtitulado es por segundo`)
  const previas = pl.indicaciones?.[AGENTE_QUE_SUBTITULA] ?? []
  if (previas.some((r) => INDICACION_DEL_SUBTITULADO.some((x) => x.regla === r.regla))) throw new Error(`la plantilla ${pl.familia} ya tiene la indicación del subtitulado`)
  const nuevos = pasosDelSubtitulado()
  const pasos = [...pl.pasos]
  pasos.splice(i + 1, 0, ...structuredClone(nuevos))
  const claves = pasos.map((p) => p.clave)
  const repeticiones = pasos.reduce((s, p, k) => {
    const destino = p.vuelve_a ? claves.indexOf(p.vuelve_a.paso) : -1
    return s + (k > i + nuevos.length && destino >= 0 && destino <= i ? Number(p.vuelve_a?.max) || 0 : 0)
  }, 0)
  return {
    ...pl, pasos,
    // las reglas del que corrige se SUMAN a las que ya tenga en esta sala (no se pisan)
    indicaciones: { ...(pl.indicaciones ?? {}), [AGENTE_QUE_SUBTITULA]: [...previas, ...structuredClone(INDICACION_DEL_SUBTITULADO)] },
    limites: { ...pl.limites, margen: pl.limites.margen + nuevos.length * repeticiones, video: { ...video, subtitulado: true } } as Plantilla['limites'],
  }
}

/** la Locución de la pieza: la de cada plano del guion, en su orden · null si ningún plano la trae */
export function locucionDeLaPieza(planos: Array<{ n: number; locucion?: string | null }> | undefined): string | null {
  const t = [...(planos ?? [])].sort((a, b) => a.n - b.n).map((p) => (typeof p.locucion === 'string' ? p.locucion.trim() : '')).filter(Boolean).join(' ')
  return t || null
}

/** las palabras de la marca: el nombre del cliente, su usuario en redes y sus productos · sin repetidos, como mucho `VOCABULARIO_MAX` */
export function vocabularioDeLaMarca(f: { cliente_nombre?: string | null; marca?: { brand_handle?: string | null } | null; vocabulario_de_productos?: string[] | null } | null | undefined): string[] {
  const vistos = new Set<string>()
  const xs = [f?.cliente_nombre, (f?.marca?.brand_handle ?? '').replace(/^@+/, ''), ...(f?.vocabulario_de_productos ?? [])]
  return xs.flatMap((x) => {
    const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : ''
    const k = t.toLowerCase()
    if (!t || vistos.has(k)) return []
    vistos.add(k)
    return [t]
  }).filter((_, i) => i < VOCABULARIO_MAX)
}

/** el pedido del agente: el borrador numerado, el texto oído, la Locución y el vocabulario. Juzga él; el código verifica lo exacto (`validarSubtitulado`) */
export function tareaDelSubtitulado(o: { oido: OidoDeLaPieza; locucion: string | null; vocabulario: string[]; contrato: string; errorDeFormato?: string }): { task: string; images: string[] } {
  const borrador = o.oido.palabras.map((p, i) => `${i} · ${p.texto} · ${p.desde.toFixed(2)}–${p.hasta.toFixed(2)} s`).join('\n')
  const conLocucion = !!o.locucion
  const task = [
    '# Corrige los subtítulos del video',
    'Un oído automático escuchó la voz del video y dejó un borrador: cada palabra con su número y sus segundos. Devuelve las palabras que van en los subtítulos, bien escritas y en el orden en que se dicen. Juzgas tú qué se dijo y cómo se escribe; el sistema verifica lo exacto y pone los tiempos.',
    [
      '## Reglas',
      '- Una entrada por palabra del subtítulo, en el orden en que se dice.',
      '- `texto`: la palabra con sus signos pegados («Oye,», «¿y», «allá?»), sin espacios. Nunca dos palabras en una: «Oye,¿y» van como «Oye,» y «¿y». Sin punto al final de la palabra; comas, preguntas y exclamaciones sí.',
      '- `de`: los números del borrador de los que sale la palabra, en orden y sin saltar números. Si el oído partió una palabra en dos («naufra» y «go»), los dos números van en una sola entrada. Cada número se usa una sola vez.',
      '- Si la palabra no está en el borrador pero sí en el texto oído completo, va con `de: []`: el sistema le da el tiempo entre sus vecinas.',
      conLocucion
        ? '- Hay Locución: la Locución manda. Cada palabra del subtítulo es una palabra de la Locución, escrita como ella la escribe (tildes, mayúsculas y signos), en su orden. Si la voz dice esa palabra con otra forma (singular o plural, otra persona del verbo: «está» por «están», «sabía» por «sabías», «increíble» por «increíbles»), va la forma de la Locución, con los números de lo que se oyó. Lo que la voz dice y la Locución no trae (repeticiones, muletillas, relleno) no va en los subtítulos. Lo que la Locución trae y la voz no dijo, tampoco.'
        : '- No hay Locución: corrige la ortografía y los nombres con el texto oído completo y el vocabulario de la marca. No agregues nada que no se oiga.',
      '- `motivo`: una frase corta cuando cambias o agregas una palabra; null si queda igual al borrador.',
      '- No escribas tiempos ni comentarios fuera del JSON.',
    ].join('\n'),
    `## Locución del guion\n${o.locucion ?? '(la pieza no trae Locución)'}`,
    `## Texto oído completo (segunda escucha, sin tiempos)\n${o.oido.texto_oido ?? '(no hubo segunda escucha)'}`,
    `## Borrador por palabra (número · palabra · segundos)\n${borrador}`,
    `## Vocabulario de la marca\n${o.vocabulario.length ? o.vocabulario.join(', ') : '(ninguno)'}`,
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
  return { task, images: [] }
}

/** lo que queda en el artefacto `subtitulado`: la respuesta del agente tal cual, y de qué video es (lo valida `componer_subtitulos` contra SU oído) */
export interface SubtituladoGuardado { respuesta: unknown; del_video: string; sin_lectura?: true; motivo?: string }

/** las palabras con que se compone: las del agente si cumplen; si no (o si no hay respuesta de ESTE video), las del oído, con el aviso de por qué */
export function palabrasParaComponer(oido: OidoDeLaPieza, s: SubtituladoGuardado | null, delVideo: string, o: { locucion: string | null; vocabulario: string[] }): ResultadoDelSubtitulado {
  const e: EntradaDelSubtitulado = { oidas: oido.palabras, texto_oido: oido.texto_oido, locucion: o.locucion, vocabulario: o.vocabulario }
  if (!s || s.del_video !== delVideo) return { ok: false, motivo: 'el agente no corrigió este video', palabras: palabrasDelOido(oido.palabras), avisos: ['subtítulos con las palabras del oído: el agente no corrigió este video'] }
  if (s.sin_lectura) return { ok: false, motivo: s.motivo ?? 'la respuesta del agente no se pudo leer', palabras: palabrasDelOido(oido.palabras), avisos: [`subtítulos con las palabras del oído: ${s.motivo ?? 'la respuesta del agente no se pudo leer'}`] }
  return validarSubtitulado(e, s.respuesta)
}
