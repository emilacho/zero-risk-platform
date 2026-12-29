/**
 * EL COSTO DEL DOCUMENTO MAESTRO (23-dic: ya no es una sección; va en la tarjeta de la propuesta que aprueba Emilio) · Sprint 5 noche (CC2 · 16-dic · US$ 0 · puro, apagado: nadie lo llama todavía).
 *
 * Lo estimado por fila y el total frente al tope, calculado desde los precios del catálogo vivo (`catalogo.ts`); al cerrar, lo real de la sección 9 (producción).
 *  · Fila sin camino → se cotiza con su reemplazo (decisión de Lenovo n.º 3: la fila lleva su reemplazo, no bloquea la pieza).
 *  · Lo que se cobra por pieza (un turno que mira o escribe la pieza entera) se cuenta UNA vez, en la primera fila que lo usa.
 *  · Sin precio o sin duración → la fila queda `null` y el cálculo queda incompleto: `cabe_en_el_tope` es null, nunca se adivina.
 *  · Es la cifra para aprobar; la sala cotiza el video de verdad (`cotizacion-final.ts`) y esa manda sobre A6.
 * Lee de cada fila solo `plano`, `herramienta`, `duracion_s`, `cantidad` y `reemplazo` (los nombres de `FilaDePlano` del contrato de CC1);
 * devuelve lo de su `Costo` (`por_fila`, `total_usd`, `tope_usd`) más el detalle.
 */
import { herramientaDelCatalogo, type HerramientaDelCatalogo } from './catalogo'

export interface FilaParaElCosto {
  plano: number
  herramienta: string
  duracion_s: number
  cantidad?: number
  reemplazo?: string
}

export type EstadoDelCostoDeLaFila = 'con_precio' | 'gratis' | 'ya_contada' | 'sin_precio' | 'sin_camino' | 'desconocida'

export interface CostoDeLaFila {
  plano: number
  herramienta: string
  /** la herramienta con la que se cotizó (la de la fila, o su reemplazo si no tiene camino) */
  cotizada_con: string | null
  /** null = no se pudo calcular (ver `motivo`) */
  usd: number | null
  estado: EstadoDelCostoDeLaFila
  motivo?: string
}

export interface CostoDelDocumento {
  por_fila: Array<{ plano: number; usd: number }>
  total_usd: number
  tope_usd: number
  /** true si todas las filas tienen cifra y el total no pasa del tope · null si falta alguna cifra */
  cabe_en_el_tope: boolean | null
  margen_usd: number
  completo: boolean
  filas: CostoDeLaFila[]
  sin_precio: number[]
  sin_camino: number[]
  desconocidas: number[]
  /** filas cuya herramienta está detrás de un interruptor apagado (cuesta si se enciende) */
  apagadas: number[]
}

const r4 = (n: number) => Math.round(n * 10000) / 10000

/** el precio de UNA fila con UNA herramienta (exportado para probar cada unidad, incluso las que hoy no tienen camino) */
export function precioDeLaFila(h: HerramientaDelCatalogo, f: FilaParaElCosto, contadas: Set<string>): { usd: number | null; estado: EstadoDelCostoDeLaFila; motivo?: string } {
  const p = h.precio
  switch (p.unidad) {
    case 'gratis': return { usd: 0, estado: 'gratis' }
    case 'sin_precio': return { usd: null, estado: 'sin_precio', motivo: p.motivo }
    case 'por_segundo':
    case 'por_minuto': {
      if (!(Number.isFinite(f.duracion_s) && f.duracion_s > 0)) return { usd: null, estado: 'sin_precio', motivo: 'la fila no trae duración' }
      const segundos = p.unidad === 'por_minuto' ? f.duracion_s / 60 : f.duracion_s
      return { usd: r4(p.usd * segundos), estado: 'con_precio' }
    }
    case 'por_unidad': {
      const n = f.cantidad ?? 1
      if (!(Number.isInteger(n) && n > 0)) return { usd: null, estado: 'sin_precio', motivo: 'la cantidad de la fila no es un entero positivo' }
      return { usd: r4(p.usd * n), estado: 'con_precio' }
    }
    case 'por_pieza':
      if (contadas.has(h.codigo)) return { usd: 0, estado: 'ya_contada', motivo: `${h.codigo} se cobra una vez por pieza` }
      contadas.add(h.codigo)
      return { usd: r4(p.usd), estado: 'con_precio' }
  }
}

