/**
 * EL DOCUMENTO MAESTRO · la validación del contrato (SPRINT 5 · noche del 16-dic). Pura: sin red, sin base, sin modelo.
 *
 * `problemas` = el documento no cumple el contrato (la pieza no se muestra a Emilio así). `avisos` = se puede seguir, pero alguien tiene que mirarlo.
 * Reglas que vienen de decisiones, no de gusto:
 *   - una fila con herramienta sin camino NO bloquea: exige su `reemplazo` y su riesgo en la sección 10 (decisión de Lenovo n.º 3, provisional);
 *   - un insumo «creado» exige quién lo crea (ADENDA de Emilio 18:54Z: «si no hay fuente, quién lo crea»);
 *   - lo estimado no puede pasar el tope: el director recorta antes de mostrar (diseño, recorrido paso 6).
 */
import {
  CODIGOS_DE_HERRAMIENTA,
  ESTADOS_DE_LA_FILA,
  ESTADOS_DE_LA_REFERENCIA,
  ORIGENES_DEL_INSUMO,
  ORIGENES_DEL_RIESGO,
  SIN_CAMINO_SEGUN_EL_LISTADO_1,
  TIPOS_DE_ELEMENTO,
  VERSION_DEL_DOCUMENTO_MAESTRO,
  type DocumentoMaestro,
  type Insumo,
} from './contrato'

export interface ResultadoDeLaValidacion {
  ok: boolean
  problemas: string[]
  avisos: string[]
}

export interface OpcionesDeLaValidacion {
  /** códigos sin camino según el catálogo vivo de CC2; por omisión, la foto del Listado 1 */
  sinCamino?: readonly string[]
  /** exigir las secciones del director (1, 3, 5 y 10): al mostrar a Emilio, sí; mientras se escribe, no */
  exigirLasDelDirector?: boolean
}

const texto = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const numero = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const entre = <T extends string>(lista: readonly T[], x: unknown): x is T => typeof x === 'string' && (lista as readonly string[]).includes(x)

function revisarInsumo(i: unknown, donde: string, problemas: string[]) {
  if (!objeto(i)) return void problemas.push(`${donde}: el insumo no es un objeto`)
  const ins = i as Partial<Insumo>
  if (!texto(ins.que)) problemas.push(`${donde}: el insumo no dice qué es`)
  if (!entre(ORIGENES_DEL_INSUMO, ins.origen)) problemas.push(`${donde}: origen «${String(ins.origen)}» no es uno de ${ORIGENES_DEL_INSUMO.join(', ')}`)
  if (ins.origen === 'creado' && !(objeto(ins.quien_crea) && texto(ins.quien_crea.quien) && texto(ins.quien_crea.como)))
    problemas.push(`${donde}: «${String(ins.que)}» es creado y no dice quién lo crea ni cómo`)
}

