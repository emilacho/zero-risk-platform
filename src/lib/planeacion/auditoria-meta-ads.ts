/**
 * AUDITORÍA DE META ADS · S4-17 (decisión de Emilio 22-dic 16:15Z, literal):
 * «NO agente nuevo: enriquecer `paid-ads` con lo del paquete MIT `dgtldept/claude-marketing` (`skills/facebook-ads` +
 * `wasted-spend-finder`, leídos por Lenovo): 46 chequeos con gravedad y puntaje 0–100 (píxel 30 %, creativos/fatiga 30 %,
 * estructura 20 %, audiencias 20 %); regla «sin dato = desconocido» con cobertura (<60 % = sin nota + lista de faltantes);
 * 9 reglas con número (…); auditoría en 10 pasos; gasto sin resultados. Valores de referencia propios por país/cliente (los del
 * repo son de EE. UU. en USD). La skill solo lee y recomienda. Lo usa la mesa de análisis (M13) sobre `meta_ads_insights_daily`.
 * **Cómo avisa / quién pausa: se decide después (Emilio).** US$ 0.»
 *
 * Origen: `dgtldept/claude-marketing` (MIT, Copyright (c) Rebecca Rae Barton · comprobado 22-dic: existe, 272 estrellas, no
 * archivado), `skills/facebook-ads/{CHECKS,SCORING}.md` y `skills/wasted-spend-finder/SKILL.md`. Aquí vive SOLO lo exacto
 * (juzgar es del agente; verificar exacto es del código): el catálogo de 46 chequeos, el puntaje, la cobertura y los chequeos
 * que las filas diarias de `meta_ads_insights_daily` sí deciden. Todo lo demás queda DESCONOCIDO con lo que haría falta para
 * decidirlo. Lógica PURA (sin base ni red): la prueba vitest a US$ 0.
 *
 * Lo que decide, y por qué:
 *   · PALANCA APAGADA POR OMISIÓN: `cadena_config.auditoria_meta_ads` = { encendida, clientes: [client_id…], referencias }.
 *   · SIN DATO = DESCONOCIDO: nunca se da por fallado ni por aprobado lo que no se pudo medir, ni se rellena con un valor típico.
 *   · REFERENCIAS PROPIAS: el CTR mínimo y el CPA objetivo salen de la configuración del cliente o de su país; si no hay, el
 *     chequeo que los necesita queda DESCONOCIDO. Los valores del repo de origen (EE. UU., USD) NO se usan.
 *   · SOLO LEE Y RECOMIENDA: no pausa, no mueve presupuesto, no avisa a nadie. Cómo avisa y quién pausa lo decide Emilio después.
 */

// ─────────────────────────────────────────────────────────── el catálogo
export type Resultado = 'pasa' | 'aviso' | 'falla' | 'desconocido' | 'no_aplica'
export type Gravedad = 'critica' | 'alta' | 'media' | 'baja'
export type Categoria = 'pixel_capi' | 'creativos' | 'estructura' | 'audiencias'

/** SCORING.md · multiplicador por gravedad */
export const MULTIPLICADOR: Readonly<Record<Gravedad, number>> = { critica: 5, alta: 2.5, media: 1.5, baja: 0.5 }
/** SCORING.md · peso de cada categoría en Meta (suman 1) */
export const PESO_DE_CATEGORIA: Readonly<Record<Categoria, number>> = { pixel_capi: 0.3, creativos: 0.3, estructura: 0.2, audiencias: 0.2 }
export const NOMBRE_DE_CATEGORIA: Readonly<Record<Categoria, string>> = {
  pixel_capi: 'Píxel y API de conversiones', creativos: 'Variedad y fatiga de creativos', estructura: 'Estructura de la cuenta', audiencias: 'Audiencias y segmentación',
}

export interface Chequeo {
  readonly id: string
  readonly nombre: string
  readonly categoria: Categoria
  readonly gravedad: Gravedad
  /** qué dato o qué ajuste de la cuenta lo decidiría (se lista cuando queda DESCONOCIDO) */
  readonly lo_decide: string
}