export function costoDelDocumento(filas: readonly FilaParaElCosto[], tope_usd: number): CostoDelDocumento {
  const contadas = new Set<string>()
  const detalle: CostoDeLaFila[] = []
  const sin_camino: number[] = []
  const apagadas: number[] = []
  for (const f of filas) {
    const propia = herramientaDelCatalogo(f.herramienta)
    if (!propia) {
      detalle.push({ plano: f.plano, herramienta: f.herramienta, cotizada_con: null, usd: null, estado: 'desconocida', motivo: `«${f.herramienta}» no está en el catálogo` })
      continue
    }
    if (propia.camino === 'apagado') apagadas.push(f.plano)
    if (propia.camino === 'no') {
      sin_camino.push(f.plano)
      // 16-dic · 🟡 de CC6: sin un reemplazo cotizable la fila queda SIN cifra (null) → el documento queda incompleto y nunca «cabe» por omisión
      const codigo = f.reemplazo ?? propia.reemplazo
      const reemplazo = codigo ? herramientaDelCatalogo(codigo) : null
      if (!reemplazo || reemplazo.camino === 'no') {
        const motivo = !codigo ? 'no tiene camino ni reemplazo' : !reemplazo ? `su reemplazo «${codigo}» no es un código del catálogo` : `su reemplazo ${codigo} tampoco tiene camino`
        detalle.push({ plano: f.plano, herramienta: f.herramienta, cotizada_con: null, usd: null, estado: 'sin_camino', motivo: `${motivo}: no se puede cotizar` })
        continue
      }
      if (reemplazo.camino === 'apagado') apagadas.push(f.plano)
      const c = precioDeLaFila(reemplazo, f, contadas)
      detalle.push({ plano: f.plano, herramienta: f.herramienta, cotizada_con: reemplazo.codigo, usd: c.usd, estado: c.usd === null ? c.estado : 'sin_camino', motivo: c.motivo ?? `sin camino: se cotiza con su reemplazo ${reemplazo.codigo}` })
      continue
    }
    const c = precioDeLaFila(propia, f, contadas)
    detalle.push({ plano: f.plano, herramienta: f.herramienta, cotizada_con: propia.codigo, usd: c.usd, estado: c.estado, ...(c.motivo ? { motivo: c.motivo } : {}) })
  }
  const total = r4(detalle.reduce((s, d) => s + (d.usd ?? 0), 0))
  const completo = detalle.every((d) => d.usd !== null)
  return {
    por_fila: detalle.filter((d) => d.usd !== null).map((d) => ({ plano: d.plano, usd: d.usd as number })),
    total_usd: total,
    tope_usd,
    cabe_en_el_tope: completo ? total <= tope_usd : null,
    margen_usd: r4(tope_usd - total),
    completo,
    filas: detalle,
    sin_precio: detalle.filter((d) => d.usd === null && d.estado !== 'desconocida').map((d) => d.plano),
    sin_camino,
    desconocidas: detalle.filter((d) => d.estado === 'desconocida').map((d) => d.plano),
    apagadas,
  }
}

/** al cerrar: lo real de la sección 9 (`costo_usd_real` por plano). `completo` = todas las filas pedidas trajeron su costo real */
export function costoReal(produccion: ReadonlyArray<{ plano: number; costo_usd_real?: number }>): { total_usd: number; completo: boolean; faltan: number[] } {
  const faltan = produccion.filter((f) => !(typeof f.costo_usd_real === 'number' && Number.isFinite(f.costo_usd_real))).map((f) => f.plano)
  const total = r4(produccion.reduce((s, f) => s + (typeof f.costo_usd_real === 'number' && Number.isFinite(f.costo_usd_real) ? f.costo_usd_real : 0), 0))
  return { total_usd: total, completo: faltan.length === 0, faltan }
}