export function validarDocumento(doc: unknown, opciones: OpcionesDeLaValidacion = {}): ResultadoDeLaValidacion {
  const problemas: string[] = []
  const avisos: string[] = []
  const fin = () => ({ ok: problemas.length === 0, problemas, avisos })
  if (!objeto(doc)) return (problemas.push('el documento no es un objeto'), fin())
  if (doc.version !== VERSION_DEL_DOCUMENTO_MAESTRO) problemas.push(`versión «${String(doc.version)}»: se espera «${VERSION_DEL_DOCUMENTO_MAESTRO}»`)
  if (!objeto(doc.secciones)) return (problemas.push('falta «secciones»'), fin())
  const s = doc.secciones as DocumentoMaestro['secciones']
  const sinCamino = opciones.sinCamino ?? SIN_CAMINO_SEGUN_EL_LISTADO_1

  // 0 · ficha
  const ficha = s.ficha
  if (!objeto(ficha)) problemas.push('0 · falta la ficha del encargo')
  else {
    for (const k of ['tipo_de_pieza', 'red', 'formato', 'idioma'] as const) if (!texto(ficha[k])) problemas.push(`0 · la ficha no trae «${k}»`)
    if (!numero(ficha.tope_usd) || ficha.tope_usd < 0) problemas.push('0 · la ficha no trae un tope válido')
  }

  if (opciones.exigirLasDelDirector)
    for (const k of ['tratamiento', 'referencias', 'lista_de_planos', 'riesgos'] as const) if (!s[k]) problemas.push(`falta la sección «${k}» (la escribe el director)`)

  // 1 · tratamiento
  if (s.tratamiento !== undefined) {
    const t = s.tratamiento
    if (!objeto(t)) problemas.push('1 · el tratamiento no es un objeto')
    else {
      for (const k of ['objetivo', 'publico', 'idea', 'tono', 'estilo_visual', 'sonido'] as const) if (!texto(t[k])) problemas.push(`1 · el tratamiento no trae «${k}»`)
      if (!Array.isArray(t.fuentes) || t.fuentes.length === 0) problemas.push('1 · el tratamiento no dice de dónde salió (fuentes)')
      else t.fuentes.forEach((f, i) => revisarInsumo(f, `1 · fuente ${i + 1}`, problemas))
    }
  }

  // 3 · referencias
  const idsDeReferencia = new Set<string>()
  if (s.referencias !== undefined) {
    const els = objeto(s.referencias) ? s.referencias.elementos : undefined
    if (!Array.isArray(els)) problemas.push('3 · las referencias no traen «elementos»')
    else
      els.forEach((e, i) => {
        const d = `3 · elemento ${i + 1}`
        if (!objeto(e)) return void problemas.push(`${d}: no es un objeto`)
        if (!texto(e.id)) problemas.push(`${d}: sin id`)
        else if (idsDeReferencia.has(e.id)) problemas.push(`${d}: el id «${e.id}» se repite`)
        else idsDeReferencia.add(e.id)
        if (!entre(TIPOS_DE_ELEMENTO, e.tipo)) problemas.push(`${d}: tipo «${String(e.tipo)}» no es personaje, producto ni lugar`)
        if (!texto(e.nombre)) problemas.push(`${d}: sin nombre`)
        if (!entre(ORIGENES_DEL_INSUMO, e.origen)) problemas.push(`${d}: origen «${String(e.origen)}» no válido`)
        if (e.origen === 'creado' && !(objeto(e.quien_crea) && texto(e.quien_crea.quien) && texto(e.quien_crea.como)))
          problemas.push(`${d}: «${String(e.nombre)}» es creado y no dice quién lo crea ni cómo`)
        if (e.herramienta !== undefined && !CODIGOS_DE_HERRAMIENTA.includes(String(e.herramienta)))
          problemas.push(`${d}: herramienta «${String(e.herramienta)}» no está en el Listado 1`)
        if (e.estado !== undefined && !entre(ESTADOS_DE_LA_REFERENCIA, e.estado)) problemas.push(`${d}: estado «${String(e.estado)}» no válido`)
        if (e.planos !== undefined && !(Array.isArray(e.planos) && e.planos.every((p) => numero(p) && Number.isInteger(p) && p >= 1)))
          problemas.push(`${d}: «planos» no es una lista de números de plano`)
        for (const k of ['fotos_ids', 'imagenes'] as const)
          if (e[k] !== undefined && !(Array.isArray(e[k]) && (e[k] as unknown[]).every(texto))) problemas.push(`${d}: «${k}» no es una lista de textos`)
        if (e.persona_real !== undefined && typeof e.persona_real !== 'boolean') problemas.push(`${d}: «persona_real» no es sí/no`)
        // regla de la casa: lo real sale de su foto, nunca se dibuja · una persona real no puede ser «creada»
        if (e.persona_real === true && e.origen === 'creado') problemas.push(`${d}: «${String(e.nombre)}» es una persona real y no se puede crear: sale de su foto con permiso`)
      })
  }

  // 5 · lista de planos
  const planosConRiesgoDeCamino = new Set<number>()
  const riesgos = objeto(s.riesgos) && Array.isArray(s.riesgos.items) ? s.riesgos.items : []
  for (const r of riesgos) if (objeto(r) && r.origen === 'herramienta_sin_camino' && numero(r.plano)) planosConRiesgoDeCamino.add(r.plano)
  let estimado = 0
  if (s.lista_de_planos !== undefined) {
    const filas = objeto(s.lista_de_planos) ? s.lista_de_planos.filas : undefined
    if (!Array.isArray(filas) || filas.length === 0) problemas.push('5 · la lista de planos está vacía')
    else {
      const vistos = new Set<number>()
      filas.forEach((f, i) => {
        const d = `5 · fila ${i + 1}`
        if (!objeto(f)) return void problemas.push(`${d}: no es un objeto`)
        if (!numero(f.plano) || !Number.isInteger(f.plano) || f.plano < 1) problemas.push(`${d}: número de plano no válido`)
        else if (vistos.has(f.plano)) problemas.push(`${d}: el plano ${f.plano} se repite`)
        else vistos.add(f.plano)
        for (const k of ['encuadre', 'movimiento', 'accion', 'dialogo_o_sonido', 'quien_ejecuta', 'entrega', 'sigue_a', 'si_falla'] as const)
          if (!texto(f[k])) problemas.push(`${d}: no dice «${k}»`)
        if (!numero(f.duracion_s) || f.duracion_s <= 0) problemas.push(`${d}: duración no válida`)
        if (f.cantidad !== undefined && (!numero(f.cantidad) || !Number.isInteger(f.cantidad) || f.cantidad < 1)) problemas.push(`${d}: cantidad no válida`)
        if (!numero(f.costo_usd_estimado) || f.costo_usd_estimado < 0) problemas.push(`${d}: costo estimado no válido`)
        else estimado += f.costo_usd_estimado
        if (!CODIGOS_DE_HERRAMIENTA.includes(String(f.herramienta))) problemas.push(`${d}: herramienta «${String(f.herramienta)}» no está en el Listado 1`)
        else if (sinCamino.includes(String(f.herramienta))) {
          if (!texto(f.reemplazo)) problemas.push(`${d}: la herramienta ${f.herramienta} hoy no se puede pedir y la fila no dice su reemplazo`)
          // el reemplazo es un CÓDIGO que sí se puede pedir: un texto libre lo cotizaba en 0 (🟡 de CC6 a #1376/#1377)
          else if (!CODIGOS_DE_HERRAMIENTA.includes(f.reemplazo)) problemas.push(`${d}: el reemplazo «${f.reemplazo}» no es un código del Listado 1`)
          else if (sinCamino.includes(f.reemplazo)) problemas.push(`${d}: el reemplazo ${f.reemplazo} tampoco se puede pedir hoy`)
          if (numero(f.plano) && !planosConRiesgoDeCamino.has(f.plano)) problemas.push(`${d}: la herramienta ${f.herramienta} hoy no se puede pedir y no está en Riesgos (10)`)
        }
        if (!Array.isArray(f.insumos) || f.insumos.length === 0) problemas.push(`${d}: no dice de dónde sale su insumo`)
        else f.insumos.forEach((x, j) => revisarInsumo(x, `${d} · insumo ${j + 1}`, problemas))
        if (!Array.isArray(f.referencias)) problemas.push(`${d}: «referencias» no es una lista`)
        else for (const r of f.referencias) if (!idsDeReferencia.has(String(r))) problemas.push(`${d}: usa la referencia «${String(r)}», que no está en la sección 3`)
      })
      const guion = objeto(s.guion) && Array.isArray(s.guion.planos) ? s.guion.planos : null
      if (guion) for (const p of guion) if (objeto(p) && numero(p.numero) && !vistos.has(p.numero)) avisos.push(`5 · el plano ${p.numero} del guion no tiene fila`)
    }
  }
  if (objeto(ficha) && numero(ficha.tope_usd) && ficha.tope_usd >= 0 && estimado > ficha.tope_usd + 1e-9)
    problemas.push(`5 · lo estimado (US$ ${estimado.toFixed(2)}) pasa el tope (US$ ${ficha.tope_usd.toFixed(2)}): el director recorta antes de mostrar`)

  // 6 · producción
  if (s.produccion !== undefined) {
    const fs = objeto(s.produccion) ? s.produccion.filas : undefined
    if (!Array.isArray(fs)) problemas.push('6 · la producción no trae «filas»')
    else fs.forEach((f, i) => { if (!objeto(f) || !entre(ESTADOS_DE_LA_FILA, f.estado)) problemas.push(`6 · fila ${i + 1}: estado no válido`) })
  }

  // 9 · costo (lo calcula CC2): no puede pasar su tope
  if (objeto(s.costo) && numero(s.costo.total_usd) && numero(s.costo.tope_usd) && s.costo.total_usd > s.costo.tope_usd + 1e-9)
    problemas.push(`9 · el costo total (US$ ${s.costo.total_usd.toFixed(2)}) pasa el tope (US$ ${s.costo.tope_usd.toFixed(2)})`)

  // 10 · riesgos
  if (s.riesgos !== undefined) {
    if (!objeto(s.riesgos) || !Array.isArray(s.riesgos.items)) problemas.push('10 · los riesgos no traen «items»')
    else
      s.riesgos.items.forEach((r, i) => {
        if (!objeto(r) || !texto(r.que)) problemas.push(`10 · riesgo ${i + 1}: no dice qué`)
        else if (!entre(ORIGENES_DEL_RIESGO, r.origen)) problemas.push(`10 · riesgo ${i + 1}: origen «${String(r.origen)}» no válido`)
      })
  }
  return fin()
}