const c = (id: string, categoria: Categoria, gravedad: Gravedad, nombre: string, lo_decide: string): Chequeo => ({ id, categoria, gravedad, nombre, lo_decide })

/** CHECKS.md · los 46 chequeos (10 + 12 + 18 + 6) */
export const CHEQUEOS: ReadonlyArray<Chequeo> = [
  c('M-PX1', 'pixel_capi', 'critica', 'Píxel de Meta instalado', 'el Administrador de eventos: el píxel dispara en todas las páginas'),
  c('M-PX2', 'pixel_capi', 'critica', 'API de conversiones (CAPI) activa', 'el Administrador de eventos: eventos del servidor junto a los del píxel'),
  c('M-PX3', 'pixel_capi', 'critica', 'Eventos sin duplicar', 'el Administrador de eventos: event_id igual en píxel y CAPI, tasa de deduplicación'),
  c('M-PX4', 'pixel_capi', 'critica', 'Calidad de coincidencia del evento (EMQ)', 'el EMQ del evento principal (compra o cliente potencial)'),
  c('M-PX5', 'pixel_capi', 'alta', 'Dominio verificado', 'el Business Manager: dominio verificado'),
  c('M-PX6', 'pixel_capi', 'alta', 'Medición agregada de eventos (AEM)', 'los 8 eventos web configurados y en orden'),
  c('M-PX7', 'pixel_capi', 'alta', 'Eventos estándar en vez de personalizados', 'la lista de eventos que usa la cuenta'),
  c('M-PX8', 'pixel_capi', 'media', 'Pasarela de CAPI', 'cómo está conectada la CAPI (pasarela o directa)'),
  c('M-PX9', 'pixel_capi', 'alta', 'Ventana de atribución', 'la ventana de atribución configurada'),
  c('M-PX10', 'pixel_capi', 'media', 'Frescura de los eventos', 'el retraso de los eventos en el Administrador de eventos'),
  c('M-CR1', 'creativos', 'critica', 'Variedad de formatos', 'los formatos activos de cada anuncio (imagen, video, carrusel)'),
  c('M-CR2', 'creativos', 'alta', 'Creativos por conjunto de anuncios', 'cuántos creativos activos tiene cada conjunto'),
  c('M-CR3', 'creativos', 'alta', 'Video vertical 9:16', 'las proporciones de los videos activos'),
  c('M-CR4', 'creativos', 'critica', 'Fatiga de creativos', '14 días seguidos de filas diarias por anuncio (impresiones y clics) y, para la falla, la frecuencia de 7 días por anuncio'),
  c('M-CR5', 'creativos', 'alta', 'Gancho del video (primeros 3 s)', 'la tasa de salto en los primeros 3 segundos de cada video'),
  c('M-CR6', 'creativos', 'media', 'Publicaciones orgánicas usadas como anuncio', 'qué anuncios salen de publicaciones orgánicas'),
  c('M-CR7', 'creativos', 'alta', 'Contenido nativo de redes (UGC)', 'qué parte de los creativos es UGC o nativo de redes'),
  c('M-CR8', 'creativos', 'media', 'Mejoras automáticas de creativo (Advantage+)', 'si se probó Advantage+ Creative contra control'),
  c('M-CR9', 'creativos', 'alta', 'Creativo nuevo reciente', 'la fecha del último creativo nuevo probado'),
  c('M-CR10', 'creativos', 'alta', 'Frecuencia de prospección', 'qué campañas son de prospección y su frecuencia de 7 días'),
  c('M-CR11', 'creativos', 'media', 'Frecuencia de remarketing', 'qué campañas son de remarketing y su frecuencia de 7 días'),
  c('M-CR12', 'creativos', 'alta', 'CTR contra la referencia', 'impresiones y clics del periodo, y el CTR de referencia del cliente o de su país'),
  c('M-ST1', 'estructura', 'alta', 'Cantidad de campañas por segmento', 'las campañas activas por país y etapa del embudo'),
  c('M-ST2', 'estructura', 'alta', 'CBO o ABO según el gasto', 'el tipo de presupuesto de cada campaña y su gasto diario'),
  c('M-ST3', 'estructura', 'critica', 'Conjuntos en «aprendizaje limitado»', 'el estado de aprendizaje de cada conjunto de anuncios'),
  c('M-ST4', 'estructura', 'alta', 'Cambios durante el aprendizaje', 'el historial de cambios de la cuenta'),
  c('M-ST5', 'estructura', 'media', 'Campaña Advantage+ de ventas', 'si hay catálogo y campaña Advantage+ de ventas'),
  c('M-ST6', 'estructura', 'alta', 'Conjuntos que compiten entre sí', 'el solapamiento de audiencias entre conjuntos activos'),
  c('M-ST7', 'estructura', 'alta', 'Presupuesto mínimo por conjunto', 'el presupuesto diario de cada conjunto y el mínimo de referencia del cliente o de su país'),
  c('M-ST8', 'estructura', 'alta', 'Objetivo de la campaña alineado al negocio', 'el objetivo de cada campaña y la meta del cliente'),
  c('M-ST9', 'estructura', 'media', 'Ubicaciones Advantage+', 'el ajuste de ubicaciones de cada conjunto'),
  c('M-ST10', 'estructura', 'media', 'Revisión de ubicaciones', 'el desglose por ubicación y cuándo se revisó'),
  c('M-ST11', 'estructura', 'alta', 'Atribución pareja entre campañas', 'la ventana de atribución de cada campaña'),
  c('M-ST12', 'estructura', 'alta', 'Estrategia de puja', 'la estrategia de puja y el CPA histórico'),
  c('M-ST13', 'estructura', 'alta', 'Frecuencia por campaña', 'la frecuencia de 7 días por campaña de prospección'),
  c('M-ST14', 'estructura', 'media', 'Revisión de desgloses', 'cuándo se revisaron los desgloses por edad, género y ubicación'),
  c('M-ST15', 'estructura', 'media', 'Parámetros UTM', 'las URL de los anuncios'),
  c('M-ST16', 'estructura', 'media', 'Prueba A/B activa', 'los experimentos activos en Meta'),
  c('M-ST17', 'estructura', 'alta', 'Presupuesto contra CPA objetivo', 'el presupuesto diario de cada campaña y el CPA objetivo del cliente o de su país'),
  c('M-ST18', 'estructura', 'media', 'Uso del presupuesto', 'el gasto diario contra el presupuesto diario de cada campaña'),
  c('M-AU1', 'audiencias', 'alta', 'Solapamiento de audiencias', 'la herramienta de solapamiento de audiencias'),
  c('M-AU2', 'audiencias', 'alta', 'Públicos personalizados al día', 'la fecha de los públicos personalizados del sitio'),
  c('M-AU3', 'audiencias', 'media', 'Fuente de los públicos similares', 'el tamaño y el evento de la fuente de cada público similar'),
  c('M-AU4', 'audiencias', 'media', 'Prueba de Advantage+ Audience', 'si se probó Advantage+ Audience contra segmentación manual'),
  c('M-AU5', 'audiencias', 'alta', 'Compradores excluidos de la prospección', 'las exclusiones de cada campaña de prospección'),
  c('M-AU6', 'audiencias', 'alta', 'Datos propios cargados', 'la lista de clientes cargada y su fecha'),
]

