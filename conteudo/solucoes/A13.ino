// A13 - Botão e resistor interno
const int BOTAO1 = 2, BOTAO2 = 3, LED = 8;

void setup() {
  pinMode(BOTAO1, INPUT_PULLUP);
  pinMode(BOTAO2, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
}

void loop() {
  bool ambos = digitalRead(BOTAO1) == LOW && digitalRead(BOTAO2) == LOW;
  digitalWrite(LED, ambos);
}
