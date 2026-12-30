/**
 * «súmale todo» parte 2a · DE LA RECETA AL MOVIMIENTO (CC4 · DALE de Emilio 1-dic 08:07Z · US$ 0). Puro: sin base, sin red, sin modelo.
 *
 * Cada plano que pidió una receta de cámara de Bang Motion (`DE_BANG_MOTION` en `efectos.ts`) recibe sus cambios en la línea de animación
 * (`packages/carousel-engine/src/linea-de-animacion.ts`), en los segundos REALES del plano (los cortes del video unido, no los del guion).
 * Reglas:
 *  · la cámara es una sola: en un plano va UNA receta de cámara (la primera que pidió); las demás no se dibujan y se avisa;
 *  · «empuje motivado» va una vez por pieza (el primero); los demás se avisan;
 *  · al terminar el plano, la cámara vuelve a su lugar (el plano siguiente empieza limpio);
 *  · «palabra gigante» mueve el texto del plano: sin texto en pantalla no va y se avisa;
 *  · ningún movimiento deja ver el borde del video (siempre hay acercamiento suficiente para lo que se desliza).
 * Los efectos del catálogo que todavía no se dibujan (los de los reels) no se mueven aquí, pero se AVISAN (21-dic · M4: nada en silencio).
 *
 * Parte 2b · las recetas de TEXTO (letra por letra, tipeo, resaltar la palabra, contador) mueven piezas del texto del plano
 * (`packages/carousel-engine/src/texto-en-piezas.ts`). Una por texto: dos recetas de texto sobre el mismo texto no se suman (va la primera y se avisa).
 * Nada se adivina: la palabra a resaltar es la que dice el dato del efecto (sin dato, o si no está en el texto, no va y se avisa). El contador
 * solo sube una cifra que el texto ya dice, hasta ese número exacto.
 */
import { SEGUNDOS_MINIMOS_DE_ANIMACION, type AnimacionDeCapa } from '../../../../packages/carousel-engine/src/linea-de-animacion'
import { cifraDeLaPalabra, cuantasPiezas, idDePieza, palabrasDelTexto } from '../../../../packages/carousel-engine/src/texto-en-piezas'
import { efectoPorNombre, EFECTOS_QUE_SE_DIBUJAN, type EfectoDelPlano } from './efectos'
import { sujetoValido, type MovimientoDelSujeto } from './pistas'
import { avisosDeLoQueNoSeDibuja } from './avisos-de-efectos'
// los avisos viven en un archivo liviano (sin el motor de dibujo) para que el orquestador y el motor no carguen el dibujante al importarlos
export { avisoDeEfectosQueNoSalen, avisosDeLoQueNoSeDibuja } from './avisos-de-efectos'

/** un plano en la pieza unida: sus segundos reales y los efectos que pidió */
export interface PlanoConMovimiento { n: number; desde: number; hasta: number; efectos?: readonly EfectoDelPlano[]; /** S4-01 · rediseño #1405 · el movimiento del sujeto (solo viene con `limites.video.pistas_del_plano`) */ sujeto?: MovimientoDelSujeto }
/** una capa de texto ya dibujada en la pieza (la `n`-ésima es `texto-n`) */
export interface CapaDeTextoDibujada { desde: number; hasta: number; texto?: string }

/** las recetas que mueven la cámara (el video entero); «palabra gigante» también la mueve */
const DE_CAMARA = new Set(['respira', 'empuje_motivado', 'abierto_medio_cerrado', 'camara_que_sigue', 'palabra_gigante'])
/** 2b · las recetas que mueven piezas del texto del plano */
const DE_TEXTO = new Set(['letra_por_letra', 'tipeo', 'resaltar_la_palabra', 'contador'])
/**
 * 16-dic · OBSERVACIÓN de Emilio («no tiene ningún tipo de animación ese texto», muestra 06): el texto de un plano sin receta aparecía fijo de golpe.
 * Ahora TODO texto de plano entra: sube un poco y aparece (opacidad 0 → 1) en sus primeros segundos. No va si el texto ya tiene su propia
 * entrada (`palabra_gigante`, `letra_por_letra`, `tipeo`): dos entradas no se suman. Dura a lo sumo un tercio de lo que se ve el texto.
 */
