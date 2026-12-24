#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <LittleFS.h>
#include <Preferences.h>
#include <HTTPClient.h>
#include <ESPmDNS.h>
#include <ArduinoOTA.h>
#include <BluetoothSerial.h>
#include <BLEDevice.h>
#include <esp_now.h>
#include <esp_task_wdt.h>
#include <driver/rtc_io.h>
#include <emscripten.h>
#include <emscripten/fiber.h>

// ---------- ponte com o simulador (Module.placa, definido no Web Worker) ----------
EM_JS(double, h_agora, (), { return Module.placa.agora(); });
EM_JS(void, h_avanca, (double us), { Module.placa.avanca(us); });
EM_JS(void, h_modo, (int p, int m), { Module.placa.modo(p, m); });
EM_JS(void, h_escreve, (int p, int v), { Module.placa.escreve(p, v); });
EM_JS(int, h_le, (int p), { return Module.placa.le(p); });
EM_JS(int, h_adc, (int p), { return Module.placa.adc(p); });
EM_JS(int, h_toque, (int p), { return Module.placa.toque(p); });
EM_JS(void, h_pwm, (int p, double hz, double ciclo), { Module.placa.pwm(p, hz, ciclo); });
EM_JS(void, h_dac, (int p, int v), { Module.placa.dac(p, v); });
EM_JS(double, h_pulso, (int p, int v, double lim), { return Module.placa.pulso(p, v, lim); });
EM_JS(void, h_serial, (const char *s, int n), { Module.placa.serial(HEAPU8.slice(s, s + n)); });
EM_JS(int, h_serialTem, (), { return Module.placa.entrada.length; });
EM_JS(int, h_serialLe, (int tira), { const e = Module.placa.entrada; return e.length ? (tira ? e.shift() : e[0]) : -1; });
EM_JS(char *, h_texto, (const char *op, const char *a, const char *b, const char *c), {
  const r = Module.placa.pede(UTF8ToString(op), UTF8ToString(a), UTF8ToString(b), UTF8ToString(c));
  if (r === null || r === undefined) return 0;
  const bytes = typeof r === 'string' ? new TextEncoder().encode(r) : r;
  const p = _malloc(bytes.length + 5); HEAPU32[p >> 2] = bytes.length; HEAPU8.set(bytes, p + 4); HEAPU8[p + 4 + bytes.length] = 0; return p;
});
EM_JS(void, h_bytes, (const char *op, const char *a, const char *d, int n), { Module.placa.dados(UTF8ToString(op), UTF8ToString(a), HEAPU8.slice(d, d + n)); });
EM_JS(int, h_num, (const char *op, double a), { return Module.placa.num(UTF8ToString(op), a) | 0; });

static bool pede(const char *op, const char *a, const char *b, const char *c, std::string &r) {
  char *p = h_texto(op, a, b, c); if (!p) return false; r.assign(p + 4, *(uint32_t *)p); free(p); return true;
}
static std::string texto(const char *op, const char *a = "", const char *b = "", const char *c = "") { std::string r; pede(op, a, b, c, r); return r; }

// ---------- tarefas (FreeRTOS cooperativo sobre fibras) ----------
struct Tarefa { emscripten_fiber_t f; std::vector<char> pilha, volta; TaskFunction_t fn; void *arg; double acorda = 0; bool fim = false; int nucleo = 1; };
static std::vector<Tarefa *> tarefas; static Tarefa *atual = nullptr; static emscripten_fiber_t principal; static char voltaPrincipal[65536];
static bool emInterrupcao = false; static double ultimaPausa = 0;
static std::vector<hw_timer_t *> relogios;
struct Inter { std::function<void()> f; int modo; int antes; }; static std::map<int, Inter> inters;

