#!/bin/bash
# Compila o núcleo uma vez, na criação da imagem.
set -e
cd "$(dirname "$0")"
FLAGS="-O1 -std=gnu++20 -fno-exceptions -fno-rtti -fno-finite-loops -Iinclude -w"
em++ $FLAGS -c nucleo.cpp -o nucleo.o
echo '#include <Arduino.h>
void setup(){} void loop(){}' > /tmp/t.cpp
em++ $FLAGS /tmp/t.cpp nucleo.o -o /tmp/t.js -sASYNCIFY -sASYNCIFY_STACK_SIZE=65536 -sMODULARIZE -sEXPORT_NAME=FaiscaESP -sENVIRONMENT=worker,node -sSINGLE_FILE -sALLOW_MEMORY_GROWTH -sEXPORTED_FUNCTIONS=_main,_malloc,_free
ls -la /tmp/t.js
