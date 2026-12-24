#pragma once
#include <Arduino.h>
struct esp_task_wdt_config_t { uint32_t timeout_ms; uint32_t idle_core_mask; bool trigger_panic; };
esp_err_t esp_task_wdt_init(const esp_task_wdt_config_t *c); esp_err_t esp_task_wdt_reconfigure(const esp_task_wdt_config_t *c); esp_err_t esp_task_wdt_add(TaskHandle_t); esp_err_t esp_task_wdt_reset();
