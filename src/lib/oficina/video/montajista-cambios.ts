/**
 * SPRINT 4 · «PEDIR CAMBIOS» CON EL MONTAJISTA (CC1 · 16-dic) · forma acordada con CC4 (`cambio.v1`); Emilio 16-dic 05:53Z: PRIMERO la prueba de calidad
 * (5 pedidos reales sobre una pieza real), DESPUÉS la pantalla. Este módulo es lo puro que esa prueba necesita (y que usará el botón si Emilio da el OK).
 * JUZGA EL AGENTE: qué camino (montaje / encargo / mesa) y qué cambia. El código verifica lo exacto (la lista nueva con `verificarLista`; en encargo y mesa,
 * que digan qué y por qué) y calcula el «qué cambió» comparando las dos listas: nunca lo toma del texto del agente. Nunca arregla nada. Puro: sin red ni base.
 */
import { duracionDeLaLinea, leerListaDeCortes, verificarLista, type CaminoDelCambio, type CambioDelMontajista, type ListaDeCortes, type MaterialDelClip, type RevisionDeLaLista, clipLegible } from './montajista'

export const ESQUEMA_CAMBIO = 'cambio_montaje.v1'
export const CAMINOS_DEL_CAMBIO: readonly CaminoDelCambio[] = ['montaje', 'encargo', 'mesa']

export const CONTRATO_CAMBIO =
  '{"camino": "montaje|encargo|mesa", "que_hace": ["…"], "lista": {…la lista_de_cortes.v1 nueva ENTERA…}, "encargo": {"que": "…", "para_que": "…"}, "motivo": "…"}' +
  '  (camino = montaje si lo resuelves tú con el material que ya hay: devuelve la lista ENTERA nueva en «lista» (mismo contrato lista_de_cortes.v1); encargo si hace falta grabar o generar algo puntual que no está: dilo en «encargo» (qué y para qué), sin lista; mesa SOLO si hay que repensar la pieza entera: dilo en «motivo»; que_hace = lo que cambiaste o propones, en frases cortas para el dueño; no pongas costos: los pone la sala)'

const txt = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.map(txt).filter(Boolean) : [])
const esObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** la respuesta del agente → el cambio (sin corregir nada): un camino fuera de la lista cerrada es un error de formato, no se adivina */
export function leerCambio(v: Record<string, unknown>): CambioDelMontajista | { error: string } {
  const camino = txt(v.camino) as CaminoDelCambio
  if (!CAMINOS_DEL_CAMBIO.includes(camino)) return { error: `«camino» debe ser montaje, encargo o mesa (llegó «${txt(v.camino) || 'nada'}»)` }
  const c: CambioDelMontajista = { camino, que_hace: textos(v.que_hace) }
  if (camino === 'montaje' && esObjeto(v.lista)) c.lista = leerListaDeCortes(v.lista)
  if (camino === 'encargo' && esObjeto(v.encargo)) c.encargo = { que: txt(v.encargo.que), para_que: txt(v.encargo.para_que) }
  if (camino === 'mesa' && txt(v.motivo)) c.motivo = txt(v.motivo)
  return c
}

export interface RevisionDelCambio { ok: boolean; errores: string[]; avisos: string[]; lista?: RevisionDeLaLista }

/** lo EXACTO del cambio: cada camino trae lo suyo; en montaje la lista nueva pasa la MISMA verificación que la primera */
export function revisarCambio(c: CambioDelMontajista, material: MaterialDelClip[], rango: { min: number; max: number }): RevisionDelCambio {
  const errores: string[] = []
  if (!c.que_hace.length) errores.push('falta «que_hace»: di en frases cortas qué cambiaste o qué propones')
  if (c.camino === 'montaje') {
    if (!c.lista) return { ok: false, errores: [...errores, 'el camino es «montaje» y no vino la lista nueva entera en «lista»'], avisos: [] }
    const r = verificarLista(c.lista, material, rango)
    return { ok: !errores.length && !r.errores.length, errores: [...errores, ...r.errores], avisos: r.avisos, lista: r }
  }
  if (c.camino === 'encargo' && (!c.encargo?.que || !c.encargo.para_que)) errores.push('el camino es «encargo»: di qué hay que grabar o generar («que») y para qué («para_que»)')
  if (c.camino === 'mesa' && !c.motivo) errores.push('el camino es «mesa»: di por qué hay que repensar la pieza entera («motivo»)')
  return { ok: !errores.length, errores, avisos: [] }
}

/** la devolución para la ÚNICA vuelta del montajista (lo que no cumplió, literal) */
export function devolucionDelCambio(r: RevisionDelCambio): string {
  return [
    '## Tu cambio no se puede ejecutar todavía',
    'Corrige esto y devuelve el cambio entero otra vez (si es montaje, la lista ENTERA). El camino lo sigues decidiendo tú.',
    ...r.errores.map((e) => `- ${e}`),
    ...(r.avisos.length ? ['', 'Además, revisa estos avisos (no impiden ejecutar):', ...r.avisos.map((a) => `- ${a}`)] : []),
  ].join('\n')
}

