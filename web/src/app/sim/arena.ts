/** Chão visto de cima, 200 x 140 cm: o robô anda conforme os motores e os sensores leem este mundo. */
export const PISTA = (t: number): [number, number] => [100 + 68 * Math.cos(t) + 9 * Math.cos(3 * t), 70 + 42 * Math.sin(t) - 8 * Math.sin(2 * t)];
export const CAIXAS: [number, number, number, number][] = [[60, 18, 18, 24], [128, 88, 28, 16], [30, 92, 16, 22], [150, 30, 14, 18]];
const pontos = Array.from({ length: 400 }, (_, i) => PISTA(i / 400 * Math.PI * 2));
export class Arena {
  x = 100; y = 70; a = 0; bateu = false; rastro: number[] = [];
  constructor(public tipo: string) { this.volta(); }
  volta() { this.rastro = []; if (this.tipo === 'linha') { const [x, y] = PISTA(1.2), [u, v] = PISTA(1.25); this.x = x; this.y = y; this.a = Math.atan2(v - y, u - x); } else { this.x = 100; this.y = 62; this.a = 0; } }
  private livre(x: number, y: number) { const r = 8; if (x < r || y < r || x > 200 - r || y > 140 - r) return false; return this.tipo !== 'obstaculos' || !CAIXAS.some(([a, b, w, h]) => x > a - r && x < a + w + r && y > b - r && y < b + h + r); }
  passo([e, d]: number[], dt: number) { const s = Math.min(dt, 100000) / 1e6, n = 6; for (let i = 0; i < n; i++) { const v = (e + d) / 2 * 38, g = (e - d) * 38 / 13; this.a += g * s / n; const x = this.x + Math.cos(this.a) * v * s / n, y = this.y + Math.sin(this.a) * v * s / n; this.bateu = !this.livre(x, y); if (!this.bateu) { this.x = x; this.y = y; } else if (this.livre(x, this.y)) this.x = x; else if (this.livre(this.x, y)) this.y = y; } const u = this.rastro.slice(-2); if (!u.length || Math.hypot(u[0] - this.x, u[1] - this.y) > 2) { this.rastro.push(Math.round(this.x), Math.round(this.y)); if (this.rastro.length > 600) this.rastro.splice(0, 2); } }
  /** O som do HC-SR04 se abre em cone: vale o eco mais próximo. */
  distancia(servo: number) { return Math.min(...[-20, -10, 0, 10, 20].map(g => this.raio(servo + g))); }
  private raio(servo: number) { const a = this.a - (servo - 90) * Math.PI / 180; for (let d = 0; d < 250; d += 1) { const x = this.x + Math.cos(a) * (d + 8), y = this.y + Math.sin(a) * (d + 8); if (x < 0 || y < 0 || x > 200 || y > 140 || (this.tipo === 'obstaculos' && CAIXAS.some(([p, q, w, h]) => x > p && x < p + w && y > q && y < q + h))) return Math.max(2, d); } return 300; }
  linha(lado: number) { const x = this.x + Math.cos(this.a) * 9 - Math.sin(this.a) * 2 * lado, y = this.y + Math.sin(this.a) * 9 + Math.cos(this.a) * 2 * lado; let m = 1e9; for (const [p, q] of pontos) m = Math.min(m, Math.hypot(p - x, q - y)); return Math.min(1, Math.max(0, 1 - (m - 1) / 2.2)); }
  foto() { return { x: this.x, y: this.y, a: this.a, tipo: this.tipo, bateu: this.bateu, rastro: this.rastro }; }
}
