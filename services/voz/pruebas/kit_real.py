"""Prueba MANUAL con la fábrica real del kit (no corre en el CI: necesita earshot y sus dependencias). Levanta el servicio de verdad, sin motor
de voz, pide dos veces el mismo kit y uno con otra semilla, y comprueba que el mismo pedido da los mismos bytes. Uso:
    PYTHONPATH=<carpeta que contiene earshot/ al commit 7a7f7c5> EARSHOT_OFFLINE=1 python pruebas/kit_real.py <carpeta_de_salida>
"""
import hashlib
import io
import json
import sys
import threading
import time
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from voz.fabrica_kit import cargar_fabrica  # noqa: E402
from voz.servidor import crear_servidor  # noqa: E402

salida = Path(sys.argv[1])
salida.mkdir(parents=True, exist_ok=True)
s = crear_servidor(lambda *_: [], 'prueba-local', host='127.0.0.1', puerto=0, fabrica=cargar_fabrica())
threading.Thread(target=s.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{s.server_address[1]}/kit'
resultados = []
for n, cuerpo in enumerate([{'estilo': 'launch'}, {'estilo': 'launch'}, {'estilo': 'launch', 'semilla': 7, 'logo': 'logo_sting/spark'}]):
    r = urllib.request.Request(url, data=json.dumps(cuerpo).encode(), method='POST', headers={'x-voz-key': 'prueba-local'})
    t0 = time.time()
    with urllib.request.urlopen(r, timeout=600) as res:
        b = res.read()
    z = zipfile.ZipFile(io.BytesIO(b))
    lock = json.loads(z.read('kit.lock.json'))
    (salida / f'kit-{n}.zip').write_bytes(b)
    fila = {'pedido': cuerpo, 'segundos': round(time.time() - t0, 1), 'bytes': len(b), 'archivos': len(z.namelist()),
            'papeles': sorted(lock.get('roles', {})), 'sha256': hashlib.sha256(b).hexdigest()}
    resultados.append(fila)
    print(json.dumps({k: v for k, v in fila.items() if k != 'papeles'}, ensure_ascii=False), flush=True)
s.shutdown()
assert resultados[0]['sha256'] == resultados[1]['sha256'], 'el mismo pedido dio otro kit'
assert resultados[0]['sha256'] != resultados[2]['sha256'], 'otra semilla dio el mismo kit'
assert 'logo' in resultados[0]['papeles']
(salida / 'kit_real.json').write_text(json.dumps(resultados, ensure_ascii=False, indent=2), encoding='utf-8')
print('OK · mismo pedido = mismos bytes; otra semilla = otro kit', flush=True)