export const ENTRADA_DEL_TEXTO = { segundos: 0.4, sube: 0.035 } as const
/** las recetas que ya hacen entrar al texto (con ellas no va la entrada por omisión) */
const ENTRAN_SOLAS = new Set(['palabra_gigante', 'letra_por_letra', 'tipeo'])
/** el salto que vuelve la cámara a su lugar al final del plano (menos de un cuadro a 30 fps) */
export const SEGUNDOS_DEL_REGRESO = 1 / 60
/** los valores de cada receta (a la vista para la ficha y las pruebas) */
export const VALORES_DE_LAS_RECETAS = {
  respira: { escala: 1.045 },
  empuje_motivado: { escala: 1.25, entra: 0.4, vuelve_desde: 0.6 },
  abierto_medio_cerrado: { medio: 1.35, cerrado: 1.8 },
  camara_que_sigue: { escala: 1.1, recorrido: 0.04 },
  palabra_gigante: { texto: 4, camara: 1.25, segundos: 0.7 },
  letra_por_letra: { ventana: 0.8, por_letra: 0.3, sube: 0.02 },
  tipeo: { por_letra: 0.06, del_texto: 0.6 },
  resaltar_la_palabra: { escala: 1.2, espera: 0.3, crece: 0.35 },
  contador: { segundos: 1.2, del_texto: 0.6 },
  /**
   * S4-01 · rediseño #1405 · el sujeto: en el corte sube a `base` (un cuadro, no se nota), retrocede antes de salir (anticipa → arranca) y llega pasándose un
   * poco y asentándose en «frena». NUNCA baja de 1: el fondo de la pieza es negro y por debajo de 1 se ven franjas (🟡 de CC4, 20:32Z)
   */
  sujeto: { base: 1.04, retrocede: 1.01, llega: 1.12 },
} as const

const r4 = (n: number) => Math.round(n * 10000) / 10000
const cam = (propiedad: AnimacionDeCapa['propiedad'], desde: number, hasta: number, de: number, a: number, curva: AnimacionDeCapa['curva']): AnimacionDeCapa =>
  ({ capa: 'camara', propiedad, desde: r4(desde), hasta: r4(hasta), de, a, curva })

/** la capa de texto del plano: la que más tiempo comparte con sus segundos · null = el plano no tiene texto dibujado */
export function textoDelPlano(p: { desde: number; hasta: number }, capas: readonly CapaDeTextoDibujada[]): { capa: string; desde: number; hasta: number; texto: string } | null {
  let mejor: { capa: string; desde: number; hasta: number; texto: string } | null = null
  let comun = 0
  capas.forEach((c, i) => {
    const x = Math.min(p.hasta, c.hasta) - Math.max(p.desde, c.desde)
    if (x > comun) { comun = x; mejor = { capa: `texto-${i + 1}`, desde: c.desde, hasta: c.hasta, texto: c.texto ?? '' } }
  })
  return mejor
}

/** los cambios de UNA receta de cámara en un plano (sin el regreso) · null + motivo si no se puede dibujar */
function receta(id: string, p: PlanoConMovimiento, texto: ReturnType<typeof textoDelPlano>): { anims: AnimacionDeCapa[]; fin: Partial<Record<AnimacionDeCapa['propiedad'], number>> } | { motivo: string } {
  const { desde: a, hasta: b } = p
  const d = b - a
  // lo que queda corrido termina antes del regreso (si no, se encimaría con él)
  const bR = b - SEGUNDOS_DEL_REGRESO
  const V = VALORES_DE_LAS_RECETAS
  switch (id) {
    case 'respira':
      return { anims: [cam('escala', a, bR, 1, V.respira.escala, 'lineal')], fin: { escala: V.respira.escala } }
    case 'empuje_motivado': {
      const e = V.empuje_motivado
      return { anims: [cam('escala', a, a + d * e.entra, 1, e.escala, 'sale'), cam('escala', a + d * e.vuelve_desde, b, e.escala, 1, 'suave')], fin: {} }
    }
    case 'abierto_medio_cerrado': {
      const v = V.abierto_medio_cerrado
      const t1 = a + d / 3
      const t2 = a + (2 * d) / 3
      return { anims: [cam('escala', t1, t1 + SEGUNDOS_DEL_REGRESO, 1, v.medio, 'lineal'), cam('escala', t2, t2 + SEGUNDOS_DEL_REGRESO, v.medio, v.cerrado, 'lineal')], fin: { escala: v.cerrado } }
    }
    case 'camara_que_sigue': {
      const v = V.camara_que_sigue
      // la escala fija tapa el borde: lo que se desliza (±recorrido) es menos que la mitad de lo que sobra ((escala − 1) / 2)
      return { anims: [cam('escala', a, a + SEGUNDOS_DEL_REGRESO, 1, v.escala, 'lineal'), cam('mover_x', a, bR, v.recorrido, -v.recorrido, 'suave')], fin: { escala: v.escala, mover_x: -v.recorrido } }
    }
    case 'palabra_gigante': {
      if (!texto) return { motivo: 'el plano no tiene texto en pantalla' }
      const v = V.palabra_gigante
      const t0 = Math.max(a, texto.desde)
      const t1 = Math.min(b, texto.hasta, t0 + v.segundos)
      if (t1 - t0 < SEGUNDOS_DEL_REGRESO) return { motivo: 'el texto del plano dura demasiado poco' }
      return {
        anims: [{ capa: texto.capa, propiedad: 'escala', desde: r4(t0), hasta: r4(t1), de: v.texto, a: 1, curva: 'sale' }, cam('escala', t0, t1, v.camara, 1, 'sale')],
        fin: {},
      }
    }
    default:
      return { motivo: 'no es una receta de cámara' }
  }
}

