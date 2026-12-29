/**
 * EL DOCUMENTO MAESTRO · la validación del contrato (SPRINT 5 · noche del 16-dic). Pura: sin red, sin base, sin modelo.
 *
 * `problemas` = el documento no cumple el contrato (la pieza no se muestra a Emilio así). `avisos` = se puede seguir, pero alguien tiene que mirarlo.
 * Reglas que vienen de decisiones, no de gusto:
 * v2 (21-dic): los números de las secciones acordadas con Emilio (ver `contrato.ts`) · 23-dic: 13 secciones (sin Costo, sin Riesgos, sin escalar).
 *   - una fila con herramienta sin camino NO bloquea: exige su `reemplazo` en la misma fila (decisión de Lenovo n.º 3, provisional);
 *   - lo que falta va dentro de 1 · Inventario, con a quién se pide (orden de Emilio, 23-dic);
 *   - un insumo «creado» exige quién lo crea (ADENDA de Emilio 18:54Z: «si no hay fuente, quién lo crea»);
 *   - lo que cuesta la lista no puede pasar el tope: el director recorta antes de mostrar (diseño, recorrido paso 6). 23-dic (Lenovo 17:05Z):
 *     sale la columna «Costo estimado»; la cuenta la hace el código con los precios del catálogo (`costo.ts`), no la cifra del director.
 */
import {
  CODIGOS_DE_HERRAMIENTA,
  CAMINOS_DE_LA_PIEZA,
  DECISIONES_DEL_CLIP,
  GRABADA_GENERADA_O_MIXTA,
  SERVICIOS_DE_VOZ,
  TIPOS_DE_MATERIAL,
  ETAPAS_POR_CAMINO,
  caminoDeLaPieza,
  FORMAS_DE_SUBTITULO,
  MEDIDA_POR_RELACION,
  MIRADAS_DE_CALIDAD,
  RESULTADOS_DE_LA_MIRADA,
  TIPOS_DE_CASTING,
  ESTADOS_DE_LA_FILA,
  ESTADOS_DE_LA_REFERENCIA,
  ORIGENES_DEL_INSUMO,
  ORIGENES_DEL_FALTANTE,
  SIN_CAMINO_SEGUN_EL_LISTADO_1,
  TIPOS_DE_ELEMENTO,
  VERSION_DEL_DOCUMENTO_MAESTRO,
  type DocumentoMaestro,
  type Insumo,
} from './contrato'
import { costoDelDocumento, type FilaParaElCosto } from './costo'

export interface ResultadoDeLaValidacion {
  ok: boolean
  problemas: string[]
  avisos: string[]
}

export interface OpcionesDeLaValidacion {
  /** códigos sin camino según el catálogo vivo de CC2; por omisión, la foto del Listado 1 */
  sinCamino?: readonly string[]
  /** exigir las secciones del director (2, 4 y 8): al mostrar a Emilio, sí; mientras se escribe, no */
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

  // 0 · ficha · «tipo de pieza: grabada / generada / mixta (esencial)»
  const ficha = s.ficha
  if (!objeto(ficha)) problemas.push('0 · falta la ficha del encargo')
  else {
    for (const k of ['tipo_de_pieza', 'red', 'formato', 'idioma'] as const) if (!texto(ficha[k])) problemas.push(`0 · la ficha no trae «${k}»`)
    if (!numero(ficha.tope_usd) || ficha.tope_usd < 0) problemas.push('0 · la ficha no trae un tope válido')
    if (!entre(GRABADA_GENERADA_O_MIXTA, ficha.grabada_o_generada))
      problemas.push(`0 · la ficha no dice si la pieza es ${GRABADA_GENERADA_O_MIXTA.join(', ')} (es esencial)`)
    if (ficha.zonas_libres_de_texto !== undefined && !zonaValida(ficha.zonas_libres_de_texto)) problemas.push('0 · las zonas libres de texto no son válidas')
  }
  const modo = objeto(ficha) ? ficha.grabada_o_generada : undefined