const s = (n: number) => `${Math.round(n * 100) / 100}`
const tramo = (c: { video_id: string; desde: number; hasta: number }) => `${c.video_id} ${s(c.desde)}–${s(c.hasta)} s`
const llave = (c: { video_id: string; desde: number; hasta: number }) => `${c.video_id}|${s(c.desde)}|${s(c.hasta)}`

/**
 * «qué cambió» entre la lista vigente y la nueva, calculado EN CÓDIGO (para la bandeja y para juzgar la prueba): tramos quitados y agregados,
 * orden, duración, tomas encima, gancho y cierre. Lo que no cambió no se nombra. Sin cambios → una sola línea que lo dice.
 */
export function queCambio(vieja: ListaDeCortes, nueva: ListaDeCortes): string[] {
  const out: string[] = []
  const kv = vieja.linea.map(llave), kn = nueva.linea.map(llave)
  for (const c of vieja.linea) if (!kn.includes(llave(c))) out.push(`sale de la línea: ${tramo(c)}${c.dice ? ` («${c.dice}»)` : ''}`)
  for (const c of nueva.linea) if (!kv.includes(llave(c))) out.push(`entra a la línea: ${tramo(c)}${c.dice ? ` («${c.dice}»)` : ''}`)
  const comunesV = kv.filter((k) => kn.includes(k)), comunesN = kn.filter((k) => kv.includes(k))
  if (comunesV.join() !== comunesN.join()) out.push('cambia el orden de los tramos que se quedan')
  const dv = duracionDeLaLinea(vieja), dn = duracionDeLaLinea(nueva)
  if (Math.abs(dv - dn) >= 0.05) out.push(`duración de la línea: ${s(dv)} s → ${s(dn)} s`)
  const ev = vieja.encima.map((t) => `${llave(t)}|${s(t.en_s)}`), en = nueva.encima.map((t) => `${llave(t)}|${s(t.en_s)}`)
  for (const [i, t] of vieja.encima.entries()) if (!en.includes(ev[i])) out.push(`sale la toma encima: ${tramo(t)} en ${s(t.en_s)} s`)
  for (const [i, t] of nueva.encima.entries()) if (!ev.includes(en[i])) out.push(`entra la toma encima: ${tramo(t)} en ${s(t.en_s)} s`)
  if ((vieja.gancho?.texto ?? '') !== (nueva.gancho?.texto ?? '') || (vieja.gancho?.en_s ?? null) !== (nueva.gancho?.en_s ?? null)) out.push(`gancho: «${vieja.gancho?.texto ?? 'sin gancho'}» → «${nueva.gancho?.texto ?? 'sin gancho'}»`)
  if ((vieja.cierre?.texto ?? '') !== (nueva.cierre?.texto ?? '')) out.push(`cierre: «${vieja.cierre?.texto ?? 'sin cierre'}» → «${nueva.cierre?.texto ?? 'sin cierre'}»`)
  return out.length ? out : ['la lista nueva es igual a la vigente: no cambió nada']
}

const listaLegible = (l: ListaDeCortes): string => JSON.stringify({ duracion_s: duracionDeLaLinea(l), linea: l.linea, encima: l.encima, gancho: l.gancho, cierre: l.cierre }, null, 1)

/** el pedido del montajista para UN cambio: lo que escribió el dueño TAL CUAL, la lista vigente, el brief, el rango y el material (texto, sin imágenes) */
export function tareaDelCambio(o: {
  pedido: string; brief_texto: string; red: string; formato: string; segundos: { min: number; max: number }
  material: MaterialDelClip[]; lista_vigente: ListaDeCortes; contrato: string; devolucion?: string; errorDeFormato?: string
}): string {
  return [
    `## El cambio que pide el dueño (sus palabras, tal cual)\n«${o.pedido.trim()}»`,
    `## La pieza\nUn ${o.formato} para ${o.red}, de ${o.segundos.min} a ${o.segundos.max} s, armado SOLO con el material grabado del cliente. Si el dueño pide otra duración, manda la del dueño.`,
    `## El brief\n${o.brief_texto.trim() || '(sin texto)'}`,
    `## La lista de cortes vigente (la que el dueño vio)\n${listaLegible(o.lista_vigente)}`,
    `## El material (${o.material.length} clips)\n${o.material.map(clipLegible).join('\n\n') || '(ninguno)'}`,
    '## Tu trabajo\nHaz lo mínimo que resuelve el pedido y no toques lo que el dueño no pidió cambiar. Decide el camino: montaje si lo resuelves con el material que ya hay; encargo si falta algo puntual; mesa solo si hay que repensar la pieza entera.',
    ...(o.devolucion ? [o.devolucion] : []),
    ...(o.errorDeFormato ? [`## Corrige el formato\n${o.errorDeFormato}`] : []),
    `## Formato de tu respuesta\nSolo este JSON:\n${o.contrato}`,
  ].join('\n\n')
}
