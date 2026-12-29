/**
 * 21-dic · M4 (2) · los avisos de los efectos que no salen en el video (CC4 · SPRINT IMPLEMENTAR). Archivo LIVIANO a propósito: solo lee el
 * catálogo (`efectos.ts`). Estaba en `recetas-de-movimiento.ts`, pero importarlo desde el orquestador cargaba el dibujante de anuncios (satori),
 * que al cargarse baja su motor con `fetch` y rompía la prueba «no llama a nadie» de la publicación (CI rojo en #1388).
 */
import { efectoPorNombre, EFECTOS_QUE_SE_DIBUJAN } from './efectos'
import type { PlanoConMovimiento } from './recetas-de-movimiento'

/**
 * 21-dic · M4 (2) · 🟡 de CC6 y CC7 en #1388: cuando la pieza NO se compone (el dueño no eligió texto ni subtítulos, solo subtítulos, sin identidad visual,
 * sin servicio de render…), ningún efecto pedido sale. Un solo aviso por pieza, con el motivo y cada efecto por plano. null = no se pidió ninguno. Puro.
 */
export function avisoDeEfectosQueNoSalen(planos: ReadonlyArray<Pick<PlanoConMovimiento, 'n' | 'efectos'>>, motivo: string): string | null {
  const lista: string[] = []
  for (const p of planos) {
    const vistos = new Set<string>()
    for (const e of p.efectos ?? []) {
      const r = efectoPorNombre(e.id)
      const clave = r?.id ?? e.id
      if (vistos.has(clave)) continue
      vistos.add(clave)
      lista.push(`plano ${p.n} «${r?.nombre ?? e.id}»`)
    }
  }
  return lista.length ? `los efectos pedidos no salen en el video (${motivo}): ${lista.join(', ')}` : null
}

/**
 * 21-dic · M4 (2) · los efectos que el plano pidió y no salen en el video por no tener dibujo; el mismo efecto dos veces en el plano se avisa una vez.
 * No choca con los avisos de las recetas: esos son de efectos que SÍ tienen dibujo (y aquí se saltan). Puro.
 */
export function avisosDeLoQueNoSeDibuja(p: Pick<PlanoConMovimiento, 'n' | 'efectos'>): string[] {
  const out: string[] = []
  const vistos = new Set<string>()
  for (const e of p.efectos ?? []) {
    const r = efectoPorNombre(e.id)
    const clave = r?.id ?? e.id
    if (vistos.has(clave)) continue
    vistos.add(clave)
    if (r && EFECTOS_QUE_SE_DIBUJAN.has(r.id)) continue
    if (!r) { out.push(`plano ${p.n}: el efecto «${e.id}» no está en el catálogo: no sale en el video`); continue }
    out.push(r.necesita === 'encima'
      ? `plano ${p.n}: «${r.nombre}» está en el catálogo pero todavía no tiene dibujo: no sale en el video`
      : `plano ${p.n}: «${r.nombre}» necesita ${r.necesita === 'separar_persona' ? 'separar a la persona del fondo' : 'ubicar la cara'} (M12): no sale en el video`)
  }
  return out
}
