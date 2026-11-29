"""Prueba MANUAL con el motor real (no corre en el CI: necesita torch y los pesos). Levanta el servicio de verdad en un puerto libre,
pide una frase por voz y guarda los wav. Uso (con los pesos en VOZ_PESOS):
    VOZ_PESOS=<carpeta con config.json, kokoro-v1_0.pth y voices/> python pruebas/motor_real.py <carpeta_de_salida>
"""
import json
import sys
import threading
import time
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from voz.logica import VOCES  # noqa: E402
from voz.motor import cargar_motor  # noqa: E402
from voz.servidor import crear_servidor  # noqa: E402

salida = Path(sys.argv[1])
salida.mkdir(parents=True, exist_ok=True)
t0 = time.time()
s = crear_servidor(cargar_motor(), 'prueba-local', host='127.0.0.1', puerto=0)
print(f'motor cargado en {time.time() - t0:.1f} s', flush=True)
threading.Thread(target=s.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{s.server_address[1]}/hablar'
texto = 'En Guayaquil ya llegó el sabor que estabas esperando. Pídelo a domicilio y recíbelo en menos de treinta minutos.'
for voz in VOCES:
    r = urllib.request.Request(url, data=json.dumps({'texto': texto, 'voz': voz}).encode(), method='POST')
    r.add_header('x-voz-key', 'prueba-local')
    with urllib.request.urlopen(r, timeout=120) as res:
        wav = res.read()
        (salida / f'servicio-{voz}.wav').write_bytes(wav)
        print(voz, res.status, 'dura', res.headers['x-duracion-s'], 's · tardó', res.headers['x-ms'], 'ms', flush=True)
s.shutdown()
