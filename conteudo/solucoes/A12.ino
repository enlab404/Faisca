// A12 - Pisca sem delay
struct Pisca {
  int pino;
  unsigned long intervalo;
  unsigned long ultima;
  bool aceso;
};

Pisca a = {8, 300, 0, false};
Pisca b = {9, 1100, 0, false};
Pisca c = {10, 170, 0, false};

void atualiza(Pisca &p) {
  if (millis() - p.ultima >= p.intervalo) {
    p.ultima = millis();
    p.aceso = !p.aceso;
    digitalWrite(p.pino, p.aceso);
  }
}

void setup() {
  pinMode(a.pino, OUTPUT);
  pinMode(b.pino, OUTPUT);
  pinMode(c.pino, OUTPUT);
}

void loop() {
  atualiza(a);
  atualiza(b);
  atualiza(c);
}
