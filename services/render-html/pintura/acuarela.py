"""El fondo en acuarela · «súmale todo» parte 4 (CC4 · DALE de Emilio 1-dic 08:07Z · opción A de LENOVO 16:51Z: SOLO EL MOTOR · US$ 0).

Un paso aparte del render: pinta con código (sin modelos de imagen, sin red, sin azar sin semilla) un fondo de acuarela con los
4 colores de la marca, dejando papel abierto en el centro para el texto. El servicio lo corre ANTES del video, con tope de tiempo;
si falla, la pieza sigue con el color de la marca y el trabajo deja aviso (src/pintura.ts).

    python3 acuarela.py <salida.png> '<json {"ancho","alto","colores":{"fondo","a","b","c"},"semilla"}>'

Pinceles: piezas de claude-drawing-skill `6af36dc` (lib/core.py y lib/watercolor.py · MIT License · Copyright (c) 2026 cloveric ·
https://github.com/cloveric/claude-drawing-skill), recortadas a lo que se usa (desenfoque, ruido con semilla, contorno orgánico, capa
transparente con borde mojado y granulado, salpicado). La composición es nuestra y genérica: sin escena, personajes ni marcas.
Solo numpy + Pillow.
"""
import json
import re
import sys

import numpy as np
from PIL import Image, ImageDraw

LADO_MIN, LADO_MAX = 64, 2160
SEMILLA_MAXIMA = 2 ** 31 - 1
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


# ---------------------------------------------------------------- pinceles (claude-drawing-skill · MIT · cloveric)
def blur(a, sigma):
    if sigma <= 0:
        return a.copy()
    out = a.astype(np.float32)
    w = int(np.sqrt(12 * sigma * sigma / 3 + 1))
    w += (w % 2 == 0)
    r = w // 2
    for _ in range(3):
        for ax in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[ax] = (r + 1, r)
            c = np.cumsum(np.pad(out, pad, mode='edge'), axis=ax, dtype=np.float64)
            hi = np.take(c, np.arange(w, c.shape[ax]), axis=ax)
            lo = np.take(c, np.arange(0, c.shape[ax] - w), axis=ax)
            out = ((hi - lo) / w).astype(np.float32)
    return out


def fbm1d(n, scale, octaves=5, seed=0):
    r = np.random.default_rng(seed)
    x = np.arange(n, dtype=np.float32)
    out = np.zeros(n, np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        k = max(2, int(n / scale * 2 ** o) + 2)
        out += amp * np.interp(x, np.linspace(0, n - 1, k), r.random(k).astype(np.float32) * 2 - 1)
        tot += amp
        amp *= 0.5
    return out / tot


def spline(pts, per=14):
    P = np.asarray(pts, np.float32)
    P = np.vstack([P[0] * 2 - P[1], P, P[-1] * 2 - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for t in np.linspace(0, 1, per, endpoint=False):
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-2])
    return np.array(out, np.float32)


def noise2d(h, w, scale, octaves=4, seed=0):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        gh, gw = max(2, int(h / scale * 2 ** o) + 2), max(2, int(w / scale * 2 ** o) + 2)
        g = Image.fromarray(r.random((gh, gw)).astype(np.float32))
        out += amp * np.asarray(g.resize((w, h), Image.BICUBIC), np.float32)
        tot += amp
        amp *= 0.5
    out /= tot
    return (out - out.min()) / (out.max() - out.min() + 1e-6)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0 + 1e-9), 0, 1)
    return t * t * (3 - 2 * t)


def polygon_mask(h, w, pts, ss=1):
    im = Image.new('L', (w * ss, h * ss), 0)
    ImageDraw.Draw(im).polygon([(float(x) * ss, float(y) * ss) for x, y in pts], fill=255)
    if ss > 1:
        im = im.resize((w, h), Image.BILINEAR)
    return np.asarray(im, np.float32) / 255


def blob_pts(cx, cy, rx, ry, rough=0.08, n=90, seed=0, rot=0.0):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    wob = 1 + rough * fbm1d(n, n / 6, 4, seed)
    x, y = np.cos(t) * rx * wob, np.sin(t) * ry * wob
    c, s = np.cos(rot), np.sin(rot)
    return np.stack([cx + x * c - y * s, cy + x * s + y * c], 1)


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255


