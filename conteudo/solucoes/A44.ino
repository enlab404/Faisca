// A44 - Painel 8x8 com MAX7219
const int DIN = 11, CLK = 13, CS = 10;

const byte GRANDE[8] = {
  0b01100110, 0b11111111, 0b11111111, 0b11111111,
  0b01111110, 0b00111100, 0b00011000, 0b00000000
};
const byte PEQUENO[8] = {
  0b00000000, 0b00100100, 0b01111110, 0b01111110,
  0b00111100, 0b00011000, 0b00000000, 0b00000000
};

void escreve(byte registro, byte valor) {
  digitalWrite(CS, LOW);
  shiftOut(DIN, CLK, MSBFIRST, registro);
  shiftOut(DIN, CLK, MSBFIRST, valor);
  digitalWrite(CS, HIGH);
}

void desenha(const byte *d) {
  for (int i = 0; i < 8; i++) escreve(i + 1, d[i]);
}

void setup() {
  pinMode(DIN, OUTPUT);
  pinMode(CLK, OUTPUT);
  pinMode(CS, OUTPUT);
  escreve(0x0F, 0);      // sai do modo de teste
  escreve(0x0B, 7);      // usa as 8 linhas
  escreve(0x09, 0);      // sem decodificar digitos
  escreve(0x0A, 2);      // brilho baixo
  escreve(0x0C, 1);      // liga
}

void loop() {
  desenha(GRANDE);
  delay(400);
  desenha(PEQUENO);
  delay(400);
}
