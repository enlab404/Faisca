// A96 - Instrumento que toca no ar
const int TRIG = 5, ECHO = 19, BUZZER = 18;
const int NOTAS[] = {262, 294, 330, 392, 440, 523, 587, 659};

float distancia() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECHO, HIGH, 12000) * 0.0343 / 2;
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  ledcAttach(BUZZER, 1000, 10);
}

void loop() {
  float cm = distancia();
  if (cm >= 4 && cm < 44) {
    int i = (cm - 4) / 5;              // uma nota a cada 5 cm
    int oitava = analogRead(34) / 1366;    // 0, 1 ou 2
    ledcWriteTone(BUZZER, NOTAS[i] << oitava);
  } else {
    ledcWriteTone(BUZZER, 0);
  }
  delay(40);
}