static void vigia() {
  if (emInterrupcao) return; emInterrupcao = true; double t = h_agora();
  for (auto *r : relogios) while (r->prox >= 0 && t >= r->prox) { if (r->f) r->f(); if (r->repete) r->prox += r->periodo; else r->prox = -1; }
  for (auto &i : inters) { int v = h_le(i.first); if (v != i.second.antes) { i.second.antes = v; if (i.second.modo == CHANGE || (i.second.modo == RISING) == (v == 1)) i.second.f(); } }
  emInterrupcao = false;
}
static void troca() { Tarefa *t = atual; atual = nullptr; emscripten_fiber_swap(&t->f, &principal); }
static void passa() {
  if (emInterrupcao) return; vigia();
  if (atual && emscripten_get_now() - ultimaPausa > 10) { atual->acorda = 0; troca(); }
}
static void entrada(void *p) { Tarefa *t = (Tarefa *)p; t->fn(t->arg); t->fim = true; troca(); }
static void dorme(double us) { if (!atual || emInterrupcao) { h_avanca(us); return; } atual->acorda = h_agora() + us; troca(); vigia(); }
static Tarefa *cria(TaskFunction_t f, void *arg, size_t pilha, int nucleo) {
  auto *t = new Tarefa; t->fn = f; t->arg = arg; t->nucleo = nucleo; t->pilha.resize(pilha); t->volta.resize(32768);
  emscripten_fiber_init(&t->f, entrada, t, t->pilha.data(), t->pilha.size(), t->volta.data(), t->volta.size()); tarefas.push_back(t); return t;
}
static void tarefaPrincipal(void *) { setup(); while (true) { loop(); passa(); } }

BaseType_t xTaskCreatePinnedToCore(TaskFunction_t f, const char *, uint32_t, void *a, UBaseType_t, TaskHandle_t *h, int n) { auto *t = cria(f, a, 65536, n); if (h) *h = t; return pdPASS; }
BaseType_t xTaskCreate(TaskFunction_t f, const char *n, uint32_t p, void *a, UBaseType_t pr, TaskHandle_t *h) { return xTaskCreatePinnedToCore(f, n, p, a, pr, h, 1); }
void vTaskDelay(TickType_t t) { dorme(t >= portMAX_DELAY ? 1e15 : t * 1000.0); }
void vTaskDelete(TaskHandle_t t) { if (!t) t = atual; t->fim = true; if (t == atual) troca(); }
TickType_t xTaskGetTickCount() { return millis(); } void vTaskDelayUntil(TickType_t *a, TickType_t p) { *a += p; long f = (long)(*a - millis()); vTaskDelay(f > 0 ? f : 0); } int xPortGetCoreID() { return atual ? atual->nucleo : 1; }
struct Fila { std::vector<std::string> v; size_t max, tam; };
QueueHandle_t xQueueCreate(UBaseType_t n, UBaseType_t t) { return new Fila{{}, n, t}; }
static bool espera(TickType_t t, std::function<bool()> ok) { double ate = t >= portMAX_DELAY ? 1e18 : h_agora() + t * 1000.0; while (!ok()) { if (h_agora() >= ate || !atual || emInterrupcao) return false; dorme(500); } return true; }
BaseType_t xQueueSend(QueueHandle_t q, const void *v, TickType_t t) { if (!espera(t, [&] { return q->v.size() < q->max; })) return pdFALSE; q->v.push_back(std::string((const char *)v, q->tam)); return pdTRUE; }
BaseType_t xQueueReceive(QueueHandle_t q, void *v, TickType_t t) { if (!espera(t, [&] { return !q->v.empty(); })) return pdFALSE; memcpy(v, q->v[0].data(), q->tam); q->v.erase(q->v.begin()); return pdTRUE; }
UBaseType_t uxQueueMessagesWaiting(QueueHandle_t q) { return q->v.size(); }
SemaphoreHandle_t xSemaphoreCreateBinary() { return new Fila{{}, 1, 0}; } SemaphoreHandle_t xSemaphoreCreateMutex() { auto *f = new Fila{{}, 1, 0}; f->v.push_back(""); return f; }
BaseType_t xSemaphoreTake(SemaphoreHandle_t s, TickType_t t) { if (!espera(t, [&] { return !s->v.empty(); })) return pdFALSE; s->v.clear(); return pdTRUE; } BaseType_t xSemaphoreGive(SemaphoreHandle_t s) { if (s->v.empty()) s->v.push_back(""); return pdTRUE; }