// ─────────────────────────────────────────────────────────── las reglas con número
/** fatiga (regla dura 6 y M-CR4): caída del CTR mayor a 20 % en 14 días con frecuencia mayor a 3 */
export const DIAS_DE_FATIGA = 14
export const CAIDA_DE_CTR_FATIGA = 0.2
export const CAIDA_DE_CTR_AVISO = 0.1
/** el umbral de la regla para la frecuencia de 7 días. Hoy no lo lee ningún chequeo: ese dato no existe (ver M-CR4); traerlo se decide con M13 */
export const FRECUENCIA_DE_FATIGA = 3
/** regla dura 4 y M-ST17: presupuesto ≥ 5 × CPA objetivo; entre 2 y 5 es aviso */
export const VECES_CPA_PASA = 5
export const VECES_CPA_AVISO = 2
/** regla dura 5: no tocar en fase de aprendizaje (~50 resultados por semana para salir) */
export const RESULTADOS_PARA_SALIR_DE_APRENDIZAJE = 50
export const DIAS_DE_APRENDIZAJE = 7
/** wasted-spend-finder · Meta: gasto > 2,5 × CPA, 0 resultados y al menos 20 clics */
export const VECES_CPA_DESPERDICIO = 2.5
export const CLICS_MINIMOS_DESPERDICIO = 20
/** SCORING.md: con cobertura menor a 60 % no hay nota */
export const COBERTURA_MINIMA = 0.6

