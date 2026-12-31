/**
 * 22-dic · Sprint 4 · S4-14 (2) · LA ELECCIÓN DE LA LIMPIEZA DE VOZ (CC5) · el editor elige, por cada toma del cliente, nada · suave · limpia.
 * Decisión de Emilio: DeepFilterNet ADOPTADO (18:09Z), SIN nivel por defecto (18:22Z): «lo razona el agente en cada pieza, con el ruido medido y la intención
 * de la pieza, y deja escrita su razón».
 * Reparto: la herramienta y la MEDIDA son de CC3 (artefacto `limpieza_de_voz`, `video/limpieza-de-voz.ts` en su rama `cc3/s4-14-limpiar-voz` · `fdec0c5`);
 * la ELECCIÓN es del agente `video-editor` (el mismo que monta). Este archivo solo:
 *  · pone la medida legible en la tarea del editor (sin traducir números a «hay música»: eso lo juzga él);
 *  · lee lo que devolvió y verifica lo EXACTO: la toma está medida, la elección es una de las tres, la razón está escrita.
 *    Lo que no pasa se descarta con su motivo y esa toma queda en `nada` (el audio de hoy). Una toma sin elección, o que no se pudo medir, también.
 * Los tipos copian la forma de CC3 (estructural) mientras su rama no esté en main; cuando esté, se importan los suyos.
 * Puro: sin red, sin base, sin ffmpeg. Sin artefacto (interruptor `limites.video.limpiar_voz` apagado) no hay sección ni lectura.
 */

export const ELECCIONES_DE_LIMPIEZA = ['nada', 'suave', 'limpia'] as const
export type EleccionDeLimpieza = (typeof ELECCIONES_DE_LIMPIEZA)[number]

/** una toma medida (forma de CC3 · `TomaMedida`): `toma` = `video_id` del material */
export interface TomaParaElegir {
  toma: string
  nombre: string
  fondo_db: number
  voz_db: number
  distancia_db: number
  picos_del_fondo: number | null
  nota_de_picos: string
  salidas: { nada: string; suave: string; limpia: string }
}
/** las tomas del artefacto, separadas: las medidas (se eligen) y las que fallaron (quedan en `nada`, con su error) */
export interface TomasDeLaLimpieza { medidas: TomaParaElegir[]; sin_medida: Array<{ toma: string; errores: string[] }> }

export interface EleccionDeLaToma { toma: string; eleccion: EleccionDeLimpieza; razon: string; del_agente: boolean }
export interface LecturaDeLaLimpieza { por_toma: EleccionDeLaToma[]; descartes: string[] }

/** sin elección del agente (o descartada): el audio de hoy */
export const RAZON_SIN_ELECCION = 'sin elección válida del editor: queda el audio original'
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const txt = (x: unknown) => (typeof x === 'string' ? x.trim() : '')

/**
 * el artefacto `limpieza_de_voz` (sus `datos`) → las tomas para elegir. Una toma es MEDIDA si trae su id y las tres salidas con dirección; si trae `errores`
 * (o le falta algo) va a `sin_medida` y no se le pide elección. Nada se adivina.
 */
export function tomasDeLaLimpieza(datos: unknown): TomasDeLaLimpieza {
  const tomas = (datos && typeof datos === 'object' && Array.isArray((datos as { tomas?: unknown }).tomas) ? (datos as { tomas: unknown[] }).tomas : [])
  const out: TomasDeLaLimpieza = { medidas: [], sin_medida: [] }
  for (const x of tomas) {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const toma = txt(o.toma)
    if (!toma) continue
    const s = (o.salidas && typeof o.salidas === 'object' ? o.salidas : {}) as Record<string, unknown>
    const errores = Array.isArray(o.errores) ? o.errores.filter((e): e is string => typeof e === 'string' && !!e.trim()) : []
    if (errores.length || !ELECCIONES_DE_LIMPIEZA.every((k) => txt(s[k]))) {
      out.sin_medida.push({ toma, errores: errores.length ? errores : ['la medida no trae las tres versiones del audio'] })
      continue
    }
    out.medidas.push({
      toma, nombre: txt(o.nombre) || toma,
      fondo_db: o.fondo_db as number, voz_db: o.voz_db as number, distancia_db: o.distancia_db as number,
      picos_del_fondo: num(o.picos_del_fondo), nota_de_picos: txt(o.nota_de_picos),
      salidas: { nada: txt(s.nada), suave: txt(s.suave), limpia: txt(s.limpia) },
    })
  }
  return out
}