// ---------- pinos ----------
struct Canal { uint32_t hz = 5000; int bits = 8; uint32_t ciclo = 0; bool ligado = false; }; static Canal canais[40]; static int bitsAdc = 12;
static bool vale(int p) { return p >= 0 && p < 40; }
void pinMode(int p, int m) { if (vale(p)) { canais[p].ligado = false; h_modo(p, m); } passa(); }
void digitalWrite(int p, int v) { if (vale(p)) h_escreve(p, v ? 1 : 0); passa(); }
int digitalRead(int p) { h_avanca(0.3); passa(); return vale(p) ? h_le(p) : 0; }
int analogRead(int p) { h_avanca(12); passa(); int v = vale(p) ? h_adc(p) : 0; return bitsAdc >= 12 ? v << (bitsAdc - 12) : v >> (12 - bitsAdc); }
uint32_t analogReadMilliVolts(int p) { h_avanca(12); passa(); return h_num("mv", p); }
void analogReadResolution(int b) { bitsAdc = b; } void analogSetAttenuation(int) {}
int touchRead(int p) { h_avanca(80); passa(); return h_toque(p); } void dacWrite(int p, int v) { h_dac(p, v & 255); passa(); }
static void aplica(int p) { auto &c = canais[p]; h_pwm(p, c.hz, (double)c.ciclo / (double)((1u << c.bits) - 1)); }
bool ledcAttach(uint8_t p, uint32_t hz, uint8_t bits) { if (!vale(p) || !bits || bits > 20) return false; h_modo(p, OUTPUT); canais[p] = {hz, bits, 0, true}; aplica(p); return true; }
bool ledcWrite(uint8_t p, uint32_t d) { if (!vale(p) || !canais[p].ligado) return false; auto &c = canais[p]; uint32_t m = (1u << c.bits) - 1; c.ciclo = d > m ? m : d; aplica(p); passa(); return true; }
uint32_t ledcRead(uint8_t p) { return vale(p) ? canais[p].ciclo : 0; }
uint32_t ledcWriteTone(uint8_t p, uint32_t f) { if (!vale(p) || !canais[p].ligado) return 0; auto &c = canais[p]; if (f) c.hz = f; c.ciclo = f ? (1u << c.bits) / 2 : 0; aplica(p); passa(); return f; }
bool ledcDetach(uint8_t p) { if (!vale(p)) return false; canais[p].ligado = false; h_pwm(p, 0, 0); return true; }
void analogWrite(int p, int v) { if (!vale(p)) return; if (!canais[p].ligado) ledcAttach(p, 1000, 8); ledcWrite(p, v); }
static std::map<int, double> tons;
void tone(int p, unsigned f, unsigned long d) { if (!vale(p)) return; if (!canais[p].ligado) ledcAttach(p, f, 10); ledcWriteTone(p, f); tons[p] = d ? h_agora() + d * 1000.0 : -1; }
void noTone(int p) { ledcWriteTone(p, 0); tons.erase(p); }
void shiftOut(int d, int c, int o, uint8_t v) { for (int i = 0; i < 8; i++) { digitalWrite(d, o == LSBFIRST ? (v >> i) & 1 : (v >> (7 - i)) & 1); digitalWrite(c, 1); digitalWrite(c, 0); } }
uint8_t shiftIn(int d, int c, int o) { uint8_t v = 0; for (int i = 0; i < 8; i++) { digitalWrite(c, 1); int b = digitalRead(d); v |= b << (o == LSBFIRST ? i : 7 - i); digitalWrite(c, 0); } return v; }
unsigned long pulseIn(int p, int v, unsigned long l) { double r = h_pulso(p, v, l); passa(); return r; }
unsigned long micros() { h_avanca(0.2); passa(); return (unsigned long)(uint64_t)h_agora(); } unsigned long millis() { h_avanca(0.2); passa(); return (unsigned long)(uint64_t)(h_agora() / 1000); }
void delay(uint32_t ms) { dorme(ms * 1000.0); } void delayMicroseconds(uint32_t us) { h_avanca(us); passa(); } void yield() { dorme(0); }
long random(long a) { return a > 0 ? ::random() % a : 0; } long random(long a, long b) { return a >= b ? a : a + ::random() % (b - a); } void randomSeed(unsigned long s) { srandom(s ^ (unsigned)emscripten_random()); } uint32_t esp_random() { return emscripten_random() * 4294967295.0; }
long map(long x, long a, long b, long c, long d) { return b == a ? -1 : (x - a) * (d - c) / (b - a) + c; }
void attachInterrupt(int p, std::function<void()> f, int m) { inters[p] = {f, m, h_le(p)}; } void detachInterrupt(int p) { inters.erase(p); }

