// A18 - Barra de nível da meta
const int POT = A0;
const int META = 200;       // reais fictícios

void setup() {
  for (int p = 2; p <= 6; p++) pinMode(p, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int guardado = map(analogRead(POT), 0, 1023, 0, META);
  int porcento = (long)guardado * 100 / META;
  int acesos = porcento / 20;             // 5 LEDs: 20% cada
  for (int i = 0; i < 5; i++) {
    bool pisca = i == acesos && (millis() / 400) % 2;
    digitalWrite(2 + i, i < acesos || pisca);
  }
  Serial.print("R$ ");
  Serial.print(guardado);
  Serial.print(" = ");
  Serial.print(porcento);
  Serial.println("%");
  delay(200);
}
