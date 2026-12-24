// A43 - Expansor de saídas 74HC595
const int DADOS = 11, RELOGIO = 13, TRAVA = 10;

void envia(byte b) {
  digitalWrite(TRAVA, LOW);
  shiftOut(DADOS, RELOGIO, MSBFIRST, b);
  digitalWrite(TRAVA, HIGH);
}

void setup() {
  pinMode(DADOS, OUTPUT);
  pinMode(RELOGIO, OUTPUT);
  pinMode(TRAVA, OUTPUT);
}

void loop() {
  for (int n = 0; n <= 255; n++) {
    envia(n);
    delay(60);
  }
}