// ─────────────────────────────────────────────────────────── la palanca y las referencias
export const CLAVE_DE_LA_PALANCA = 'auditoria_meta_ads'

export interface Referencias {
  /** CTR (clics / impresiones, en fracción: 0,01 = 1 %) desde el cual el chequeo pasa; la mitad es el piso del aviso */
  readonly ctr_minimo?: number
  /** CPA objetivo en la moneda de la cuenta */
  readonly cpa_objetivo?: number
}
export interface Palanca { readonly encendida: boolean; readonly motivo: string; readonly referencias: Referencias }

const esObjeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const positivo = (x: unknown): number | undefined => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : undefined)
const txt = (x: unknown): string => (typeof x === 'string' ? x.trim() : '')

function leerReferencias(x: unknown): Referencias {
  if (!esObjeto(x)) return {}
  const ctr = positivo(x.ctr_minimo)
  return { ctr_minimo: ctr !== undefined && ctr < 1 ? ctr : undefined, cpa_objetivo: positivo(x.cpa_objetivo) }
}

/**
 * `cadena_config.auditoria_meta_ads` leída. Solo enciende el cliente LISTADO con `encendida: true`. Las referencias salen del
 * cliente (`referencias.por_cliente[client_id]`) y, campo por campo, de su país (`referencias.por_pais[pais]`); sin ellas, vacías.
 */
export function leerPalanca(config: unknown, clientId: string, pais?: string | null): Palanca {
  const vacia: Referencias = {}
  if (!esObjeto(config)) return { encendida: false, motivo: `la auditoría está apagada: no hay \`cadena_config.${CLAVE_DE_LA_PALANCA}\` (apagada por omisión)`, referencias: vacia }
  if (config.encendida !== true) return { encendida: false, motivo: `la auditoría está apagada (\`${CLAVE_DE_LA_PALANCA}.encendida\` no es true)`, referencias: vacia }
  const clientes = Array.isArray(config.clientes) ? config.clientes.map((x) => txt(x)) : []
  if (!clientes.includes(clientId)) return { encendida: false, motivo: `la auditoría está encendida pero este cliente no está en \`${CLAVE_DE_LA_PALANCA}.clientes\``, referencias: vacia }
  const refs = esObjeto(config.referencias) ? config.referencias : {}
  const delCliente = esObjeto(refs.por_cliente) ? leerReferencias(refs.por_cliente[clientId]) : {}
  const delPais = esObjeto(refs.por_pais) && txt(pais) ? leerReferencias(refs.por_pais[txt(pais)]) : {}
  return {
    encendida: true,
    motivo: 'encendida para este cliente',
    referencias: { ctr_minimo: delCliente.ctr_minimo ?? delPais.ctr_minimo, cpa_objetivo: delCliente.cpa_objetivo ?? delPais.cpa_objetivo },
  }
}

// ─────────────────────────────────────────────────────────── los datos que entran
/** una fila de `meta_ads_insights_daily` (solo las columnas que se leen) */
export interface FilaDiaria {
  readonly ad_id: string | null
  readonly adset_id: string | null
  readonly campaign_id: string | null
  /** AAAA-MM-DD */
  readonly snapshot_date: string
  readonly impressions: number
  readonly clicks: number
  readonly spend: number
  readonly frequency: number
  readonly leads: number
  readonly purchases: number
}
/** una fila de `meta_ads_campaigns` (solo las columnas que se leen) */
export interface CampanaConPresupuesto {
  readonly campaign_id: string
  readonly status: string
  readonly daily_budget: number | null
}

