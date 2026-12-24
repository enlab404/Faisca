// A55 - Motor de passo preciso
const byte FASES[8] = {
  0b0001, 0b0011, 0b0010, 0b0110,
  0b0100, 0b1100, 0b1000, 0b1001
};
const long VOLTA = 4096;
int fase = 0;

void passo(int sentido) {
  fase = (fase + sentido + 8) % 8;
  for (int i = 0; i < 4; i++) {
    digitalWrite(8 + i, bitRead(FASES[fase], i));
  }
  delayMicroseconds(1200);
}

void graus(float g) {
  long n = abs(g) * VOLTA / 360.0;
  int sentido = g >= 0 ? 1 : -1;
  while (n-- > 0) passo(sentido);
}

void setup() {
  for (int p = 8; p <= 11; p++) pinMode(p, OUTPUT);
}

long dados = 0;

void loop() {
  // passos que ja deveriam ter saido: 4096 por minuto, sem acumular erro
  long alvo = (unsigned long long)millis() * VOLTA / 60000;
  if (dados < alvo) {
    passo(1);
    dados++;
  }
}
