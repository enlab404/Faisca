// A16 - Dado eletrônico
const int SORTEIOS = 600;
int vezes[7] = {0};

void setup() {
  Serial.begin(9600);
  randomSeed(analogRead(A5));
  for (int i = 0; i < SORTEIOS; i++) vezes[random(1, 7)]++;
  int soma = 0;
  for (int face = 1; face <= 6; face++) {
    Serial.print("Face ");
    Serial.print(face);
    Serial.print(": ");
    Serial.println(vezes[face]);
    soma += vezes[face];
  }
  Serial.print("Soma: ");
  Serial.println(soma);
}

void loop() {}
