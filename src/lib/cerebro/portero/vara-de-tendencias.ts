/**
 * LA VARA DEL VIGÍA DE TENDENCIAS (encargo 18 · 30-nov · firma de Emilio) · forma de trabajar, no reja · US$ 0 (sin modelo).
 * Los 4 criterios (consulta de Lenovo 30-nov; código de referencia `yt-viral/swipe.py`, MIT):
 *  1 · la medida principal de un video es su MÚLTIPLO sobre la MEDIANA de su PROPIA cuenta, nunca las vistas totales: no premia el tamaño de la cuenta sino la idea;
 *  2 · una cuenta con pocos videos leídos (menos de 4; en Instagram, menos de 8) NO se analiza, y se dice;
 *  3 · el QUÉ (medido) va aparte del POR QUÉ (hipótesis marcada): eso lo exigen las reglas del analista (`mesa-de-analisis.ts`), no este módulo;
 *  4 · cada destacado se etiqueta con una fórmula de gancho y un tipo de pieza de la biblioteca del estudio (M17): la paleta viaja en el material;
 *      si la biblioteca no está (la deja el equipo de Lenovo), se DECLARA y se sigue.
 * La ALERTA (≥5× lo normal de su cuenta) queda MARCADA EN EL CEREBRO para la mesa: NO le llega a Emilio. La marca la ESCRIBE el portero
 * (`portero-alimenta/alertas-de-tendencias.ts`): esta carpeta es de solo lectura (`garantias.test.ts`) y este módulo solo CALCULA.
 * Es puro salvo `leerPiezasParaLaVara` (lee la base); nunca lanza hacia el material.
 */
import { bibliotecaDelEstudio, indiceDeLaBiblioteca, type FichaDelEstudio } from '../../oficina/biblioteca-del-estudio'

type Fila = Record<string, unknown>
const txt = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown): number | null => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? n : null }

export const MINIMO_DE_VIDEOS_POR_CUENTA = 4
export const MINIMO_DE_VIDEOS_INSTAGRAM = 8
export const UMBRAL_DE_ALERTA_X = 5
export const DESTACADOS_DEL_INFORME = 5
/** hasta cuántas piezas distintas se leen para la mediana (las más recientes); si hay más, se declara lectura parcial */
export const TOPE_DE_PIEZAS_LEIDAS = 2000

export const minimoDeVideos = (red: string): number => (red === 'instagram' ? MINIMO_DE_VIDEOS_INSTAGRAM : MINIMO_DE_VIDEOS_POR_CUENTA)