  if (opciones.exigirLasDelDirector)
    for (const k of ['tratamiento', 'referencias', 'lista_de_planos'] as const) if (!s[k]) problemas.push(`falta la sección «${k}» (la escribe el director)`)

  // 1 · inventario · «fotos, clips descritos y transcritos, logos, personajes, voces con permiso» · lo que no está NO se inventa
  let clipsDelCliente = 0
  if (s.inventario !== undefined) {
    const ms = objeto(s.inventario) ? s.inventario.materiales : undefined
    if (!Array.isArray(ms)) problemas.push('1 · el inventario no trae «materiales»')
    else {
      const ids = new Set<string>()
      ms.forEach((m, i) => {
        const d = `1 · material ${i + 1}`
        if (!objeto(m)) return void problemas.push(`${d}: no es un objeto`)
        if (!texto(m.id)) problemas.push(`${d}: sin id`)
        else if (ids.has(m.id)) problemas.push(`${d}: el id «${m.id}» se repite`)
        else ids.add(m.id)
        if (!entre(TIPOS_DE_MATERIAL, m.tipo)) problemas.push(`${d}: tipo «${String(m.tipo)}» no es ${TIPOS_DE_MATERIAL.join(', ')}`)
        if (!texto(m.descripcion)) problemas.push(`${d}: no dice qué es (descripción)`)
        if (!texto(m.fuente)) problemas.push(`${d}: no dice de dónde sale`)
        if (m.duracion_s !== undefined && (!numero(m.duracion_s) || m.duracion_s <= 0)) problemas.push(`${d}: duración no válida`)
        if (m.con_permiso !== undefined && typeof m.con_permiso !== 'boolean') problemas.push(`${d}: «con_permiso» no es sí/no`)
        if (m.tipo === 'clip') {
          clipsDelCliente++
          if (m.transcripcion === undefined) avisos.push(`${d}: el clip no trae su transcripción (los clips van descritos y transcritos)`)
          else if (typeof m.transcripcion !== 'string') problemas.push(`${d}: la transcripción no es un texto`)
        }
        // «voces con permiso»: una voz sin permiso escrito no entra
        if (m.tipo === 'voz' && m.con_permiso !== true) problemas.push(`${d}: es una voz y no tiene permiso escrito`)
      })
    }
    // 23-dic · «qué hay y qué falta (y a quién se pide)»: cada faltante dice qué falta, de qué tipo y a quién se le pide
    const fs = objeto(s.inventario) ? s.inventario.faltantes : undefined
    if (fs !== undefined) {
      if (!Array.isArray(fs)) problemas.push('1 · los faltantes no son una lista')
      else
        fs.forEach((x, i) => {
          const d = `1 · faltante ${i + 1}`
          if (!objeto(x) || !texto(x.que)) return void problemas.push(`${d}: no dice qué falta`)
          if (!entre(ORIGENES_DEL_FALTANTE, x.origen)) problemas.push(`${d}: origen «${String(x.origen)}» no es ${ORIGENES_DEL_FALTANTE.join(', ')}`)
          if (!texto(x.a_quien_se_pide)) problemas.push(`${d}: no dice a quién se pide`)
          if (x.plano !== undefined && !(numero(x.plano) && Number.isInteger(x.plano) && x.plano >= 1)) problemas.push(`${d}: el plano no es un número de plano`)
          if (x.reemplazo !== undefined && !texto(x.reemplazo)) problemas.push(`${d}: el reemplazo está vacío`)
        })
    }
  }
  // una pieza grabada (o mixta) se hace con los clips del cliente: sin clips en el inventario no hay con qué grabarla
  if ((modo === 'grabada' || modo === 'mixta') && clipsDelCliente === 0)
    problemas.push(`1 · la pieza es ${modo} y el inventario no tiene clips del cliente (si no hay material, la pieza es generada: no se inventa)`)