// ---------- serial ----------
size_t Print::printf(const char *f, ...) { va_list a, b; va_start(a, f); va_copy(b, a); int n = vsnprintf(0, 0, f, a); va_end(a); std::string s(n + 1, 0); vsnprintf(&s[0], n + 1, f, b); va_end(b); return write((const uint8_t *)s.data(), n); }
int Stream::lerComEspera() { double ate = h_agora() + espera * 1000.0; while (!available()) { if (h_agora() >= ate) return -1; dorme(1000); } return read(); }
String Stream::readStringUntil(char f) { String s; int c; while ((c = lerComEspera()) >= 0 && c != f) s += (char)c; return s; } String Stream::readString() { String s; int c; while ((c = lerComEspera()) >= 0) s += (char)c; return s; }
long Stream::parseInt() { return (long)parseFloat(); } float Stream::parseFloat() { String s; int c; while ((c = lerComEspera()) >= 0) { if (isdigit(c) || c == '-' || (c == '.' && !s.isEmpty())) s += (char)c; else if (!s.isEmpty()) break; } return s.toFloat(); }
HardwareSerial Serial; size_t HardwareSerial::write(const uint8_t *b, size_t n) { h_serial((const char *)b, n); passa(); return n; } int HardwareSerial::available() { passa(); return h_serialTem(); } int HardwareSerial::read() { return h_serialLe(1); } int HardwareSerial::peek() { return h_serialLe(0); }

