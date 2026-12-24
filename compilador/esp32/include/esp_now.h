#pragma once
#include <Arduino.h>
struct esp_now_peer_info_t { uint8_t peer_addr[6]; uint8_t lmk[16]; uint8_t channel; int ifidx; bool encrypt; void *priv; }; struct esp_now_recv_info_t { uint8_t *src_addr; uint8_t *des_addr; void *rx_ctrl; };
typedef void (*esp_now_recv_cb_t)(const esp_now_recv_info_t *, const uint8_t *, int);
esp_err_t esp_now_init(); esp_err_t esp_now_add_peer(const esp_now_peer_info_t *); esp_err_t esp_now_send(const uint8_t *a, const uint8_t *d, size_t n); esp_err_t esp_now_register_recv_cb(esp_now_recv_cb_t f);
