// A52 - Cancela de estacionamento
// Biblioteca: Servo
#include <Servo.h>

const int TRIG = 7, ECHO = 8, VERDE = 4, VERMELHO = 5, SAIDA = 2;
Servo cancela;
int vagas = 5;

bool temCarro() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  float cm = pulseIn(ECHO, HIGH, 20000) * 0.0343 / 2;
  return cm > 0 && cm < 12;
}

void luz(bool livre) {
  digitalWrite(VERDE, livre);
  digitalWrite(VERMELHO, !livre);
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(SAIDA, INPUT_PULLUP);
  pinMode(VERDE, OUTPUT);
  pinMode(VERMELHO, OUTPUT);
  cancela.attach(11);
  cancela.write(0);
  luz(true);
  Serial.begin(9600);
}

void loop() {
  if (temCarro() && vagas > 0) {
    cancela.write(90);
    while (temCarro()) delay(60);    // espera sair
    delay(800);
    cancela.write(0);
    vagas--;
    luz(vagas > 0);
    Serial.print("Vagas: ");
    Serial.println(vagas);
  }
  if (digitalRead(SAIDA) == LOW) {
    if (vagas < 5) vagas++;
    luz(true);
    Serial.print("Vagas: ");
    Serial.println(vagas);
    while (digitalRead(SAIDA) == LOW) delay(20);
    delay(40);
  }
  delay(60);
}
