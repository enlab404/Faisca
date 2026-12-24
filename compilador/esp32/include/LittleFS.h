#pragma once
#include <Arduino.h>
#define FILE_READ "r"
#define FILE_WRITE "w"
#define FILE_APPEND "a"
class File : public Stream { struct D { std::string nome, b; size_t p = 0; bool sujo = false; }; std::shared_ptr<D> d; public: File() {} File(const char *n, std::string b, bool fim) { d = std::make_shared<D>(); d->nome = n; d->b = b; (void)fim; }
  operator bool() const { return !!d; } using Print::write; size_t write(const uint8_t *b, size_t n) override { if (!d) return 0; d->b.append((const char *)b, n); d->sujo = true; return n; }
  int available() override { return d ? d->b.size() - d->p : 0; } int read() override { return d && d->p < d->b.size() ? (uint8_t)d->b[d->p++] : -1; } int peek() override { return d && d->p < d->b.size() ? (uint8_t)d->b[d->p] : -1; }
  size_t size() const { return d ? d->b.size() : 0; } const char *name() const { return d ? d->nome.c_str() + 1 : ""; } bool seek(size_t p) { if (d) d->p = p; return true; } size_t position() { return d ? d->p : 0; } void flush() override; void close() { flush(); d.reset(); } const std::string &tudo() const { return d->b; } };
struct FSClass { bool begin(bool = false) { return true; } File open(const char *n, const char *m = "r"); File open(const String &n, const char *m = "r") { return open(n.c_str(), m); } bool exists(const char *n); bool exists(const String &n) { return exists(n.c_str()); } bool remove(const char *n); bool rename(const char *a, const char *b); size_t usedBytes(); size_t totalBytes() { return 1441792; } bool format(); };
extern FSClass LittleFS;
