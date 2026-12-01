"""Arranque de `voz-fija` en Railway: carga el motor real, arranca el trabajador de la cola y escucha en $PORT. Sin VOZ_KEY nadie pasa (salvo /salud)."""
import os

from voz_fija.cola import Cola
from voz_fija.motor import cargar_motor
from voz_fija.servidor import crear_servidor

if __name__ == '__main__':
    cola = Cola(cargar_motor())
    cola.arrancar_trabajador()
    servidor = crear_servidor(cola, os.environ.get('VOZ_KEY'), puerto=int(os.environ.get('PORT', '8080')))
    print(f"voz-fija escuchando en {servidor.server_address[1]}", flush=True)
    servidor.serve_forever()
