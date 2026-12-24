"""Descreve as peças de cada missão de robótica (conforme a tabela Montagem da apostila) e gera conteudo/circuitos.json.
O desenho da protoboard e dos fios é calculado pelo site a partir desta lista."""
import json, pathlib
C = {}
def led(p, cor='vermelho', n=None): return dict(t='led', p=p, cor=cor, nome=n)
def leds(ps, cores=None): return [led(p, cores[i] if cores else 'vermelho', f'LED {i+1}') for i, p in enumerate(ps)]
def b(p, n='Botão', cor='vermelho'): return dict(t='botao', p=p, nome=n, cor=cor)
def pot(p, n='Potenciômetro'): return dict(t='pot', p=p, nome=n)
def buz(p): return dict(t='buzzer', p=p)
def ldr(p): return dict(t='ldr', p=p)
def lm(p): return dict(t='lm35', p=p)
def us(t, e, **k): return dict(t='hcsr04', trig=t, echo=e, **k)
def servo(p, n='Servo', fonte=False): return dict(t='servo', p=p, nome=n, fonte=fonte)
seg = dict(t='seg7', p=[2, 3, 4, 5, 6, 7, 8])
lcd = dict(t='lcd', rs=12, e=11, d=[5, 4, 3, 2])
ponte = dict(t='l298', a=[4, 5, 3], b=[7, 8, 6])
def A(n, *p): C[f'A{n:02d}'] = [x for y in p for x in (y if isinstance(y, list) else [y])]
A(1); A(2, led(8)); A(3, led(8)); A(4, led(10, 'vermelho', 'Pare'), led(9, 'amarelo', 'Atenção'), led(8, 'verde', 'Siga'))
A(5, leds(range(2, 8), ['vermelho', 'amarelo', 'verde', 'verde', 'amarelo', 'vermelho'])); A(6, led(9, 'azul')); A(7, led(9, 'amarelo', 'Vela')); A(8, dict(t='rgb', p=[9, 10, 11]))
A(9, [led(2, 'verde', 'vale 1'), led(3, 'verde', 'vale 2'), led(4, 'verde', 'vale 4'), led(5, 'verde', 'vale 8')]); A(10, seg); A(11, seg, buz(12)); A(12, led(8, 'vermelho', 'LED 1'), led(9, 'verde', 'LED 2'))
A(13, b(2), led(8)); A(14, b(2), led(8, 'amarelo'))
A(15, led(10, 'vermelho', 'Carros: pare'), led(9, 'amarelo', 'Carros: atenção'), led(8, 'verde', 'Carros: siga'), led(6, 'vermelho', 'Pedestre: espere'), led(5, 'verde', 'Pedestre: siga'), b(2, 'Atravessar', 'azul'), buz(12))
A(16, seg, b(11, 'Rolar')); A(17, pot('A0'), led(9, 'amarelo')); A(18, pot('A0', 'Guardado'), leds(range(2, 7), ['vermelho', 'amarelo', 'amarelo', 'verde', 'verde'])); A(19, dict(t='pilha', p='A0'))
A(20, led(8), b(2, 'Reagir'), buz(12)); A(21, b(2, 'Botão 1', 'vermelho'), b(3, 'Botão 2', 'amarelo'), b(4, 'Botão 3', 'azul'), led(8, 'verde', 'Abriu'), led(9, 'vermelho', 'Trancado'), buz(12))
A(22, [b(2 + i, n, c) for i, (n, c) in enumerate([('Dó', 'vermelho'), ('Ré', 'amarelo'), ('Mi', 'verde'), ('Sol', 'azul'), ('Lá', 'branco')])], buz(12)); A(23, dict(t='obstaculo', p=2))
A(24, leds(range(2, 6), ['vermelho', 'amarelo', 'verde', 'azul']), [b(6 + i, f'Botão {i+1}', c) for i, c in enumerate(['vermelho', 'amarelo', 'verde', 'azul'])], buz(12))
A(25, ldr('A0'), led(8, 'branco', 'Lâmpada')); A(26, lm('A0')); A(27, dict(t='ntc', p='A0')); A(28, dict(t='dht', p=7)); A(29, us(9, 10)); A(30, us(9, 10), buz(12)); A(31, dict(t='pir', p=2), led(8), buz(12))
A(32, dict(t='solo', p='A0'), led(8, 'verde', 'Tudo bem'), led(9, 'vermelho', 'Com sede')); A(33, dict(t='sondas', p=['A0', 'A1', 'A2']), [led(4, 'vermelho', 'Baixa'), led(5, 'amarelo', 'Média'), led(6, 'verde', 'Cheia')])
A(34, dict(t='som', p=2), led(8, 'amarelo', 'Luz')); A(35, dict(t='tcrt', p='A0')); A(36, dict(t='joystick', x='A0', y='A1', sw=2)); A(37, pot('A0')); A(38, dict(t='rgb', p=[9, 10, 11]), dict(t='ldr', p='A0', colorimetro=True))
A(39, lcd); A(40, lcd, b(7, 'R$ 0,25'), b(8, 'R$ 0,50', 'amarelo'), b(9, 'R$ 1,00', 'verde')); A(41, lcd, b(7, 'Iniciar e pausar', 'verde'), b(8, 'Zerar')); A(42, b(7, 'Depositar', 'verde')); A(43, dict(t='hc595', ds=11, sh=13, st=10))
A(44, dict(t='matriz', din=11, clk=13, cs=10)); A(45, dict(t='teclado', l=[9, 8, 7, 6], c=[5, 4, 3, 2])); A(46, dict(t='ir', p=7), led(8)); A(47, dict(t='rtc', sda='A4', scl='A5')); A(48, ldr('A0'), lm('A1'))
A(49, servo(9)); A(50, servo(9, 'Ombro', True), servo(10, 'Cotovelo', True), pot('A0', 'Mão: ombro'), pot('A1', 'Mão: cotovelo')); A(51, servo(11, 'Base'), us(7, 8, radar=True)); A(52, servo(11, 'Cancela'), us(7, 8), led(4, 'verde', 'Livre'), led(5, 'vermelho', 'Lotado'))
A(53, dict(t='motor', p=9)); A(54, dict(ponte, arena='livre')); A(55, dict(t='passo', p=[8, 9, 10, 11])); A(56, dict(ponte, arena='livre')); A(57, dict(ponte, arena='obstaculos'), servo(10, 'Pescoço'), us(12, 13, robo=True))
A(58, dict(ponte, arena='linha'), dict(t='tcrt', p='A0', nome='Sensor esquerdo', lado=-1), dict(t='tcrt', p='A1', nome='Sensor direito', lado=1)); A(59, dict(t='obstaculo', p=2, moedas=True), servo(9, 'Desvio'))
A(60, dict(t='solo', p='A0'), lm('A1'), ldr('A2'), dict(t='rele', p=7), led(9, 'branco', 'Luz da estufa'))
A(61, led(23, 'azul')); A(62); A(63, led(18, 'azul')); A(64, dict(t='toque', p=4), led(23, 'verde')); A(65, pot(34)); A(66, dict(t='alto', p=25)); A(67, led(18, 'vermelho', 'LED 1'), led(19, 'verde', 'LED 2')); A(68, pot(34), led(18, 'amarelo')); A(69)
A(70, b(27, 'Depositar', 'verde')); A(71); A(72, b(33, 'Acordar'), led(23, 'verde')); A(73); A(74); A(75); A(76); A(77); A(78, led(23, 'branco', 'Luz')); A(79, led(18, 'branco', 'Luz')); A(80, ldr(34)); A(81, pot(34)); A(82); A(83); A(84, pot(34)); A(85, dict(b(27, 'Moeda de R$ 1', 'amarelo'), sensor=True))
A(86, pot(34)); A(87, pot(34)); A(88, led(23)); A(89, pot(34)); A(90, led(23, 'azul')); A(91, ldr(34)); A(92, ldr(34)); A(93); A(94, b(27, 'Travar')); A(95, servo(18, 'Servo', True)); A(96, us(5, 19, divisor=True), buz(18)); A(97, dict(t='pir', p=27)); A(98, lm(34))
A(99, dict(t='obstaculo', p=27, moedas=True, brilho=34)); A(100, dict(b(27, 'Moeda de R$ 1', 'amarelo'), sensor=True), servo(18, 'Tranca', True), led(23, 'verde', 'Aberto'))
C = {k: [{a: v for a, v in p.items() if v is not None and v is not False} for p in ps] for k, ps in C.items()}
out = pathlib.Path(__file__).parent.parent / 'conteudo'
json.dump(C, open(out / 'circuitos.json', 'w'), ensure_ascii=False, indent=0)
# acertos de três linhas do gabarito que a quebra de página do PDF juntou
f = out / 'missoes_base.json'; d = json.load(open(f)); M = {m['id']: m for m in d['missoes']}
def acerta(k, r, p): M[k]['resposta'], M[k]['porque'] = r, p
acerta('A52', 'O carro pode ainda estar embaixo', 'O sensor confirma que a área está livre.')
acerta('P40', 'Descartar e contar quantas foram', 'Saber quanto se perdeu diz se os dados são confiáveis.')
acerta('P75', 'Não é melhor que chutar a média', 'R² mede o ganho sobre a média.')
json.dump(d, open(f, 'w'), ensure_ascii=False, indent=1)
print(len(C), 'circuitos')
