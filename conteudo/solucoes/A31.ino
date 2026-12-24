// A31 - Alarme de presença (PIR)
const int PIR = 2, LED = 8, BUZZER = 12;
bool antes = false;
int visitas = 0;
unsigned long anterior = 0;

void setup() {
  pinMode(PIR, INPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Estabilizando por 30 s...");
  delay(30000);
  Serial.println("Vigiando");
}

void loop() {
  bool agora = digitalRead(PIR);
  digitalWrite(LED, agora);
  if (agora && !antes) {
    visitas++;
    if (anterior && millis() - anterior < 10000) tone(BUZZER, 900, 400);
    anterior = millis();
    Serial.print("Movimento numero ");
    Serial.println(visitas);
  }
  antes = agora;
  delay(50);
}
