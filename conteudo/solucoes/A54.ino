// A54 - Ponte H: frente e ré
struct Motor { int a, b, pwm; };
const Motor ESQ = {4, 5, 3};
const Motor DIR = {7, 8, 6};

void gira(const Motor &m, int v) {       // -255 a 255
  v = constrain(v, -255, 255);
  digitalWrite(m.a, v > 0);
  digitalWrite(m.b, v < 0);
  analogWrite(m.pwm, abs(v));
}

void anda(int esquerda, int direita, int tempo) {
  gira(ESQ, esquerda);
  gira(DIR, direita);
  delay(tempo);
}

void setup() {
  const int pinos[] = {3, 4, 5, 6, 7, 8};
  for (int p : pinos) pinMode(p, OUTPUT);
}

void loop() {
  for (int lado = 0; lado < 4; lado++) {
    anda(200, 200, 1200);
    anda(0, 0, 400);
    anda(160, -160, 428);     // ajuste ate dar 90 graus
    anda(0, 0, 400);
  }
  anda(0, 0, 5000);
}
