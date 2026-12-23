/**
 * 21-dic · M4 (1) · DEL GUION A LOS EFECTOS ENCIMA (CC4 · SPRINT IMPLEMENTAR · decisión de Emilio 21:24Z · US$ 0). Puro: sin base, sin red, sin modelo.
 * Decisión literal: «construir el dibujo de los efectos con nombre, empezando por los 10 aprobados el 30-nov».
 *
 * Cada plano que pidió uno de los efectos que ya se dibujan encima (`EFECTOS_ENCIMA`) lo recibe en sus segundos REALES. Cómo se usan (reel 17 + boceto
 * del 30-nov · fichas en `fichas-de-efectos.ts`):
 *  · palabra a lápiz: al empezar el plano, la palabra que dice el dato del efecto («Palabra a lápiz · dato: casero»);
 *  · corte de navaja: a mitad del plano (un golpe seco mientras la persona sigue hablando); necesita video;
 *  · papel que se rasga: en el CORTE con el plano siguiente (la hoja tapa el final del plano y, al rasgarse, deja ver el siguiente), con la palabra del dato;
 *    en el último plano no hay siguiente: no va y se avisa;
 *  · billete: al empezar el plano, con la cifra del dato («35 años en la costa» → «35» y «años en la costa»). Que la cifra sea real ya lo frena el
 *    código antes (`frenosDeLosEfectos` · `dato_no_real`, decisión de Emilio 30-nov 17:31Z): aquí no se vuelve a juzgar;
 *  · comentario que cae: al empezar el plano, el comentario del dato.
 * Nada se adivina: sin el dato que el efecto pide, no va y se avisa. Lo que no cabe en una línea tampoco va (no se recorta) y se avisa.
 * Agnóstico: no sabe de rubros ni de clientes.
 */
import { EFECTOS_ENCIMA, LETRAS_MAXIMAS, LETRAS_MAXIMAS_DE_LA_BAJADA, SEGUNDOS_DEL_EFECTO, SEGUNDOS_MINIMOS_DEL_EFECTO, textoDelEfecto, type EfectoEncima, type IdDeEfectoEncima } from '../../../../packages/carousel-engine/src/efectos-encima'
import { efectoPorNombre } from './efectos'
import type { PlanoConMovimiento } from './recetas-de-movimiento'

/** el papel empieza a taparlo antes del corte y termina de rasgarse ya en el plano siguiente (como el boceto: 0,6 s antes y 0,8 s después) */
export const PAPEL_ANTES_DEL_CORTE = 0.6
export const PAPEL_DESPUES_DEL_CORTE = 0.8
/** S4-18 (1) · el glitch dura 0,4 s con el corte al medio; el destello sube 0,12 s antes del corte y baja en 0,3 s (los segundos del boceto del 22-dic) */
export const GLITCH_ANTES_DEL_CORTE = 0.2
export const GLITCH_DESPUES_DEL_CORTE = 0.2
export const DESTELLO_ANTES_DEL_CORTE = 0.12
export const DESTELLO_DESPUES_DEL_CORTE = 0.3

const r4 = (n: number) => Math.round(n * 10000) / 10000
const esEncima = (id: string): id is IdDeEfectoEncima => (EFECTOS_ENCIMA as readonly string[]).includes(id)

/** «35 años en la costa» → { cifra: '35', bajada: 'años en la costa' } · sin cifra al empezar, null */
export function cifraDelBillete(dato: string): { cifra: string; bajada: string } | null {
  const m = /^\s*(\S*\d\S*)\s*(.*)$/.exec(dato)
  return m ? { cifra: m[1], bajada: m[2].trim() } : null
}

export interface EfectosEncimaDeLaPieza {
  efectos: EfectoEncima[]
  /** `n id` de cada efecto que el plano pidió y que esta parte atendió (dibujado o avisado aquí): el aviso de «sin dibujo» no lo repite */
  atendidos: Set<string>
  avisos: string[]
}

