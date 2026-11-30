# Servicio `voz` · locución con voz fija por cliente (Sprint 3 · M5)

Texto → voz en español, en nuestra máquina: **US$ 0 por audio**. Motor **Kokoro-82M** en CPU.

- **`GET /salud`** → `{ok, voces, kit}` (`kit`: si este servicio fabrica kits sonoros)
- **`POST /hablar`** con la cabecera `x-voz-key` = `VOZ_KEY` y el cuerpo `{"texto": "...", "voz": "em_alex", "velocidad": 1.0}`:
  - responde `audio/wav` (24 kHz mono, 16 bits);
  - cabeceras `x-duracion-s` (cuánto dura el audio) y `x-ms` (cuánto tardó).
  - Errores: 401 sin llave · 400 pedido malo · 413 cuerpo grande · 500 si el motor falla (el servicio sigue vivo).
- **Voces horneadas:** `em_alex` (hombre), `ef_dora` (mujer), `em_santa` (hombre). Español latino neutro, sin acento ecuatoriano.
- **Límites:** hasta 1 200 caracteres por pedido; velocidad de 0,7 a 1,3; un pedido a la vez (los demás esperan su turno).

## Kit sonoro de un cliente (M6b · 30-nov)
- **`POST /kit`** con `x-voz-key` y el cuerpo `{"estilo": "launch", "semilla": 0, "logo": "logo_sting/soft_bloom"}`:
  - responde `application/zip` con las tomas (`<papel>_<n>.wav`, 48 kHz, 24 bits) y `kit.lock.json`. El lock trae, por papel, el inicio y el pico de cada toma, y las medidas de mezcla (`bed_db`, `offset_ms`, `min_gap_ms`);
  - `estilo`: `launch`, `calm`, `crisp` o `minimal`. `semilla`: de 0 a 1 000 000 (0 = las tomas de fábrica). `logo`: uno de los 5 `logo_sting/*` del banco;
  - **el mismo pedido da los mismos bytes**: el cliente suena siempre igual. El kit `launch` trae 73 tomas, pesa ~6,6 MB y tarda 10–22 s;
  - errores: 401 sin llave · 400 pedido malo · 413 cuerpo grande (se rechaza sin leerlo) · 503 si el servicio no fabrica kits · 500 si la fábrica falla (el servicio sigue vivo).
- Los papeles coinciden con los de la hoja (`src/lib/oficina/video/sonido.ts`, `PAPELES_DEL_KIT`), más `logo`.
- **earshot v1.0.0**, commit `7a7f7c5c70d4a763a1eca4b3666af7c77e313f97` (MIT, Leon Lin). Instalación base: **sin modelos y sin red** (`EARSHOT_OFFLINE=1`).
  - **⚠️ El paquete `earshot` del índice de Python es OTRO proyecto** (pykeio/earshot, un detector de voz). Aquí earshot se copia del repo verificando el commit (`Dockerfile`, etapa `earshot`) y **nunca se instala por nombre**.
  - Créditos de los 15 sonidos «fit» (grabaciones CC0): `CREDITS_FIT-earshot.md`, que viaja en la imagen junto a la licencia.
- Al construir la imagen se fabrica un kit de prueba: numba compila una vez (~1 min en frío) y el primer pedido real no espera.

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
- earshot: MIT. Los sonidos que fabrica son nuestros. Sus sonidos aprendidos vienen de grabaciones de dominio público, y los 15 «fit», de grabaciones CC0 con crédito.
- numba: BSD. llvmlite: BSD-2-Clause y Apache-2.0 con la excepción de LLVM. scipy: BSD. soundfile: BSD-3. soxr: LGPL-2.1 o posterior; se usa como biblioteca y no se modifica (licencias leídas de los paquetes instalados, 30-nov).

## Nada se baja al correr
- **Dependencias:** con versión y hash fijos (`requirements.txt`, instaladas con `pip --require-hashes`). Se regenera con:
  `uv pip compile requirements.in --python-platform x86_64-unknown-linux-gnu --python-version 3.12 --generate-hashes --index-url https://pypi.org/simple --extra-index-url https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match --emit-index-url -o requirements.txt`
- **Pesos:** se bajan al construir la imagen, con revisión `f3ff357…` de `hexgrad/Kokoro-82M` y el sha256 de cada archivo (`Dockerfile`). Al correr, `HF_HUB_OFFLINE=1`.
- **Duerme sin pedidos** (`sleepApplication`): solo cuesta mientras genera.

## Pruebas (sin el motor; solo biblioteca estándar)
```
cd services/voz && python -m unittest discover -s pruebas -p "test_*.py"
```
Hoy se corren a mano: el job de CI para ellas está escrito pero no se pudo subir, porque la llave de GitHub de esta máquina no tiene permiso para tocar los workflows. La prueba con el motor real es manual (`pruebas/motor_real.py`), y también la del kit real (`pruebas/kit_real.py`: mismo pedido = mismos bytes, otra semilla = otro kit).
