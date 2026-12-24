// A80 - API de sensores em JSON
#include <WiFi.h>
#include <WebServer.h>

WebServer site(80);
int leituras[60], n = 0;            // uma por segundo: o ultimo minuto
unsigned long quando = 0;

void anota() {
  leituras[n % 60] = analogRead(34);
  n++;
}

void leitura() {
  int total = min(n, 60), menor = 4095, maior = 0;
  long soma = 0;
  for (int i = 0; i < total; i++) {
    menor = min(menor, leituras[i]);
    maior = max(maior, leituras[i]);
    soma += leituras[i];
  }
  char json[160];
  snprintf(json, sizeof(json),
           "{\"ms\":%lu,\"luz\":%d,\"media\":%ld,\"minima\":%d,\"maxima\":%d}",
           millis(), leituras[(n - 1) % 60], soma / total, menor, maior);
  site.send(200, "application/json", json);
}

void setup() {
  anota();
  WiFi.softAP("Faisca-Lab", "robotica123");
  site.on("/api/leitura", HTTP_GET, leitura);
  site.begin();
}

void loop() {
  site.handleClient();
  if (millis() - quando >= 1000) {
    quando = millis();
    anota();
  }
}
