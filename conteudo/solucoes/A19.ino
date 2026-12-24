// A19 - Voltímetro de 0 a 5 V
const float REFERENCIA = 5.0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  long soma = 0;
  for (int i = 0; i < 20; i++) {
    soma += analogRead(A0);
    delay(5);
  }
  float media = soma / 20.0;
  float volts = media * REFERENCIA / 1023.0;
  Serial.print(volts, 2);
  Serial.print(" V  ");
  if (volts > 1.4) Serial.println("pilha boa");
  else if (volts >= 1.2) Serial.println("fraca");
  else Serial.println("troque");
  delay(400);
}
