/**
 * Acciones del tablero · 16-nov · Sprint 2 · S2-1 parte B (CC1) · la tarjeta «Propuestas» (CC5): el dueño aprueba una propuesta del video o pide cambios.
 * Contrato: ADENDA 1 de `2026-11-16-RESPUESTA-CC1-a-CC2-CC3-CC5-sprint2-hoja-fase-y-propuestas.md`.
 *  · `propuestas-aprobar` `{ encargo_id, ronda, propuesta_id, texto_animado? }` → la elegida pasa a ser el guion y el encargo sigue solo (imagen final, clips y lo demás, sin otra parada);
 *    `texto_animado` (30-nov, decisión de Emilio): el dueño elige si el video lleva texto animado; sin el dato, manda la plantilla (hoy: sin);
 *    `ensayo_3d` (01-dic, M16 C2): el dueño elige si el clip lleva el ensayo 3D gris como video de referencia (cuesta más); sin el dato, no;
 *    `subtitulos` (10-dic, boceto aprobado por Emilio 18:34Z): el dueño elige si la pieza lleva subtítulos; sin el dato, manda el guion;
 *    `voz` (01-dic, boceto aprobado por Emilio 07:56Z): el id de una voz de la biblioteca para la locución de ESTA pieza, o null = «Sin voz»; sin el dato, la voz del cliente;
 *  · `propuestas-cambios` `{ encargo_id, ronda, observaciones }` → la mesa corrige y vuelve a presentar con la ronda siguiente.
 * Ninguna pide confirmación de gasto aparte: el encargo ya tiene su tope fijado al abrirse y la aprobación es el «dale» de esa pieza (lo que se fabrica no pasa de ese tope).
 */
import { recibirDecisionDelDueno } from '../orquestador'
import { OBSERVACIONES_MAX, type DecisionDelDueno } from '../video/aprobacion'
import { esObjeto, rechazo, textoEntre, UUID, type Fila, type Manejador, type Salida } from './comun'
import { vozDeLaBiblioteca } from '../../voz/biblioteca'
import { CALIDADES_DEL_VIDEO, FORMATOS_DE_LA_PIEZA, esCalidadDelVideo, esClaveDeEstilo, sonFormatosDeLaPieza } from '../video/propuestas'

const RE_PROPUESTA = /^P\d{1,2}$/

function leerEntrada(cuerpo: Fila): { ok: true; encargo_id: string; ronda: number } | { ok: false; salida: Salida } {
  if (typeof cuerpo.encargo_id !== 'string' || !UUID.test(cuerpo.encargo_id)) return { ok: false, salida: rechazo(400, 'entrada_invalida', '`encargo_id` debe ser un uuid') }
  if (typeof cuerpo.ronda !== 'number' || !Number.isInteger(cuerpo.ronda) || cuerpo.ronda < 1) return { ok: false, salida: rechazo(400, 'entrada_invalida', '`ronda` debe ser un entero desde 1 (la que muestra la tarjeta)', { encargo_id: cuerpo.encargo_id }) }
  return { ok: true, encargo_id: cuerpo.encargo_id, ronda: cuerpo.ronda }
}

async function decidirDesdeElTablero(c: Parameters<Manejador>[0], encargo_id: string, d: DecisionDelDueno, toca: NonNullable<Salida['toca']>): Promise<Salida> {
  const s = await recibirDecisionDelDueno(c.puertos(), encargo_id, d)
  if (s.status !== 200) return { status: s.status, cuerpo: { ok: false, error: String(s.cuerpo.error ?? 'no_se_pudo'), detalle: String(s.cuerpo.detalle ?? '') }, toca }
  const dec = esObjeto(s.cuerpo.decision) ? s.cuerpo.decision : {}
  const turno = esObjeto(s.cuerpo.turno) ? s.cuerpo.turno : null
  const cuerpo: Fila = d.decision === 'aprobar'
    ? { ok: true, encargo_id, propuesta_id: dec.propuesta_id ?? d.propuesta_id, estado: 'aprobada' }
    : { ok: true, encargo_id, estado: 'observaciones', ronda_siguiente: d.ronda + 1 }
  // lo que sigue es un turno de agente (la mesa corrige, o un paso que pide un agente): la ruta despierta al flujo de la oficina, como al rehacer una pieza
  return { status: 200, cuerpo, toca, ...(s.cuerpo.accion === 'esperar' && turno ? { despertar: { encargo_id, turno } } : {}) }
}

