// A79 - Controle deslizante sem recarregar
#include <WiFi.h>
#include <WebServer.h>

WebServer site(80);

const char PAGINA[] = R"html(<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<body style="font-family:sans-serif;padding:24px">
<h1>Brilho: <span id="v">0</span>%</h1>
<input id="b" type="range" value="0" style="width:100%">
<script>
fetch('/atual').then(r => r.text()).then(t => { b.value = t; v.textContent = t; });
b.oninput = () => v.textContent = b.value;
b.onchange = () => fetch('/brilho?v=' + b.value, {method:'POST'});
</script>)html";

int atual = 0;

void brilho() {
  if (!site.hasArg("v")) {
    site.send(400, "text/plain", "falta o valor");
    return;
  }
  int v = atual = constrain(site.arg("v").toInt(), 0, 100);
  ledcWrite(18, v * 4095 / 100);
  site.send(200, "text/plain", String(v));
}

void setup() {
  ledcAttach(18, 5000, 12);
  WiFi.softAP("Faisca-Lab", "robotica123");
  site.on("/", []() { site.send(200, "text/html", PAGINA); });
  site.on("/atual", []() { site.send(200, "text/plain", String(atual)); });
  site.on("/brilho", HTTP_POST, brilho);
  site.begin();
}

void loop() {
  site.handleClient();
}
