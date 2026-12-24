// A25 - Luz noturna automática
const int LED = 9;
const int ESCURO = 100, CLARO = 900;    // leituras do seu sensor

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  int luz = constrain(analogRead(A0), ESCURO, CLARO);
  analogWrite(LED, map(luz, ESCURO, CLARO, 255, 0));
  delay(20);
}
