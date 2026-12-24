FROM emscripten/emsdk:latest
RUN apt-get update && apt-get install -y --no-install-recommends ruby ruby-webrick curl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV ARDUINO_DIRECTORIES_DATA=/opt/arduino/data ARDUINO_DIRECTORIES_USER=/opt/arduino/user ARDUINO_DIRECTORIES_DOWNLOADS=/opt/arduino/dl
RUN curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR=/usr/local/bin sh \
 && arduino-cli core update-index && arduino-cli core install arduino:avr \
 && arduino-cli lib update-index \
 && arduino-cli lib install Servo LiquidCrystal "DHT sensor library" "Adafruit Unified Sensor" IRremote ArduinoJson \
 && rm -rf /opt/arduino/dl/*
WORKDIR /servico
COPY esp32 /servico/esp32
# Núcleo virtual do ESP32 já compilado: o envio do aluno só compila o próprio código.
RUN bash /servico/esp32/preparar.sh
RUN chmod -R a+rX /opt/arduino /servico && useradd -m aluno || true
COPY --chmod=644 servidor.rb /servico/
USER aluno
EXPOSE 7070
CMD ["ruby", "/servico/servidor.rb"]