/** una toma medida, legible para el editor: los números como vienen y la nota de los picos literal */
export function medidaLegible(m: TomaParaElegir): string {
  const partes = [
    `fondo entre frases ${num(m.fondo_db) ?? '?'} dB`,
    `picos de voz ${num(m.voz_db) ?? '?'} dB`,
    `distancia voz–fondo ${num(m.distancia_db) ?? '?'} dB`,
    ...(num(m.picos_del_fondo) !== null ? [`picos del fondo ${m.picos_del_fondo}${m.nota_de_picos ? ` (${m.nota_de_picos})` : ''}`] : []),
  ]
  return `- ${m.toma}${m.nombre && m.nombre !== m.toma ? ` («${m.nombre}»)` : ''}: ${partes.join(' · ')}`
}

/**
 * 30-dic · Emilio dijo SÍ a encender la limpieza (vía Lenovo 17:50Z) con una condición: quien decide la tiene en su caja de herramientas con su FICHA de
 * 5 líneas (qué es, para qué sirve, cómo se usa normalmente, qué resultado da, quién la ejecuta) y decide pieza a pieza; no se usa en todo por obligación.
 * En el grabado vivo quien decide es el editor (`video-editor`, paso `montar`): la ficha va en SU tarea (opción (a), CC7 18:11Z). La ficha DESCRIBE;
 * no trae reglas de uso («solo», «nunca», «siempre», «obligatorio»). «nada» es la toma tal cual: así se deja sin limpiar la que no lo necesita.
 */
export const FICHA_DE_LA_LIMPIEZA: readonly string[] = [
  '- **Qué es:** cada toma que grabó el cliente ya tiene tres versiones de su audio: «nada» (tal cual), «suave» (baja el fondo unos 18 dB y deja algo del ambiente) y «limpia» (quita el fondo casi entero; puede sonar a estudio).',
  '- **Para qué sirve:** cuando el fondo tapa o ensucia la voz (ruido de la calle, una máquina, eco del lugar).',
  '- **Cómo se usa normalmente:** se mira la distancia entre la voz y el fondo, qué tan tonal es el fondo (más picos, más probable que sea música) y qué pide la pieza; una toma que ya suena bien, o cuyo ambiente es parte de lo que se cuenta (un video en la playa puede querer que se oiga el mar), va en «nada».',
  '- **Qué resultado da:** el corte pone en cada toma la versión elegida y el video sale con ese sonido.',
  '- **Quién la ejecuta:** el código ya midió cada toma y preparó las tres versiones; la elección es tuya; el corte pone la elegida.',
]

/** la sección que se suma a la tarea del editor; null = no hay ninguna toma medida (la tarea queda como siempre) */
export function seccionDeLaLimpieza(t: TomasDeLaLimpieza | null | undefined): string | null {
  if (!t || !t.medidas.length) return null
  return [
    '## La limpieza de la voz (una herramienta de tu caja; tú decides en cada toma)',
    ...FICHA_DE_LA_LIMPIEZA,
    'Esto midió el código en cada toma:',
    ...t.medidas.map(medidaLegible),
    ...t.sin_medida.map((x) => `- ${x.toma}: no se pudo medir (${x.errores.join('; ')}); va con su audio original, no la elijas`),
    'Para cada toma medida, di qué versión va y por qué, en una frase. Una toma sin elección, o sin razón, se queda en «nada».',
    'Ponlo en tu respuesta, en el campo «limpieza»: [{"toma": "<la toma, tal cual aparece arriba antes de los dos puntos>", "eleccion": "nada" | "suave" | "limpia", "razon": "…"}]',
  ].join('\n')
}

/**
 * lo que devolvió el editor (`limpieza`) → una elección por cada toma MEDIDA, en su orden. Nada se adivina: toma no medida, elección que no es de las tres,
 * razón vacía o toma repetida se descartan con su motivo; toda toma medida sin elección válida queda en `nada`.
 */
