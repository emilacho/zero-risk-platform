/**
 * Validación de una PLANTILLA de sala (dato) contra el vocabulario cerrado del motor. Una plantilla con un tipo de paso, una condición, una función, un validador o un
 * esquema fuera de las listas NO SE PUEDE ACTIVAR (la siembra y la prueba la rechazan). Pura.
 */
import { TIPOS_DE_CONDICION, TIPOS_DE_PASO, type Condicion, type Plantilla } from './tipos'
import { erroresDeLosTopesPorDuracion, VUELTAS_QUE_SE_SALTAN_SI_NO_CABEN } from './topes-por-duracion'
import { TECHO_DE_LA_PIEZA_S } from './video/techo-de-la-pieza'

/** funciones de código registradas (lista CERRADA; se amplía con cada sala, por PR) */
export const FUNCIONES_REGISTRADAS = [
  'abrir', 'elegir_foto', 'chequear_prompts', 'imagen', 'elegir_version', 'acabado_imagen', 'chequeos', 'empaquetar_entrega', 'cierre',
  // piezas de varias láminas: varias imágenes por pieza (una por «ref»), láminas armadas y dibujadas por código
  'abrir_laminas', 'asignar_fotos', 'chequear_prompts_ref', 'imagen_ref', 'elegir_version_ref', 'armar_laminas', 'render_laminas', 'chequeos_laminas', 'empaquetar_entrega_laminas',
  // el segundo cerebro del productor: lee las notas del dueño del cliente (sin modelo, solo lectura)
  'leer_notas',
  // el brazo de video desde la oficina (parte 2 · 31-oct): la mesa escribe el guion; esto lo pide, lo filma, lo chequea y lo entrega
  'abrir_video', 'pedido_de_video', 'video', 'cuadros_video', 'chequeos_video', 'empaquetar_entrega_video',
  // S2-3 · una imagen clave por plano antes de filmar (borrador en las propuestas, final al máximo)
  'imagenes_clave',
  // 16-nov · Sprint 2 · S2-1 parte B · la única parada del video: el dueño elige una de las propuestas de la mesa o pide cambios
  'aprobar_propuestas',
  // 17-nov · S2-4 tramo 4 · el borrador en video de cada propuesta (el camino B a calidad de borrador, antes de la parada del dueño)
  'borrador_video',
  // 17-nov · propuestas en imagen · tramo 2b · el borrador de cada propuesta de imagen (imagen en baja + láminas dibujadas, antes de la parada del dueño)
  'borrador_imagen',
  // 20-nov · PLAN v4 (CC4) · el segundo doctor creativo (GPT) opina sobre las propuestas antes de que el dueño apruebe
  'segunda_mirada',
  // 20-nov · punto 3 · la corrección de la imagen final: editar sobre la elegida y la mirada de otro proveedor que decide (`mesa/correccion-imagen.ts`)
  'editar_imagen', 'mirar_correccion',
  // 29-nov · Sprint 3 · M5 (CC3) · la voz en off con la voz aprobada del cliente (`video/locucion.ts`; US$ 0 con las voces nuestras · 01-dic: con una voz de pago por uso, OpenAI, cobra por audio)
  'locucion',
  // 01-dic · M16 C2 (CC3) · el ensayo 3D gris de los planos que la mesa decidió ensayar (`video/ensayo-del-plano.ts`; US$ 0: servicio de render propio)
  'ensayo_3d',
  // 29-dic · ORDEN de Emilio (CC3) · un modelo escucha la pieza terminada (`video/escucha.ts`; apagado: `limites.video.escucha`, tope 0)
  'escuchar_video',
  // 29-dic · M6 A (CC3) · cada efecto en su cuadro, mirando el video terminado
  'tiras_de_efectos', 'poner_efectos',
  // 21-dic · M16 (C) (CC4) · el gris de cada propuesta, antes de la parada del dueño (`video/ensayo-del-plano.ts`; US$ 0; apagado por `limites.video.ensayo_en_la_propuesta`)
  'ensayo_3d_propuestas',
  // 13-dic · S4 (CC1) · el material grabado del encargo y la verificación de lo exacto de la lista del montajista (`video/montajista.ts`; US$ 0)
  'leer_material_grabado', 'verificar_cortes',
  // 13-dic · Sprint 4 (CC2) · las descripciones vigentes de los clips grabados, sacadas fuera del encargo (`video/descripciones-del-material.ts`; US$ 0: solo lee)
  'describir_clips',
  // 13-dic · Sprint 4 (CC4) · cortar y componer el material grabado según la lista verificada del montajista (`video/paso-grabado.ts`; US$ 0: código y el unidor propio)
  'cortar_y_componer',
  // 13-dic · Sprint 4 (CC3) · las transcripciones vigentes de los clips grabados, sacadas fuera del encargo por el oído (`video/transcripciones-del-material.ts`; US$ 0: solo lee)
  'leer_transcripciones',
  // 22-dic · «3D desde foto» (CC4) · el modelo 3D del producto real que pidió la hoja (`video/modelo-3d-del-plano.ts`; gasta en fal: hasta 2 objetos por pieza)
  'modelo_3d',
  // 22-dic · S4-14 (2) (CC3) · la limpieza de voz de las tomas del cliente: mide y aplica DeepFilterNet en el unidor; no decide (`video/limpieza-de-voz.ts`; US$ 0: corre en nuestro servicio)
  'limpieza_de_voz',
  // 21-dic · M5 parte 2 (CC3) · la voz antes del borrador y de las propuestas: fija el largo de cada plano (`video/locucion-de-las-propuestas.ts`; US$ 0: tope 0)
  'locucion_propuestas',
  // 22-dic · c) animatic (CC5 con CC3) · las imágenes fijas de cada propuesta con la voz y la mezcla de CC3 (`video/paso-animatic.ts`; US$ 0: el unidor propio)
  'animatic',
  // 22-dic · c) animatic (CC3 con CC5) · la pista de sonido del animatic de cada propuesta: tiempos, voz y golpes (`video/animatic-sonido.ts`; US$ 0: no llama a proveedores)
  'animatic_sonido',
  // 1-ene · fila 29 (CC1) · el documento maestro de la propuesta aprobada y la integración de cada turno del director (`documento-maestro/en-video-mesa.ts`; US$ 0)
  'abrir_documento_maestro', 'integrar_turno_del_director',
] as const
/** funciones de código que SÍ gastan (un proveedor de imágenes o de video, no un modelo de texto): su tope puede ser mayor que 0 */
/** 01-dic · `locucion` gasta cuando la voz del cliente es de pago por uso (OpenAI, DALE de Emilio 12:16Z): su tope también puede ser mayor que 0 */
/** 20-nov · `segunda_mirada` gasta en OTRO proveedor (GPT), no en un modelo de texto de la sala: su tope también es mayor que 0 */
/** 22-dic · `modelo_3d` gasta en fal (imagen a 3D, respuesta (4) de Lenovo 19:40Z): su tope también es mayor que 0 */
export const FUNCIONES_CON_GASTO = ['imagen', 'imagen_ref', 'video', 'imagenes_clave', 'borrador_video', 'borrador_imagen', 'segunda_mirada', 'editar_imagen', 'mirar_correccion', 'locucion', 'modelo_3d'] as const
/** validadores de código sobre la salida de un agente */
export const VALIDADORES_REGISTRADOS = ['citas_existen', 'chequear_prompts', 'decide_imagen', 'texto_laminas_en_copy', 'contrato_de_lamina', 'sin_texto_en_estructura', 'refs_validos'] as const
/** esquemas de salida registrados (ver salida.ts) */
export const ESQUEMAS_REGISTRADOS = [
  'visual_direction.v1', 'prompts.v1', 'observacion_imagen.v1', 'pieza_post.v1', 'fichas.v1', 'resolucion.v1',
  'direccion_imagenes.v1', 'prompts_por_ref.v1', 'observacion_imagenes.v1', 'opinion_libre.v1', 'copy_base.v1', 'laminas.v1', 'estructura.v1', 'copy_kit.v1',
  'resolucion_copy_base.v1', 'resolucion_laminas.v1', 'resolucion_copy_kit.v1', 'resolucion_estructura.v1', 'resolucion_solo.v1', 'autorevision.v1', 'mirada_video.v1',
  'revision_imagenes_clave.v1',
  // 29-dic · M6 A (CC3) · cada efecto en su cuadro (`video/efectos-mirando.ts`)
  'colocacion_efectos.v1',
  // 30-nov · M14 · el director plano por plano
  'director_planos.v1',
  // 21-dic · CC5 · la revisión de cada clip apenas sale
  'revision_clips.v1',
  'cambio_montaje.v1',
  // 20-nov · punto 3 · el creativo pide cambios sobre la imagen final
  'correccion_imagen.v1',
  // 10-dic · E2 · el agente corrige los subtítulos del oído
  'subtitulado.v1',
  // 13-dic · S4 · el montajista arma el reel con el material grabado
  'lista_de_cortes.v1',
  // 1-ene · fila 29 (CC1) · los dos turnos del director en el documento maestro
  'documento_vision.v1', 'documento_planos.v1',
] as const
/** quién puede hacer cumplir una regla de indicación */
export const APLICADORES_DE_CODIGO = [
  'salida', 'chequeos', 'chequear_prompts', 'decide_imagen', 'citas_existen', 'motor',
  'texto_laminas_en_copy', 'contrato_de_lamina', 'sin_texto_en_estructura', 'refs_validos', 'chequeos_laminas',
] as const
/** `quien` que no es un agente concreto: lo resuelve la sala por la ficha (dueño del `donde`) */
export const QUIEN_DINAMICO = 'dueno_del_donde'

