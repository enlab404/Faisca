// A08 - Misturador de cores RGB
const int R = 9, G = 10, B = 11;

void cor(int r, int g, int b) {
  analogWrite(R, r);
  analogWrite(G, g);
  analogWrite(B, b);
}

void setup() {
  pinMode(R, OUTPUT);
  pinMode(G, OUTPUT);
  pinMode(B, OUTPUT);
}

void loop() {
  for (int i = 0; i <= 255; i++) {
    cor(255 - i, 0, i);
    delay(12);                 // 256 x 12 ms = 3 s
  }
  delay(500);
}
