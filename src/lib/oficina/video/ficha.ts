/**
 * SPRINT 3 · T2 · LA FICHA DE PERSONAJE (17-nov · GO Lenovo · firma de Emilio 11:54 · «nada obligatorio» 11:58).
 * Un personaje que sale en varios planos tiene que verse IGUAL en todos. La ficha son las imágenes que lo muestran y viajan como referencia en cada
 * clip donde sale (Seedance 2.5 `reference-to-video`: hasta 30 imágenes por clip; cuesta lo mismo que imagen a video — cotización gratis del 17-nov).
 *  · Herramienta, no regla: si la mesa no escribe «## Personajes», nada cambia (cada plano sigue por imagen a video desde su primer cuadro).
 *  · De dónde salen las imágenes, en orden: (1) las fotos propias del cliente que la mesa le nombra (una persona real solo con su permiso registrado: eso
 *    lo cuida la mesa y la regla del pedido); (2) si no hay, la imagen clave del PRIMER plano donde sale (ya generada y vista por el dueño en el borrador):
 *    sirve de ficha para los planos siguientes. Sin ninguna de las dos, el personaje viaja solo con su descripción.
 *  · El primer cuadro del plano (su imagen clave o su foto) va SIEMPRE primero: el clip arranca de él.
 * Puro: sin red, sin base, sin modelo. Agnóstico: no sabe de rubros ni de clientes.
 */
import type { PersonajeDeLaHoja, Plano } from './guion'
import { tipoDe, type TipoDeElemento } from './kit'

/** lo que admite `reference-to-video` (doc Higgsfield, leída el 17-nov): 30 imágenes por clip */
export const MAX_IMAGENES_POR_CLIP = 30
/** cuántas imágenes de ficha por personaje (frente, perfil, cuerpo, vestuario): más no mejora y quita lugar a los demás */
export const MAX_IMAGENES_POR_PERSONAJE = 4

export type OrigenDeLaFicha = 'fotos_propias' | 'kit' | 'primera_aparicion' | 'solo_descripcion'

export interface FichaDePersonaje {
  id: string
  nombre: string
  descripcion?: string
  /** direcciones https de sus imágenes de referencia */
  imagenes: string[]
  origen: OrigenDeLaFicha
  /** con `primera_aparicion`: el plano cuya imagen clave es la ficha (ese plano no la lleva como referencia: ya es su primer cuadro) */
  plano_de_origen?: number
  /** fotos que la mesa le nombró y no existen entre las propias (se declaran, no se inventan) */
  fotos_no_halladas: string[]
  /** 29-nov · M2 · personaje (sin dato), producto o lugar creado */
  tipo?: TipoDeElemento
  /** 21-dic · M2 · lugar REAL con placa: `imagenes` = [su foto, su placa] (Lenovo 22:30Z #1390 A: la foto es la verdad, la placa suma ángulos) */
  foto_real?: true
}

const esHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/\S+$/.test(u)

/** las fichas de la pieza · `buscarFoto` = el mismo buscador de fotos propias del pedido · `imagenesClave` = las vigentes (borrador o final) */
export function fichasDeLaPieza(o: {
  personajes: PersonajeDeLaHoja[] | undefined
  planos: Array<Pick<Plano, 'n' | 'personajes'>>
  buscarFoto: (id: string) => string | null
  imagenesClave?: Array<{ n: number; url: string }>
  /** 29-nov · M2 · las láminas (kit) de los elementos creados de esta hoja: van antes que la imagen clave de su primer plano */
  kits?: Array<{ id: string; url: string; /** 21-dic · M2 · la cara fijada del kit en piezas */ cara?: string }>
  max?: number
}): FichaDePersonaje[] {
  const max = Math.max(1, o.max ?? MAX_IMAGENES_POR_PERSONAJE)
  const planos = [...o.planos].sort((a, b) => a.n - b.n)
  return (o.personajes ?? []).map((p) => {
    const imagenes: string[] = []
    const fotos_no_halladas: string[] = []
    for (const id of p.fotos_ids) {
      const url = o.buscarFoto(id)
      if (esHttps(url)) { if (!imagenes.includes(url) && imagenes.length < max) imagenes.push(url) } else fotos_no_halladas.push(id)
    }
    const base = { id: p.id, nombre: p.nombre, ...(p.descripcion ? { descripcion: p.descripcion } : {}), fotos_no_halladas, ...(p.tipo ? { tipo: p.tipo } : {}) }
    // 29-nov · M2 · un «creación nueva» con lámina usa la lámina (sus fotos eran solo base de estilo); uno real con fotos sigue con sus fotos
    const kit = (o.kits ?? []).find((k) => k.id === p.id && esHttps(k.url))
    // 21-dic · M2 · con el kit en piezas viajan la hoja y DESPUÉS la cara fijada (si el cupo corta, queda la hoja); sin cara, solo la hoja: igual que antes
    // 21-dic · M2 · un lugar REAL con placa (solo existe con el kit en piezas) viaja con su FOTO y DESPUÉS su placa, igual que en la imagen clave
    //   (CC7 #1390; Lenovo 22:30Z (A): «foto real + placa»; si el cupo corta, queda la foto)
    if (kit && !p.creacion_nueva && imagenes.length && p.tipo === 'lugar') return { ...base, imagenes: [imagenes[0], kit.url], origen: 'kit' as const, foto_real: true as const }
    if (kit && (p.creacion_nueva || !imagenes.length)) return { ...base, imagenes: esHttps(kit.cara) ? [kit.url, kit.cara] : [kit.url], origen: 'kit' as const }
    if (imagenes.length) return { ...base, imagenes, origen: 'fotos_propias' as const }
    const primero = planos.find((x) => (x.personajes ?? []).includes(p.id))
    const ic = primero ? (o.imagenesClave ?? []).find((x) => x.n === primero.n && esHttps(x.url)) : undefined
    if (primero && ic) return { ...base, imagenes: [ic.url], origen: 'primera_aparicion' as const, plano_de_origen: primero.n }
    return { ...base, imagenes: [], origen: 'solo_descripcion' as const }
  })
}

