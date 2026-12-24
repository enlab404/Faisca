// A56 - Robô por comandos
struct Motor { int a, b, pwm; };
const Motor ESQ = {4, 5, 3}, DIR = {7, 8, 6};
char linha[12];
byte n = 0;
unsigned long ultimo = 0, pararEm = 0;

void gira(const Motor &m, int v) {
  digitalWrite(m.a, v > 0);
  digitalWrite(m.b, v < 0);
  analogWrite(m.pwm, constrain(abs(v), 0, 255));
}

void move2(int e, int d) { gira(ESQ, e); gira(DIR, d); }

void executa() {
  int v = atoi(linha + 1);
  switch (linha[0]) {
    case 'F': move2(v, v); break;
    case 'T': move2(-v, -v); break;
    case 'E': move2(-v, v); break;
    case 'D': move2(v, -v); break;
    case 'Q': move2(200, 200); pararEm = millis() + v; break;
    case 'P': move2(0, 0); break;
    default: Serial.println("comando invalido");
  }
  ultimo = millis();
}

void setup() {
  for (int p = 3; p <= 8; p++) pinMode(p, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') {
      linha[n] = 0;
      if (n > 0) executa();
      n = 0;
    } else if (c != '\r' && n < sizeof(linha) - 1) {
      linha[n++] = c;
    }
  }
  if (pararEm && millis() >= pararEm) {
    move2(0, 0);
    pararEm = 0;
  }
  if (!pararEm && millis() - ultimo > 1000) move2(0, 0);   // seguranca
}
