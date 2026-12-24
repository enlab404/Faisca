// A17 - Dimmer com potenciômetro
const int POT = A0, LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int leitura = analogRead(POT);                 // 0 a 1023
  int brilho = map(leitura, 0, 1023, 255, 0);
  analogWrite(LED, brilho);
  Serial.print(leitura);
  Serial.print(" -> ");
  Serial.println(brilho);
  delay(50);
}
