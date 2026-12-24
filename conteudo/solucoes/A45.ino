// A45 - Teclado 4x4 sem biblioteca
const byte LIN[4] = {9, 8, 7, 6};
const byte COL[4] = {5, 4, 3, 2};
const char TECLAS[4][5] = {"123A", "456B", "789C", "*0#D"};

char leTecla() {
  for (int l = 0; l < 4; l++) {
    pinMode(LIN[l], OUTPUT);
    digitalWrite(LIN[l], LOW);
    for (int c = 0; c < 4; c++) {
      if (digitalRead(COL[c]) == LOW) {
        delay(20);
        while (digitalRead(COL[c]) == LOW) {}
        pinMode(LIN[l], INPUT);
        return TECLAS[l][c];
      }
    }
    pinMode(LIN[l], INPUT);
  }
  return 0;
}

void setup() {
  for (byte c : COL) pinMode(c, INPUT_PULLUP);
  Serial.begin(9600);
}

long guardado = 0, digitando = 0;

void loop() {
  char t = leTecla();
  if (t >= '0' && t <= '9') digitando = digitando * 10 + (t - '0');
  if (t == 'A') { guardado += digitando; digitando = 0; }
  if (t == '#') {
    Serial.println(guardado + digitando);
    guardado = digitando = 0;
  }
}
