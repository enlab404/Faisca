// A77 - Primeira página na placa
#include <WiFi.h>
#include <WebServer.h>

WebServer site(80);

const char PAGINA[] = R"html(<!doctype html>
<html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Minha placa</title>
<body style="font-family:sans-serif;padding:24px">
<h1>Esta página mora em um ESP32</h1>
<p>Feita por mim.</p><a href="/sobre">Sobre</a></body></html>)html";

const char SOBRE[] = R"html(<!doctype html>
<html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Sobre</title>
<body style="font-family:sans-serif;padding:24px">
<h1>Sobre</h1><p>Um ESP32 com 520 KB de RAM.</p>
<a href="/">Voltar</a></body></html>)html";

void setup() {
  Serial.begin(115200);
  WiFi.softAP("Faisca-Lab", "robotica123");
  site.on("/", []() {
    site.send(200, "text/html", PAGINA);
  });
  site.on("/sobre", []() {
    site.send(200, "text/html", SOBRE);
  });
  site.onNotFound([]() {
    site.send(404, "text/plain", "Pagina nao encontrada");
  });
  site.begin();
  Serial.println(WiFi.softAPIP());
}

void loop() {
  site.handleClient();
}
