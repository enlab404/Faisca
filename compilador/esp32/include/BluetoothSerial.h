#pragma once
#include <Arduino.h>
class BluetoothSerial : public Stream { public: bool begin(const char *n = "ESP32", bool = false); bool begin(const String &n) { return begin(n.c_str()); } void end() {} bool hasClient(); bool connected(int = 0) { return hasClient(); } using Print::write; size_t write(const uint8_t *b, size_t n) override; int available() override; int read() override; };