export interface Hallazgo { readonly id: string; readonly resultado: Resultado; readonly evidencia: string }

const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : Number(x) || 0)
const resultadosDe = (f: FilaDiaria): number => num(f.leads) + num(f.purchases)
const pct = (x: number): string => `${(Math.round(x * 1000) / 10).toLocaleString('es-EC')} %`
const dinero = (x: number): string => (Math.round(x * 100) / 100).toLocaleString('es-EC')

/** los días AAAA-MM-DD de la ventana que termina en `hasta` (incluido), del más viejo al más nuevo */
export function diasDeLaVentana(hasta: string, dias: number): string[] {
  const fin = Date.parse(`${hasta}T00:00:00Z`)
  if (Number.isNaN(fin)) return []
  const out: string[] = []
  // corte: de la fecha ISO completa solo se queda AAAA-MM-DD, el formato de snapshot_date; no pierde nada · firma CC2 2026-12-22
  for (let i = dias - 1; i >= 0; i--) out.push(new Date(fin - i * 86_400_000).toISOString().substring(0, 10))
  return out
}

const PEOR: ReadonlyArray<Resultado> = ['falla', 'aviso', 'pasa']
const peorDe = (rs: ReadonlyArray<Resultado>): Resultado => PEOR.find((r) => rs.includes(r)) ?? 'desconocido'

// ─────────────────────────────────────────────────────────── lo que las filas deciden
/**
 * M-CR4 · fatiga. Por anuncio, con las 14 filas diarias de la ventana: CTR de los días 1–7 contra el de los días 8–14.
 * Pasa si cae menos de 10 %; aviso si cae de 10 a 20 % (ninguno de los dos necesita la frecuencia). La FALLA pide además la frecuencia de
 * 7 días mayor a 3, y ese dato no existe: `meta_ads_insights_daily` guarda la frecuencia de UN día y no se puede sacar la de 7 sumando
 * días (el alcance no se suma). Por eso un anuncio que cae más de 20 % queda DESCONOCIDO, y con uno solo así la cuenta entera queda
 * DESCONOCIDO, porque podría ser falla («sin dato = desconocido» · Lenovo 22-dic 18:55Z, opción b; nada de «frecuencia diaria más alta»).
 * Un anuncio sin las 14 filas, o sin impresiones en alguna semana, no entra. Sin ningún anuncio medible: DESCONOCIDO.
 */
export function chequearFatiga(filas: ReadonlyArray<FilaDiaria>, hasta: string): Hallazgo {
  const dias = diasDeLaVentana(hasta, DIAS_DE_FATIGA)
  const primera = new Set(dias.filter((_, i) => i < 7))
  const porAnuncio = new Map<string, FilaDiaria[]>()
  for (const f of filas) {
    const ad = txt(f.ad_id)
    if (!ad || !dias.includes(f.snapshot_date)) continue
    porAnuncio.set(ad, [...(porAnuncio.get(ad) ?? []), f])
  }
  const resultados: Resultado[] = []
  const sinFrecuencia: string[] = []
  for (const [ad, fs] of porAnuncio) {
    if (new Set(fs.map((f) => f.snapshot_date)).size < DIAS_DE_FATIGA) continue
    const a = fs.filter((f) => primera.has(f.snapshot_date))
    const b = fs.filter((f) => !primera.has(f.snapshot_date))
    const impA = a.reduce((s, f) => s + num(f.impressions), 0)
    const impB = b.reduce((s, f) => s + num(f.impressions), 0)
    const clicsA = a.reduce((s, f) => s + num(f.clicks), 0)
    const clicsB = b.reduce((s, f) => s + num(f.clicks), 0)
    if (impA <= 0 || impB <= 0 || clicsA <= 0) continue
    // la caída se compara en cruz y en enteros (ctrB < (1 − umbral) · ctrA  ⇔  100 · clicsB · impA < (100 − 100 · umbral) ·
    // clicsA · impB) para que el borde exacto (20 %, 10 %) no dependa del redondeo de dividir
    const cae = (umbral: number): number => (100 - Math.round(umbral * 100)) * clicsA * impB - 100 * clicsB * impA
    const caida = 1 - (clicsB / impB) / (clicsA / impA)
    if (cae(CAIDA_DE_CTR_FATIGA) > 0) { resultados.push('desconocido'); sinFrecuencia.push(`${ad} (CTR −${pct(caida)})`) }
    else if (cae(CAIDA_DE_CTR_AVISO) >= 0) resultados.push('aviso')
    else resultados.push('pasa')
  }
  if (!resultados.length) return { id: 'M-CR4', resultado: 'desconocido', evidencia: `ningún anuncio tiene las ${DIAS_DE_FATIGA} filas diarias con impresiones hasta ${hasta}` }
  if (sinFrecuencia.length) {
    return {
      id: 'M-CR4', resultado: 'desconocido',
      evidencia: `${sinFrecuencia.length} de ${resultados.length} anuncios medidos caen más de 20 %: ${sinFrecuencia.join('; ')}; falta la frecuencia de 7 días por anuncio para decir si es fatiga (las filas la traen por día y el alcance no se suma)`,
    }
  }
  const r = peorDe(resultados)
  return { id: 'M-CR4', resultado: r, evidencia: `${resultados.length} anuncios medidos en ${DIAS_DE_FATIGA} días; ${resultados.filter((x) => x === 'aviso').length} con caída del CTR de 10 a 20 %` }
}

