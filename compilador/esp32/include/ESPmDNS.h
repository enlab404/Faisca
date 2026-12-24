#pragma once
#include <WiFi.h>
struct MDNSResponder { bool begin(const char *n); void addService(const char *, const char *, int) {} void end() {} }; extern MDNSResponder MDNS;
