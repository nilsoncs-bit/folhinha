import { SUPABASE_CHAVE, SUPABASE_URL } from './config.js';
import { criarNuvem, LoginRecusado, SemSessao } from './nuvem.js';
import { criarSincronia } from './sincronia.js';

const $ = (s) => document.querySelector(s);

function criar(tag, props = {}, ...filhos) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos);
  return el;
}

/** Login, situação no rodapé e o ritmo da sincronia. Sem config.js preenchido, não faz nada. */
export function ligarConta({ armazem, aplicar, avisar }) {
  if (!SUPABASE_URL || !SUPABASE_CHAVE) return;
  const caixa = $('#conta'), onde = $('#onde');
  const nuvem = criarNuvem({ url: SUPABASE_URL, chave: SUPABASE_CHAVE, storage: localStorage });
  const sincronia = criarSincronia({
    armazem, nuvem, storage: localStorage, aplicar,
    // Uma aba por vez, para duas não renovarem a mesma sessão.
    trancar: (fn) => (navigator.locks ? navigator.locks.request('folhinha-sync', fn) : fn()),
  });
  caixa.hidden = false;
  let espera, rodando = null, formulario = null, situacao = '';

  const botao = (texto, onclick) => criar('button', { type: 'button', textContent: texto, onclick });

  function mostrar() {
    const s = nuvem.sessao();
    if (s) formulario = null;
    onde.textContent = s ? situacao || `Sincronizando com ${s.email}.` : sincronia.temDono()
      ? 'A sessão terminou. O que você escrever fica guardado aqui até entrar de novo.'
      : 'O que você escreve fica só neste navegador.';
    if (formulario) return;
    caixa.replaceChildren(...(s ? [] : [botao('Entrar para sincronizar', abrirFormulario)]),
      ...(s || sincronia.temDono() ? [botao('Sair deste aparelho', sair)] : []));
  }

  function sincronizar() {
    clearTimeout(espera);
    if (!nuvem.sessao()) { mostrar(); return Promise.resolve(false); }
    rodando ??= sincronia.sincronizar().then(() => {
      situacao = `Sincronizado às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`;
      return true;
    }, (e) => {
      if (!(e instanceof SemSessao)) console.error('sincronia', e);
      situacao = e instanceof TypeError || !navigator.onLine
        ? 'Sem conexão. O que você escreve fica guardado aqui e sobe depois.'
        : 'A sincronia falhou. Suas anotações estão guardadas aqui e tento de novo em um minuto.';
      return false;
    }).finally(() => { rodando = null; mostrar(); if (sincronia.pendentes() && situacao.startsWith('Sincronizado')) agendar(); });
    return rodando;
  }
  function agendar() { clearTimeout(espera); espera = setTimeout(sincronizar, 1500); }

  function abrirFormulario() {
    const email = criar('input', { type: 'email', id: 'campo-email', autocomplete: 'username', required: true });
    const senha = criar('input', { type: 'password', id: 'campo-senha', autocomplete: 'current-password', required: true });
    const enviar = criar('button', { type: 'submit', textContent: 'Entrar' });
    formulario = criar('form', { className: 'colar' },
      criar('label', { htmlFor: email.id, textContent: 'E-mail' }), criar('div', {}, email),
      criar('label', { htmlFor: senha.id, textContent: 'Senha' }), criar('div', {}, senha),
      enviar, botao('Cancelar', () => { formulario = null; avisar(''); mostrar(); }));
    formulario.addEventListener('submit', async (e) => {
      e.preventDefault();
      enviar.disabled = true;
      try {
        const s = await nuvem.entrar(email.value.trim(), senha.value);
        if (!sincronia.aceita(s.usuario)) {
          await nuvem.sair();
          avisar('Este aparelho guarda o diário de outra conta. Cancele e use "Sair deste aparelho" antes.', { erro: true });
          return;
        }
        avisar('');
        mostrar();
        await sincronizar();
      } catch (erro) {
        avisar(erro instanceof LoginRecusado ? 'E-mail ou senha não conferem.'
          : 'Não consegui falar com o Supabase. Confira a conexão e o config.js.', { erro: true });
      } finally { enviar.disabled = false; }
    });
    caixa.replaceChildren(formulario);
    email.focus();
  }

  async function sair() {
    const emDia = await sincronizar();
    if (!confirm(!emDia || sincronia.pendentes()
      ? 'Não deu para confirmar que tudo subiu. Se sair agora, o que só existe neste aparelho se perde. Sair mesmo assim?'
      : 'O diário sai deste aparelho e continua guardado na sua conta. Sair?')) return;
    await sincronia.esquecer();
    situacao = '';
    mostrar();
  }

  armazem.observar((date, campos) => { sincronia.anotar(date, campos); if (nuvem.sessao()) agendar(); });
  addEventListener('online', sincronizar);
  document.addEventListener('visibilitychange', sincronizar); // ao voltar, baixa; ao sair, sobe
  setInterval(() => { if (!document.hidden) sincronizar(); }, 60_000);
  mostrar();
  sincronizar();
}
