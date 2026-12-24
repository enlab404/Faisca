// Núcleo virtual do ESP32 da Faísca: a mesma API do Arduino-ESP32 3.x, ligada ao simulador do navegador.
#pragma once
#include <stdint.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdarg.h>
#include <math.h>
#include <cmath>
#include <cstdlib>
#include <time.h>
#include <ctype.h>
#include <string>
#include <vector>
#include <map>
#include <functional>
#include <algorithm>
#include <memory>

typedef uint8_t byte; typedef bool boolean; typedef uint16_t word; typedef int esp_err_t;
#define ESP_OK 0
#define ESP_FAIL -1
#define HIGH 1
#define LOW 0
#define INPUT 0x01
#define OUTPUT 0x03
#define INPUT_PULLUP 0x05
#define INPUT_PULLDOWN 0x09
#define LED_BUILTIN 2
#define CHANGE 3
#define FALLING 2
#define RISING 1
#define PI 3.1415926535897932384626433832795
#define TWO_PI 6.283185307179586
#define DEG_TO_RAD 0.017453292519943295
#define RAD_TO_DEG 57.29577951308232
#define LSBFIRST 0
#define MSBFIRST 1
#define DEC 10
#define HEX 16
#define OCT 8
#define BIN 2
#define PROGMEM
#define F(x) (x)
#define PSTR(x) (x)
#define pgm_read_byte(p) (*(const uint8_t *)(p))
#define pgm_read_word(p) (*(const uint16_t *)(p))
#define IRAM_ATTR
#define RTC_DATA_ATTR __attribute__((section("rtc_faisca"), used))
#define T0 4
#define T3 15
#define T4 13
#define T5 12
#define T6 14
#define T7 27
#define T8 33
#define T9 32
#define DAC1 25
#define DAC2 26
enum { A0 = 36, A3 = 39, A4 = 32, A5 = 33, A6 = 34, A7 = 35, SDA = 21, SCL = 22 };
#define bitRead(v, b) (((v) >> (b)) & 1)
#define bitSet(v, b) ((v) |= (1UL << (b)))
#define bitClear(v, b) ((v) &= ~(1UL << (b)))
#define bitWrite(v, b, x) ((x) ? bitSet(v, b) : bitClear(v, b))
#define bit(b) (1UL << (b))
#define lowByte(w) ((uint8_t)((w) & 0xff))
#define highByte(w) ((uint8_t)((w) >> 8))
#define constrain(v, a, b) ((v) < (a) ? (a) : ((v) > (b) ? (b) : (v)))
#define radians(d) ((d) * DEG_TO_RAD)
#define degrees(r) ((r) * RAD_TO_DEG)
#define sq(x) ((x) * (x))
using std::min; using std::max; using std::abs; using ::isnan; using ::isinf; using ::round;

void pinMode(int p, int m); void digitalWrite(int p, int v); int digitalRead(int p);
int analogRead(int p); uint32_t analogReadMilliVolts(int p); void analogWrite(int p, int v);
void analogReadResolution(int bits); void analogSetAttenuation(int a);
#define ADC_11db 3
#define ADC_0db 0
int touchRead(int p); void dacWrite(int p, int v);
unsigned long millis(); unsigned long micros(); void delay(uint32_t ms); void delayMicroseconds(uint32_t us); void yield();
unsigned long pulseIn(int p, int v, unsigned long limite = 1000000UL);
void tone(int p, unsigned f, unsigned long d = 0); void noTone(int p);
void shiftOut(int d, int c, int ordem, uint8_t v); uint8_t shiftIn(int d, int c, int ordem);
long random(long a); long random(long a, long b); void randomSeed(unsigned long s); uint32_t esp_random();
long map(long x, long a, long b, long c, long d);
void attachInterrupt(int p, std::function<void()> f, int modo); void detachInterrupt(int p);
#define digitalPinToInterrupt(p) (p)
inline void interrupts() {} inline void noInterrupts() {}
bool ledcAttach(uint8_t p, uint32_t freq, uint8_t bits); bool ledcWrite(uint8_t p, uint32_t duty);
uint32_t ledcWriteTone(uint8_t p, uint32_t freq); bool ledcDetach(uint8_t p); uint32_t ledcRead(uint8_t p);