/** M-CR12 · CTR del periodo (clics / impresiones) contra el mínimo de referencia: pasa desde el mínimo, aviso desde la mitad. */
export function chequearCtr(filas: ReadonlyArray<FilaDiaria>, refs: Referencias): Hallazgo {
  if (refs.ctr_minimo === undefined) return { id: 'M-CR12', resultado: 'desconocido', evidencia: 'no hay CTR de referencia del cliente ni de su país (los de EE. UU. no se usan)' }
  const imp = filas.reduce((s, f) => s + num(f.impressions), 0)
  if (imp <= 0) return { id: 'M-CR12', resultado: 'desconocido', evidencia: 'no hay impresiones en el periodo' }
  const ctr = filas.reduce((s, f) => s + num(f.clicks), 0) / imp
  const r: Resultado = ctr >= refs.ctr_minimo ? 'pasa' : ctr >= refs.ctr_minimo / 2 ? 'aviso' : 'falla'
  return { id: 'M-CR12', resultado: r, evidencia: `CTR ${pct(ctr)} contra la referencia ${pct(refs.ctr_minimo)}` }
}

/**
 * M-ST17 · presupuesto diario de cada campaña activa contra el CPA objetivo: pasa desde 5 ×, aviso desde 2 ×, falla abajo.
 * El chequeo de origen es por conjunto de anuncios; aquí solo hay presupuesto por campaña y así se dice.
 */
export function chequearPresupuesto(campanas: ReadonlyArray<CampanaConPresupuesto>, refs: Referencias): Hallazgo {
  if (refs.cpa_objetivo === undefined) return { id: 'M-ST17', resultado: 'desconocido', evidencia: 'no hay CPA objetivo del cliente ni de su país' }
  const activas = campanas.filter((k) => k.status === 'ACTIVE' && positivo(k.daily_budget) !== undefined)
  if (!activas.length) return { id: 'M-ST17', resultado: 'desconocido', evidencia: 'ninguna campaña activa tiene presupuesto diario' }
  const cortas: string[] = []
  const rs = activas.map((k): Resultado => {
    const veces = num(k.daily_budget) / (refs.cpa_objetivo as number)
    if (veces >= VECES_CPA_PASA) return 'pasa'
    cortas.push(`${k.campaign_id} (${dinero(veces)} × CPA)`)
    return veces >= VECES_CPA_AVISO ? 'aviso' : 'falla'
  })
  const r = peorDe(rs)
  return { id: 'M-ST17', resultado: r, evidencia: r === 'pasa' ? `${activas.length} campañas activas con presupuesto de 5 × CPA o más (medido por campaña)` : `bajo 5 × CPA (medido por campaña): ${cortas.join('; ')}` }
}

