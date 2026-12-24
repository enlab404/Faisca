// A78 - Ligar a luz pelo celular
#include <WiFi.h>
#include <WebServer.h>

WebServer site(80);
const int LEDS[3] = {23, 22, 21};

void pagina() {
  String h = "<!doctype html><meta charset=utf-8>"
    "<meta name=viewport content='width=device-width'>"
    "<body style='font-family:sans-serif;text-align:center'>";
  for (int i = 0; i < 3; i++) {
    h += "<h2>Luz " + String(i + 1) + (digitalRead(LEDS[i]) ? " acesa" : " apagada") + "</h2>"
      "<form method=post action='/troca?led=" + String(i + 1) + "'>"
      "<button style='font-size:24px;padding:14px'>Trocar</button></form>";
  }
  site.send(200, "text/html", h);
}

void troca() {
  int n = site.arg("led").toInt();
  if (n < 1 || n > 3) {
    site.send(400, "text/plain", "LED invalido: use 1, 2 ou 3");
    return;
  }
  digitalWrite(LEDS[n - 1], !digitalRead(LEDS[n - 1]));
  site.sendHeader("Location", "/");
  site.send(303);
}

void setup() {
  for (int p : LEDS) pinMode(p, OUTPUT);
  WiFi.softAP("Faisca-Lab", "robotica123");
  site.on("/", HTTP_GET, pagina);
  site.on("/troca", HTTP_POST, troca);
  site.begin();
}

void loop() {
  site.handleClient();
}
