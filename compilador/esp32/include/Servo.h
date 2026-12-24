#pragma once
#include <Arduino.h>
class Servo { int p = -1, us = 1500; public: int attach(int pino, int = 500, int = 2400) { p = pino; ledcAttach(p, 50, 16); return 1; } void detach() { if (p >= 0) ledcDetach(p); p = -1; } bool attached() { return p >= 0; } void writeMicroseconds(int u) { us = u; if (p >= 0) ledcWrite(p, (uint32_t)(u / 20000.0 * 65535)); } void write(int g) { writeMicroseconds(544 + constrain(g, 0, 180) * (2400 - 544) / 180); } int read() { return (us - 544) * 180 / (2400 - 544); } };
