/**
 * 22-dic · SPRINT 4 · S4-10 (a) · «comprobar que cada archivo generado existe antes de dar el paso por hecho, y reintentar una vez
 * (copiar la comprobación HEAD de `buscarPagados`, `adaptadores.ts:480`)» · ficha del reel 10 (Herdr): el que encarga «comprueba que el archivo
 * exista y, si no, reenvía».
 *  · Un solo lugar: el guardado de la oficina (`guardarArchivos`), por donde pasan TODOS los archivos que la oficina genera (unidos, animatics,
 *    cuadros, guion gráfico, locución, encuadres, láminas, piezas). Después de subir cada uno, se pregunta con HEAD si su dirección responde.
 *  · Si no responde: se sube UNA vez más (reemplazando) y se vuelve a preguntar. Si sigue sin responder, el guardado falla con su motivo:
 *    el paso no se da por hecho con un archivo que no existe.
 *  · US$ 0: es nuestro almacén; nunca se vuelve a pagar a un proveedor.
 *  · APAGADO: sin el interruptor (`OFICINA_COMPROBAR_ARCHIVOS=1`) se guarda exactamente como antes, sin ninguna pregunta.
 */

export interface AlmacenComprobable {
  /** sube el archivo; devuelve el motivo si falla, null si subió. `reemplazar` = pisar lo que haya en esa ruta (el segundo intento) */
  subir(ruta: string, bytes: Buffer, tipo: string, reemplazar: boolean): Promise<string | null>
  urlPublica(ruta: string): string
  /** la dirección responde (HEAD 2xx) */
  existe(url: string): Promise<boolean>
}

export type ResultadoDelGuardado = { ok: true; urls: Record<string, string> } | { ok: false; error: string }

/** la misma pregunta que `buscarPagados`: HEAD con 15 s de tope; cualquier fallo de red = no existe */
export function existePorHead(f: typeof fetch): (url: string) => Promise<boolean> {
  return async (url) => {
    const h = await f(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) }).catch(() => null)
    return !!h?.ok
  }
}

export async function guardarComprobando(
  a: AlmacenComprobable,
  ruta: string,
  archivos: Array<{ nombre: string; bytes: Buffer; tipo: string }>,
  comprobar: boolean,
): Promise<ResultadoDelGuardado> {
  const urls: Record<string, string> = {}
  for (const x of archivos) {
    const path = `${ruta}/${x.nombre}`
    const e = await a.subir(path, x.bytes, x.tipo, false)
    if (e) return { ok: false, error: `${x.nombre}: ${e}` }
    const url = a.urlPublica(path)
    if (comprobar && !(await a.existe(url))) {
      // se reintenta UNA vez: se vuelve a subir (pisando lo que haya) y se vuelve a preguntar
      const e2 = await a.subir(path, x.bytes, x.tipo, true)
      if (e2) return { ok: false, error: `${x.nombre}: se guardó pero no responde, y el segundo intento falló: ${e2}` }
      if (!(await a.existe(url))) return { ok: false, error: `${x.nombre}: se guardó dos veces y su dirección no responde` }
    }
    urls[x.nombre] = url
  }
  return { ok: true, urls }
}
