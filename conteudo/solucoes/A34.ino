// A34 - Palmas que acendem a luz
const int SOM = 2, LED = 8;
int palmas = 0;
unsigned long ultima = 0;
bool ligado = false;

void setup() {
  pinMode(SOM, INPUT);
  pinMode(LED, OUTPUT);
}

void loop() {
  if (digitalRead(SOM) == LOW && millis() - ultima > 150) {
    palmas++;
    ultima = millis();
  }
  if (palmas > 0 && millis() - ultima > 700) {   // a serie acabou
    if (palmas == 2) ligado = !ligado;
    if (palmas == 3) ligado = false;
    digitalWrite(LED, ligado);
    palmas = 0;
  }
}
