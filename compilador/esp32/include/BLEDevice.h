#pragma once
#include <Arduino.h>
class BLEServer; class BLEUUID { public: String s; BLEUUID(const char *c) : s(c) {} };
class BLEDescriptor { public: virtual ~BLEDescriptor() {} void setValue(const char *) {} };
class BLECharacteristic { public: String uuid, v; enum { PROPERTY_READ = 1, PROPERTY_WRITE = 2, PROPERTY_NOTIFY = 4, PROPERTY_INDICATE = 8 }; void addDescriptor(BLEDescriptor *) {} void setValue(const String &s) { v = s; } void setValue(const char *s) { v = s; } void setValue(int n) { v = String(n); } String getValue() { return v; } void notify(); };
class BLEService { public: String uuid; BLECharacteristic *createCharacteristic(const char *u, uint32_t) { auto *c = new BLECharacteristic; c->uuid = u; return c; } void start() {} };
class BLEServerCallbacks { public: virtual ~BLEServerCallbacks() {} virtual void onConnect(BLEServer *) {} virtual void onDisconnect(BLEServer *) {} };
class BLEServer { public: BLEServerCallbacks *cb = 0; void setCallbacks(BLEServerCallbacks *c) { cb = c; } BLEService *createService(const char *u) { auto *s = new BLEService; s->uuid = u; return s; } };
class BLEAdvertising { public: void addServiceUUID(const char *) {} void setScanResponse(bool) {} void start() {} };
struct BLEDevice { static void init(const char *n); static BLEServer *createServer(); static BLEAdvertising *getAdvertising() { static BLEAdvertising a; return &a; } static void startAdvertising() {} };
