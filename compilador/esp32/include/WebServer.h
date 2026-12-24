#pragma once
#include <WiFi.h>
#include <LittleFS.h>
enum HTTPMethod { HTTP_ANY = 0, HTTP_GET = 1, HTTP_POST = 2, HTTP_PUT = 3, HTTP_DELETE = 4 };
class WebServer { struct Rota { String uri; int m; std::function<void()> f; }; std::vector<Rota> rotas; std::function<void()> nada; std::vector<std::pair<String, String>> args_, cab; int id = -1, metodo = 1; String caminho; bool ligado = false; bool respondeu = false;
  void enviaBin(int c, const char *t, const char *b, size_t n);
public: WebServer(int = 80) {} void on(const String &u, std::function<void()> f) { rotas.push_back({u, HTTP_ANY, f}); } void on(const String &u, HTTPMethod m, std::function<void()> f) { rotas.push_back({u, m, f}); }
  void onNotFound(std::function<void()> f) { nada = f; } void begin(); void handleClient(); void close() { ligado = false; } void stop() { ligado = false; }
  void send(int c, const char *t = "text/plain", const String &b = String()) { enviaBin(c, t, b.c_str(), b.length()); } void send(int c, const String &t, const String &b) { send(c, t.c_str(), b); } void send_P(int c, const char *t, const char *b) { send(c, t, b); }
  void sendHeader(const String &n, const String &v, bool = false) { cab.push_back({n, v}); } bool hasArg(const String &n); String arg(const String &n); String arg(int i) { return i < (int)args_.size() ? args_[i].second : String(); } int args() { return args_.size(); }
  String argName(int i) { return i < (int)args_.size() ? args_[i].first : String(); } String uri() { return caminho; } HTTPMethod method() { return (HTTPMethod)metodo; }
  size_t streamFile(File &f, const String &t); };