// ───────────────────────── propuestas-aprobar (fabrica la elegida dentro del tope del encargo)
export const propuestasAprobar: Manejador = async (c, { cuerpo }) => {
  const e = leerEntrada(cuerpo)
  if (!e.ok) return e.salida
  const toca = { encargo_id: e.encargo_id }
  if (typeof cuerpo.propuesta_id !== 'string' || !RE_PROPUESTA.test(cuerpo.propuesta_id)) return rechazo(400, 'entrada_invalida', '`propuesta_id` debe ser «P1», «P2»… (el de la tarjeta)', toca)
  if (cuerpo.texto_animado !== undefined && typeof cuerpo.texto_animado !== 'boolean') return rechazo(400, 'entrada_invalida', '`texto_animado` debe ser verdadero o falso', toca)
  // 01-dic · M16 C2 · el ensayo 3D gris en el clip (la opción de la pieza, con su costo extra)
  if (cuerpo.ensayo_3d !== undefined && typeof cuerpo.ensayo_3d !== 'boolean') return rechazo(400, 'entrada_invalida', '`ensayo_3d` debe ser verdadero o falso', toca)
  // 10-dic · botón «Subtítulos» · la pieza lleva subtítulos o no
  if (cuerpo.subtitulos !== undefined && typeof cuerpo.subtitulos !== 'boolean') return rechazo(400, 'entrada_invalida', '`subtitulos` debe ser verdadero o falso', toca)
  // 01-dic · voz a pedido · la voz de ESTA pieza: una voz de la biblioteca que algún servicio lee, o null = «Sin voz»; una que no existe o sin motor no se adivina
  if (cuerpo.voz !== undefined && cuerpo.voz !== null && (typeof cuerpo.voz !== 'string' || !vozDeLaBiblioteca(cuerpo.voz)?.motor)) return rechazo(400, 'entrada_invalida', '`voz` debe ser el id de una voz de la biblioteca que se pueda usar, o null para «Sin voz»', toca)
  // 21-dic · (c) calidad y redes (boceto aprobado por Emilio 20:52Z): un valor que no se puede fabricar se rechaza, no se adivina
  if (cuerpo.calidad !== undefined && !esCalidadDelVideo(cuerpo.calidad)) return rechazo(400, 'entrada_invalida', `\`calidad\` debe ser una de: ${CALIDADES_DEL_VIDEO.join(', ')}`, toca)
  if (cuerpo.formatos !== undefined && !sonFormatosDeLaPieza(cuerpo.formatos)) return rechazo(400, 'entrada_invalida', `\`formatos\` debe ser una lista no vacía y sin repetir de: ${FORMATOS_DE_LA_PIEZA.join(', ')}`, toca)
  // 21-dic · M3 (ii) · el estilo elegido en la prueba de estilos: una clave del catálogo (si no está en el catálogo de la pieza, no se usa y queda la ficha)
  if (cuerpo.estilo !== undefined && !esClaveDeEstilo(cuerpo.estilo)) return rechazo(400, 'entrada_invalida', '`estilo` debe ser la clave de un estilo del catálogo (minúsculas, números y guion bajo)', toca)
  return decidirDesdeElTablero(c, e.encargo_id, { decision: 'aprobar', ronda: e.ronda, propuesta_id: cuerpo.propuesta_id, ...(typeof cuerpo.texto_animado === 'boolean' ? { texto_animado: cuerpo.texto_animado } : {}), ...(typeof cuerpo.ensayo_3d === 'boolean' ? { ensayo_3d: cuerpo.ensayo_3d } : {}), ...(typeof cuerpo.subtitulos === 'boolean' ? { subtitulos: cuerpo.subtitulos } : {}), ...(cuerpo.voz === null || typeof cuerpo.voz === 'string' ? { voz: cuerpo.voz } : {}), ...(esCalidadDelVideo(cuerpo.calidad) ? { calidad: cuerpo.calidad } : {}), ...(sonFormatosDeLaPieza(cuerpo.formatos) ? { formatos: cuerpo.formatos } : {}), ...(esClaveDeEstilo(cuerpo.estilo) ? { estilo: cuerpo.estilo } : {}) }, toca)
}

// ───────────────────────── propuestas-cambios (la mesa corrige y vuelve a presentar)
export const propuestasCambios: Manejador = async (c, { cuerpo }) => {
  const e = leerEntrada(cuerpo)
  if (!e.ok) return e.salida
  const observaciones = textoEntre(cuerpo.observaciones, 1, OBSERVACIONES_MAX)
  const toca = { encargo_id: e.encargo_id, comentario: observaciones }
  if (!observaciones) return rechazo(400, 'entrada_invalida', `\`observaciones\` debe tener de 1 a ${OBSERVACIONES_MAX} caracteres`, { encargo_id: e.encargo_id })
  return decidirDesdeElTablero(c, e.encargo_id, { decision: 'cambios', ronda: e.ronda, observaciones }, toca)
}
