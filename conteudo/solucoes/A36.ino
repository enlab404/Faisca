// A36 - Joystick e mira
const int ZONA_MORTA = 40;

int eixo(int pino) {
  int v = analogRead(pino) - 512;
  if (abs(v) < ZONA_MORTA) return 0;
  return map(v, -512, 511, -100, 100);
}

void setup() {
  pinMode(2, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  int x = eixo(A0), y = eixo(A1);
  if (x == 0 && y == 0) Serial.println("parado");
  else if (abs(x) >= abs(y)) Serial.println(x > 0 ? "direita" : "esquerda");
  else Serial.println(y > 0 ? "baixo" : "cima");
  delay(100);
}