const MAX_PASOS = 40
const en = (lista: readonly string[], v: string) => lista.includes(v)

function erroresDeCondicion(c: Condicion | undefined, donde: string, artefactos: Set<string>): string[] {
  if (!c || typeof c !== 'object') return [`${donde}: falta la condición`]
  if (!en(TIPOS_DE_CONDICION, c.tipo)) return [`${donde}: condición «${(c as { tipo?: string }).tipo}» fuera del vocabulario`]
  const e: string[] = []
  if (c.tipo === 'si_artefacto') {
    if (!c.artefacto || !c.campo) e.push(`${donde}: si_artefacto pide artefacto y campo`)
    else if (!artefactos.has(c.artefacto)) e.push(`${donde}: el artefacto «${c.artefacto}» no lo produce ningún paso`)
  }
  if (c.tipo === 'si_cambio') {
    const lista = Array.isArray(c.artefacto) ? c.artefacto : c.artefacto ? [c.artefacto] : []
    if (!lista.length) e.push(`${donde}: si_cambio pide artefacto`)
    for (const n of lista) if (!artefactos.has(n)) e.push(`${donde}: el artefacto «${n}» no lo produce ningún paso`)
  }
  if (c.tipo === 'cualquiera') {
    if (!Array.isArray(c.de) || c.de.length < 2) e.push(`${donde}: cualquiera pide al menos dos condiciones`)
    else c.de.forEach((x, i) => e.push(...erroresDeCondicion(x, `${donde} (cualquiera #${i + 1})`, artefactos)))
  }
  return e
}

