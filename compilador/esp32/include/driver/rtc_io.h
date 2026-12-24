#pragma once
#include <Arduino.h>
esp_err_t rtc_gpio_pullup_en(gpio_num_t p); inline esp_err_t rtc_gpio_pulldown_dis(gpio_num_t) { return 0; } inline esp_err_t rtc_gpio_pullup_dis(gpio_num_t) { return 0; } esp_err_t rtc_gpio_pulldown_en(gpio_num_t p); int rtc_gpio_get_level(gpio_num_t p);
