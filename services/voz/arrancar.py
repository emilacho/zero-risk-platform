"""Arranque del servicio de voz en Railway: carga el motor real y la fábrica del kit sonoro (M6b), y escucha en $PORT. Sin VOZ_KEY nadie pasa (salvo /salud)."""
import os

from voz.fabrica_kit import cargar_fabrica
from voz.motor import cargar_motor
from voz.servidor import crear_servidor

if __name__ == '__main__':
    servidor = crear_servidor(cargar_motor(), os.environ.get('VOZ_KEY'), puerto=int(os.environ.get('PORT', '8080')), fabrica=cargar_fabrica())
    print(f"voz escuchando en {servidor.server_address[1]}", flush=True)
    servidor.serve_forever()