export function validarPlantilla(p: Plantilla): string[] {
  const e: string[] = []
  if (!p || typeof p !== 'object') return ['la plantilla no es un objeto']
  if (!p.tipo || !p.familia) e.push('faltan `tipo` o `familia`')
  if (!Array.isArray(p.pasos) || p.pasos.length === 0) return [...e, 'la plantilla no tiene pasos']
  if (p.pasos.length > MAX_PASOS) e.push(`más de ${MAX_PASOS} pasos`)
  const claves = p.pasos.map((x) => x.clave)
  if (new Set(claves).size !== claves.length) e.push('hay claves de paso repetidas')
  const artefactos = new Set(p.pasos.map((x) => x.salida_artefacto).filter(Boolean))
  const lim = p.limites
  if (!lim || !(lim.tope_encargo_usd > 0)) e.push('`limites.tope_encargo_usd` debe ser mayor que 0')
  // 17-nov · T7a · el dato por segundo/plano (topes que crecen con la pieza)
  e.push(...erroresDeLosTopesPorDuracion(p))
  // 19-nov · G5 · la pieza de video más larga no pasa de lo que aguanta la cadena (`video/techo-de-la-pieza.ts`)
  const segMax = (lim?.video as Record<string, unknown> | undefined)?.segundos_max
  if (typeof segMax === 'number' && segMax > TECHO_DE_LA_PIEZA_S) e.push(`\`limites.video.segundos_max\` (${segMax}) pasa del techo de la pieza de video (${TECHO_DE_LA_PIEZA_S} s: lo que aguanta el render de la composición)`)
  // 19-nov · G5b · 🟡 de CC6 (#1201): un mínimo sobre el techo dejaba el máximo de la mesa por debajo del mínimo; y la de por omisión tiene que caber en el rango
  const vid = (lim?.video ?? {}) as Record<string, unknown>
  if (typeof vid.segundos_min === 'number' && vid.segundos_min > TECHO_DE_LA_PIEZA_S) e.push(`\`limites.video.segundos_min\` (${vid.segundos_min}) pasa del techo de la pieza de video (${TECHO_DE_LA_PIEZA_S} s)`)
  if (typeof vid.segundos_min === 'number' && typeof segMax === 'number' && vid.segundos_min > segMax) e.push(`\`limites.video.segundos_min\` (${vid.segundos_min}) es mayor que \`segundos_max\` (${segMax})`)
  if (vid.duracion_por_omision_s !== undefined && (typeof vid.duracion_por_omision_s !== 'number' || !Number.isFinite(vid.duracion_por_omision_s) || vid.duracion_por_omision_s <= 0 || (typeof segMax === 'number' && vid.duracion_por_omision_s > segMax) || (typeof vid.segundos_min === 'number' && vid.duracion_por_omision_s < vid.segundos_min))) e.push(`\`limites.video.duracion_por_omision_s\` (${String(vid.duracion_por_omision_s)}) tiene que ser un número dentro de \`segundos_min\`..\`segundos_max\``)
  if (!lim || ![1, 2].includes(lim.max_rondas)) e.push('`limites.max_rondas` debe ser 1 o 2')

  let sumaVueltas = 0
  const rangos: Array<{ de: number; a: number; clave: string }> = []
  p.pasos.forEach((s, i) => {
    const d = `paso «${s.clave}»`
    if (!s.clave || !/^[a-z][a-z0-9_]*$/.test(s.clave)) e.push(`${d}: clave inválida (minúsculas, dígitos y _)`)
    if (!en(TIPOS_DE_PASO, s.tipo)) e.push(`${d}: tipo «${s.tipo}» fuera del vocabulario`)
    if (!(typeof s.tope_usd === 'number' && s.tope_usd >= 0)) e.push(`${d}: tope_usd inválido`)
    if (s.tipo === 'codigo') {
      if (!s.funcion || !en(FUNCIONES_REGISTRADAS, s.funcion)) e.push(`${d}: función «${s.funcion}» no registrada`)
      if (s.tope_usd !== 0 && !en(FUNCIONES_CON_GASTO, s.funcion ?? '')) e.push(`${d}: un paso de código no tiene modelo, su tope debe ser 0`)
      if ((s.tope_usd_por_segundo !== undefined || s.tope_usd_por_plano !== undefined) && !en(FUNCIONES_CON_GASTO, s.funcion ?? '')) e.push(`${d}: un paso de código sin gasto no lleva tope por segundo ni por plano`)
    } else if (s.funcion) e.push(`${d}: solo los pasos de código llevan función`)
    if (s.tipo === 'brazo') e.push(`${d}: el tipo «brazo» está reservado y esta plantilla no lo usa`)
    // J8a · el paso `jefatura` no tiene modelo propio (su gasto lo lleva la revisión, con su tope), ni contrato de salida del oficio, ni función de código
    if (s.tipo === 'jefatura') {
      if (s.quien !== 'jefatura') e.push(`${d}: el paso de la jefatura se llama «jefatura» en \`quien\``)
      if (s.tope_usd !== 0) e.push(`${d}: el paso de la jefatura no gasta por su cuenta, su tope debe ser 0 (el tope de la revisión lo pone la jefatura)`)
      if (s.tope_usd_por_segundo !== undefined || s.tope_usd_por_plano !== undefined) e.push(`${d}: el paso de la jefatura no lleva tope por segundo ni por plano`)
    }
    e.push(...erroresDeCondicion(s.condicion, d, artefactos))
    if (s.salida) {
      if (s.tipo !== 'agente' && s.tipo !== 'externo') e.push(`${d}: solo agentes y revisor externo llevan contrato de salida`)
      if (!en(ESQUEMAS_REGISTRADOS, s.salida.esquema)) e.push(`${d}: esquema «${s.salida.esquema}» no registrado`)
      if (![0, 1].includes(s.salida.reintento_formato)) e.push(`${d}: reintento_formato debe ser 0 o 1`)
    } else if (s.tipo === 'agente' || s.tipo === 'externo') e.push(`${d}: todo paso de agente lleva contrato de salida (el formato lo hace cumplir el código)`)
    // el segundo cerebro: una auto-revisión revisa un paso ANTERIOR del MISMO agente y deja su entrega en el MISMO artefacto (así, si algo choca, la pieza corregida reemplaza a la original); y solo ella usa el esquema «autorevision.v1»
    if (s.revisa !== undefined) {
      const k = p.pasos.findIndex((x) => x.clave === s.revisa)
      if (k < 0 || k >= i) e.push(`${d}: revisa «${s.revisa}», que no es un paso anterior`)
      else {
        const r = p.pasos[k]
        if (r.tipo !== 'agente') e.push(`${d}: solo se auto-revisa un paso de agente («${r.clave}» es de tipo ${r.tipo})`)
        if (r.quien !== s.quien) e.push(`${d}: la auto-revisión la hace el mismo agente que hizo el paso («${r.quien}», no «${s.quien}»)`)
        if (r.salida_artefacto !== s.salida_artefacto) e.push(`${d}: debe dejar su entrega en el mismo artefacto que «${r.clave}» («${r.salida_artefacto}»)`)
      }
      if (s.tipo !== 'agente') e.push(`${d}: la auto-revisión es un paso de agente`)
    }
    if ((s.salida?.esquema === 'autorevision.v1') !== (s.revisa !== undefined)) e.push(`${d}: el esquema «autorevision.v1» y el campo revisa van juntos`)
    for (const v of s.valida ?? []) if (!en(VALIDADORES_REGISTRADOS, v)) e.push(`${d}: validador «${v}» no registrado`)
    if (s.ronda !== undefined && (![1, 2].includes(s.ronda) || (lim && s.ronda > lim.max_rondas))) e.push(`${d}: ronda fuera de rango`)
    if (s.vuelve_a) {
      const v = s.vuelve_a
      const t = p.pasos.findIndex((x) => x.clave === v.paso)
      if (t < 0) e.push(`${d}: vuelve_a apunta a «${v.paso}», que no existe`)
      else if (t > i) e.push(`${d}: vuelve_a solo puede volver hacia atrás (o a sí mismo)`)
      else rangos.push({ de: t, a: i, clave: s.clave })
      // 20-nov · punto 3 (LENOVO, opción (a)): una vuelta que el código salta si no cabe y que va ANIDADA en otras lleva un techo de seguridad: hasta 3 por cada pasada
      //   de las que la envuelven (1 + sus máximos). La cuenta que decide la lleva el código; las demás vueltas siguen limitadas a 1, 2 o 3
      const techoAnidado = t >= 0 && t <= i && (VUELTAS_QUE_SE_SALTAN_SI_NO_CABEN.claves as readonly string[]).includes(s.clave)
        // tanda 2 (video): una vuelta se puede partir en turnos (`limites.turnos_de_correccion_imagen`, dato; sin dato, 1): el techo es 3 por turno
        ? 3 * Math.max(1, Math.floor(Number((lim as { turnos_de_correccion_imagen?: unknown } | undefined)?.turnos_de_correccion_imagen ?? 1)) || 1) * (1 + p.pasos.reduce((acc, x, k) => { const tx = x.vuelve_a ? p.pasos.findIndex((y) => y.clave === x.vuelve_a!.paso) : -1; return tx >= 0 && tx < t && k > i ? acc + Number(x.vuelve_a!.max) : acc }, 0))
        : 3
      if (!Number.isInteger(v.max) || v.max < 1 || v.max > techoAnidado) e.push(techoAnidado > 3 ? `${d}: vuelve_a.max debe estar entre 1 y ${techoAnidado} (3 por cada pasada de las vueltas que la envuelven)` : `${d}: vuelve_a.max debe ser 1, 2 o 3`)
      else sumaVueltas += v.max
      e.push(...erroresDeCondicion(v.si, `${d} (vuelve_a.si)`, artefactos))
    }
  })
  // una vuelta no contiene otra, ni cruza una ronda de crítica · 11-nov: salvo dos vueltas al MISMO paso (p. ej. el pedido y la mirada del video vuelven a la mesa):
  //   el motor solo mira la vuelta del último paso ejecutado y cada una cuenta la suya con su máximo, así que el total sigue acotado (y el margen exige su suma)
  // 20-nov · punto 3 · salvo una vuelta ANIDADA del todo dentro de otra (sin cruzarla) que el código salta si no cabe (`VUELTAS_QUE_SE_SALTAN_SI_NO_CABEN`):
  //   la corrección de la imagen (`mirar_correccion` → `corregir_imagen`) vive dentro de la vuelta de la jefatura a la mesa. El motor nunca reinicia los contadores,
  //   así que el total sigue acotado por la suma de los máximos (lo que el margen ya exige); y la vuelta interna la decide el código con lo que le queda al motor
  const saltable = (clave: string) => (VUELTAS_QUE_SE_SALTAN_SI_NO_CABEN.claves as readonly string[]).includes(clave)
  const dentro = (i: { de: number; a: number }, o: { de: number; a: number }) => o.de < i.de && i.a < o.a
  const anidadaQueSeSalta = (x: { de: number; a: number; clave: string }, y: { de: number; a: number; clave: string }) => (dentro(x, y) && saltable(x.clave)) || (dentro(y, x) && saltable(y.clave))
  for (let a = 0; a < rangos.length; a++) {
    for (let b = a + 1; b < rangos.length; b++) {
      if (rangos[a].de <= rangos[b].a && rangos[b].de <= rangos[a].a && rangos[a].de !== rangos[b].de && !anidadaQueSeSalta(rangos[a], rangos[b])) e.push(`las vueltas de «${rangos[a].clave}» y «${rangos[b].clave}» se solapan o se anidan`)
    }
    for (let k = rangos[a].de; k <= rangos[a].a; k++) {
      if (p.pasos[k]?.ronda !== undefined) e.push(`la vuelta de «${rangos[a].clave}» cruza el paso de crítica «${p.pasos[k].clave}»`)
    }
  }
  if (lim && lim.margen < 3 + sumaVueltas) e.push(`limites.margen (${lim.margen}) debe ser al menos 3 + la suma de las vueltas (${3 + sumaVueltas})`)

  // indicaciones: cada regla con su aplicador
  const agentes = new Set(p.pasos.filter((x) => x.tipo === 'agente' && x.quien !== QUIEN_DINAMICO).map((x) => x.quien))
  for (const a of agentes) if (!p.indicaciones?.[a]?.length) e.push(`el agente «${a}» no tiene indicación`)
  for (const [agente, reglas] of Object.entries(p.indicaciones ?? {})) {
    for (const r of reglas) {
      if (!r.regla?.trim()) e.push(`indicación de «${agente}»: regla vacía`)
      const ok = r.aplica === 'jefe' || r.aplica === 'gpt' || r.aplica === 'guia' || (r.aplica.startsWith('codigo:') && en(APLICADORES_DE_CODIGO, r.aplica.slice(7)))
      if (!ok) e.push(`indicación de «${agente}»: la regla «${r.regla.slice(0, 40)}…» no tiene un aplicador válido («${r.aplica}»)`)
    }
  }
  return e
}
