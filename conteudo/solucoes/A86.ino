// A86 - Simulador de conta de luz
float gasto(float watts, float horas) { return watts / 1000 * horas; }

void setup() {
  Serial.begin(115200);
  float chuveiro = gasto(5500, 0.25);    // 15 minutos
  float lampada = gasto(9, 5);
  Serial.printf("chuveiro: %.3f kWh\n", chuveiro);
  Serial.printf("lampada: %.3f kWh\n", lampada);
  Serial.printf("o chuveiro gasta %.0f vezes mais\n", chuveiro / lampada);
}

void loop() {}