class Acuarela:
    """papel prensado en frío + capas transparentes (resta: lo que se cruza se oscurece y mezcla como pintura)"""

    def __init__(self, W, H, seed, papel):
        self.W, self.H = W, H
        self.rng = np.random.default_rng(seed)
        self.YY, self.XX = np.mgrid[0:H, 0:W].astype(np.float32)
        self.base = np.ones((H, W, 3), np.float32) * hexc(papel)
        self.img = self.base.copy()
        self.tooth = np.full((H, W), 0.5, np.float32)

    def _seed(self):
        return int(self.rng.integers(1 << 30))

    def noise(self, scale, octaves=4):
        return noise2d(self.H, self.W, scale, octaves, self._seed())

    def paper(self):
        t = 0.55 * self.noise(2.5, 2) + 0.3 * self.noise(10, 3) + 0.15 * self.noise(60, 3)
        self.tooth = t
        shade = np.gradient(blur(t, 1.0), axis=1) + np.gradient(blur(t, 1.0), axis=0)
        self.base = self.base * (1 - 0.3 * shade[..., None]) * (0.99 + 0.02 * self.noise(300, 3))[..., None]
        self.img = self.base.copy()

    def shape(self, pts, soft=2.0, ragged=0.18):
        m = blur(polygon_mask(self.H, self.W, pts, ss=2), soft)
        n = self.noise(max(6, soft * 3), 3)
        return smoothstep(0.25, 0.75, m + (n - 0.5) * ragged)

    def glaze(self, mask, colour, strength=0.8, edge=0.6, gran=0.35, bloom=0, variation=0.25):
        seed = self._seed()
        d = mask * (1 - variation + variation * noise2d(self.H, self.W, 90, 4, seed))
        ring = np.clip(mask - blur(mask, 5), 0, None)
        d = d + edge * 2.2 * ring * (mask > 0.2)
        d = d * (1 + gran * (self.tooth - 0.5) * 2.2)
        for _ in range(bloom):
            ys, xs = np.nonzero(mask > 0.6)
            if len(xs) == 0:
                break
            k = int(self.rng.integers(len(xs)))
            cx, cy = xs[k], ys[k]
            r0 = self.rng.uniform(25, 70)
            dist = np.hypot(self.XX - cx, self.YY - cy) / (r0 * (0.8 + 0.4 * noise2d(self.H, self.W, 20, 3, seed + 7)))
            inner = np.clip(1 - dist, 0, 1)
            rim = np.exp(-((dist - 1) / 0.08) ** 2)
            d = d * (1 - 0.55 * inner * mask) + 0.35 * rim * mask
        d = np.clip(d * strength, 0, 1.3)
        self.img *= (1 - d[..., None] * (1 - colour))

    def splatter(self, colour, n, box, size, strength=0.7):
        x0, y0, x1, y1 = box
        for _ in range(n):
            x, y = self.rng.uniform(x0, x1), self.rng.uniform(y0, y1)
            r = self.rng.uniform(*size)
            m = np.clip((r - np.hypot(self.XX - x, self.YY - y)) / 1.2, 0, 1)
            self.img *= (1 - (m * strength)[..., None] * (1 - colour))

    def imagen(self):
        return Image.fromarray((np.clip(self.img, 0, 1) * 255).astype(np.uint8))


# ---------------------------------------------------------------- la composición (nuestra · genérica)
def datos_validos(x):
    """el pedido que se puede pintar, o None (el servicio ya lo validó: esto es la segunda puerta)"""
    if not isinstance(x, dict):
        return None
    ancho, alto, semilla, c = x.get('ancho'), x.get('alto'), x.get('semilla'), x.get('colores')
    enteros = all(isinstance(v, int) and not isinstance(v, bool) for v in (ancho, alto, semilla))
    if not enteros or not (LADO_MIN <= ancho <= LADO_MAX and LADO_MIN <= alto <= LADO_MAX and 0 <= semilla <= SEMILLA_MAXIMA):
        return None
    if not isinstance(c, dict) or not all(isinstance(c.get(k), str) and HEX.match(c[k]) for k in ('fondo', 'a', 'b', 'c')):
        return None
    return {'ancho': ancho, 'alto': alto, 'semilla': semilla, 'colores': {k: c[k] for k in ('fondo', 'a', 'b', 'c')}}


