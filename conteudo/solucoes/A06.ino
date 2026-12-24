// A06 - LED que respira (PWM)
const int LED = 9;

void brilha(int b) {
  analogWrite(LED, (long)b * b / 255);   // long evita o estouro
}

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  for (int b = 0; b <= 255; b++) { brilha(b); delay(8); }
  for (int b = 255; b >= 0; b--) { brilha(b); delay(8); }
}