export interface ReferenciasDelPlano {
  /** las imágenes de ficha que lleva el clip, DESPUÉS de su primer cuadro (sin repetirlo) · vacío = el plano sigue por imagen a video */
  urls: string[]
  /** el texto que explica al modelo qué es cada imagen y cómo es cada personaje (va antes del pedido del clip) · vacío si el plano no tiene personajes */
  texto: string
  /** los personajes del plano que viajan solo con su descripción (sin imagen) */
  sin_imagen: string[]
  /**
   * 22-dic · M16 (A) · CC4 · qué número de imagen lleva cada personaje en el pedido del clip (por su id), la MISMA cuenta que el texto:
   * la imagen 1 es el primer cuadro (si hay) y después las de cada personaje, en el orden del plano · el que viaja sin imagen no está
   * Lo lee `pedidosPorPlano` para decir «the blue figure is «Mesero» (Image 2)».
   */
  imagenes_de: Record<string, number[]>
}

/**
 * las referencias de UN plano: la ficha de cada personaje que sale en él, en el orden en que el plano los nombra.
 * `primerCuadro` = la imagen de la que arranca el clip (su imagen clave o su foto propia), o null si el plano sale desde su texto.
 */
export function referenciasDelPlano(plano: Pick<Plano, 'n' | 'personajes'>, fichas: FichaDePersonaje[], primerCuadro: string | null, max = MAX_IMAGENES_POR_CLIP): ReferenciasDelPlano {
  const ids = plano.personajes ?? []
  if (!ids.length) return { urls: [], texto: '', sin_imagen: [], imagenes_de: {} }
  const cupo = Math.max(0, max - (primerCuadro ? 1 : 0))
  const urls: string[] = []
  const lineas: string[] = []
  const sin_imagen: string[] = []
  const imagenes_de: Record<string, number[]> = {}
  for (const id of ids) {
    const f = fichas.find((x) => x.id === id)
    if (!f) continue
    const propias = f.origen === 'primera_aparicion' && f.plano_de_origen === plano.n ? [] : f.imagenes
    const desde = urls.length
    for (const u of propias) if (u !== primerCuadro && !urls.includes(u) && urls.length < cupo) urls.push(u)
    const suyas = urls.length - desde
    const como = f.descripcion ? `: ${f.descripcion}` : ''
    if (suyas) {
      const primera = desde + (primerCuadro ? 2 : 1)
      const ultima = primera + suyas - 1
      imagenes_de[f.id] = Array.from({ length: suyas }, (_, k) => primera + k)
      lineas.push(f.foto_real
        ? `Image ${primera} is the real photo of the place «${f.nombre}»${como}: this is the real place; keep it exactly.${suyas > 1 ? ` Image ${ultima} is its reference plate (the same place from other angles); if they differ, the photo is the truth.` : ''}`
        : f.origen === 'kit'
        ? `Image ${primera} is the reference sheet of ${tipoDe(f) === 'personaje' ? 'the character' : `the ${tipoDe(f) === 'producto' ? 'product' : 'place'}`} «${f.nombre}»${como} (several views of the same ${tipoDe(f) === 'lugar' ? 'place' : tipoDe(f) === 'producto' ? 'object' : 'character'}). Keep it exactly like this; do not copy the sheet layout.${suyas > 1 ? ` Image ${ultima} is the fixed face of «${f.nombre}» (grey background, base t-shirt): keep exactly this face; do not copy the background or the t-shirt.` : ''}`
        : `${suyas === 1 ? `Image ${primera} is` : `Images ${primera}-${ultima} are`} the character reference of «${f.nombre}»${como}. Keep the same face, hair, body and clothing.`)
    } else {
      sin_imagen.push(f.nombre)
      lineas.push(`Character «${f.nombre}»${como}. Keep this look identical in every shot.`)
    }
  }
  if (!lineas.length) return { urls: [], texto: '', sin_imagen, imagenes_de }
  const inicio = urls.length && primerCuadro ? 'Image 1 is the opening frame of this shot: start from it (same composition, framing and light). ' : ''
  return { urls, texto: `${inicio}${lineas.join(' ')}${soloReferencia(urls.length, primerCuadro ? 2 : 1)}`, sin_imagen, imagenes_de }
}

/**
 * 30-nov · añadido a M1 (decisión de Emilio 29-nov 16:40Z · REPASO §5, reel 10): las imágenes de referencia NO son
 * ni el primer ni el último cuadro del clip. Solo el primer cuadro del plano (su imagen clave o su foto) abre el clip.
 */
export function soloReferencia(cuantas: number, primera: number): string {
  if (cuantas < 1) return ''
  const cuales = cuantas === 1 ? `Image ${primera} is a reference` : `Images ${primera}-${primera + cuantas - 1} are references`
  return ` ${cuales} only: never the first or last frame of this shot.`
}