// ---------- chip ----------
EspClass ESP; static uint32_t menorRam = 400000; uint32_t EspClass::getFreeHeap() { uint32_t v = 298000 + esp_random() % 900 - tarefas.size() * 4200; menorRam = min(menorRam, v); return v; } uint32_t EspClass::getMinFreeHeap() { return min(menorRam, getFreeHeap()) - 2100; }
[[noreturn]] static void acaba() { while (true) { if (atual) { atual->acorda = 1e18; troca(); } else emscripten_sleep(1000); } }
void EspClass::restart() { h_num("reinicia", 0); acaba(); }
int esp_sleep_get_wakeup_cause() { return h_num("causa", 0); } int esp_sleep_enable_timer_wakeup(uint64_t us) { return h_num("acordaTempo", (double)us); } int esp_sleep_enable_ext0_wakeup(gpio_num_t p, int n) { return h_num("acordaPino", p * 2 + n); }
extern "C" char __start_rtc_faisca[] __attribute__((weak)), __stop_rtc_faisca[] __attribute__((weak));
void esp_deep_sleep_start() { if (__start_rtc_faisca) h_bytes("rtc", "", __start_rtc_faisca, __stop_rtc_faisca - __start_rtc_faisca); h_num("dorme", 0); acaba(); }
esp_reset_reason_t esp_reset_reason() { return (esp_reset_reason_t)h_num("motivo", 0); }
hw_timer_t *timerBegin(uint32_t hz) { auto *t = new hw_timer_t; t->hz = hz; relogios.push_back(t); return t; } void timerAttachInterrupt(hw_timer_t *t, void (*f)()) { t->f = f; } void timerAlarm(hw_timer_t *t, uint64_t v, bool r, uint64_t) { t->periodo = v / t->hz * 1e6; t->repete = r; t->prox = h_agora() + t->periodo; } void timerEnd(hw_timer_t *t) { t->prox = -1; }
static bool horaCerta = false; static long fuso = -3 * 3600;
void configTzTime(const char *, const char *, const char *, const char *) { horaCerta = true; } void configTime(long g, int v, const char *, const char *, const char *) { horaCerta = true; fuso = g + v; }
bool getLocalTime(struct tm *t, uint32_t ms) { if (!horaCerta || WiFi.status() != WL_CONNECTED) { delay(ms); return false; } time_t a = time(0) + fuso; gmtime_r(&a, t); return true; }
esp_err_t rtc_gpio_pullup_en(gpio_num_t p) { h_modo(p, INPUT_PULLUP); return 0; } esp_err_t rtc_gpio_pulldown_en(gpio_num_t p) { h_modo(p, INPUT_PULLDOWN); return 0; } int rtc_gpio_get_level(gpio_num_t p) { return digitalRead(p); }
static esp_err_t ligaCao(const esp_task_wdt_config_t *c) { h_num("cao", c->timeout_ms); return ESP_OK; } esp_err_t esp_task_wdt_init(const esp_task_wdt_config_t *c) { return ligaCao(c); } esp_err_t esp_task_wdt_reconfigure(const esp_task_wdt_config_t *c) { return ligaCao(c); } esp_err_t esp_task_wdt_add(TaskHandle_t) { return ESP_OK; } esp_err_t esp_task_wdt_reset() { h_num("alimenta", 0); passa(); return ESP_OK; }

// ---------- Wi-Fi ----------
WiFiClass WiFi; static String rede;
void WiFiClass::begin(const char *r, const char *s) { rede = r; texto("wifi", r, s ? s : ""); } wl_status_t WiFiClass::status() { passa(); return (wl_status_t)h_num("wifi", 0); } void WiFiClass::disconnect(bool, bool) { h_num("wifiSai", 0); }
IPAddress WiFiClass::localIP() { return status() == WL_CONNECTED ? IPAddress(192, 168, 0, 42) : IPAddress(); } String WiFiClass::SSID() { return rede; } int WiFiClass::RSSI() { return -52 - (int)(esp_random() % 6); }
int WiFiClass::scanNetworks() { delay(2100); return h_num("varre", 0); } String WiFiClass::SSID(int i) { return texto("redeNome", String(i).c_str()); } int WiFiClass::RSSI(int i) { return h_num("redeSinal", i); } int WiFiClass::channel(int i) { return h_num("redeCanal", i); }
bool WiFiClass::softAP(const char *r, const char *s) { if (s && *s && strlen(s) < 8) return false; texto("ap", r, s ? s : ""); return true; } int WiFiClass::softAPgetStationNum() { passa(); return h_num("aparelhos", 0); }
MDNSResponder MDNS; bool MDNSResponder::begin(const char *n) { texto("mdns", n); return true; } ArduinoOTAClass ArduinoOTA;