/** una palabra comparable: sin mayúsculas, tildes ni signos */
const comparable = (s: string) => s.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()

/** 2b · los cambios de UNA receta de texto en un plano · motivo si no se puede dibujar */
function recetaDeTexto(id: string, p: PlanoConMovimiento, texto: ReturnType<typeof textoDelPlano>, dato: string): { anims: AnimacionDeCapa[] } | { motivo: string } {
  if (!texto || !texto.texto.trim()) return { motivo: 'el plano no tiene texto en pantalla' }
  const t0 = Math.max(p.desde, texto.desde)
  const fin = Math.min(p.hasta, texto.hasta)
  const hay = fin - t0
  if (hay < 0.1) return { motivo: 'el texto del plano dura demasiado poco' }
  const V = VALORES_DE_LAS_RECETAS
  const pieza = (k: number, propiedad: AnimacionDeCapa['propiedad'], desde: number, hasta: number, de: number, a: number, curva: AnimacionDeCapa['curva'], modo: 'letras' | 'palabras'): AnimacionDeCapa =>
    ({ capa: idDePieza(texto.capa, modo, k), propiedad, desde: r4(desde), hasta: r4(hasta), de, a, curva })
  switch (id) {
    case 'letra_por_letra': {
      const n = cuantasPiezas(texto.texto, 'letras')
      const v = V.letra_por_letra
      const ventana = Math.min(v.ventana, hay * 0.5)
      const dura = Math.min(v.por_letra, ventana)
      const paso = n > 1 ? (ventana - dura) / (n - 1) : 0
      return { anims: Array.from({ length: n }, (_, i) => [pieza(i + 1, 'opacidad', t0 + i * paso, t0 + i * paso + dura, 0, 1, 'sale', 'letras'), pieza(i + 1, 'mover_y', t0 + i * paso, t0 + i * paso + dura, v.sube, 0, 'sale', 'letras')]).flat() }
    }
    case 'tipeo': {
      const n = cuantasPiezas(texto.texto, 'letras')
      const v = V.tipeo
      const paso = Math.min(n * v.por_letra, hay * v.del_texto) / n
      return { anims: Array.from({ length: n }, (_, i) => pieza(i + 1, 'opacidad', t0 + i * paso, t0 + i * paso + SEGUNDOS_DEL_REGRESO, 0, 1, 'lineal', 'letras')) }
    }
    case 'resaltar_la_palabra': {
      const ps = palabrasDelTexto(texto.texto).flat()
      if (!comparable(dato)) return { motivo: 'el efecto no dice qué palabra resaltar («dato: la palabra»)' }
      const k = ps.findIndex((w) => comparable(w) === comparable(dato))
      if (k < 0) return { motivo: `«${dato.trim()}» no está en el texto del plano` }
      const v = V.resaltar_la_palabra
      const desde = t0 + Math.min(v.espera, hay * 0.3)
      return { anims: [pieza(k + 1, 'escala', desde, desde + Math.min(v.crece, hay * 0.3), 1, v.escala, 'sale', 'palabras')] }
    }
    case 'contador': {
      const ps = palabrasDelTexto(texto.texto).flat()
      const k = ps.findIndex((w) => cifraDeLaPalabra(w))
      if (k < 0) return { motivo: 'el texto del plano no tiene una cifra que se pueda contar' }
      const v = V.contador
      return { anims: [pieza(k + 1, 'cifra', t0, t0 + Math.min(v.segundos, hay * v.del_texto), 0, cifraDeLaPalabra(ps[k])!.valor, 'sale', 'palabras')] }
    }
    default:
      return { motivo: 'no es una receta de texto' }
  }
}

