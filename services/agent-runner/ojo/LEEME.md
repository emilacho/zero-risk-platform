# El ojo (M12 · Sprint 4)

Separa a la persona del fondo cuadro por cuadro y ubica su cara. Es una pieza interna, sin pantalla, y nada la llama todavía.
Corre en local, sin proveedores, a US$ 0 por pieza.

- `ojo.py` corre aparte con `python -I`, sin red. Deja `mascara.mp4`, `persona.webm` (con transparencia), `caras.json` y `medidas.json`. Si se pide un fondo de color, deja también `sobre-fondo.mp4`.
- `../src/lib/video-ojo.ts` hace el resto:
  - valida el pedido;
  - prepara el tramo con ffmpeg (corte, recorte, escala, 30 cuadros);
  - llama al ojo con su tope;
  - revisa las salidas.

## Modelos

Los modelos no van al repositorio. Se ponen en `ojo/modelos/` o en la carpeta que diga `OJO_MODELOS`.
En el corredor vienen horneados en la imagen (`Dockerfile`: `/opt/ojo/modelos`, sha256 verificado al construir), con python 3.12 propio en `/opt/ojo/venv` (`requirements.txt` con `--no-deps`) y una prueba del ojo al construir: si falla, la imagen no se construye.

| Archivo | Para qué | Origen | Licencia | sha256 |
|---|---|---|---|---|
| `selfie_multiclass_256x256.tflite` | modo rápido y la cara (clase «piel de la cara», sirve de perfil) | `storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/` | Apache-2.0 (Google MediaPipe) | `c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0` |
| `birefnet-general-lite.onnx` | modo fino: borde fino y sin pegotes del fondo | BiRefNet general lite (`ZhengPeng7/BiRefNet`), ONNX publicado en `github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx` | MIT | `5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333` |

## Variables

- `PYTHON_PATH`: el python con `requirements.txt` instalado (por omisión, `python3`).
- `FFMPEG_BIN`: ffmpeg con libx264 y libvpx-vp9 (por omisión, `ffmpeg`).
- `OJO_MODELOS`: la carpeta de los modelos.

## Medidas (prueba de aceptación, 07-dic)

Sin tarjeta gráfica, el modo fino tarda unos 7 s por cuadro y el rápido unos 0,35 s. El tope del paso es de 75 min, para 20 s de clip.