// ─────────────────────────────────────────────────────────── gasto sin resultados y aprendizaje
export interface GastoSinResultados { readonly ad_id: string; readonly gasto: number; readonly clics: number }
/**
 * wasted-spend-finder · Meta: anuncio con gasto mayor a 2,5 × CPA objetivo, 0 resultados (clientes potenciales + compras) y al
 * menos 20 clics en el periodo. Sin CPA objetivo no se calcula (`null`) y se dice por qué.
 */
export function gastoSinResultados(filas: ReadonlyArray<FilaDiaria>, refs: Referencias): { lista: GastoSinResultados[]; motivo: string } | null {
  if (refs.cpa_objetivo === undefined) return null
  const porAnuncio = new Map<string, { gasto: number; clics: number; res: number }>()
  for (const f of filas) {
    const ad = txt(f.ad_id)
    if (!ad) continue
    const t = porAnuncio.get(ad) ?? { gasto: 0, clics: 0, res: 0 }
    porAnuncio.set(ad, { gasto: t.gasto + num(f.spend), clics: t.clics + num(f.clicks), res: t.res + resultadosDe(f) })
  }
  const umbral = VECES_CPA_DESPERDICIO * refs.cpa_objetivo
  const lista = [...porAnuncio]
    .filter(([, t]) => t.gasto > umbral && t.res === 0 && t.clics >= CLICS_MINIMOS_DESPERDICIO)
    .map(([ad_id, t]) => ({ ad_id, gasto: Math.round(t.gasto * 100) / 100, clics: t.clics }))
    .sort((x, y) => y.gasto - x.gasto)
  return { lista, motivo: `gasto mayor a ${dinero(umbral)} (2,5 × CPA objetivo), 0 resultados y ${CLICS_MINIMOS_DESPERDICIO} clics o más` }
}

/**
 * Regla dura 5 · conjuntos que todavía no juntan 50 resultados en los últimos 7 días: posible fase de aprendizaje, NO se
 * recomienda tocarlos. Es una señal del dato, no el estado que muestra Meta (ese lo decide M-ST3).
 */
export function conjuntosEnAprendizaje(filas: ReadonlyArray<FilaDiaria>, hasta: string): string[] {
  const dias = new Set(diasDeLaVentana(hasta, DIAS_DE_APRENDIZAJE))
  const porConjunto = new Map<string, number>()
  for (const f of filas) {
    const s = txt(f.adset_id)
    if (!s || !dias.has(f.snapshot_date)) continue
    porConjunto.set(s, (porConjunto.get(s) ?? 0) + resultadosDe(f))
  }
  return [...porConjunto].filter(([, n]) => n < RESULTADOS_PARA_SALIR_DE_APRENDIZAJE).map(([s]) => s).sort()
}

// ─────────────────────────────────────────────────────────── el puntaje
export type Nota = 'A' | 'B' | 'C' | 'D' | 'F'
export const notaDe = (puntaje: number): Nota => (puntaje >= 90 ? 'A' : puntaje >= 75 ? 'B' : puntaje >= 60 ? 'C' : puntaje >= 40 ? 'D' : 'F')
const VALOR: Partial<Record<Resultado, number>> = { pasa: 1, aviso: 0.5, falla: 0 }

export interface PuntajePorCategoria { readonly categoria: Categoria; readonly puntaje: number | null; readonly decididos: number; readonly aplicables: number }
export interface Puntaje {
  /** 0–100 sobre lo decidido; `null` si no se decidió nada */
  readonly puntaje: number | null
  /** cobertura en fracción (0–1): peso de lo decidido sobre el peso de lo aplicable */
  readonly cobertura: number
  /** con cobertura < 60 % no hay nota: el puntaje es PROVISIONAL */
  readonly nota: Nota | null
  readonly provisional: boolean
  readonly por_categoria: ReadonlyArray<PuntajePorCategoria>
  /** cada chequeo DESCONOCIDO con lo que haría falta para decidirlo */
  readonly faltantes: ReadonlyArray<{ id: string; nombre: string; lo_decide: string }>
}

