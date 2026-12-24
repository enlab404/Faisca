// A14 - Liga e desliga sem repique
const int BOTAO = 2, LED = 8;
const unsigned long ESTAVEL = 30;

bool estado = HIGH, leituraAnterior = HIGH, ligado = false;
int apertos = 0;
unsigned long mudouEm = 0;

void setup() {
  pinMode(BOTAO, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  bool leitura = digitalRead(BOTAO);
  if (leitura != leituraAnterior) {
    mudouEm = millis();
    leituraAnterior = leitura;
  }
  if (millis() - mudouEm > ESTAVEL && leitura != estado) {
    estado = leitura;
    if (estado == LOW) {            // acabou de apertar
      ligado = !ligado;
      digitalWrite(LED, ligado);
      apertos++;
      Serial.println(apertos);
    }
  }
}
