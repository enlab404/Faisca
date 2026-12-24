// A30 - Sensor de estacionamento
const int TRIG = 9, ECHO = 10, BUZZER = 12;
const int VERDE = 4, AMARELO = 5, VERMELHO = 6;

void luzes(float cm) {
  digitalWrite(VERMELHO, cm < 20);
  digitalWrite(AMARELO, cm >= 20 && cm < 50);
  digitalWrite(VERDE, cm >= 50);
}

float distancia() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECHO, HIGH, 30000) * 0.0343 / 2;
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  for (int p = VERDE; p <= VERMELHO; p++) pinMode(p, OUTPUT);
}

void loop() {
  float cm = distancia();
  luzes(cm == 0 ? 999 : cm);           // sem eco: longe
  if (cm == 0 || cm > 100) {
    delay(100);
    return;
  }
  if (cm < 8) {
    tone(BUZZER, 1500, 120);
    delay(100);                      // som contínuo
  } else {
    tone(BUZZER, 1200, 60);
    delay(map((long)cm, 8, 100, 120, 900));
  }
}
