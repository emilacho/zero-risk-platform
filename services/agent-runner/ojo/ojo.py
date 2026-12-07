"""El ojo (M12 · Sprint 4 · CC4): separa a la persona del fondo cuadro por cuadro y ubica su cara.

Corre APARTE (python -I, sin red, sin proveedores, US$ 0). Recibe un clip ya cortado y escalado (lo prepara
`video-ojo.ts` con ffmpeg) y deja en la carpeta de salida:
  · mascara.mp4    la persona en blanco sobre negro, un cuadro por cuadro del clip (gris, h264);
  · persona.webm   la persona con transparencia (VP9 con canal alfa), lista para componer sobre otro fondo;
  · caras.json     por cuadro: {"t": segundos, "caja": [x, y, ancho, alto] en fracciones del cuadro | null};
  · medidas.json   cuadros, tiempo por cuadro, cuadros con cara y temblor medio de la máscara;
  · sobre-fondo.mp4 (solo si el pedido trae `fondo`): la persona compuesta sobre ese fondo.

Modelos (archivos locales, el pedido trae sus rutas; nada se baja aquí):
  · fino:      BiRefNet general lite (ZhengPeng7/BiRefNet · MIT) en ONNX · el borde fino (pelo) y sin pegotes del fondo;
  · rapido:    MediaPipe selfie_multiclass_256x256 (Google · Apache-2.0) · también da la clase «piel de la cara».
La cara SIEMPRE sale del multiclase (sirve de perfil, donde el detector de caras de frente fallaba en la prueba en seco).

Estable en el tiempo: media móvil que sigue rápido donde la máscara cambia mucho (movimiento real) y suaviza donde tiembla.
Borde: filtro guiado (He et al.) con la imagen como guía, para que el borde siga el pelo y no el bloque del modelo.

Uso: python -I ojo.py <clip.mp4> <carpeta_salida> '<json del pedido>'   · código 2 = pedido que no vale.
"""
import json
import os
import re
import subprocess
import sys
import time

MODOS = ('fino', 'rapido')
HEX = re.compile(r'^#[0-9a-fA-F]{6}$')


def pedido_valido(d):
    """el pedido: modo, rutas de los modelos que existen, ffmpeg y un fondo opcional (#rrggbb)"""
    if not isinstance(d, dict) or d.get('modo') not in MODOS:
        return None
    m = d.get('modelos')
    if not isinstance(m, dict) or not isinstance(m.get('multiclase'), str) or not os.path.isfile(m['multiclase']):
        return None
    if d['modo'] == 'fino' and (not isinstance(m.get('fino'), str) or not os.path.isfile(m['fino'])):
        return None
    if not isinstance(d.get('ffmpeg'), str) or not d['ffmpeg']:
        return None
    fondo = d.get('fondo')
    if fondo is not None and not (isinstance(fondo, str) and HEX.match(fondo)):
        return None
    return d


def guiado(np, cv2, guia, p, r=12, eps=1e-3):
    caja = lambda x: cv2.boxFilter(x, -1, (r, r))
    mi, mp_ = caja(guia), caja(p)
    a = (caja(guia * p) - mi * mp_) / (caja(guia * guia) - mi * mi + eps)
    b = mp_ - a * mi
    return caja(a) * guia + caja(b)


def estabilizar(np, prev, p):
    """sigue el cambio grande (la persona se mueve) y suaviza el temblor chico"""
    if prev is None:
        return p
    k = np.clip(0.35 + np.abs(p - prev) * 2.0, 0.35, 1.0)
    return prev + k * (p - prev)


def caja_de_la_cara(np, cv2, cara, otros, W, H):
    """la cara: la mancha más grande de «piel de la cara», sumándole lo «otro» que la toca (anteojos, gorra)"""
    piel = cara > 0.5
    num, _, st, _ = cv2.connectedComponentsWithStats(piel.astype(np.uint8))
    if num < 2:
        return None
    i = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    if st[i, cv2.CC_STAT_AREA] < 0.002 * W * H:
        return None
    x, y, w, h = [int(v) for v in st[i, :4]]
    # lo «otro» pegado a la cara (anteojos): solo dentro de la caja ensanchada un cuarto
    mx, my = w // 4, h // 4
    x0, y0, x1, y1 = max(0, x - mx), max(0, y - my), min(W, x + w + mx), min(H, y + h + my)
    pegado = np.zeros_like(piel)
    pegado[y0:y1, x0:x1] = otros[y0:y1, x0:x1] > 0.5
    junto = piel | pegado
    ys, xs = np.nonzero(junto[y0:y1, x0:x1])
    return [x0 + int(xs.min()), y0 + int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]


def aviso(texto):
    """el motivo, siempre en utf-8 (en Windows la consola no lo es y -I ignora PYTHONIOENCODING)"""
    sys.stderr.buffer.write((texto + chr(10)).encode('utf-8'))
    sys.stderr.flush()


def escritor(ffmpeg, args):
    return subprocess.Popen([ffmpeg, '-hide_banner', '-loglevel', 'error', '-y'] + args, stdin=subprocess.PIPE)


