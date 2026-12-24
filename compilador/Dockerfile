FROM emscripten/emsdk:7.0.5 AS montagem
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates gcc libc6-dev && rm -rf /var/lib/apt/lists/*
ENV ARDUINO_DIRECTORIES_DATA=/opt/arduino/data ARDUINO_DIRECTORIES_USER=/opt/arduino/user ARDUINO_DIRECTORIES_DOWNLOADS=/opt/arduino/dl
RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=/usr/local/bin sh -s 1.6.1 \
 && arduino-cli core update-index && arduino-cli core install arduino:avr@1.8.8 \
 && arduino-cli lib update-index \
 && arduino-cli lib install Servo LiquidCrystal "DHT sensor library" "Adafruit Unified Sensor" IRremote ArduinoJson \
 && rm -rf /opt/arduino/dl/*
WORKDIR /servico
COPY esp32 /servico/esp32
# Núcleo virtual do ESP32 já compilado: o envio do aluno só compila o próprio código.
RUN bash /servico/esp32/preparar.sh
COPY semrede.c /servico/
RUN gcc -O2 -Wall -Werror -o /usr/local/bin/semrede semrede.c
# O núcleo do Arduino também já vai compilado, para servidores lentos.
RUN mkdir -p /tmp/a/a /opt/arduino/cache && echo 'void setup(){} void loop(){}' > /tmp/a/a/a.ino \
 && ARDUINO_BUILD_CACHE_PATH=/opt/arduino/cache arduino-cli compile -b arduino:avr:uno --warnings none --build-path /tmp/a/saida /tmp/a/a \
 && chmod -R a+rX /opt/arduino /servico /emsdk && chmod -R a+rwX /opt/arduino/cache && rm -rf /emsdk/upstream/emscripten/test

# Só o que é preciso para funcionar: a imagem fica bem menor e acorda mais rápido.
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends ruby ruby-webrick python3 ca-certificates && rm -rf /var/lib/apt/lists/* && useradd -m aluno
COPY --from=montagem /emsdk /emsdk
COPY --from=montagem /opt/arduino /opt/arduino
COPY --from=montagem /usr/local/bin/arduino-cli /usr/local/bin/semrede /usr/local/bin/
COPY --from=montagem /servico/esp32 /servico/esp32
COPY --chmod=644 servidor.rb /servico/
RUN chown aluno /opt/arduino/cache
ENV EMSDK=/emsdk PATH=/emsdk:/emsdk/upstream/emscripten:/emsdk/node/24.19.0_64bit/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ENV ARDUINO_DIRECTORIES_DATA=/opt/arduino/data ARDUINO_DIRECTORIES_USER=/opt/arduino/user ARDUINO_DIRECTORIES_DOWNLOADS=/opt/arduino/dl
WORKDIR /servico
USER aluno
EXPOSE 7070
CMD ["ruby", "/servico/servidor.rb"]
