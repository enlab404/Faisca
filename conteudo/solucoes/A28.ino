// A28 - Estação de umidade (DHT11)
// Biblioteca: DHT sensor library (Adafruit)
#include <DHT.h>

DHT sensor(7, DHT11);

void setup() {
  Serial.begin(9600);
  sensor.begin();
}

void loop() {
  delay(2000);                       // ritmo do sensor
  float umidade = sensor.readHumidity();
  float temp = sensor.readTemperature();
  if (isnan(umidade) || isnan(temp)) {
    Serial.println("Falha na leitura");
    return;
  }
  Serial.print(temp, 1);
  Serial.print(" C  ");
  Serial.print(umidade, 0);
  Serial.print(" %  ");
  if (umidade < 30) Serial.println("seco");
  else if (umidade > 70) Serial.println("umido");
  else Serial.println("confortavel");
}
