# Servicio `voz` · locución con voz fija por cliente (Sprint 3 · M5)

Texto → voz en español, en nuestra máquina: **US$ 0 por audio**. Motor **Kokoro-82M** en CPU.

- **`GET /salud`** → `{ok, voces}`
- **`POST /hablar`** con la cabecera `x-voz-key` = `VOZ_KEY` y el cuerpo `{"texto": "...", "voz": "em_alex", "velocidad": 1.0}`:
  - responde `audio/wav` (24 kHz mono, 16 bits);
  - cabeceras `x-duracion-s` (cuánto dura el audio) y `x-ms` (cuánto tardó).
  - Errores: 401 sin llave · 400 pedido malo · 413 cuerpo grande · 500 si el motor falla (el servicio sigue vivo).
- **Voces horneadas:** `em_alex` (hombre), `ef_dora` (mujer), `em_santa` (hombre). Español latino neutro, sin acento ecuatoriano.
- **Límites:** hasta 1 200 caracteres por pedido; velocidad de 0,7 a 1,3; un pedido a la vez (los demás esperan su turno).

## Por qué este motor
Lo eligió la prueba de voz del 29-nov (zr-vault `raw/evidencia/2026-11-29-sprint3-voz/LEEME.md`):
- 0 % de palabras mal oídas en `em_alex` y `ef_dora`, al volver a transcribir con WhisperX `medium`;
- dice bien «Guayaquil», «WhatsApp» y «delivery»;
- usa ~1,2 GB de RAM y genera 2–3 veces más rápido que el tiempo real en CPU.

Piper salió con 4–15 % de error.

## Licencias
- Kokoro-82M (pesos y paquete `kokoro`): Apache-2.0.
- `misaki`: Apache-2.0.
- espeak-ng, dentro de `espeakng-loader`: **GPL-3.0**. Corre en nuestro servicio; no se distribuye.

## Nada se baja al correr
- **Dependencias:** con versión y hash fijos (`requirements.txt`, instaladas con `pip --require-hashes`). Se regenera con:
  `uv pip compile requirements.in --python-platform x86_64-unknown-linux-gnu --python-version 3.12 --generate-hashes --index-url https://pypi.org/simple --extra-index-url https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match --emit-index-url -o requirements.txt`
- **Pesos:** se bajan al construir la imagen, con revisión `f3ff357…` de `hexgrad/Kokoro-82M` y el sha256 de cada archivo (`Dockerfile`). Al correr, `HF_HUB_OFFLINE=1`.
- **Duerme sin pedidos** (`sleepApplication`): solo cuesta mientras genera.

## Pruebas (sin el motor; solo biblioteca estándar)
```
cd services/voz && python -m unittest discover -s pruebas -p "test_*.py"
```
Hoy se corren a mano: el job de CI para ellas está escrito pero no se pudo subir, porque la llave de GitHub de esta máquina no tiene permiso para tocar los workflows. La prueba con el motor real es manual (`pruebas/motor_real.py`).