/** la mediana de verdad (mitad de la lista ordenada; con lista par, el promedio de las dos del medio); [] → 0 */
export function medianaDe(ns: ReadonlyArray<number>): number {
  if (!ns.length) return 0
  const s = [...ns].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export interface PiezaMedible {
  red: string
  autor: string | null
  post_ref: string
  url: string | null
  texto: string | null
  tipo: string | null
  vistas: number | null
  me_gusta: number | null
  publicado_en: string | null
  nivel: string | null
  origen: string | null
}

/** con qué se mide una pieza: vistas si las trae; si no, me gusta (se declara cuál) */
export const medidaDe = (p: PiezaMedible): { valor: number; medida: 'vistas' | 'me_gusta' } | null =>
  p.vistas !== null ? { valor: p.vistas, medida: 'vistas' } : p.me_gusta !== null ? { valor: p.me_gusta, medida: 'me_gusta' } : null

export interface CuentaAnalizada { red: string; autor: string; piezas: number; minimo: number; analizable: boolean; mediana: number; medida: 'vistas' | 'me_gusta' | null }
export interface Destacado { red: string; autor: string; post_ref: string; url: string | null; multiplo: number; valor: number; medida: 'vistas' | 'me_gusta'; mediana: number; tipo: string | null; texto: string | null; publicado_en: string | null }
export interface Analisis { cuentas: CuentaAnalizada[]; excluidas: CuentaAnalizada[]; destacados: Destacado[]; alertas: Destacado[]; sin_cuenta: number }

const redondo1 = (n: number) => Math.round(n * 10) / 10

/** agrupa por (red · cuenta) y aplica la vara: mediana propia, múltiplos, mínimos por red y alertas ≥5× */
export function analizarCuentas(filas: ReadonlyArray<PiezaMedible>): Analisis {
  const porCuenta = new Map<string, PiezaMedible[]>()
  let sinCuenta = 0
  for (const f of filas) {
    const autor = txt(f.autor)
    if (!autor) { sinCuenta++; continue }
    const k = `${f.red}|${autor.toLowerCase()}`
    porCuenta.set(k, [...(porCuenta.get(k) ?? []), f])
  }
  const cuentas: CuentaAnalizada[] = []
  const excluidas: CuentaAnalizada[] = []
  const destacados: Destacado[] = []
  for (const piezas of porCuenta.values()) {
    const red = piezas[0].red
    const autor = txt(piezas[0].autor) as string
    const minimo = minimoDeVideos(red)
    const medibles = piezas.map((p) => ({ p, m: medidaDe(p) })).filter((x): x is { p: PiezaMedible; m: { valor: number; medida: 'vistas' | 'me_gusta' } } => !!x.m)
    // la medida de la cuenta es la que más piezas tiene (mezclar vistas con me gusta daría una mediana sin sentido)
    const deVistas = medibles.filter((x) => x.m.medida === 'vistas')
    const base = deVistas.length >= medibles.length / 2 ? deVistas : medibles.filter((x) => x.m.medida === 'me_gusta')
    const medida = base[0]?.m.medida ?? null
    const mediana = medianaDe(base.map((x) => x.m.valor))
    const cuenta: CuentaAnalizada = { red, autor, piezas: base.length, minimo, analizable: base.length >= minimo && mediana > 0, mediana, medida }
    if (!cuenta.analizable) { excluidas.push(cuenta); continue }
    cuentas.push(cuenta)
    // corte (lectura): la cita del destacado es una muestra para reconocer la pieza (el informe pide múltiplo·formato·gancho·enlace; la pieza entera vive en cerebro_tendencias por su enlace) · firma CC-CEREBRO 2026-12-01 · papel raw/tasks/2026-11-30-ENCARGO-CEREBRO-CC-CEREBRO-18-vigia-de-tendencias.md · autoriza Emilio
    for (const { p, m } of base) destacados.push({ red, autor, post_ref: p.post_ref, url: p.url, multiplo: redondo1(m.valor / mediana), valor: m.valor, medida: m.medida, mediana, tipo: p.tipo, texto: p.texto ? p.texto.slice(0, 160) : null, publicado_en: p.publicado_en })
  }
  destacados.sort((a, b) => b.multiplo - a.multiplo)
  // la regla «≥5× lo normal» mira el múltiplo SIN redondear (un ×4,95 no es ≥5 aunque se muestre ×5,0); el redondeo es solo para mostrar
  return { cuentas, excluidas, destacados, alertas: destacados.filter((d) => d.valor / d.mediana >= UMBRAL_DE_ALERTA_X), sin_cuenta: sinCuenta }
}

const miles = (n: number) => Math.round(n).toLocaleString('es-EC')

/** la sección «MÉTRICAS POR CUENTA» del material del analista de competencia: el QUÉ medido, con la vara aplicada y lo excluido DICHO */
export function seccionDeLaVara(a: Analisis, extras: { parcial?: boolean } = {}): string {
  const L: string[] = ['MÉTRICAS POR CUENTA (vara del vigía: múltiplo sobre la mediana de la PROPIA cuenta, nunca vistas totales):']
  if (!a.cuentas.length && !a.excluidas.length) {
    L.push('- Sin lecturas por cuenta guardadas en el cerebro: el múltiplo no se puede calcular. Dilo en el informe; no lo estimes.')
    return L.join('\n')
  }
  for (const c of a.cuentas) L.push(`- @${c.autor} (${c.red} · ${c.piezas} piezas leídas · mediana ${miles(c.mediana)} ${c.medida === 'vistas' ? 'vistas' : 'me gusta'})`)
  if (a.destacados.length) {
    L.push('', `DESTACADOS (de mayor a menor múltiplo; los ${DESTACADOS_DEL_INFORME} primeros son los del informe):`)
    // corte (lectura): el encargo pide 5 destacados en el informe; se listan hasta 15 para que el analista elija; cuentas, medianas y excluidas van COMPLETAS arriba · firma CC-CEREBRO 2026-12-01 · papel raw/tasks/2026-11-30-ENCARGO-CEREBRO-CC-CEREBRO-18-vigia-de-tendencias.md · autoriza Emilio
    for (const d of a.destacados.slice(0, DESTACADOS_DEL_INFORME * 3)) {
      L.push(`- ×${d.multiplo}${d.valor / d.mediana >= UMBRAL_DE_ALERTA_X ? ' ⚠️ ALERTA (≥5× lo normal de su cuenta; marcada en el cerebro, NO para Emilio)' : ''} · @${d.autor} (${d.red} · ${d.tipo ?? 'sin tipo'}) · ${miles(d.valor)} ${d.medida === 'vistas' ? 'vistas' : 'me gusta'} vs mediana ${miles(d.mediana)}${d.publicado_en ? ` · ${d.publicado_en.split('T')[0]}` : ''}${d.url ? ` · ${d.url}` : ''}${d.texto ? ` · «${d.texto}»` : ''}`)
    }
  }
  if (a.excluidas.length) {
    L.push('', 'CUENTAS SIN DATO SUFICIENTE (no se analizan, y el informe lo dice):')
    for (const c of a.excluidas) L.push(`- @${c.autor} (${c.red}): ${c.piezas} piezas medibles de las ${c.minimo} mínimas${c.mediana === 0 && c.piezas >= c.minimo ? ' (mediana 0)' : ''}`)
  }
  if (a.sin_cuenta) L.push('', `(${a.sin_cuenta} piezas sin cuenta conocida quedaron fuera de la vara)`)
  if (extras.parcial) L.push('', `(lectura PARCIAL: el cerebro tiene más de ${TOPE_DE_PIEZAS_LEIDAS} piezas; se midieron las más recientes)`)
  return L.join('\n')
}

/** la paleta de etiquetas del estudio (M17: fórmulas de gancho y tipos de pieza) para que el informe hable el idioma de la mesa; sin biblioteca, se declara y se sigue */
export function paletaDeEtiquetas(fichas: readonly FichaDelEstudio[] = bibliotecaDelEstudio()): { texto: string; ganchos: number; tipos_de_pieza: number } {
  const utiles = fichas.filter((f) => f.clase === 'gancho' || f.clase === 'tipo_de_pieza')
  const ganchos = utiles.filter((f) => f.clase === 'gancho').length
  const tipos = utiles.filter((f) => f.clase === 'tipo_de_pieza').length
  if (!utiles.length) return { texto: 'BIBLIOTECA DEL ESTUDIO: aún no disponible (la deja el equipo de Lenovo). DECLÁRALO en el informe y describe el gancho y el tipo de pieza con tus palabras.', ganchos: 0, tipos_de_pieza: 0 }
  return { texto: `ETIQUETAS DE LA BIBLIOTECA DEL ESTUDIO (M17 · etiqueta cada destacado con UNA fórmula de gancho y UN tipo de pieza, por su id):\n${indiceDeLaBiblioteca(utiles)}`, ganchos, tipos_de_pieza: tipos }
}

// ─────────────────────────────────────────────── la lectura de la base (solo lectura)
type Db = { from(tabla: string): any }
const lista = (x: unknown): Fila[] => (Array.isArray(x) ? (x as Fila[]) : [])

/** las piezas del cliente, UNA por (red · post_ref) con su observación más reciente; de a páginas, hasta el tope (si hay más, `parcial`) */
export async function leerPiezasParaLaVara(db: Db, clientId: string): Promise<{ filas: PiezaMedible[]; parcial: boolean; detalle?: string }> {
  const porPieza = new Map<string, PiezaMedible>()
  let leidas = 0
  let parcial = false
  for (let desde = 0; desde < TOPE_DE_PIEZAS_LEIDAS; desde += 1000) {
    const q = await db.from('cerebro_tendencias').select('red, autor, post_ref, url, texto, tipo, vistas, me_gusta, publicado_en, nivel, origen, observado_en')
      .eq('client_id', clientId).order('observado_en', { ascending: false }).range(desde, Math.min(desde + 999, TOPE_DE_PIEZAS_LEIDAS - 1))
    if (q.error) return { filas: [], parcial: false, detalle: `cerebro_tendencias: ${String(q.error.message ?? q.error)}` }
    const filas = lista(q.data)
    leidas += filas.length
    for (const f of filas) {
      const k = `${String(f.red)}|${String(f.post_ref)}`
      if (porPieza.has(k)) continue // la primera que llega es la observación más reciente (orden descendente)
      porPieza.set(k, { red: String(f.red), autor: txt(f.autor), post_ref: String(f.post_ref), url: txt(f.url), texto: txt(f.texto), tipo: txt(f.tipo), vistas: num(f.vistas), me_gusta: num(f.me_gusta), publicado_en: txt(f.publicado_en), nivel: txt(f.nivel), origen: txt(f.origen) })
    }
    if (filas.length < 1000) break
    if (leidas >= TOPE_DE_PIEZAS_LEIDAS) { parcial = true; break }
  }
  return { filas: [...porPieza.values()], parcial }
}

/** lo que viaja en el material del analista de competencia: métricas por cuenta + paleta de etiquetas. NUNCA lanza: una lectura caída se declara */
export async function varaParaElMaterial(db: Db, clientId: string): Promise<{ texto: string; analisis: Analisis | null; parcial: boolean }> {
  try {
    const r = await leerPiezasParaLaVara(db, clientId)
    if (r.detalle) return { texto: `MÉTRICAS POR CUENTA: no se pudieron leer (${r.detalle}). NO afirmes múltiplos; dilo en el informe.\n\n${paletaDeEtiquetas().texto}`, analisis: null, parcial: false }
    const analisis = analizarCuentas(r.filas)
    return { texto: `${seccionDeLaVara(analisis, { parcial: r.parcial })}\n\n${paletaDeEtiquetas().texto}`, analisis, parcial: r.parcial }
  } catch (e) {
    return { texto: `MÉTRICAS POR CUENTA: no se pudieron leer (${e instanceof Error ? e.message : String(e)}). NO afirmes múltiplos; dilo en el informe.\n\n${paletaDeEtiquetas().texto}`, analisis: null, parcial: false }
  }
}