/**
 * 22-dic · Sprint 4 · S4-01 · rediseño de #1405 (AJUSTE de Lenovo: «el lector principal es la animación por código (curvas tipo Disney: arranque y frenada
 * suaves, impulso, continuación)»; acordado con CC4 a las 20:23Z): los tres momentos del sujeto mueven la capa `camara` (el clip es un solo video).
 * en el corte sube a `base` en un cuadro; anticipa → arranca: retrocede un poco sin bajar de 1 (curva «anticipa»); arranca → frena: llega pasándose y se asienta justo en «frena» (curva «rebota»); al final del
 * plano vuelve a su lugar, como las recetas. La curva sale de la regla, no de la mesa. Puro.
 */
export function animacionesDelSujeto(p: PlanoConMovimiento): { anims: AnimacionDeCapa[]; fin: number } | { motivo: string } {
  const v = sujetoValido(p)
  if (v === 'sin') return { motivo: 'el plano no trae sujeto' }
  if (v === 'desordenado') return { motivo: 'sus momentos no van en orden (anticipa, arranca, frena)' }
  if (v === 'fuera') return { motivo: 'sus momentos se salen del plano' }
  const s = p.sujeto!
  // «frena» pegado al final del plano se adelanta lo justo (un cuadro) para que quepa el regreso: sin eso, la línea descarta el regreso y la cámara queda corrida
  // el primer cuadro del plano es la subida a `base`: «anticipa» arranca después de ella (si el guion lo puso en 0)
  const a = p.desde + Math.max(s.anticipa_s, SEGUNDOS_DEL_REGRESO), b = p.desde + s.arranca_s, c = Math.min(p.desde + s.frena_s, p.hasta - SEGUNDOS_DEL_REGRESO)
  if (b - a < SEGUNDOS_MINIMOS_DE_ANIMACION || c - b < SEGUNDOS_MINIMOS_DE_ANIMACION) return { motivo: 'sus tramos son demasiado cortos para verse' }
  const { base, retrocede, llega } = VALORES_DE_LAS_RECETAS.sujeto
  return { anims: [cam('escala', p.desde, p.desde + SEGUNDOS_DEL_REGRESO, 1, base, 'lineal'), cam('escala', a, b, base, retrocede, 'anticipa'), cam('escala', b, c, retrocede, llega, 'rebota')], fin: llega }
}

export interface MovimientoDeLaPieza { animaciones: AnimacionDeCapa[]; avisos: string[]; dibujados: Array<{ n: number; id: string }> }

/**
 * los movimientos de la pieza: por cada plano, la primera receta de cámara que pidió (y «empuje motivado» solo una vez en la pieza), con el regreso de la
 * cámara al terminar el plano. Lo que no se dibuja se avisa con el plano y el nombre del efecto. Puro: mismos planos ⇒ mismos movimientos.
 */
