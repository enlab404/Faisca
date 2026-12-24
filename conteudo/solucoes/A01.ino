// A01 - Pisca: o primeiro programa
void pulso() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(120);
  digitalWrite(LED_BUILTIN, LOW);
  delay(150);
}

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  pulso();
  pulso();
  delay(850);          // com os 150 ms do pulso, 1 segundo apagado
}
