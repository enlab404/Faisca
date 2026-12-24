// A66 - Tensão de verdade: o DAC
const int SAIDA = 25, PONTOS = 64;
uint8_t onda[PONTOS];

void setup() {
  for (int i = 0; i < PONTOS; i++) {
    onda[i] = 28 + 200L * i / (PONTOS - 1);
  }
}

void loop() {
  for (int i = 0; i < PONTOS; i++) {
    dacWrite(SAIDA, onda[i]);
    delayMicroseconds(25);
  }
}
