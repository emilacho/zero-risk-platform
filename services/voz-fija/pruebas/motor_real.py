"""Prueba MANUAL con el motor real (Chatterbox) y el servidor de verdad, en local: pedir → sondear → recoger, y medir.
Uso (con un entorno que tenga chatterbox-tts 0.1.4 y los pesos de la revisión fija):
  VOZ_FIJA_PESOS=<carpeta de pesos> VOZ_FIJA_MUESTRAS=<muestras> python pruebas/motor_real.py <salida.wav>
En Windows la marca de agua (perth) no carga: SOLO aquí se reemplaza por la nula para poder medir. En el servicio (Linux) va puesta y el
Dockerfile lo comprueba al construir. US$ 0.
"""
import json
import sys
import threading
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import perth  # noqa: E402

if perth.PerthImplicitWatermarker is None:
    perth.PerthImplicitWatermarker = perth.DummyWatermarker
import torch  # noqa: E402

_carga = torch.load
torch.load = lambda *a, **k: _carga(*a, **{**k, 'map_location': torch.device('cpu')})  # pesos guardados en GPU → CPU

from voz_fija.cola import Cola  # noqa: E402
from voz_fija.logica import duracion_s  # noqa: E402,F401
from voz_fija.motor import cargar_motor  # noqa: E402
from voz_fija.servidor import crear_servidor  # noqa: E402

TEXTO = 'En Guayaquil ya llegó el sabor que estabas esperando. Pídelo a domicilio y recíbelo en menos de treinta minutos.'

if __name__ == '__main__':
    salida = Path(sys.argv[1])
    t0 = time.time()
    cola = Cola(cargar_motor())
    arranque = time.time() - t0
    cola.arrancar_trabajador()
    srv = crear_servidor(cola, 'k-local', host='127.0.0.1', puerto=0)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{srv.server_address[1]}'

    def pedir(metodo, ruta, cuerpo=None):
        r = urllib.request.Request(base + ruta, data=json.dumps(cuerpo).encode() if cuerpo else None, method=metodo, headers={'x-voz-key': 'k-local', 'content-type': 'application/json'})
        try:
            with urllib.request.urlopen(r, timeout=30) as resp:
                return resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            return e.code, e.headers, e.read()

    s, _, b = pedir('POST', '/pedir', {'clave': 'prueba:1', 'texto': TEXTO, 'voz': 'cb_locutor_grave'})
    print('pedir', s, b.decode(), flush=True)
    t1 = time.time()
    while True:
        s, _, b = pedir('GET', '/estado/prueba:1')
        e = json.loads(b)
        if e['estado'] in ('listo', 'fallo'):
            break
        time.sleep(10)
    print('estado', json.dumps(e, ensure_ascii=False), flush=True)
    s, h, wav = pedir('GET', '/audio/prueba:1')
    salida.write_bytes(wav)
    s2, _, b2 = pedir('POST', '/pedir', {'clave': 'prueba:1', 'texto': TEXTO, 'voz': 'cb_locutor_grave'})
    print(json.dumps({'arranque_s': round(arranque, 1), 'espera_hasta_listo_s': round(time.time() - t1, 1), 'audio_status': s, 'x_duracion_s': h.get('x-duracion-s'),
                      'bytes': len(wav), 'riff': wav[:4] == b'RIFF', 'repetir_misma_clave': [s2, json.loads(b2)['estado']]}, ensure_ascii=False), flush=True)
    srv.shutdown()
