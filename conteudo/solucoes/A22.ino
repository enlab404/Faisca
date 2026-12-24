// A22 - Teclado musical
const int NOTAS[5] = {262, 294, 330, 349, 392};
const int BUZZER = 12, OITAVA = 7;

void setup() {
  for (int i = 0; i < 5; i++) pinMode(2 + i, INPUT_PULLUP);
  pinMode(OITAVA, INPUT_PULLUP);
}

void loop() {
  int tocando = -1;
  for (int i = 0; i < 5; i++) {
    if (digitalRead(2 + i) == LOW) tocando = i;
  }
  if (tocando >= 0) {
    int sobe = digitalRead(OITAVA) == LOW ? 2 : 1;
    tone(BUZZER, NOTAS[tocando] * sobe);
  } else {
    noTone(BUZZER);
  }
  delay(10);
}
