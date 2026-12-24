#pragma once
#include <WiFi.h>
class HTTPClient { String url, corpo; std::string cab; unsigned limite = 5000; int vai(const char *m, const String &b); public: bool begin(const String &u) { url = u; return true; } void setTimeout(unsigned t) { limite = t; } void setConnectTimeout(int) {} void addHeader(const String &a, const String &b) { cab += (a + ": " + b + "\n").std(); }
  int GET() { return vai("GET", ""); } int POST(const String &b) { return vai("POST", b); } int PUT(const String &b) { return vai("PUT", b); } String getString() { return corpo; } int getSize() { return corpo.length(); } void end() {} static String errorToString(int) { return "conexao recusada"; } };
#define HTTP_CODE_OK 200