class String {
  std::string s;
  static std::string num(unsigned long long v, int base) { if (!v) return "0"; std::string r; while (v) { int d = v % base; r += d < 10 ? '0' + d : 'A' + d - 10; v /= base; } std::reverse(r.begin(), r.end()); return r; }
public:
  String() {} String(const char *c) : s(c ? c : "") {} String(const std::string &c) : s(c) {}
  explicit String(char c) : s(1, c) {}
  explicit String(int v, int b = 10) : s(v < 0 && b == 10 ? "-" + num(-(long long)v, b) : num((unsigned)v, b)) {}
  explicit String(long v, int b = 10) : s(v < 0 && b == 10 ? "-" + num(-(long long)v, b) : num((unsigned long)v, b)) {}
  explicit String(long long v, int b = 10) : s(v < 0 ? "-" + num(-v, b) : num(v, b)) {}
  explicit String(unsigned char v, int b = 10) : s(num(v, b)) {} explicit String(unsigned v, int b = 10) : s(num(v, b)) {}
  explicit String(unsigned long v, int b = 10) : s(num(v, b)) {} explicit String(unsigned long long v, int b = 10) : s(num(v, b)) {}
  explicit String(double v, int c = 2) { char t[64]; snprintf(t, 64, "%.*f", c, v); s = t; }
  explicit String(float v, int c = 2) : String((double)v, c) {}
  const char *c_str() const { return s.c_str(); } unsigned length() const { return s.size(); }
  bool isEmpty() const { return s.empty(); } bool reserve(unsigned n) { s.reserve(n); return true; } void clear() { s.clear(); }
  const std::string &std() const { return s; }
  String &operator+=(const String &o) { s += o.s; return *this; } String &operator+=(const char *o) { if (o) s += o; return *this; }
  String &operator+=(char c) { s += c; return *this; }
  template <class T, class = std::enable_if_t<std::is_arithmetic_v<T>>> String &operator+=(T v) { s += String(v).s; return *this; }
  bool concat(const String &o) { s += o.s; return true; } bool concat(char c) { s += c; return true; }
  bool operator==(const String &o) const { return s == o.s; } bool operator==(const char *o) const { return s == (o ? o : ""); }
  bool operator!=(const String &o) const { return s != o.s; } bool operator!=(const char *o) const { return !(*this == o); }
  bool operator<(const String &o) const { return s < o.s; } bool operator>(const String &o) const { return s > o.s; }
  bool equals(const String &o) const { return s == o.s; }
  bool equalsIgnoreCase(const String &o) const { String a = *this, b = o; a.toLowerCase(); b.toLowerCase(); return a == b; }
  char operator[](unsigned i) const { return i < s.size() ? s[i] : 0; } char &operator[](unsigned i) { return s[i]; } char charAt(unsigned i) const { return (*this)[i]; }
  void setCharAt(unsigned i, char c) { if (i < s.size()) s[i] = c; }
  int indexOf(char c, unsigned d = 0) const { auto p = s.find(c, d); return p == s.npos ? -1 : (int)p; }
  int indexOf(const String &c, unsigned d = 0) const { auto p = s.find(c.s, d); return p == s.npos ? -1 : (int)p; }
  int lastIndexOf(char c) const { auto p = s.rfind(c); return p == s.npos ? -1 : (int)p; }
  String substring(unsigned a) const { return a >= s.size() ? String() : String(s.substr(a)); }
  String substring(unsigned a, unsigned b) const { if (a > b) std::swap(a, b); return a >= s.size() ? String() : String(s.substr(a, b - a)); }
  bool startsWith(const String &o) const { return s.rfind(o.s, 0) == 0; }
  bool endsWith(const String &o) const { return s.size() >= o.s.size() && s.compare(s.size() - o.s.size(), o.s.size(), o.s) == 0; }
  void trim() { size_t a = 0, b = s.size(); while (a < b && isspace((unsigned char)s[a])) a++; while (b > a && isspace((unsigned char)s[b - 1])) b--; s = s.substr(a, b - a); }
  void toLowerCase() { for (auto &c : s) c = tolower(c); } void toUpperCase() { for (auto &c : s) c = toupper(c); }
  void replace(const String &a, const String &b) { if (a.s.empty()) return; size_t p = 0; while ((p = s.find(a.s, p)) != s.npos) { s.replace(p, a.s.size(), b.s); p += b.s.size(); } }
  void remove(unsigned i, unsigned n = 1u << 30) { if (i < s.size()) s.erase(i, n); }
  long toInt() const { return atol(s.c_str()); } float toFloat() const { return atof(s.c_str()); } double toDouble() const { return atof(s.c_str()); }
  void toCharArray(char *b, unsigned n) const { strncpy(b, s.c_str(), n); if (n) b[n - 1] = 0; }
};
inline String operator+(const String &a, const String &b) { String r = a; r += b; return r; }
inline String operator+(const String &a, const char *b) { String r = a; r += b; return r; }
inline String operator+(const char *a, const String &b) { String r(a); r += b; return r; }
inline String operator+(const String &a, char b) { String r = a; r += b; return r; }
template <class T, class = std::enable_if_t<std::is_arithmetic_v<T> && !std::is_same_v<T, char>>> inline String operator+(const String &a, T b) { return a + String(b); }

