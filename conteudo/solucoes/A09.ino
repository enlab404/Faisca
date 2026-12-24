// A09 - Contador binário
const int leds[4] = {2, 3, 4, 5};

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 4; i++) pinMode(leds[i], OUTPUT);
}

void loop() {
  for (int n = 15; n >= 0; n--) {
    for (int bit = 0; bit < 4; bit++) {
      digitalWrite(leds[bit], bitRead(n, bit));
    }
    Serial.print(n);
    Serial.print(" = ");
    Serial.print(n, BIN);
    Serial.print(" = ");
    Serial.println(n, HEX);
    delay(1000);
  }
}