export function leerLaLimpieza(crudo: unknown, medidas: ReadonlyArray<Pick<TomaParaElegir, 'toma'>>): LecturaDeLaLimpieza {
  const validas = new Set(medidas.map((t) => t.toma))
  const elegidas = new Map<string, EleccionDeLaToma>()
  const descartes: string[] = []
  for (const [i, x] of (Array.isArray(crudo) ? crudo : []).entries()) {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const toma = txt(o.toma)
    const eleccion = txt(o.eleccion).toLowerCase()
    const razon = txt(o.razon)
    const quien = toma ? `«${toma}»` : `la elección ${i + 1}`
    if (!validas.has(toma)) descartes.push(`${quien}: no es una toma medida`)
    else if (!(ELECCIONES_DE_LIMPIEZA as readonly string[]).includes(eleccion)) descartes.push(`${quien}: «${eleccion}» no es nada, suave ni limpia`)
    else if (!razon) descartes.push(`${quien}: sin razón escrita`)
    else if (elegidas.has(toma)) descartes.push(`${quien}: elegida dos veces; vale la primera`)
    else elegidas.set(toma, { toma, eleccion: eleccion as EleccionDeLimpieza, razon, del_agente: true })
  }
  return { por_toma: medidas.map((t) => elegidas.get(t.toma) ?? { toma: t.toma, eleccion: 'nada', razon: RAZON_SIN_ELECCION, del_agente: false }), descartes }
}

/** el audio que usa el unidor para una toma medida: la salida elegida (las tres traen dirección: lo exige `tomasDeLaLimpieza`) */
export const audioDeLaToma = (m: Pick<TomaParaElegir, 'salidas'>, e: Pick<EleccionDeLaToma, 'eleccion'>): string => m.salidas[e.eleccion]

/**
 * Tramo C (reparto con CC3, AJUSTE 20:18Z): lo que espera su `conElAudioElegido(clips, porUrlOriginal)` · la dirección ORIGINAL de la toma (`salidas.nada`)
 * → la versión elegida. Solo las tomas en «suave» o «limpia»; en «nada» la toma no entra y su clip no lleva `audio` (queda el sonido de hoy).
 */
export function audiosElegidos(medidas: ReadonlyArray<Pick<TomaParaElegir, 'toma' | 'salidas'>>, lectura: Pick<LecturaDeLaLimpieza, 'por_toma'>): Record<string, string> {
  const porToma = new Map(medidas.map((m) => [m.toma, m]))
  const out: Record<string, string> = {}
  for (const e of lectura.por_toma) {
    const m = porToma.get(e.toma)
    if (m && e.eleccion !== 'nada') out[m.salidas.nada] = audioDeLaToma(m, e)
  }
  return out
}

/**
 * 23-dic · SPRINT DE CONEXIÓN (a) · lo que la sala guarda junto a la lista de cortes cuando el editor respondió: la elección leída (con sus descartes).
 * null = no había ninguna toma medida (la lista queda como siempre, sin el campo).
 */
export function limpiezaDeLaLista(crudo: unknown, tomas: TomasDeLaLimpieza): LecturaDeLaLimpieza | null {
  return tomas.medidas.length ? leerLaLimpieza(crudo, tomas.medidas) : null
}

/**
 * 23-dic · SPRINT DE CONEXIÓN (d) · para `cortar_y_componer` (CC4): `conElAudioElegido(clips, audiosParaElCorte(lista, limpiezaDeVoz))`.
 * Las direcciones salen SIEMPRE de la medida de CC3 (`limpieza_de_voz`), nunca de la lista: de la lista solo se toma qué eligió el editor en cada toma.
 * Sin medida, sin elección o con una forma rara: {} (el sonido de hoy).
 */
export function audiosParaElCorte(lista: unknown, limpiezaDeVoz: unknown): Record<string, string> {
  const { medidas } = tomasDeLaLimpieza(limpiezaDeVoz)
  const guardada = (lista && typeof lista === 'object' ? (lista as { limpieza?: unknown }).limpieza : null) as { por_toma?: unknown } | null
  const por_toma = (Array.isArray(guardada?.por_toma) ? guardada.por_toma : [])
    .map((x) => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {}))
    .map((o) => ({ toma: txt(o.toma), eleccion: txt(o.eleccion) as EleccionDeLimpieza }))
    .filter((o) => !!o.toma && (ELECCIONES_DE_LIMPIEZA as readonly string[]).includes(o.eleccion))
  return audiosElegidos(medidas, { por_toma: por_toma.map((o) => ({ ...o, razon: '', del_agente: true })) })
}