class Print; 
class Printable { public: virtual String paraTexto() const = 0; };
class Print {
public:
  virtual size_t write(const uint8_t *b, size_t n) = 0; virtual ~Print() {}
  size_t write(uint8_t c) { return write(&c, 1); } size_t write(const char *s) { return write((const uint8_t *)s, strlen(s)); }
  size_t print(const char *s) { return s ? write(s) : 0; } size_t print(const String &s) { return write((const uint8_t *)s.c_str(), s.length()); }
  size_t print(char c) { return write((uint8_t)c); } size_t print(bool v) { return print((int)v); }
  size_t print(int v, int b = 10) { return print(String(v, b)); } size_t print(unsigned v, int b = 10) { return print(String(v, b)); }
  size_t print(long v, int b = 10) { return print(String(v, b)); } size_t print(unsigned long v, int b = 10) { return print(String(v, b)); }
  size_t print(unsigned char v, int b = 10) { return print(String(v, b)); } size_t print(unsigned long long v, int b = 10) { return print(String(v, b)); }
  size_t print(double v, int c = 2) { return print(String(v, c)); } size_t print(const Printable &p) { return print(p.paraTexto()); }
  size_t println() { return write("\r\n"); }
  template <class T> size_t println(const T &v) { size_t n = print(v); return n + println(); }
  template <class T> size_t println(const T &v, int f) { size_t n = print(v, f); return n + println(); }
  size_t printf(const char *f, ...) __attribute__((format(printf, 2, 3)));
  virtual void flush() {}
};
class Stream : public Print {
public:
  virtual int available() = 0; virtual int read() = 0; virtual int peek() { return -1; }
  void setTimeout(unsigned long t) { espera = t; }
  String readStringUntil(char fim); String readString(); long parseInt(); float parseFloat();
protected: unsigned long espera = 1000; int lerComEspera();
};
class HardwareSerial : public Stream {
public:
  void begin(unsigned long, int = 0, int = -1, int = -1) {} void end() {} using Print::write;
  size_t write(const uint8_t *b, size_t n) override; int available() override; int read() override; int peek() override; operator bool() const { return true; }
};
extern HardwareSerial Serial;

class IPAddress : public Printable { uint8_t b[4]; public: IPAddress(int a = 0, int c = 0, int d = 0, int e = 0) { b[0] = a; b[1] = c; b[2] = d; b[3] = e; }
  uint8_t operator[](int i) const { return b[i]; } String toString() const { char t[20]; snprintf(t, 20, "%d.%d.%d.%d", b[0], b[1], b[2], b[3]); return t; } String paraTexto() const override { return toString(); } };

struct EspClass { const char *getChipModel() { return "ESP32-D0WD-V3"; } int getChipCores() { return 2; } uint32_t getCpuFreqMHz() { return 240; } int getChipRevision() { return 301; }
  uint32_t getFlashChipSize() { return 4194304; } uint32_t getFreeHeap(); uint32_t getMinFreeHeap(); uint32_t getHeapSize() { return 380000; } uint64_t getEfuseMac() { return 0xA1FA15CAF0ULL; } void restart(); };
extern EspClass ESP;

