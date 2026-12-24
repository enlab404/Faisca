// A10 - Display de 7 segmentos
//                   F          A          C          E
const byte FACE[4] = {0b1110001, 0b1110111, 0b0111001, 0b1111001};

void mostra(byte desenho) {
  for (int s = 0; s < 7; s++) digitalWrite(2 + s, bitRead(desenho, s));
}

void setup() {
  for (int p = 2; p <= 8; p++) pinMode(p, OUTPUT);
}

void loop() {
  for (int i = 0; i < 4; i++) {
    mostra(FACE[i]);
    delay(700);
  }
}