def pintar(d):
    """dos lavados grandes en esquinas opuestas (a arriba a la derecha, b abajo a la izquierda), un pase de c sobre el borde de a,
    un toque de b dentro de a y salpicado; el centro queda con papel abierto para el texto. Las medidas van en fracción del lado."""
    W, H = d['ancho'], d['alto']
    s = min(W, H) / 1080
    A, B, C = hexc(d['colores']['a']), hexc(d['colores']['b']), hexc(d['colores']['c'])
    p = Acuarela(W, H, d['semilla'], d['colores']['fondo'])
    p.paper()

    def barrido(fr, w0, w1, rough=0.22, soft=3.0, ragged=0.35):
        c = spline([(x * W, y * H) for x, y in fr], 24)
        n = len(c)
        t = np.linspace(0, 1, n)
        w = (w0 + (w1 - w0) * t) * s * np.sin(np.pi * t) ** 0.45
        dd = np.gradient(c, axis=0)
        nrm = np.stack([-dd[:, 1], dd[:, 0]], 1) / (np.linalg.norm(dd, axis=1, keepdims=True) + 1e-6)
        a = 1 + rough * fbm1d(n, n / 5, 4, p._seed())
        b = 1 + rough * fbm1d(n, n / 5, 4, p._seed())
        return p.shape(np.vstack([c + nrm * (w * a)[:, None], (c - nrm * (w * b)[:, None])[::-1]]), soft=soft, ragged=ragged)

    def rampa(x0, y0, x1, y1, lo, hi=1.0):
        x0, y0, x1, y1 = x0 * W, y0 * H, x1 * W, y1 * H
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((p.XX - x0) * dx + (p.YY - y0) * dy) / (dx * dx + dy * dy), 0, 1)
        return hi + (lo - hi) * t

    def mancha(fx, fy, rx, ry, rough=0.3, soft=3.0, ragged=0.3, rot=0.0):
        return p.shape(blob_pts(fx * W, fy * H, rx * s, ry * s, rough=rough, n=140, seed=p._seed(), rot=rot), soft=soft, ragged=ragged)

    # a · el lavado grande desde la esquina de arriba a la derecha
    sup = barrido([(1.1, -0.11), (0.92, 0.16), (0.74, 0.37), (0.57, 0.52)], 470, 190, rough=0.2)
    p.glaze(sup * rampa(1, 0, 0.6, 0.52, 0.5), A, 0.85, edge=0.8, gran=0.8, bloom=3, variation=0.35)
    # c · un pase sobre el borde de abajo del lavado grande (donde se cruzan, el color se mezcla)
    p.glaze(barrido([(1.07, 0.52), (0.89, 0.64), (0.69, 0.71), (0.52, 0.74)], 150, 90) * rampa(1, 0.55, 0.52, 0.74, 0.5), C, 0.7, edge=0.8, gran=0.55, bloom=1)
    # b · el lavado de abajo a la izquierda
    inf = barrido([(-0.08, 0.64), (0.11, 0.72), (0.29, 0.89), (0.43, 1.07)], 300, 230)
    p.glaze(inf * rampa(0, 0.93, 0.36, 0.65, 0.55), B, 0.72, edge=0.8, gran=0.55, bloom=2)
    # b · un toque dentro de a (el complementario que brilla)
    p.glaze(mancha(0.81, 0.57, 90, 55, rough=0.35, soft=10, ragged=0.45, rot=-0.3), B, 0.55, edge=0.4, gran=0.5)
    # salpicado de los tres
    p.splatter(A, 44, (0.51 * W, 0, 0.99 * W, 0.7 * H), (1.5 * s, 6 * s), 0.75)
    p.splatter(B, 30, (0.01 * W, 0.63 * H, 0.47 * W, 0.98 * H), (1.5 * s, 5.5 * s), 0.75)
    p.splatter(C, 16, (0.57 * W, 0.59 * H, 0.94 * W, 0.93 * H), (1.5 * s, 5 * s), 0.6)
    return p.imagen()


def main(argv):
    if len(argv) != 3:
        print('uso: acuarela.py <salida.png> <json>', file=sys.stderr)
        return 2
    try:
        d = datos_validos(json.loads(argv[2]))
    except ValueError:
        d = None
    if d is None:
        print('pedido de pintura no válido', file=sys.stderr)
        return 2
    pintar(d).save(argv[1], format='PNG')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
