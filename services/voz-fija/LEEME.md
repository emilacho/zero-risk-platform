# Servicio `voz-fija` · las 4 voces fijas de la biblioteca, a pedido (Sprint 3 · voz a pedido)

**Qué es:** locución en español con 4 voces que suenan igual en cada pieza. Chatterbox multilingüe (MIT) lee el texto con la muestra de cada voz, en CPU, en nuestra máquina.
- **Quién lo pidió:** el DALE de Emilio, 01-dic 11:11Z, más su adenda de las 11:14Z.
- **Plan:** zr-vault `raw/tasks/2026-12-01-PLAN-CC3-voz-a-pedido.md`, aprobado por Lenovo a las 12:04Z.

## Las voces
Las muestras son **voces inventadas** por Parler-TTS (Apache-2.0) a partir de una descripción: **no se clonó a ninguna persona real**. Están en `muestras/`, con su sha256 comprobado en el Dockerfile.

| id | voz | mal oído (Whisper `medium`, 30-nov) |
|---|---|---|
| `cb_locutor_grave` | locutor grave (hombre) | 0 % |
| `cb_mujer_calma` | mujer en calma | 0 % |
| `cb_hombre_energico` | hombre enérgico | 0 % |
| `cb_mujer_alegre` | mujer alegre | 3 % («Guayaquín») |

Fuente: zr-vault `raw/evidencia/2026-11-30-voces-gratis/LEEME.md`.

## Pedir, esperar y recoger
Una locución tarda **minutos** (~4,7 min por 17 s de voz con 8 vCPU), así que el pedido no espera con la conexión abierta: se pide y se vuelve a preguntar, como con el video.
- **`GET /salud`** → `{ok, voces}`. No pide llave.
- **`POST /pedir`**, cuerpo `{"clave": "...", "texto": "...", "voz": "cb_locutor_grave"}` → **202** `{clave, estado, delante}`.
  - **Idempotente por `clave`:** la misma clave con el mismo pedido devuelve el trabajo que ya existe y no genera de nuevo. La misma clave con otro texto u otra voz da **409**. Pedir otra vez uno que falló lo reintenta.
  - Con 20 pedidos esperando, da **429**.
- **`GET /estado/<clave>`** → `{estado: en_cola | generando | listo | fallo, delante?, duracion_s?, ms?, error?}`. Si no hay pedido con esa clave, **404**.
- **`GET /audio/<clave>`** → `audio/wav` (24 kHz mono, 16 bits), con la cabecera `x-duracion-s`. Si todavía no está listo, **409**.
- **Todo menos `/salud`** exige `x-voz-key` = `VOZ_KEY`.
- **Límites:**
  - hasta 600 caracteres por pedido (~40 s de voz): una locución por plano;
  - un cuerpo de más de 16 KB se rechaza sin leerlo;
  - las locuciones van de una en una (el motor usa toda la CPU);
  - se guardan los últimos 40 terminados.
- **Si el servicio se duerme o reinicia, la cola se pierde:** la plataforma vuelve a pedir con la misma clave.

## Cuánto cuesta (medido el 01-dic)
- **Arranque en frío:** ~67 s. **Memoria:** 7 GB (Railway Hobby permite 8 GB por servicio). **≈ US$ 0,05 por locución** desde dormido.
- **Duerme sin pedidos** (`sleepApplication`): sin cuota fija.
- Detalle en zr-vault `raw/evidencia/2026-12-01-costo-voz-a-pedido/LEEME.md`.

## Nada se baja al correr
- **Dependencias:** con versión y hash fijos (`requirements.txt`, instaladas con `pip --require-hashes`). Se regenera con:
  `uv pip compile requirements.in --python-platform x86_64-unknown-linux-gnu --python-version 3.11 --generate-hashes --index-url https://pypi.org/simple --extra-index-url https://download.pytorch.org/whl/cpu --index-strategy unsafe-best-match --emit-index-url -o requirements.txt`
- **Pesos:** `ResembleAI/chatterbox`, revisión `5bb1f6e…`, con el sha256 de cada archivo (Dockerfile). Al correr, `HF_HUB_OFFLINE=1`.
- **Marca de agua inaudible (`perth`):** va puesta. Si no carga, el motor no arranca, y el Dockerfile lo comprueba al construir.

## Licencias
- Chatterbox (`chatterbox-tts` 0.1.4 y pesos): MIT. `resemble-perth`: MIT.
- Las muestras: salida de Parler-TTS (Apache-2.0), nuestras.
- torch, torchaudio, transformers y diffusers: BSD y Apache-2.0.
- gradio: Apache-2.0. Lo arrastra chatterbox-tts; no se usa.

## Pruebas
- **Sin el motor** (solo biblioteca estándar):
  ```
  cd services/voz-fija && python -m unittest discover -s pruebas -p "test_*.py"
  ```
- **Con el motor real** (a mano, en local): `pruebas/motor_real.py`. Pide, sondea, recoge y mide.
