// A05 - Vai e vem com vetor
const int leds[] = {2, 3, 4, 5, 6, 7};
const int TOTAL = sizeof(leds) / sizeof(leds[0]);

void piscaPar(int i) {
  int espelho = TOTAL - 1 - i;
  digitalWrite(leds[i], HIGH);
  digitalWrite(leds[espelho], HIGH);
  delay(120);
  digitalWrite(leds[i], LOW);
  digitalWrite(leds[espelho], LOW);
}

void setup() {
  for (int i = 0; i < TOTAL; i++) pinMode(leds[i], OUTPUT);
}

void loop() {
  for (int i = TOTAL / 2 - 1; i >= 0; i--) piscaPar(i);
}
