import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router'; import { Api } from '../nucleo/api';
const ESTILO = `:host{display:block;max-width:480px;margin:2vh auto;width:100%}section{display:flex;flex-direction:column;gap:16px}ul{margin:0;padding-left:20px;display:grid;gap:8px}`;

@Component({ selector: 'fz-recuperar', imports: [RouterLink], changeDetection: ChangeDetectionStrategy.OnPush, styles: ESTILO,
  template: `<section class="cartao"><h1>Esqueci minha senha</h1>
    @if (!temEmail()) { <p class="nota aviso">O envio de e-mails ainda não está ligado neste servidor. Fale com quem cuida do Faísca para você.</p> }
    @else if (pediu()) { <div class="nota ok" role="status"><p>Se a conta existir e tiver um e-mail, o link para criar a senha nova chega em alguns minutos. Ele vale por 1 hora.</p><p>Não chegou? Olhe a caixa de spam.</p></div><button type="button" class="btn" (click)="pediu.set(false)">Pedir de novo</button> }
    @else { <form #f class="pilha" (submit)="$event.preventDefault(); envia(f)"><label class="campo">Nome de usuário ou e-mail<input name="quem" required maxlength="200" autocapitalize="none" autocomplete="username" spellcheck="false"><small>Se você esqueceu o nome de usuário, use o e-mail: ele vai escrito na mensagem.</small></label>
      @if (erro()) { <p class="nota erro" role="alert">{{ erro() }}</p> }<button class="btn forte" [disabled]="indo()">{{ indo() ? 'Um instante…' : 'Receber o link' }}</button></form> }
    <h2>Não tem e-mail na conta?</h2><ul><li>Se você tem menos de 18 anos, peça ao responsável que autorizou sua conta. Ele cria uma senha nova na página Família.</li><li>Nos outros casos, fale com quem cuida do Faísca para você.</li></ul><a routerLink="/entrar">Voltar para Entrar</a></section>` })
export class Recuperar {
  private api = inject(Api); temEmail = signal(true); constructor() { this.api.get('cadastro').then(c => this.temEmail.set(c.email)).catch(() => {}); }
  pediu = signal(false); erro = signal(''); indo = signal(false);
  async envia(f: HTMLFormElement) { this.indo.set(true); this.erro.set(''); try { await this.api.post('recuperar-senha', Object.fromEntries(new FormData(f))); this.pediu.set(true); } catch (e: any) { this.erro.set(e.message); } finally { this.indo.set(false); } }
}

@Component({ selector: 'fz-nova-senha', imports: [RouterLink], changeDetection: ChangeDetectionStrategy.OnPush, styles: ESTILO,
  template: `<section class="cartao"><h1>Criar senha nova</h1>
    @if (login()) { <p class="nota ok" role="status">Pronto! A senha da conta <b>{{ login() }}</b> mudou. Todos os aparelhos precisam entrar de novo.</p><a class="btn forte" routerLink="/entrar">Entrar</a> }
    @else if (!token || venceu()) { <p class="nota erro" role="alert">{{ venceu() ? erro() : 'Este endereço está incompleto. Abra de novo o link que chegou no e-mail.' }}</p><a class="btn forte" routerLink="/recuperar-senha">Pedir outro link</a> }
    @else { <form #f class="pilha" (submit)="$event.preventDefault(); envia(f)"><label class="campo">Senha nova<input type="password" name="senha" required minlength="6" maxlength="72" autocomplete="new-password"><small>Pelo menos 6 caracteres.</small></label><label class="campo">Repita a senha nova<input type="password" name="outra" required minlength="6" maxlength="72" autocomplete="new-password"></label>
      @if (erro()) { <p class="nota erro" role="alert">{{ erro() }}</p> }<button class="btn forte" [disabled]="indo()">{{ indo() ? 'Um instante…' : 'Salvar a senha' }}</button></form> }</section>` })
export class NovaSenha {
  private api = inject(Api); token = location.hash.slice(1); login = signal(''); venceu = signal(false); erro = signal(''); indo = signal(false);
  constructor() { if (this.token) history.replaceState(history.state, '', location.pathname); } // o link não fica no histórico do navegador
  async envia(f: HTMLFormElement) { const d = Object.fromEntries(new FormData(f)); if (d['senha'] !== d['outra']) return this.erro.set('As duas senhas estão diferentes.'); this.indo.set(true); this.erro.set(''); try { this.login.set((await this.api.post('nova-senha', { token: this.token, senha: d['senha'] })).login); } catch (e: any) { this.venceu.set(e.status === 404); this.erro.set(e.message); } finally { this.indo.set(false); } }
}
