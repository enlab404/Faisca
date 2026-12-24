// A21 - Cofre com segredo de botões
const int SENHA[4] = {1, 3, 2, 1};
const int VERDE = 8, VERMELHO = 9, BUZZER = 12;
int posicao = 0;
bool tudoCerto = true;
int erros = 0;

int leBotao() {
  for (int b = 1; b <= 3; b++) {
    if (digitalRead(b + 1) == LOW) {
      tone(BUZZER, 300 * b, 80);
      delay(30);
      while (digitalRead(b + 1) == LOW) {}
      delay(30);
      return b;
    }
  }
  return 0;
}

void setup() {
  for (int p = 2; p <= 4; p++) pinMode(p, INPUT_PULLUP);
  pinMode(VERDE, OUTPUT);
  pinMode(VERMELHO, OUTPUT);
}

void loop() {
  int b = leBotao();
  if (b == 0) return;
  if (b != SENHA[posicao]) tudoCerto = false;
  posicao++;
  if (posicao == 4) {
    int led = tudoCerto ? VERDE : VERMELHO;
    digitalWrite(led, HIGH);
    delay(2000);
    digitalWrite(led, LOW);
    posicao = 0;
    erros = tudoCerto ? 0 : erros + 1;
    if (erros == 3) {
      digitalWrite(VERMELHO, HIGH);
      delay(10000);              // teclado bloqueado
      digitalWrite(VERMELHO, LOW);
      erros = 0;
    }
    tudoCerto = true;
  }
}