  // 2 · tratamiento
  const castingConReferencia: Array<{ d: string; id: string; tipo: string }> = []
  const elementosPorId = new Map<string, Record<string, unknown>>()
  if (s.tratamiento !== undefined) {
    const t = s.tratamiento
    if (!objeto(t)) problemas.push('2 · el tratamiento no es un objeto')
    else {
      for (const k of ['objetivo', 'publico', 'idea', 'tono', 'estilo_visual', 'sonido'] as const) if (!texto(t[k])) problemas.push(`2 · el tratamiento no trae «${k}»`)
      if (!Array.isArray(t.fuentes) || t.fuentes.length === 0) problemas.push('2 · el tratamiento no dice de dónde salió (fuentes)')
      else t.fuentes.forEach((f, i) => revisarInsumo(f, `2 · fuente ${i + 1}`, problemas))
      // 21-dic · casting, vestuario y dirección de arte: si faltan, AVISO (los documentos de antes no los traían); si vienen mal, problema
      if (t.casting === undefined) avisos.push('2 · el tratamiento no dice el casting (quién aparece)')
      else if (!Array.isArray(t.casting)) problemas.push('2 · el casting no es una lista')
      else
        t.casting.forEach((c, i) => {
          const d = `2 · casting ${i + 1}`
          if (!objeto(c)) return void problemas.push(`${d}: no es un objeto`)
          if (!texto(c.papel)) problemas.push(`${d}: no dice el papel`)
          if (!entre(TIPOS_DE_CASTING, c.tipo)) problemas.push(`${d}: tipo «${String(c.tipo)}» no es ${TIPOS_DE_CASTING.join(', ')}`)
          if (c.referencia !== undefined) {
            if (!texto(c.referencia)) problemas.push(`${d}: la referencia no es un id`)
            else castingConReferencia.push({ d, id: c.referencia, tipo: String(c.tipo) })
          }
        })
      if (t.vestuario === undefined) avisos.push('2 · el tratamiento no dice el vestuario')
      else if (!texto(t.vestuario)) problemas.push('2 · el vestuario está vacío')
      if (t.direccion_de_arte === undefined) avisos.push('2 · el tratamiento no dice la dirección de arte')
      else if (!objeto(t.direccion_de_arte)) problemas.push('2 · la dirección de arte no es un objeto')
      else for (const k of ['locacion', 'utileria', 'ambientacion'] as const) if (!texto(t.direccion_de_arte[k])) problemas.push(`2 · la dirección de arte no dice «${k}»`)
    }
  }

