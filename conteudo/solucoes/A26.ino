// A26 - Termômetro com LM35
float minima = 1000, maxima = -1000;

void setup() {
  Serial.begin(9600);
  analogReference(INTERNAL);      // 1,1 V no Uno
  for (int i = 0; i < 10; i++) {  // descarta leituras iniciais
    analogRead(A0);
    delay(10);
  }
}

void loop() {
  long soma = 0;
  for (int i = 0; i < 16; i++) soma += analogRead(A0);
  float volts = (soma / 16.0) * 1.1 / 1023.0;
  float celsius = volts * 100.0;
  Serial.print(celsius, 1);
  Serial.print(" C  ");
  Serial.print(celsius * 1.8 + 32, 1);
  Serial.print(" F  min ");
  minima = min(minima, celsius);
  maxima = max(maxima, celsius);
  Serial.print(minima, 1);
  Serial.print(" max ");
  Serial.println(maxima, 1);
  delay(1000);
}
