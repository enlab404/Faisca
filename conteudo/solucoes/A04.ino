// A04 - Semáforo
// ordem dos pinos: vermelho, amarelo, verde
const int RUA1[3] = {10, 9, 8};
const int RUA2[3] = {7, 6, 5};

void mostra(const int rua[], int aceso) {
  for (int i = 0; i < 3; i++) digitalWrite(rua[i], i == aceso);
}

void passagem(const int livre[], const int parada[]) {
  mostra(parada, 0);
  mostra(livre, 2);
  delay(5000);
  mostra(livre, 1);
  delay(2000);
  mostra(livre, 0);
  delay(500);           // as duas em vermelho, por seguranca
}

void setup() {
  for (int i = 0; i < 3; i++) {
    pinMode(RUA1[i], OUTPUT);
    pinMode(RUA2[i], OUTPUT);
  }
}

void loop() {
  passagem(RUA1, RUA2);
  passagem(RUA2, RUA1);
}