export function movimientosDeLaPieza(planos: readonly PlanoConMovimiento[], textos: readonly CapaDeTextoDibujada[], atendidos: ReadonlySet<string> = new Set()): MovimientoDeLaPieza {
  const animaciones: AnimacionDeCapa[] = []
  const avisos: string[] = []
  const dibujados: Array<{ n: number; id: string }> = []
  let hubo_empuje = false
  /** 2b · el texto que ya tiene su receta de texto (capa → nombre de la receta) */
  const textoTomado = new Map<string, string>()
  for (const p of planos) {
    if (!(p.hasta > p.desde)) continue
    const pedidos = (p.efectos ?? []).map((e) => efectoPorNombre(e.id)).filter((r): r is NonNullable<typeof r> => !!r && EFECTOS_QUE_SE_DIBUJAN.has(r.id) && DE_CAMARA.has(r.id))
    let ya: string | null = null
    for (const r of pedidos) {
      if (ya) { avisos.push(`plano ${p.n}: «${r.nombre}» no se dibuja: la cámara ya hace «${ya}» en ese plano (va una sola)`); continue }
      if (r.id === 'empuje_motivado' && hubo_empuje) { avisos.push(`plano ${p.n}: «${r.nombre}» no se dibuja: va una vez por pieza y ya salió antes`); continue }
      const x = receta(r.id, p, textoDelPlano(p, textos))
      if ('motivo' in x) { avisos.push(`plano ${p.n}: «${r.nombre}» no se dibuja: ${x.motivo}`); continue }
      ya = r.nombre
      if (r.id === 'empuje_motivado') hubo_empuje = true
      animaciones.push(...x.anims)
      // el regreso: lo que quedó corrido vuelve a su lugar en el último instante del plano
      for (const [prop, v] of Object.entries(x.fin) as Array<[AnimacionDeCapa['propiedad'], number]>) {
        animaciones.push(cam(prop, p.hasta - SEGUNDOS_DEL_REGRESO, p.hasta, v, prop === 'escala' ? 1 : 0, 'lineal'))
      }
      dibujados.push({ n: p.n, id: r.id })
    }
    // S4-01 · rediseño #1405 (CC4 20:23Z) · el sujeto, después de la cámara: si la cámara ya se mueve en el plano, gana la cámara
    if (p.sujeto) {
      const x = ya ? { motivo: `la cámara ya hace «${ya}» en ese plano` } : animacionesDelSujeto(p)
      if ('motivo' in x) avisos.push(`plano ${p.n}: el movimiento del sujeto no se dibuja: ${x.motivo}`)
      else {
        animaciones.push(...x.anims, cam('escala', p.hasta - SEGUNDOS_DEL_REGRESO, p.hasta, x.fin, 1, 'lineal'))
        dibujados.push({ n: p.n, id: 'sujeto' })
      }
    }
    // 2b · las recetas de texto: una por texto (la primera que llega a ese texto en la pieza)
    for (const e of p.efectos ?? []) {
      const r = efectoPorNombre(e.id)
      if (!r || !EFECTOS_QUE_SE_DIBUJAN.has(r.id) || !DE_TEXTO.has(r.id)) continue
      const texto = textoDelPlano(p, textos)
      const ya = texto ? textoTomado.get(texto.capa) : undefined
      if (ya) { avisos.push(`plano ${p.n}: «${r.nombre}» no se dibuja: ese texto ya hace «${ya}» (va una sola por texto)`); continue }
      const x = recetaDeTexto(r.id, p, texto, e.dato ?? '')
      if ('motivo' in x) { avisos.push(`plano ${p.n}: «${r.nombre}» no se dibuja: ${x.motivo}`); continue }
      textoTomado.set(texto!.capa, r.nombre)
      animaciones.push(...x.anims)
      dibujados.push({ n: p.n, id: r.id })
    }
    // 21-dic · M4 (2) · decisión de Emilio 21:24Z: «mientras un efecto no se dibuje, avisar (nada en silencio)». Lo que el plano pidió y no tiene
    // dibujo (los de los reels, los que esperan a M12 o un nombre fuera del catálogo) se avisa una vez por plano, con su motivo.
    // M4 (1) · lo que ya atendieron los efectos encima (dibujado o avisado allí) no se vuelve a avisar como «sin dibujo»
    avisos.push(...avisosDeLoQueNoSeDibuja({ n: p.n, efectos: (p.efectos ?? []).filter((e) => !atendidos.has(`${p.n} ${efectoPorNombre(e.id)?.id ?? e.id}`)) }))
  }
  return { animaciones, avisos, dibujados }
}

/**
 * 16-dic · la entrada por omisión de cada texto de plano (ver `ENTRADA_DEL_TEXTO`): sube un poco y aparece en sus primeros segundos. No va en los
 * textos que ya entran solos por una receta dibujada (`dibujados` de `movimientosDeLaPieza`). Puro.
 */
export function entradasDeLosTextos(planos: readonly PlanoConMovimiento[], textos: readonly CapaDeTextoDibujada[], dibujados: readonly { n: number; id: string }[]): AnimacionDeCapa[] {
  const entraSolo = new Set<string>()
  for (const d of dibujados) {
    if (!ENTRAN_SOLAS.has(d.id)) continue
    const p = planos.find((x) => x.n === d.n)
    const t = p ? textoDelPlano(p, textos) : null
    if (t) entraSolo.add(t.capa)
  }
  const salida: AnimacionDeCapa[] = []
  textos.forEach((c, i) => {
    const capa = `texto-${i + 1}`
    if (entraSolo.has(capa)) return
    // un texto vacío o al revés da t1 ≤ desde: la guarda de destello lo descarta
    const t1 = c.desde + Math.min(ENTRADA_DEL_TEXTO.segundos, (c.hasta - c.desde) / 3)
    if (t1 - c.desde < SEGUNDOS_DEL_REGRESO) return
    salida.push(
      { capa, propiedad: 'opacidad', desde: r4(c.desde), hasta: r4(t1), de: 0, a: 1, curva: 'sale' },
      { capa, propiedad: 'mover_y', desde: r4(c.desde), hasta: r4(t1), de: ENTRADA_DEL_TEXTO.sube, a: 0, curva: 'sale' },
    )
  })
  return salida
}
