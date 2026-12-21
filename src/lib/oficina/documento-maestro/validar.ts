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
  CAMINOS_DE_LA_PIEZA,
  DECISIONES_DEL_CLIP,
  ETAPAS_POR_CAMINO,
  caminoDeLaPieza,
  FORMAS_DE_SUBTITULO,
  MIRADAS_DE_CALIDAD,
  RESULTADOS_DE_LA_MIRADA,
  TIPOS_DE_CASTING,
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
  const castingConReferencia: Array<{ d: string; id: string; tipo: string }> = []
  const elementosPorId = new Map<string, Record<string, unknown>>()
  if (s.tratamiento !== undefined) {
    const t = s.tratamiento
    if (!objeto(t)) problemas.push('1 · el tratamiento no es un objeto')
    else {
      for (const k of ['objetivo', 'publico', 'idea', 'tono', 'estilo_visual', 'sonido'] as const) if (!texto(t[k])) problemas.push(`1 · el tratamiento no trae «${k}»`)
      if (!Array.isArray(t.fuentes) || t.fuentes.length === 0) problemas.push('1 · el tratamiento no dice de dónde salió (fuentes)')
      else t.fuentes.forEach((f, i) => revisarInsumo(f, `1 · fuente ${i + 1}`, problemas))
      // 21-dic · casting, vestuario y dirección de arte: si faltan, AVISO (los documentos de antes no los traían); si vienen mal, problema
      if (t.casting === undefined) avisos.push('1 · el tratamiento no dice el casting (quién aparece)')
      else if (!Array.isArray(t.casting)) problemas.push('1 · el casting no es una lista')
      else
        t.casting.forEach((c, i) => {
          const d = `1 · casting ${i + 1}`
          if (!objeto(c)) return void problemas.push(`${d}: no es un objeto`)
          if (!texto(c.papel)) problemas.push(`${d}: no dice el papel`)
          if (!entre(TIPOS_DE_CASTING, c.tipo)) problemas.push(`${d}: tipo «${String(c.tipo)}» no es ${TIPOS_DE_CASTING.join(', ')}`)
          if (c.referencia !== undefined) {
            if (!texto(c.referencia)) problemas.push(`${d}: la referencia no es un id`)
            else castingConReferencia.push({ d, id: c.referencia, tipo: String(c.tipo) })
          }
        })
      if (t.vestuario === undefined) avisos.push('1 · el tratamiento no dice el vestuario')
      else if (!texto(t.vestuario)) problemas.push('1 · el vestuario está vacío')
      if (t.direccion_de_arte === undefined) avisos.push('1 · el tratamiento no dice la dirección de arte')
      else if (!objeto(t.direccion_de_arte)) problemas.push('1 · la dirección de arte no es un objeto')
      else for (const k of ['locacion', 'utileria', 'ambientacion'] as const) if (!texto(t.direccion_de_arte[k])) problemas.push(`1 · la dirección de arte no dice «${k}»`)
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
        if (texto(e.id) && objeto(e)) elementosPorId.set(e.id, e as Record<string, unknown>)
      })
  }
  // el casting que sale en cuadro nombra su referencia de la sección 3 · un actor real tiene que ser persona real allí (lo real sale de su foto)
  for (const c of castingConReferencia) {
    const el = elementosPorId.get(c.id)
    if (!el) problemas.push(`${c.d}: usa la referencia «${c.id}», que no está en la sección 3`)
    else if (c.tipo === 'actor_real' && el.persona_real !== true) avisos.push(`${c.d}: es un actor real y su referencia «${c.id}» no está marcada como persona real`)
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

  // 4 · el animatic (21-dic · CORRECCIÓN): la lista de planos toma sus duraciones de él · si no coinciden, se AVISA (no se bloquea)
  const animatic = objeto(s.storyboard) ? s.storyboard.animatic : undefined
  if (animatic !== undefined) {
    if (!objeto(animatic) || !Array.isArray(animatic.duraciones)) problemas.push('4 · el animatic no trae «duraciones»')
    else {
      if (!texto(animatic.voz)) problemas.push('4 · el animatic no dice con qué voz se cronometró')
      const filas = objeto(s.lista_de_planos) && Array.isArray(s.lista_de_planos.filas) ? s.lista_de_planos.filas : []
      animatic.duraciones.forEach((x, i) => {
        if (!objeto(x) || !numero(x.plano) || !numero(x.duracion_s) || x.duracion_s <= 0) return void problemas.push(`4 · animatic ${i + 1}: plano o duración no válidos`)
        const f = filas.find((y) => objeto(y) && y.plano === x.plano)
        if (!f) avisos.push(`4 · el animatic cronometra el plano ${x.plano}, que no está en la lista de planos`)
        else if (numero(f.duracion_s) && Math.abs(f.duracion_s - x.duracion_s) > 1e-9)
          avisos.push(`4 · el plano ${x.plano} dura ${f.duracion_s} s en la lista y ${x.duracion_s} s en el animatic: la lista toma la del animatic`)
      })
    }
  }

  // 7 · posproducción · las etapas (21-dic · CORRECCIÓN) van en el orden de su camino: generada (animatic primero) o grabada (montar → bloquear → acabar)
  if (s.posproduccion !== undefined) {
    const p = s.posproduccion
    if (!objeto(p) || !Array.isArray(p.pasos)) problemas.push('7 · la posproducción no trae «pasos»')
    else {
      if (p.camino !== undefined && !entre(CAMINOS_DE_LA_PIEZA, p.camino)) problemas.push(`7 · camino «${String(p.camino)}» no es ${CAMINOS_DE_LA_PIEZA.join(' ni ')}`)
      const camino = entre(CAMINOS_DE_LA_PIEZA, p.camino) ? p.camino : caminoDeLaPieza(objeto(ficha) ? ficha : undefined)
      if (p.etapas !== undefined) {
        if (!Array.isArray(p.etapas)) problemas.push('7 · las etapas no son una lista')
        else {
          const lista = ETAPAS_POR_CAMINO[camino]
          const grupoDe = new Map<string, number>(lista.map((e) => [e.clave, e.grupo]))
          const orden = [...new Set(lista.map((e) => e.grupo))].map((g) => lista.filter((e) => e.grupo === g).map((e) => e.clave).join(' + ')).join(' → ')
          let anterior = 0
          const vistas = new Set<string>()
          p.etapas.forEach((e, i) => {
            const g = grupoDe.get(String(e))
            if (g === undefined) return void problemas.push(`7 · etapa ${i + 1}: «${String(e)}» no es una etapa de una pieza ${camino}`)
            if (vistas.has(String(e))) problemas.push(`7 · etapa ${i + 1}: «${String(e)}» se repite`)
            vistas.add(String(e))
            if (g < anterior) problemas.push(`7 · etapa ${i + 1}: «${String(e)}» va fuera de orden (pieza ${camino}: ${orden})`)
            anterior = Math.max(anterior, g)
          })
        }
      }
      if (p.revision_por_clip !== undefined) {
        if (!Array.isArray(p.revision_por_clip)) problemas.push('7 · la revisión por clip no es una lista')
        else {
          const planos = new Set((objeto(s.lista_de_planos) && Array.isArray(s.lista_de_planos.filas) ? s.lista_de_planos.filas : []).map((f) => (objeto(f) ? f.plano : undefined)))
          p.revision_por_clip.forEach((r, i) => {
            const d = `7 · revisión del clip ${i + 1}`
            if (!objeto(r)) return void problemas.push(`${d}: no es un objeto`)
            if (!numero(r.plano) || !planos.has(r.plano)) problemas.push(`${d}: el plano ${String(r.plano)} no está en la lista de planos`)
            if (!entre(DECISIONES_DEL_CLIP, r.decision)) problemas.push(`${d}: decisión «${String(r.decision)}» no es ${DECISIONES_DEL_CLIP.join(', ')}`)
            if (!Array.isArray(r.fallas) || !r.fallas.every(texto)) problemas.push(`${d}: «fallas» no es una lista de textos`)
            else if (r.decision === 'sin_fallas' && r.fallas.length > 0) problemas.push(`${d}: dice «sin_fallas» y anota fallas`)
            else if (r.decision !== 'sin_fallas' && entre(DECISIONES_DEL_CLIP, r.decision) && r.fallas.length === 0) problemas.push(`${d}: decide «${r.decision}» sin decir qué falla`)
            if (r.referencia_a_corregir !== undefined && !elementosPorId.has(String(r.referencia_a_corregir)))
              problemas.push(`${d}: la referencia a corregir «${String(r.referencia_a_corregir)}» no está en la sección 3`)
          })
        }
      }
    }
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

  // 11 · revisión de calidad (21-dic) · contra el tratamiento, las tres miradas una vez cada una · solo registra: no aprueba ni frena nada
  if (s.revision_de_calidad !== undefined) {
    const r = s.revision_de_calidad
    if (!objeto(r) || !Array.isArray(r.miradas)) problemas.push('11 · la revisión de calidad no trae «miradas»')
    else {
      if (r.contra !== 'tratamiento') problemas.push('11 · la revisión de calidad se mide contra el tratamiento')
      const claves = MIRADAS_DE_CALIDAD.map((m) => m.clave as string)
      const vistas = new Set<string>()
      r.miradas.forEach((m, i) => {
        const d = `11 · mirada ${i + 1}`
        if (!objeto(m)) return void problemas.push(`${d}: no es un objeto`)
        if (!claves.includes(String(m.mirada))) return void problemas.push(`${d}: «${String(m.mirada)}» no es ${claves.join(', ')}`)
        if (vistas.has(String(m.mirada))) problemas.push(`${d}: la mirada «${String(m.mirada)}» se repite`)
        vistas.add(String(m.mirada))
        if (!entre(RESULTADOS_DE_LA_MIRADA, m.resultado)) problemas.push(`${d}: resultado «${String(m.resultado)}» no válido`)
        if (!Array.isArray(m.observaciones) || !m.observaciones.every(texto)) problemas.push(`${d}: «observaciones» no es una lista de textos`)
        else if ((m.resultado === 'con_observaciones' || m.resultado === 'no_pasa') && m.observaciones.length === 0) problemas.push(`${d}: dice «${m.resultado}» sin anotar qué`)
      })
      for (const c of claves) if (!vistas.has(c)) problemas.push(`11 · falta la mirada «${c}»`)
    }
  }

  // 12 · entrega (21-dic) · máster + derivados, cada uno con su especificación · lo que no se sabe de una red se AVISA (no se inventa)
  if (s.entrega !== undefined) {
    const e = s.entrega
    if (!objeto(e)) problemas.push('12 · la entrega no es un objeto')
    else {
      const revisarEspec = (x: unknown, d: string) => {
        if (!objeto(x)) return void problemas.push(`${d}: no es un objeto`)
        for (const k of ['destino', 'formato', 'codec_video', 'codec_audio', 'relacion'] as const) if (!texto(x[k])) problemas.push(`${d}: no dice «${k}»`)
        if (!texto(x.medida)) avisos.push(`${d}: falta la medida (ancho×alto) · completar`)
        else if (!/^\d+x\d+$/.test(x.medida)) problemas.push(`${d}: la medida «${x.medida}» no es ancho×alto (p. ej. 1080x1920)`)
        if (!numero(x.fps) || x.fps <= 0) problemas.push(`${d}: fps no válido`)
        for (const k of ['duracion_s_max', 'peso_mb_max'] as const) if (x[k] !== undefined && (!numero(x[k]) || (x[k] as number) <= 0)) problemas.push(`${d}: «${k}» no válido`)
        if (!entre(FORMAS_DE_SUBTITULO, x.subtitulos)) problemas.push(`${d}: subtítulos «${String(x.subtitulos)}» no válido`)
        if (x.zona_segura !== undefined) {
          const z = x.zona_segura
          if (!objeto(z) || !numero(z.arriba_pct) || !numero(z.abajo_pct) || z.arriba_pct < 0 || z.abajo_pct < 0 || z.arriba_pct + z.abajo_pct >= 100)
            problemas.push(`${d}: la zona segura no es válida`)
        }
      }
      revisarEspec(e.master, '12 · máster')
      if (!Array.isArray(e.derivados)) problemas.push('12 · los derivados no son una lista')
      else {
        if (e.derivados.length === 0) avisos.push('12 · la entrega no tiene derivados por red')
        e.derivados.forEach((x, i) => revisarEspec(x, `12 · derivado ${i + 1}`))
      }
      if (!texto(e.donde_queda)) avisos.push('12 · no dice dónde queda la pieza final')
      // pregunta abierta para Emilio: solo se revisa la forma; mientras esté vacía, se recuerda que falta su respuesta
      if (e.se_declara_que_es_ia === null) avisos.push('12 · ¿se declara que es IA? · pregunta abierta para Emilio')
      else if (typeof e.se_declara_que_es_ia !== 'boolean') problemas.push('12 · «se_declara_que_es_ia» no es sí/no ni vacío')
    }
  }
  return fin()
}
