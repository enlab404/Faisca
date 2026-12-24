// A11 - Contagem regressiva com som
const byte DIGITOS[10] = {
  0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110,
  0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111
};
const int BUZZER = 12;

void mostra(int n) {
  for (int s = 0; s < 7; s++) {
    digitalWrite(2 + s, bitRead(DIGITOS[n], s));
  }
}

void setup() {
  for (int p = 2; p <= 8; p++) pinMode(p, OUTPUT);
}

void loop() {
  for (int n = 9; n >= 1; n--) {
    mostra(n);
    tone(BUZZER, 1600 - n * 100, 100);
    delay(1000);
  }
  mostra(0);
  tone(BUZZER, 1760, 1500);
  delay(5000);
}