// ---- FreeRTOS ----
typedef uint32_t TickType_t; typedef int BaseType_t; typedef unsigned UBaseType_t; typedef void (*TaskFunction_t)(void *);
struct Tarefa; typedef Tarefa *TaskHandle_t; struct Fila; typedef Fila *QueueHandle_t; typedef Fila *SemaphoreHandle_t;
#define pdTRUE 1
#define pdFALSE 0
#define pdPASS 1
#define portMAX_DELAY 0xffffffffUL
#define portTICK_PERIOD_MS 1
#define pdMS_TO_TICKS(x) ((TickType_t)(x))
#define tskIDLE_PRIORITY 0
BaseType_t xTaskCreate(TaskFunction_t f, const char *nome, uint32_t pilha, void *arg, UBaseType_t prio, TaskHandle_t *h);
BaseType_t xTaskCreatePinnedToCore(TaskFunction_t f, const char *nome, uint32_t pilha, void *arg, UBaseType_t prio, TaskHandle_t *h, int nucleo);
void vTaskDelay(TickType_t t); void vTaskDelete(TaskHandle_t t); TickType_t xTaskGetTickCount(); void vTaskDelayUntil(TickType_t *ant, TickType_t p); int xPortGetCoreID();
QueueHandle_t xQueueCreate(UBaseType_t n, UBaseType_t tam); BaseType_t xQueueSend(QueueHandle_t q, const void *v, TickType_t t); BaseType_t xQueueReceive(QueueHandle_t q, void *v, TickType_t t);
UBaseType_t uxQueueMessagesWaiting(QueueHandle_t q);
#define xQueueSendFromISR(q, v, w) xQueueSend(q, v, 0)
SemaphoreHandle_t xSemaphoreCreateMutex(); SemaphoreHandle_t xSemaphoreCreateBinary(); BaseType_t xSemaphoreTake(SemaphoreHandle_t s, TickType_t t); BaseType_t xSemaphoreGive(SemaphoreHandle_t s);

// ---- temporizador, sono e reinício ----
struct hw_timer_t { std::function<void()> f; double hz = 1e6, prox = -1, periodo = 0; bool repete = false; uint64_t restam = 0; };
hw_timer_t *timerBegin(uint32_t hz); void timerAttachInterrupt(hw_timer_t *t, void (*f)()); void timerAlarm(hw_timer_t *t, uint64_t v, bool repete, uint64_t n); void timerEnd(hw_timer_t *t);
typedef enum { GPIO_NUM_0 = 0, GPIO_NUM_2 = 2, GPIO_NUM_4 = 4, GPIO_NUM_12 = 12, GPIO_NUM_13 = 13, GPIO_NUM_14 = 14, GPIO_NUM_15 = 15, GPIO_NUM_25 = 25, GPIO_NUM_26 = 26, GPIO_NUM_27 = 27, GPIO_NUM_32 = 32, GPIO_NUM_33 = 33, GPIO_NUM_34 = 34, GPIO_NUM_35 = 35, GPIO_NUM_36 = 36, GPIO_NUM_39 = 39 } gpio_num_t;
enum { ESP_SLEEP_WAKEUP_UNDEFINED = 0, ESP_SLEEP_WAKEUP_EXT0 = 2, ESP_SLEEP_WAKEUP_EXT1 = 3, ESP_SLEEP_WAKEUP_TIMER = 4, ESP_SLEEP_WAKEUP_TOUCHPAD = 5 };
typedef int esp_sleep_wakeup_cause_t;
int esp_sleep_get_wakeup_cause(); int esp_sleep_enable_timer_wakeup(uint64_t us); int esp_sleep_enable_ext0_wakeup(gpio_num_t p, int nivel); void esp_deep_sleep_start(); inline void esp_deep_sleep(uint64_t us) { esp_sleep_enable_timer_wakeup(us); esp_deep_sleep_start(); }
enum esp_reset_reason_t { ESP_RST_UNKNOWN, ESP_RST_POWERON, ESP_RST_EXT, ESP_RST_SW, ESP_RST_PANIC, ESP_RST_INT_WDT, ESP_RST_TASK_WDT, ESP_RST_WDT, ESP_RST_DEEPSLEEP, ESP_RST_BROWNOUT };
esp_reset_reason_t esp_reset_reason();
bool getLocalTime(struct tm *t, uint32_t ms = 5000); void configTzTime(const char *tz, const char *a, const char *b = 0, const char *c = 0); void configTime(long gmt, int verao, const char *a, const char *b = 0, const char *c = 0);
void setup(); void loop();