/** SCORING.md: Σ(valor × gravedad × peso) / Σ(gravedad × peso) sobre lo decidido; desconocido y no aplica fuera del puntaje. */
export function puntuar(hallazgos: ReadonlyArray<Hallazgo>): Puntaje {
  const porId = new Map(hallazgos.map((h) => [h.id, h.resultado] as const))
  let suma = 0, pesoDecidido = 0, pesoAplicable = 0
  const cats = new Map<Categoria, { s: number; p: number; d: number; a: number }>()
  const faltantes: { id: string; nombre: string; lo_decide: string }[] = []
  for (const ch of CHEQUEOS) {
    const r = porId.get(ch.id) ?? 'desconocido'
    if (r === 'no_aplica') continue
    const peso = MULTIPLICADOR[ch.gravedad] * PESO_DE_CATEGORIA[ch.categoria]
    const k = cats.get(ch.categoria) ?? { s: 0, p: 0, d: 0, a: 0 }
    pesoAplicable += peso
    k.a += 1
    const v = VALOR[r]
    if (v === undefined) faltantes.push({ id: ch.id, nombre: ch.nombre, lo_decide: ch.lo_decide })
    else { suma += v * peso; pesoDecidido += peso; k.s += v * peso; k.p += peso; k.d += 1 }
    cats.set(ch.categoria, k)
  }
  const puntaje = pesoDecidido > 0 ? Math.round((suma / pesoDecidido) * 1000) / 10 : null
  const cobertura = pesoAplicable > 0 ? Math.round((pesoDecidido / pesoAplicable) * 1000) / 1000 : 0
  const provisional = cobertura < COBERTURA_MINIMA
  return {
    puntaje, cobertura, provisional,
    nota: puntaje !== null && !provisional ? notaDe(puntaje) : null,
    por_categoria: (Object.keys(PESO_DE_CATEGORIA) as Categoria[]).map((categoria) => {
      const k = cats.get(categoria) ?? { s: 0, p: 0, d: 0, a: 0 }
      return { categoria, puntaje: k.p > 0 ? Math.round((k.s / k.p) * 1000) / 10 : null, decididos: k.d, aplicables: k.a }
    }),
    faltantes,
  }
}

// ─────────────────────────────────────────────────────────── la auditoría completa
export interface Auditoria {
  readonly hallazgos: ReadonlyArray<Hallazgo>
  readonly puntaje: Puntaje
  readonly gasto_sin_resultados: { lista: GastoSinResultados[]; motivo: string } | { lista: null; motivo: string }
  readonly no_tocar_en_aprendizaje: ReadonlyArray<string>
  /** la auditoría solo lee y recomienda: nunca pausa ni mueve presupuesto (cómo avisa y quién pausa lo decide Emilio) */
  readonly solo_recomienda: true
}

/** junta lo que las filas deciden; los otros 43 chequeos quedan DESCONOCIDOS (o lo que traiga `otros`, p. ej. de un agente). */
export function auditar(entrada: {
  filas: ReadonlyArray<FilaDiaria>
  campanas: ReadonlyArray<CampanaConPresupuesto>
  hasta: string
  referencias: Referencias
  otros?: ReadonlyArray<Hallazgo>
}): Auditoria {
  const propios = [chequearFatiga(entrada.filas, entrada.hasta), chequearCtr(entrada.filas, entrada.referencias), chequearPresupuesto(entrada.campanas, entrada.referencias)]
  const ids = new Set(propios.map((h) => h.id))
  const validos = new Set(CHEQUEOS.map((ch) => ch.id))
  const hallazgos = [...propios, ...(entrada.otros ?? []).filter((h) => validos.has(h.id) && !ids.has(h.id))]
  const gasto = gastoSinResultados(entrada.filas, entrada.referencias)
  return {
    hallazgos,
    puntaje: puntuar(hallazgos),
    gasto_sin_resultados: gasto ?? { lista: null, motivo: 'no se calcula: no hay CPA objetivo del cliente ni de su país' },
    no_tocar_en_aprendizaje: conjuntosEnAprendizaje(entrada.filas, entrada.hasta),
    solo_recomienda: true,
  }
}
