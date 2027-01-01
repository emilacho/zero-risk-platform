/**
 * 21-dic · SPRINT IMPLEMENTAR · M17 (CC2) · Emilio 21:38Z (literal): «las bibliotecas nuevas (efectos sonoros, voces, música, textos animados) entran a esta
 * misma biblioteca con el mismo formato de ficha». Lenovo 22:55Z: ✅ puente voces → fichas (clase `voz`) APAGADO + prueba guardiana.
 *
 * Las voces NO se copian: cada ficha se lee de `BIBLIOTECA_DE_VOCES` (`src/lib/voz/biblioteca.ts`); si cambia una voz allá, cambia su ficha aquí.
 * El id de la ficha es `voz_` + el id de la voz en minúsculas con guion bajo (la biblioteca no admite guiones). Puro.
 * Entran a la biblioteca de la mesa solo con `limites.video.voces_en_la_biblioteca: true` (la mesa ve la biblioteca en cada turno: sumar 18 fichas cambia lo que ve).
 */
import { BIBLIOTECA_DE_VOCES, type VozDeLaBiblioteca } from '../../voz/biblioteca'
import type { FichaDelEstudio } from './ficha'

/** el id de la ficha de una voz */
export const idDeLaFichaDeVoz = (idDeLaVoz: string): string => `voz_${idDeLaVoz.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')}`

const EDAD: Record<VozDeLaBiblioteca['edad'], string> = { joven: 'joven', adulta: 'adulta', madura: 'madura' }

export function fichaDeVoz(v: VozDeLaBiblioteca): FichaDelEstudio {
  // un servicio de pago sin precio cargado (Azure, ElevenLabs) NO es gratis: se dice que el precio falta (lo vio CC2 al escribir la prueba de CC6/CC7)
  // 01-ene · fila 14 + 10 · las voces de fal cobran por carácter: una locución de 15 s (~240 caracteres) ≈ US$ 0,024
  const precio = (v.costo_por_mil_caracteres_usd ?? 0) > 0 ? `de pago por uso: US$ ${v.costo_por_mil_caracteres_usd} por cada 1000 caracteres del texto (una locución de 15 s ≈ US$ ${Math.round(0.24 * (v.costo_por_mil_caracteres_usd ?? 0) * 1000) / 1000})`
    : v.costo_por_minuto_usd > 0 ? `de pago por uso: ≈ US$ ${v.costo_por_minuto_usd} por minuto de audio` : v.grupo === 'de_pago' ? 'de pago (precio sin cargar todavía)' : 'gratis (corre en nuestra máquina)'
  return {
    id: idDeLaFichaDeVoz(v.id),
    nombre: `Voz · ${v.nombre}`,
    clase: 'voz',
    que_es: v.descripcion,
    que_logra: v.estilos.length ? v.estilos.map((e) => `suena ${e}`) : ['una locución'],
    como_se_ve: [`${v.genero === 'hombre' ? 'hombre' : 'mujer'}, voz ${EDAD[v.edad]}`, `acento: ${v.acento}`, `proveedor: ${v.proveedor} · ${precio}`,
      // 23-dic · Q1 · lo medido y la nota de la voz son datos, no riesgos: van en «cómo se ve» (el aviso de uso se fue con el campo)
      ...(typeof v.claridad === 'number' ? [`claridad medida: ${Math.round(v.claridad * 100)} % de palabras mal oídas en el estudio (30-nov)`] : ['claridad sin medir todavía']),
      ...(v.nota ? [v.nota] : []),
    ],
    pide: {
      duro: v.motor ? [] : ['⛔ todavía no está conectada a ningún servicio: se puede nombrar, no se puede usar'],
      ayuda: ['el texto de la locución, escrito para decirse en voz alta'],
    },
    ejemplos: [`la locución de un reel en voz «${v.nombre}»`],
    fuente: `biblioteca de voces (src/lib/voz/biblioteca.ts · \`${v.id}\`)`,
  }
}

/** todas las voces como fichas, en el orden de la biblioteca de voces */
export const fichasDeVoces = (voces: readonly VozDeLaBiblioteca[] = BIBLIOTECA_DE_VOCES): FichaDelEstudio[] => voces.map(fichaDeVoz)