/** los efectos encima de la pieza a partir de los planos con sus segundos reales · `con_video` = false en una pieza sin video (no va el corte) */
export function efectosEncimaDeLaPieza(planos: readonly PlanoConMovimiento[], segundos: number, conVideo: boolean): EfectosEncimaDeLaPieza {
  const efectos: EfectoEncima[] = []
  const atendidos = new Set<string>()
  const avisos: string[] = []
  planos.forEach((p, i) => {
    const largo = p.hasta - p.desde
    for (const e of p.efectos ?? []) {
      const r = efectoPorNombre(e.id)
      if (!r || !esEncima(r.id) || atendidos.has(`${p.n} ${r.id}`)) continue
      atendidos.add(`${p.n} ${r.id}`)
      const no = (motivo: string) => avisos.push(`plano ${p.n}: «${r.nombre}» no se dibuja: ${motivo}`)
      const dato = (e.dato ?? '').trim()
      const id = r.id
      // S4-18 (1) · los dos golpes del corte: centrados en el corte con el plano siguiente (en el último plano no hay corte)
      if (id === 'glitch_en_el_corte' || id === 'destello_blanco') {
        if (i === planos.length - 1) { no('va en el corte con el plano siguiente y este es el último plano'); continue }
        if (id === 'glitch_en_el_corte' && !conVideo) { no('mezcla las dos tomas del corte y esta pieza no tiene video'); continue }
        const [antes, despues] = id === 'glitch_en_el_corte' ? [GLITCH_ANTES_DEL_CORTE, GLITCH_DESPUES_DEL_CORTE] : [DESTELLO_ANTES_DEL_CORTE, DESTELLO_DESPUES_DEL_CORTE]
        if (largo < antes) { no('el plano dura demasiado poco'); continue }
        efectos.push({ id, desde: r4(p.hasta - antes), hasta: r4(Math.min(segundos, p.hasta + despues)) })
        continue
      }
      if (id === 'brillo_que_cruza') {
        if (largo < SEGUNDOS_MINIMOS_DEL_EFECTO) { no('el plano dura demasiado poco'); continue }
        const d = Math.min(SEGUNDOS_DEL_EFECTO[id], largo)
        efectos.push({ id, desde: r4(p.desde + (largo - d) / 2), hasta: r4(p.desde + (largo - d) / 2 + d) })
        continue
      }
      if (id === 'papel_que_se_rasga') {
        if (i === planos.length - 1) { no('va en el corte con el plano siguiente y este es el último plano'); continue }
        if (largo < PAPEL_ANTES_DEL_CORTE) { no('el plano dura demasiado poco'); continue }
      } else if (largo < SEGUNDOS_MINIMOS_DEL_EFECTO) { no('el plano dura demasiado poco'); continue }
      if (id === 'corte_de_navaja') {
        if (!conVideo) { no('parte el video en dos y esta pieza no tiene video'); continue }
        const d = Math.min(SEGUNDOS_DEL_EFECTO[id], largo)
        efectos.push({ id, desde: r4(p.desde + (largo - d) / 2), hasta: r4(p.desde + (largo - d) / 2 + d) })
        continue
      }
      if (!dato) { no(`el efecto no dice ${id === 'billete' ? 'qué cifra mostrar' : id === 'comentario_que_cae' ? 'qué comentario' : 'qué palabra'} («dato: …»)`); continue }
      let texto = dato
      let bajada = ''
      if (id === 'billete') {
        const c = cifraDelBillete(dato)
        if (!c) { no('el dato no empieza con la cifra que muestra el billete'); continue }
        texto = c.cifra
        bajada = c.bajada
        if (Array.from(bajada).length > LETRAS_MAXIMAS_DE_LA_BAJADA) { no(`lo que acompaña a la cifra pasa de ${LETRAS_MAXIMAS_DE_LA_BAJADA} letras`); continue }
      }
      if (!textoDelEfecto(id, texto)) { no(`el texto pasa de ${LETRAS_MAXIMAS[id]} letras y no cabe en una línea`); continue }
      if (id === 'papel_que_se_rasga') {
        efectos.push({ id, desde: r4(p.hasta - PAPEL_ANTES_DEL_CORTE), hasta: r4(Math.min(segundos, p.hasta + PAPEL_DESPUES_DEL_CORTE)), texto })
        continue
      }
      const d = Math.min(SEGUNDOS_DEL_EFECTO[id], largo)
      efectos.push(bajada ? { id, desde: r4(p.desde), hasta: r4(p.desde + d), texto, bajada } : { id, desde: r4(p.desde), hasta: r4(p.desde + d), texto })
    }
  })
  return { efectos, atendidos, avisos }
}
