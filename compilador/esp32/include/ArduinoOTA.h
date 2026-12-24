#pragma once
#include <WiFi.h>
enum ota_error_t { OTA_AUTH_ERROR, OTA_BEGIN_ERROR, OTA_CONNECT_ERROR, OTA_RECEIVE_ERROR, OTA_END_ERROR };
struct ArduinoOTAClass { void setHostname(const char *) {} void setPassword(const char *) {} void setPort(int) {} void onStart(std::function<void()>) {} void onEnd(std::function<void()>) {} void onProgress(std::function<void(unsigned, unsigned)>) {} void onError(std::function<void(ota_error_t)>) {} void begin() {} void handle() {} }; extern ArduinoOTAClass ArduinoOTA;