// ---------- servidor e cliente web ----------
static int hexa(char c) { return isdigit(c) ? c - '0' : (tolower(c) - 'a' + 10); }
static std::string solta(const std::string &s) { std::string r; for (size_t i = 0; i < s.size(); i++) if (s[i] == '%' && i + 2 < s.size()) { r += (char)(hexa(s[i + 1]) * 16 + hexa(s[i + 2])); i += 2; } else r += s[i] == '+' ? ' ' : s[i]; return r; }
void WebServer::begin() { ligado = true; h_num("web", 80); }
void WebServer::handleClient() {
  passa(); if (!ligado) return; std::string p; if (!pede("pedido", "", "", "", p)) return;
  std::vector<std::string> c; size_t a = 0; for (int i = 0; i < 5; i++) { size_t b = p.find('\n', a); c.push_back(p.substr(a, b - a)); a = b + 1; } std::string corpo = p.substr(a); // id, metodo, caminho, busca, tipo, corpo
  id = atoi(c[0].c_str()); metodo = c[1] == "POST" ? HTTP_POST : c[1] == "PUT" ? HTTP_PUT : c[1] == "DELETE" ? HTTP_DELETE : HTTP_GET; caminho = c[2]; args_.clear(); cab.clear(); respondeu = false;
  auto junta = [&](const std::string &q) { size_t i = 0; while (i < q.size()) { size_t f = q.find('&', i); if (f == q.npos) f = q.size(); std::string par = q.substr(i, f - i); size_t g = par.find('='); if (!par.empty()) args_.push_back({String(solta(par.substr(0, g))), String(g == par.npos ? "" : solta(par.substr(g + 1)))}); i = f + 1; } };
  junta(c[3]); if (c[4].find("urlencoded") != std::string::npos) junta(corpo); else if (!corpo.empty()) args_.push_back({"plain", String(corpo)});
  for (auto &r : rotas) if (r.uri == caminho && (r.m == HTTP_ANY || r.m == metodo)) { r.f(); if (!respondeu) send(200); return; }
  if (nada) { nada(); if (!respondeu) send(404); } else send(404, "text/plain", "Not found: " + caminho);
}
void WebServer::enviaBin(int c, const char *t, const char *b, size_t n) { if (respondeu) return; respondeu = true; std::string h = std::to_string(id) + "\n" + std::to_string(c) + "\n" + (t ? t : "text/plain"); for (auto &x : cab) h += "\n" + x.first.std() + ": " + x.second.std(); h_bytes("resposta", h.c_str(), b, n); }
bool WebServer::hasArg(const String &n) { for (auto &a : args_) if (a.first == n) return true; return false; } String WebServer::arg(const String &n) { for (auto &a : args_) if (a.first == n) return a.second; return String(); }
size_t WebServer::streamFile(File &f, const String &t) { enviaBin(200, t.c_str(), f.tudo().data(), f.size()); return f.size(); }
int HTTPClient::vai(const char *m, const String &b) { if (WiFi.status() != WL_CONNECTED) return -1; std::string id = texto("busca", (std::string(m) + " " + url.std()).c_str(), b.c_str(), cab.c_str()); double ate = h_agora() + limite * 1000.0; while (h_agora() < ate) { std::string r; if (pede("buscaPronta", id.c_str(), "", "", r)) { size_t q = r.find('\n'); corpo = String(r.substr(q + 1)); return atoi(r.c_str()); } delay(20); } return -11; }

// ---------- arquivos e memória ----------
FSClass LittleFS; File FSClass::open(const char *n, const char *m) { std::string r; bool tem = pede("arqLe", n, "", "", r); if (*m == 'r' && !tem) return File(); File f(n, *m == 'w' ? "" : r, *m == 'a'); if (*m != 'r' && !tem) h_bytes("arqGrava", n, "", 0); return f; }
void File::flush() { if (d && d->sujo) { h_bytes("arqGrava", d->nome.c_str(), d->b.data(), d->b.size()); d->sujo = false; } } bool FSClass::exists(const char *n) { std::string r; return pede("arqLe", n, "", "", r); } bool FSClass::remove(const char *n) { bool e = exists(n); texto("arqApaga", n); return e; }
bool FSClass::rename(const char *a, const char *b) { std::string r; if (!pede("arqLe", a, "", "", r)) return false; h_bytes("arqGrava", b, r.data(), r.size()); texto("arqApaga", a); return true; } size_t FSClass::usedBytes() { return h_num("arqUso", 0); } bool FSClass::format() { texto("arqApaga", "*"); return true; }
String Preferences::le(const char *k, const String &p) { std::string r; return pede("nvsLe", (ns + "/" + k).c_str(), "", "", r) ? String(r) : p; } size_t Preferences::gr(const char *k, const String &v) { texto("nvsGrava", (ns + "/" + k).c_str(), v.c_str()); return v.length(); } bool Preferences::clear() { texto("nvsApaga", (ns + "/*").c_str()); return true; } bool Preferences::remove(const char *k) { texto("nvsApaga", (ns + "/" + k).c_str()); return true; } bool Preferences::isKey(const char *k) { std::string r; return pede("nvsLe", (ns + "/" + k).c_str(), "", "", r); }

