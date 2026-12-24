#pragma once
#include <Arduino.h>
enum wl_status_t { WL_IDLE_STATUS = 0, WL_NO_SSID_AVAIL = 1, WL_SCAN_COMPLETED = 2, WL_CONNECTED = 3, WL_CONNECT_FAILED = 4, WL_CONNECTION_LOST = 5, WL_DISCONNECTED = 6 };
enum wifi_mode_t { WIFI_OFF = 0, WIFI_STA = 1, WIFI_AP = 2, WIFI_AP_STA = 3 };
struct WiFiClass { void mode(wifi_mode_t) {} void begin(const char *rede, const char *senha = 0); wl_status_t status(); void disconnect(bool = false, bool = false); void reconnect() {} void setSleep(bool) {} void setAutoReconnect(bool) {} void setHostname(const char *) {}
  IPAddress localIP(); String SSID(); String SSID(int i); int RSSI(); int RSSI(int i); int channel(int i = 0); int encryptionType(int i) { return i == 3 ? 0 : 3; } int scanNetworks(); void scanDelete() {} String macAddress() { return "A1:FA:15:CA:F0:32"; }
  bool softAP(const char *rede, const char *senha = 0); IPAddress softAPIP() { return IPAddress(192, 168, 4, 1); } int softAPgetStationNum(); void softAPdisconnect(bool = false) {} };
extern WiFiClass WiFi;