def main(argv):
    if len(argv) != 4:
        return 2
    clip, salida = argv[1], argv[2]
    try:
        d = pedido_valido(json.loads(argv[3]))
    except ValueError:
        d = None
    if d is None or not os.path.isfile(clip):
        aviso('pedido del ojo no válido')
        return 2
    import cv2
    import numpy as np
    import mediapipe as mp

    os.makedirs(salida, exist_ok=True)
    cap = cv2.VideoCapture(clip)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    if W < 16 or H < 16:
        aviso('el clip no se pudo leer')
        return 1

    multiclase = mp.tasks.vision.ImageSegmenter.create_from_options(mp.tasks.vision.ImageSegmenterOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=d['modelos']['multiclase']),
        running_mode=mp.tasks.vision.RunningMode.VIDEO, output_confidence_masks=True))
    fino = None
    if d['modo'] == 'fino':
        import onnxruntime as ort
        fino = ort.InferenceSession(d['modelos']['fino'], providers=['CPUExecutionProvider'])
        entrada_fino = fino.get_inputs()[0].name
        lado = int(fino.get_inputs()[0].shape[2])
        media = np.array([0.485, 0.456, 0.406], np.float32)
        desvio = np.array([0.229, 0.224, 0.225], np.float32)

    ff = d['ffmpeg']
    tam = f'{W}x{H}'
    crudo = ['-f', 'rawvideo', '-s', tam, '-r', f'{fps:.6f}']
    w_mascara = escritor(ff, crudo + ['-pix_fmt', 'gray', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '12', os.path.join(salida, 'mascara.mp4')])
    w_persona = escritor(ff, crudo + ['-pix_fmt', 'rgba', '-i', '-', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '24', '-row-mt', '1', os.path.join(salida, 'persona.webm')])
    w_fondo = None
    if d.get('fondo'):
        w_fondo = escritor(ff, crudo + ['-pix_fmt', 'rgb24', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', os.path.join(salida, 'sobre-fondo.mp4')])
        h = d['fondo'].lstrip('#')
        color = np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], np.float32) / 255

    prev, ultimo = None, None
    caras, tiempos, saltos, n = [], [], [], 0
    caja_prev = None
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        t0 = time.perf_counter()
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        conf = multiclase.segment_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), int(round(n * 1000 / fps))).confidence_masks
        clase = lambda i: cv2.resize(conf[i].numpy_view().astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR)
        if fino is not None:
            x = cv2.resize(rgb, (lado, lado), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
            x = ((x - media) / desvio).transpose(2, 0, 1)[None]
            y = fino.run(None, {entrada_fino: x})[0][0, 0]
            p = cv2.resize(1 / (1 + np.exp(-y)), (W, H), interpolation=cv2.INTER_LINEAR).astype(np.float32)
        else:
            p = 1.0 - clase(0)
        p = estabilizar(np, prev, p)
        prev = p
        gris = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        alfa = np.clip((np.clip(guiado(np, cv2, gris, p), 0, 1) - 0.15) / 0.7, 0, 1)

        caja = caja_de_la_cara(np, cv2, clase(3), clase(5), W, H) if len(conf) > 5 else None
        if caja is not None:
            if caja_prev is not None:
                caja = [a + 0.5 * (b - a) for a, b in zip(caja_prev, caja)]
            caja_prev = caja
        caras.append({'t': round(n / fps, 4), 'caja': None if caja is None else [round(v / s, 4) for v, s in zip(caja, (W, H, W, H))]})

        tiempos.append(time.perf_counter() - t0)
        if ultimo is not None:
            saltos.append(float(np.mean(np.abs(alfa - ultimo))))
        ultimo = alfa
        a8 = (alfa * 255).astype(np.uint8)
        w_mascara.stdin.write(a8.tobytes())
        w_persona.stdin.write(np.dstack([rgb, a8]).tobytes())
        if w_fondo is not None:
            comp = (rgb.astype(np.float32) / 255) * alfa[..., None] + color * (1 - alfa[..., None])
            w_fondo.stdin.write((comp * 255).astype(np.uint8).tobytes())
        n += 1

    for w in (w_mascara, w_persona, w_fondo):
        if w is not None:
            w.stdin.close()
            if w.wait() != 0:
                aviso('ffmpeg no pudo escribir una salida del ojo')
                return 1
    if n == 0:
        aviso('el clip no tiene cuadros')
        return 1
    with open(os.path.join(salida, 'caras.json'), 'w', encoding='utf-8') as f:
        json.dump(caras, f)
    with open(os.path.join(salida, 'medidas.json'), 'w', encoding='utf-8') as f:
        json.dump({'modo': d['modo'], 'cuadros': n, 'fps': round(fps, 3), 'ancho': W, 'alto': H,
                   'ms_por_cuadro': round(1000 * sum(tiempos) / n, 1),
                   'cuadros_con_cara': sum(1 for c in caras if c['caja']),
                   'temblor_medio': round(sum(saltos) / len(saltos), 5) if saltos else 0.0}, f)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