// ---------- Bluetooth e ESP-NOW ----------
bool BluetoothSerial::begin(const char *n, bool) { texto("bt", n); return true; } bool BluetoothSerial::hasClient() { return h_num("btCliente", 0); } size_t BluetoothSerial::write(const uint8_t *b, size_t n) { h_bytes("btSai", "", (const char *)b, n); return n; } int BluetoothSerial::available() { passa(); return h_num("btTem", 0); } int BluetoothSerial::read() { return h_num("btLe", 0); }
static BLEServer *ble = nullptr; void BLEDevice::init(const char *n) { texto("ble", n); } BLEServer *BLEDevice::createServer() { return ble = new BLEServer; } void BLECharacteristic::notify() { h_bytes("bleValor", uuid.c_str(), v.c_str(), v.length()); }
static esp_now_recv_cb_t aoReceber = nullptr; static uint8_t meu[6] = {0xA1, 0xFA, 0x15, 0xCA, 0xF0, 0x32}; esp_err_t esp_now_init() { return ESP_OK; } esp_err_t esp_now_add_peer(const esp_now_peer_info_t *) { return ESP_OK; } esp_err_t esp_now_send(const uint8_t *, const uint8_t *d, size_t n) { if (n > 250) return ESP_FAIL; h_bytes("nowSai", "", (const char *)d, n); return ESP_OK; } esp_err_t esp_now_register_recv_cb(esp_now_recv_cb_t f) { aoReceber = f; h_num("nowOuve", 1); return ESP_OK; }
static void radios() { // eventos que chegam de fora: rodam na tarefa do sistema
  if (ble && ble->cb) { int e = h_num("bleEvento", 0); if (e == 1) ble->cb->onConnect(ble); if (e == 2) ble->cb->onDisconnect(ble); }
  if (aoReceber) { std::string r; while (pede("nowChega", "", "", "", r)) { uint8_t de[6] = {0x24, 0x6F, 0x28, 1, 2, 3}; esp_now_recv_info_t i = {de, meu, 0}; aoReceber(&i, (const uint8_t *)r.data(), r.size()); } }
}

int main() {
  emscripten_fiber_init_from_current_context(&principal, voltaPrincipal, sizeof voltaPrincipal);
  if (__start_rtc_faisca) { std::string r; if (pede("rtc", "", "", "", r) && r.size() == (size_t)(__stop_rtc_faisca - __start_rtc_faisca)) memcpy(__start_rtc_faisca, r.data(), r.size()); }
  cria(tarefaPrincipal, nullptr, 131072, 1); ultimaPausa = emscripten_get_now();
  while (true) {
    double agora = h_agora(), prox = agora + 50000; vigia(); radios();
    for (auto i = tons.begin(); i != tons.end();) if (i->second >= 0 && agora >= i->second) { int p = i->first; ++i; noTone(p); } else ++i;
    for (size_t i = 0; i < tarefas.size(); i++) { Tarefa *t = tarefas[i]; if (t->fim) { delete t; tarefas.erase(tarefas.begin() + i--); continue; } if (t->acorda <= agora) { atual = t; emscripten_fiber_swap(&principal, &t->f); atual = nullptr; } }
    for (auto *t : tarefas) if (!t->fim) prox = min(prox, t->acorda); for (auto *r : relogios) if (r->prox >= 0) prox = min(prox, r->prox);
    double falta = (prox - h_agora()) / 1000.0;
    if (falta > 0.2 || emscripten_get_now() - ultimaPausa > 10) { h_num("pausa", prox); emscripten_sleep(falta > 1 ? (unsigned)falta : 0); h_num("volta", 0); ultimaPausa = emscripten_get_now(); }
  }
}
