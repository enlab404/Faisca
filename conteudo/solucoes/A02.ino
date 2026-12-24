// A02 - LED externo e a Lei de Ohm
const int LED = 8;
const int ACESO = 100, APAGADO = 900;   // 10% de 1 segundo

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  delay(ACESO);
  digitalWrite(LED, LOW);
  delay(APAGADO);
}