  // 4 · referencias fijas
  const idsDeReferencia = new Set<string>()
  if (s.referencias !== undefined) {
    const els = objeto(s.referencias) ? s.referencias.elementos : undefined
    if (!Array.isArray(els)) problemas.push('4 · las referencias no traen «elementos»')
    else
      els.forEach((e, i) => {
        const d = `4 · elemento ${i + 1}`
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
  // el casting que sale en cuadro nombra su referencia de la sección 4 · un actor real tiene que ser persona real allí (lo real sale de su foto)
  for (const c of castingConReferencia) {
    const el = elementosPorId.get(c.id)
    if (!el) problemas.push(`${c.d}: usa la referencia «${c.id}», que no está en la sección 4`)
    else if (c.tipo === 'actor_real' && el.persona_real !== true) avisos.push(`${c.d}: es un actor real y su referencia «${c.id}» no está marcada como persona real`)
  }

  // 6 · voz y música · «con licencia» · voz clonada solo con consentimiento escrito · la más parecida queda como aviso
  if (s.voz_y_musica !== undefined) {
    const vm = s.voz_y_musica
    if (!objeto(vm)) problemas.push('6 · la voz y la música no son un objeto')
    else {
      const l = vm.locucion
      if (l !== null) {
        if (!objeto(l)) problemas.push('6 · la locución no es un objeto (o null si la pieza no lleva voz)')
        else {
          if (!texto(l.voz)) problemas.push('6 · la locución no dice qué voz')
          if (!entre(SERVICIOS_DE_VOZ, l.servicio)) problemas.push(`6 · el servicio de voz «${String(l.servicio)}» no es ${SERVICIOS_DE_VOZ.join(' ni ')}`)
          if (typeof l.de_marca !== 'boolean') problemas.push('6 · la locución no dice si es la voz de marca')
          if (!texto(l.texto)) problemas.push('6 · la locución no trae el texto que se dice')
          if (l.clonada === true && !texto(l.consentimiento_escrito)) problemas.push('6 · la voz es clonada y no dice dónde está el consentimiento escrito')
          if (l.duracion_s !== undefined && (!numero(l.duracion_s) || l.duracion_s <= 0)) problemas.push('6 · la duración de la locución no es válida')
          if (l.la_mas_parecida === true) avisos.push('6 · no había una voz adecuada y sale la más parecida')
        }
      }
      const m = vm.musica
      if (m !== null) {
        if (!objeto(m)) problemas.push('6 · la música no es un objeto (o null si la pieza no lleva música)')
        else {
          if (!texto(m.nombre)) problemas.push('6 · la música no dice cuál es')
          if (!entre(ORIGENES_DEL_INSUMO, m.origen)) problemas.push(`6 · el origen de la música «${String(m.origen)}» no es válido`)
          if (!texto(m.licencia)) problemas.push('6 · la música no dice su licencia (va con licencia)')
          if (typeof m.al_ritmo !== 'boolean') problemas.push('6 · la música no dice si se corta al ritmo')
        }
      }
    }
  }

  // 7 · animatic · el corte bloqueado: la lista de planos toma sus tiempos de él · si no coinciden, se AVISA (no se bloquea)
  const animatic = s.animatic
  if (animatic !== undefined) {
    if (!objeto(animatic) || !Array.isArray(animatic.duraciones)) problemas.push('7 · el animatic no trae «duraciones»')
    else {
      if (!texto(animatic.voz)) problemas.push('7 · el animatic no dice con qué voz se cronometró')
      const filas = objeto(s.lista_de_planos) && Array.isArray(s.lista_de_planos.filas) ? s.lista_de_planos.filas : []
      animatic.duraciones.forEach((x, i) => {
        if (!objeto(x) || !numero(x.plano) || !numero(x.duracion_s) || x.duracion_s <= 0) return void problemas.push(`7 · animatic ${i + 1}: plano o duración no válidos`)
        const f = filas.find((y) => objeto(y) && y.plano === x.plano)
        if (!f) avisos.push(`7 · el animatic cronometra el plano ${x.plano}, que no está en la lista de planos`)
        else if (numero(f.duracion_s) && Math.abs(f.duracion_s - x.duracion_s) > 1e-9)
          avisos.push(`7 · el plano ${x.plano} dura ${f.duracion_s} s en la lista y ${x.duracion_s} s en el animatic: la lista toma la del animatic`)
      })
      if (animatic.golpes_s !== undefined && !(Array.isArray(animatic.golpes_s) && animatic.golpes_s.every((g) => numero(g) && g >= 0)))
        problemas.push('7 · los golpes de la música no son una lista de segundos')
      const vm = objeto(s.voz_y_musica) ? s.voz_y_musica : undefined
      if (vm && objeto(vm.musica) && vm.musica.al_ritmo === true && !(Array.isArray(animatic.golpes_s) && animatic.golpes_s.length > 0))
        avisos.push('7 · la música se corta al ritmo y el animatic no trae sus golpes')
      if (animatic.clips_reales !== undefined && !(Array.isArray(animatic.clips_reales) && animatic.clips_reales.every((p) => numero(p) && Number.isInteger(p) && p >= 1)))
        problemas.push('7 · «clips_reales» no es una lista de números de plano')
      // «en pieza grabada: primer montaje con los clips reales»
      if (modo === 'grabada' && !(Array.isArray(animatic.clips_reales) && animatic.clips_reales.length > 0))
        problemas.push('7 · la pieza es grabada y el animatic no es el primer montaje con los clips reales')
      // mixta (Lenovo 22:05Z): «animatic con clips reales donde hay y la imagen del storyboard donde no»
      if (modo === 'mixta') {
        const reales = Array.isArray(animatic.clips_reales) ? animatic.clips_reales : []
        if (reales.length === 0) problemas.push('7 · la pieza es mixta y el animatic no dice qué planos llevan clip real')
        else if (filas.length > 0 && filas.every((f) => objeto(f) && reales.includes(f.plano as number)))
          avisos.push('7 · la pieza es mixta y todos los planos tienen clip real: es grabada')
        const cuadros = objeto(s.storyboard) && Array.isArray(s.storyboard.cuadros) ? s.storyboard.cuadros : []
        for (const f of filas)
          if (objeto(f) && numero(f.plano) && !reales.includes(f.plano) && !cuadros.some((c) => objeto(c) && c.plano === f.plano))
            avisos.push(`7 · el plano ${f.plano} no tiene clip real ni cuadro en el storyboard`)
      }
    }
  }

  // 8 · lista de planos
  const filasParaElCosto: FilaParaElCosto[] = []
  const planosDeLaLista = new Set<number>()
  if (s.lista_de_planos !== undefined) {
    const filas = objeto(s.lista_de_planos) ? s.lista_de_planos.filas : undefined
    if (!Array.isArray(filas) || filas.length === 0) problemas.push('8 · la lista de planos está vacía')
    else {
      filas.forEach((f, i) => {
        const d = `8 · fila ${i + 1}`
        if (!objeto(f)) return void problemas.push(`${d}: no es un objeto`)
        if (!numero(f.plano) || !Number.isInteger(f.plano) || f.plano < 1) problemas.push(`${d}: número de plano no válido`)
        else if (planosDeLaLista.has(f.plano)) problemas.push(`${d}: el plano ${f.plano} se repite`)
        else planosDeLaLista.add(f.plano)
        for (const k of ['encuadre', 'movimiento', 'accion', 'dialogo_o_sonido', 'quien_ejecuta', 'entrega', 'sigue_a', 'si_falla'] as const)
          if (!texto(f[k])) problemas.push(`${d}: no dice «${k}»`)
        if (!numero(f.duracion_s) || f.duracion_s <= 0) problemas.push(`${d}: duración no válida`)
        if (f.cantidad !== undefined && (!numero(f.cantidad) || !Number.isInteger(f.cantidad) || f.cantidad < 1)) problemas.push(`${d}: cantidad no válida`)
        if (!CODIGOS_DE_HERRAMIENTA.includes(String(f.herramienta))) problemas.push(`${d}: herramienta «${String(f.herramienta)}» no está en el Listado 1`)
        else if (sinCamino.includes(String(f.herramienta))) {
          if (!texto(f.reemplazo)) problemas.push(`${d}: la herramienta ${f.herramienta} hoy no se puede pedir y la fila no dice su reemplazo`)
          // el reemplazo es un CÓDIGO que sí se puede pedir: un texto libre lo cotizaba en 0 (🟡 de CC6 a #1376/#1377)
          else if (!CODIGOS_DE_HERRAMIENTA.includes(f.reemplazo)) problemas.push(`${d}: el reemplazo «${f.reemplazo}» no es un código del Listado 1`)
          else if (sinCamino.includes(f.reemplazo)) problemas.push(`${d}: el reemplazo ${f.reemplazo} tampoco se puede pedir hoy`)
        }
        if (numero(f.plano) && numero(f.duracion_s) && typeof f.herramienta === 'string')
          filasParaElCosto.push({ plano: f.plano, herramienta: f.herramienta, duracion_s: f.duracion_s, ...(numero(f.cantidad) ? { cantidad: f.cantidad } : {}), ...(typeof f.reemplazo === 'string' ? { reemplazo: f.reemplazo } : {}) })
        if (!Array.isArray(f.insumos) || f.insumos.length === 0) problemas.push(`${d}: no dice de dónde sale su insumo`)
        else f.insumos.forEach((x, j) => revisarInsumo(x, `${d} · insumo ${j + 1}`, problemas))
        if (!Array.isArray(f.referencias)) problemas.push(`${d}: «referencias» no es una lista`)
        else for (const r of f.referencias) if (!idsDeReferencia.has(String(r))) problemas.push(`${d}: usa la referencia «${String(r)}», que no está en la sección 4`)
      })
      const guion = objeto(s.guion) && Array.isArray(s.guion.planos) ? s.guion.planos : null
      if (guion) for (const p of guion) if (objeto(p) && numero(p.numero) && !planosDeLaLista.has(p.numero)) avisos.push(`8 · el plano ${p.numero} del guion no tiene fila`)    }
  }
  if (objeto(ficha) && numero(ficha.tope_usd) && ficha.tope_usd >= 0 && filasParaElCosto.length > 0) {
    const costo = costoDelDocumento(filasParaElCosto, ficha.tope_usd)
    if (costo.total_usd > ficha.tope_usd + 1e-9)
      problemas.push(`8 · con los precios del catálogo la lista cuesta US$ ${costo.total_usd.toFixed(2)} y pasa el tope (US$ ${ficha.tope_usd.toFixed(2)}): el director recorta antes de mostrar`)
    // 🟡 de CC7 (17:18Z): una fila sin cifra (herramienta sin precio, sin camino ni reemplazo cotizable) no suma; el tope no se da por cumplido en
    // silencio: se nombran sus planos para quien aprueba. Aviso, no bloqueo, mientras Lenovo no decida otra cosa.
    if (!costo.completo) {
      const sinCifra = costo.filas.filter((x) => x.usd === null && x.estado !== 'desconocida')
      if (sinCifra.length > 0)
        avisos.push(`8 · el tope no se puede comprobar del todo: ${sinCifra.map((x) => `plano ${x.plano} (${x.herramienta}${x.motivo ? `: ${x.motivo}` : ''})`).join('; ')}`)
    }
  }

  // la propuesta: lo que eligió Emilio (calidad, redes, subtítulos) · null = todavía no eligió
  const ap = (doc as { aprobacion?: unknown }).aprobacion
  if (ap !== undefined) {
    if (!objeto(ap)) problemas.push('la aprobación de Emilio no es un objeto')
    else {
      if (ap.calidad !== null && !texto(ap.calidad)) problemas.push('la aprobación no dice la calidad (o null si Emilio no la eligió)')
      if (!Array.isArray(ap.redes) || !ap.redes.every(texto)) problemas.push('la aprobación no trae la lista de redes que eligió Emilio')
      if (ap.subtitulos !== null && typeof ap.subtitulos !== 'boolean') problemas.push('la aprobación no dice si lleva subtítulos (sí/no, o null)')
    }
  }

  // 9 · generar clips + revisión de cada clip · «pasa / se vuelve a generar (con tope de intentos) / revisión humana»
  if (s.produccion !== undefined) {
    const p = s.produccion
    const fs = objeto(p) ? p.filas : undefined
    if (!Array.isArray(fs)) problemas.push('9 · la producción no trae «filas»')
    else fs.forEach((f, i) => { if (!objeto(f) || !entre(ESTADOS_DE_LA_FILA, f.estado)) problemas.push(`9 · fila ${i + 1}: estado no válido`) })
    if (objeto(p) && p.revision_por_clip !== undefined) {
      if (!Array.isArray(p.revision_por_clip)) problemas.push('9 · la revisión de cada clip no es una lista')
      else
        p.revision_por_clip.forEach((r, i) => {
          const d = `9 · revisión del clip ${i + 1}`
          if (!objeto(r)) return void problemas.push(`${d}: no es un objeto`)
          if (!numero(r.plano) || !planosDeLaLista.has(r.plano)) problemas.push(`${d}: el plano ${String(r.plano)} no está en la lista de planos`)
          if (r.intento !== undefined && !(numero(r.intento) && Number.isInteger(r.intento) && r.intento >= 1)) problemas.push(`${d}: el intento no es un número desde 1`)
          if (!entre(DECISIONES_DEL_CLIP, r.decision)) problemas.push(`${d}: decisión «${String(r.decision)}» no es ${DECISIONES_DEL_CLIP.join(', ')}`)
          if (!Array.isArray(r.fallas) || !r.fallas.every(texto)) problemas.push(`${d}: «fallas» no es una lista de textos`)
          else if (r.decision === 'pasa' && r.fallas.length > 0) problemas.push(`${d}: dice «pasa» y anota fallas`)
          else if (r.decision !== 'pasa' && entre(DECISIONES_DEL_CLIP, r.decision) && r.fallas.length === 0) problemas.push(`${d}: decide «${r.decision}» sin decir qué falla`)
          if (r.referencia_a_corregir !== undefined && !elementosPorId.has(String(r.referencia_a_corregir)))
            problemas.push(`${d}: la referencia a corregir «${String(r.referencia_a_corregir)}» no está en la sección 4`)
        })
    }
  }

  // 10 · posproducción · «armar, color, sonido final, gráficos y subtítulos», en el orden de su camino (23-dic: sin escalar)
  if (s.posproduccion !== undefined) {
    const p = s.posproduccion
    if (!objeto(p) || !Array.isArray(p.pasos)) problemas.push('10 · la posproducción no trae «pasos»')
    else {
      if (p.camino !== undefined && !entre(CAMINOS_DE_LA_PIEZA, p.camino)) problemas.push(`10 · camino «${String(p.camino)}» no es ${CAMINOS_DE_LA_PIEZA.join(' ni ')}`)
      const camino = entre(CAMINOS_DE_LA_PIEZA, p.camino) ? p.camino : caminoDeLaPieza(objeto(ficha) ? ficha : undefined)
      if (p.etapas !== undefined) {
        if (!Array.isArray(p.etapas)) problemas.push('10 · las etapas no son una lista')
        else {
          const lista = ETAPAS_POR_CAMINO[camino]
          const grupoDe = new Map<string, number>(lista.map((e) => [e.clave, e.grupo]))
          const orden = [...new Set(lista.map((e) => e.grupo))].map((g) => lista.filter((e) => e.grupo === g).map((e) => e.clave).join(' + ')).join(' → ')
          let anterior = 0
          const vistas = new Set<string>()
          p.etapas.forEach((e, i) => {
            const g = grupoDe.get(String(e))
            if (g === undefined) return void problemas.push(`10 · etapa ${i + 1}: «${String(e)}» no es una etapa de una pieza ${camino}`)
            if (vistas.has(String(e))) problemas.push(`10 · etapa ${i + 1}: «${String(e)}» se repite`)
            vistas.add(String(e))
            if (g < anterior) problemas.push(`10 · etapa ${i + 1}: «${String(e)}» va fuera de orden (pieza ${camino}: ${orden})`)
            anterior = Math.max(anterior, g)
          })
        }
      }
    }
  }

  // 11 · revisión de calidad · contra el tratamiento, las tres miradas una vez cada una · solo registra: no aprueba ni frena nada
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

  // 12 · entrega · máster + derivados, cada uno con su especificación · lo que no se sabe de una red se AVISA (no se inventa)
  if (s.entrega !== undefined) {
    const e = s.entrega
    if (!objeto(e)) problemas.push('12 · la entrega no es un objeto')
    else {
      const revisarEspec = (x: unknown, d: string) => {
        if (!objeto(x)) return void problemas.push(`${d}: no es un objeto`)
        for (const k of ['destino', 'formato', 'codec_video', 'codec_audio', 'relacion'] as const) if (!texto(x[k])) problemas.push(`${d}: no dice «${k}»`)
        if (!texto(x.medida)) avisos.push(`${d}: falta la medida (ancho×alto) · completar`)
        else if (!/^\d+x\d+$/.test(x.medida)) problemas.push(`${d}: la medida «${x.medida}» no es ancho×alto (p. ej. 1080x1920)`)
        // 21-dic · 🟡 de CC7 (#1386): la medida y la relación no pueden decir dos cosas distintas
        else if (texto(x.relacion) && MEDIDA_POR_RELACION[x.relacion.trim()] && MEDIDA_POR_RELACION[x.relacion.trim()] !== x.medida) avisos.push(`${d}: la medida «${x.medida}» no es la de ${x.relacion} (${MEDIDA_POR_RELACION[x.relacion.trim()]})`)
        if (!numero(x.fps) || x.fps <= 0) problemas.push(`${d}: fps no válido`)
        for (const k of ['duracion_s_max', 'peso_mb_max'] as const) if (x[k] !== undefined && (!numero(x[k]) || (x[k] as number) <= 0)) problemas.push(`${d}: «${k}» no válido`)
        if (!entre(FORMAS_DE_SUBTITULO, x.subtitulos)) problemas.push(`${d}: subtítulos «${String(x.subtitulos)}» no válido`)
        if (x.zona_segura !== undefined && !zonaValida(x.zona_segura)) problemas.push(`${d}: la zona segura no es válida`)
      }
      revisarEspec(e.master, '12 · máster')
      if (!Array.isArray(e.derivados)) problemas.push('12 · los derivados no son una lista')
      else {
        if (e.derivados.length === 0) avisos.push('12 · la entrega no tiene derivados por red')
        e.derivados.forEach((x, i) => revisarEspec(x, `12 · derivado ${i + 1}`))
        // las redes las elige Emilio en la propuesta: cada red elegida tiene su derivado
        if (objeto(ap) && Array.isArray(ap.redes)) {
          const destinos = new Set(e.derivados.map((x) => (objeto(x) && texto(x.destino) ? x.destino.trim().toLowerCase() : '')))
          for (const red of ap.redes) if (texto(red) && !destinos.has(red.trim().toLowerCase())) problemas.push(`12 · Emilio eligió «${red}» y la entrega no tiene su derivado`)
        }
      }
      if (!texto(e.donde_queda)) avisos.push('12 · no dice dónde queda la pieza final')
      if (e.pie !== undefined) {
        if (!objeto(e.pie) || typeof e.pie.pie_de_foto !== 'string' || !Array.isArray(e.pie.hashtags) || !e.pie.hashtags.every((h) => typeof h === 'string'))
          problemas.push('12 · el pie no trae «pie_de_foto» y «hashtags»')
      }
      // decidido por Emilio (20:47Z): no se declara que es IA
      if (e.se_declara_que_es_ia !== false) problemas.push('12 · «se_declara_que_es_ia» tiene que ser «false»: Emilio decidió no declararlo (20:47Z)')
    }
  }
  return fin()
}

/** una zona libre arriba y abajo, en % de la altura: no negativa y sin taparlo todo */
function zonaValida(z: unknown): boolean {
  return objeto(z) && numero(z.arriba_pct) && numero(z.abajo_pct) && z.arriba_pct >= 0 && z.abajo_pct >= 0 && z.arriba_pct + z.abajo_pct < 100
}
