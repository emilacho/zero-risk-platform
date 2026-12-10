# Zero Risk · render-html · Railway (S2-5 · CC2 · GO Lenovo 17-nov 02:47)
#
# La plantilla de marca (#1068) a PNG y a MP4 con un navegador sin pantalla.
#  · Node 22 + Chromium + ffmpeg del sistema (Debian bookworm);
#  · hyperframes en VERSIÓN FIJA (package.json + pnpm-lock.yaml);
#  · telemetría de hyperframes APAGADA aquí y otra vez al lanzar cada render (logica.ts · entornoDeHyperframes);
#  · modo que duerme (railway.json · sleepApplication): sin pedidos, el servidor no corre.
#  · Sprint 3 · T5 (CC4): el transcriptor LOCAL (whisper.cpp, versión fija) y sus modelos (revisión y sha256 fijos) vienen HORNEADOS: al correr no se
#    compila, no se instala y no se baja nada. Sin proveedores que cobren.
#  · 10-dic (CC4 · «subtítulos: los hace el agente», firma de Emilio): el OÍDO pasa de «small» a «large-v3-turbo» (oye mejor; medido con el reel 2) y suma
#    el detector de voz silero de whisper.cpp (los tiempos de cada palabra pegados a la voz). El servicio llama a whisper-cli directo (src/oido.ts).

# ── etapa 1 · whisper.cpp + el modelo «large-v3-turbo» (multilingüe: los «.en» traducen al inglés) + el detector de voz silero ──
FROM node:22-bookworm-slim AS whisper
ARG WHISPER_TAG=v1.9.5
ARG WHISPER_MODEL_REV=5359861c739e955e79d9a303bcbc70fb988958b1
ARG WHISPER_MODEL_SHA256=1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69
ARG VAD_MODEL_REV=9ffd54a1e1ee413ddf265af9913beaf518d1639b
ARG VAD_MODEL_SHA256=2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987
RUN apt-get update \
    && apt-get install -y --no-install-recommends git cmake make g++ ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
# GGML_NATIVE=OFF: el binario no depende de las instrucciones del procesador donde se compila (Railway corre en otro)
RUN git clone --depth 1 --branch "${WHISPER_TAG}" https://github.com/ggml-org/whisper.cpp.git /src \
    && cmake -S /src -B /src/build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DWHISPER_BUILD_TESTS=OFF \
    && cmake --build /src/build --target whisper-cli -j"$(nproc)" \
    && install -D -m 0755 /src/build/bin/whisper-cli /out/whisper-cli
RUN mkdir -p /out/models \
    && curl -fsSL -o /out/models/ggml-large-v3-turbo.bin "https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_MODEL_REV}/ggml-large-v3-turbo.bin" \
    && echo "${WHISPER_MODEL_SHA256}  /out/models/ggml-large-v3-turbo.bin" | sha256sum -c - \
    && curl -fsSL -o /out/models/ggml-silero-v6.2.0.bin "https://huggingface.co/ggml-org/whisper-vad/resolve/${VAD_MODEL_REV}/ggml-silero-v6.2.0.bin" \
    && echo "${VAD_MODEL_SHA256}  /out/models/ggml-silero-v6.2.0.bin" | sha256sum -c -

# ── etapa 2 · el servicio ──
FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        chromium \
        ffmpeg \
        python3 \
        python3-numpy \
        python3-pil \
        fonts-dejavu-core \
        ca-certificates \
        curl \
    && rm -rf /var/lib/apt/lists/*

ENV CHROME_PATH=/usr/bin/chromium \
    FFMPEG_PATH=/usr/bin/ffmpeg \
    FFPROBE_PATH=/usr/bin/ffprobe \
    HYPERFRAMES_NO_TELEMETRY=1 \
    DO_NOT_TRACK=1 \
    HYPERFRAMES_NO_UPDATE_CHECK=1 \
    HYPERFRAMES_SKIP_SKILLS=1 \
    HYPERFRAMES_CHROME_SANDBOX=0 \
    PUPPETEER_SKIP_DOWNLOAD=1 \
    OIDO_CLI=/opt/whisper/whisper-cli \
    PYTHON_PATH=/usr/bin/python3 \
    NODE_ENV=production

# el oído: el ejecutable y sus dos modelos donde los busca src/oido.ts (RUTAS_DEL_OIDO)
COPY --from=whisper /out/whisper-cli /opt/whisper/whisper-cli
COPY --from=whisper /out/models/ggml-large-v3-turbo.bin /opt/whisper/models/ggml-large-v3-turbo.bin
COPY --from=whisper /out/models/ggml-silero-v6.2.0.bin /opt/whisper/models/ggml-silero-v6.2.0.bin
# prueba al construir: el ejecutable abre los dos modelos y corre las dos pasadas sobre 2 s de tono (sin voz: no hay palabras, pero no falla).
# Si no carga, la construcción falla y queda vivo lo anterior.
RUN ffmpeg -hide_banner -loglevel error -f lavfi -i sine=frequency=440:duration=2 -ac 1 -ar 16000 -c:a pcm_s16le /tmp/oido-prueba.wav \
    && /opt/whisper/whisper-cli --model /opt/whisper/models/ggml-large-v3-turbo.bin --language es --threads 2 --output-json-full --output-file /tmp/oido-1 --no-prints \
         --vad --vad-model /opt/whisper/models/ggml-silero-v6.2.0.bin --max-len 1 --split-on-word --prompt "Prueba." /tmp/oido-prueba.wav \
    && /opt/whisper/whisper-cli --model /opt/whisper/models/ggml-large-v3-turbo.bin --language es --threads 2 --output-json-full --output-file /tmp/oido-2 --no-prints /tmp/oido-prueba.wav \
    && test -s /tmp/oido-1.json && test -s /tmp/oido-2.json \
    && rm -f /tmp/oido-prueba.wav /tmp/oido-1.json /tmp/oido-2.json

RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod=false

COPY tsconfig.json ./
COPY src ./src
# «súmale todo» parte 4 (CC4) · el paso de pintura aparte (python3 + numpy + Pillow del sistema, sin red; si falla, el color de la marca y un aviso)
COPY pintura ./pintura

EXPOSE 3000

# sin HEALTHCHECK de Docker: el chequeo es el de Railway al desplegar (railway.json · /salud); nada debe despertar al servidor por su cuenta

CMD ["pnpm", "start"]
