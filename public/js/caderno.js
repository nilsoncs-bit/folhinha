import { lerHora, lerImagem, lerSpotify, mostrarHora } from './validacao.js';

const $ = (s, raiz = document) => raiz.querySelector(s);

function criar(tag, props = {}, ...filhos) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...filhos);
  return el;
}
const botao = (texto, onclick, props) => criar('button', { type: 'button', textContent: texto, onclick, ...props });

/** Reserva para navegadores sem field-sizing. */
const crescer = CSS.supports('field-sizing', 'content') ? () => {} : (t) => {
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight}px`;
};

/** salvar(date, campos) devolve true se gravou. avisar(texto, { erro, acao }) mostra o recado. */
export function criarCaderno({ salvar, avisar, aoMudarImagem }) {
  const texto = $('#nota-texto'), lista = $('#eventos');
  let date;

  texto.addEventListener('input', () => { crescer(texto); salvar(date, { note: texto.value }); });

  // ---- acontecimentos ----
  const lerLinhas = () => [...lista.children].map((li) => ({
    time: lerHora($('input', li).value) || undefined,
    text: $('textarea', li).value,
  })).filter((e) => e.text.trim());

  function linha(evento = {}) {
    const li = document.createElement('li');
    const hora = criar('input', { value: mostrarHora(evento.time), placeholder: 'hora', inputMode: 'text', maxLength: 5, autocomplete: 'off' });
    hora.setAttribute('aria-label', 'Horário, opcional');
    const oque = criar('textarea', { rows: 1, value: evento.text ?? '', placeholder: 'O que aconteceu, ou vai acontecer' });
    oque.setAttribute('aria-label', 'Acontecimento');
    const riscar = botao('riscar', () => {
      const antes = lerLinhas(), dono = date;
      li.remove();
      if (!salvar(date, { events: lerLinhas() })) return;
      lista.lastElementChild.querySelector('textarea').focus();
      avisar('Acontecimento riscado.', { acao: ['Desfazer', () => {
        if (salvar(dono, { events: antes }) && dono === date) mostrarEventos(antes);
      }] });
    }, { className: 'riscar', hidden: !evento.text });

    hora.addEventListener('input', () => { hora.removeAttribute('aria-invalid'); });
    hora.addEventListener('change', () => {
      const lida = lerHora(hora.value);
      if (lida === null) {
        hora.setAttribute('aria-invalid', 'true');
        avisar('Não entendi essa hora. Escreva como 9h30 ou 21h.', { erro: true });
      } else {
        hora.value = mostrarHora(lida);
        avisar('');
      }
      if (oque.value.trim()) salvar(date, { events: lerLinhas() });
    });
    oque.addEventListener('input', () => {
      oque.value = oque.value.replace(/\n/g, ' ');
      crescer(oque);
      riscar.hidden = !oque.value.trim();
      if (li === lista.lastElementChild && oque.value.trim()) lista.append(linha());
      salvar(date, { events: lerLinhas() });
    });
    li.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      if (e.target === hora) oque.focus();
      else $('textarea', li.nextElementSibling ?? li).focus();
    });
    li.append(hora, oque, riscar);
    return li;
  }

  function mostrarEventos(eventos) {
    lista.replaceChildren(...eventos.map(linha), linha());
    lista.querySelectorAll('textarea').forEach(crescer);
  }

  // ---- colar um link (música e imagem) ----
  function colar({ rotulo, dica, valor, erro, ler, gravar, cancelar }) {
    const campo = criar('input', { value: valor, placeholder: dica, autocomplete: 'off', spellcheck: false, id: `campo-${rotulo.split(' ')[0].toLowerCase()}` });
    const form = criar('form', { className: 'colar', noValidate: true },
      criar('label', { textContent: rotulo, htmlFor: campo.id }),
      criar('div', {}, campo, criar('button', { type: 'submit', textContent: 'Guardar' }),
        ...(cancelar ? [botao('Cancelar', cancelar)] : [])));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!ler(campo.value)) { avisar(erro, { erro: true }); campo.focus(); return; }
      gravar(campo.value.trim());
    });
    return form;
  }

  function mostrarMusica(url, editando = false) {
    const caixa = $('#musica'), faixa = lerSpotify(url);
    const gravar = (v) => { if (salvar(date, { spotify_url: v })) { avisar(''); mostrarMusica(v); } };
    if (!faixa || editando) {
      caixa.replaceChildren(colar({
        rotulo: 'Música do dia', dica: 'Cole aqui o link da faixa no Spotify', valor: url, ler: lerSpotify, gravar,
        erro: 'Esse link não é de uma faixa. No Spotify, use Compartilhar e depois Copiar link da música.',
        cancelar: editando && (() => { avisar(''); mostrarMusica(url); }),
      }));
      if (editando) $('input', caixa).select();
      return;
    }
    const player = criar('iframe', {
      src: `https://open.spotify.com/embed/${faixa.tipo}/${faixa.id}`, title: 'Música do dia no Spotify',
      allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture', loading: 'lazy',
      className: faixa.tipo === 'track' ? '' : 'alto',
    });
    caixa.replaceChildren(player, botao('Trocar música', () => mostrarMusica(url, true)), botao('Tirar', () => gravar('')));
  }

  function mostrarImagem(url, editando = false) {
    const caixa = $('#imagem');
    const gravar = (v) => { if (salvar(date, { bg_image: v })) { avisar(''); mostrarImagem(v); aoMudarImagem(); } };
    if (editando) {
      caixa.replaceChildren(colar({
        rotulo: 'Imagem da folha', dica: 'https://… ou nome do arquivo em /images', valor: url, ler: lerImagem, gravar,
        erro: 'Use um endereço https ou o nome de um arquivo da pasta images, como mar.jpg.',
        cancelar: () => { avisar(''); mostrarImagem(url); },
      }));
      $('input', caixa).select();
    } else {
      caixa.replaceChildren(botao(url ? 'Trocar imagem da folha' : 'Pôr imagem na folha', () => mostrarImagem(url, true)),
        ...(url ? [botao('Tirar', () => gravar(''))] : []));
    }
  }

  return {
    /** Troca só o que mudou por fora, sem tirar o cursor de quem está na observação. */
    atualizar(dia, campos) {
      if (campos.includes('note')) {
        const { selectionStart: ini, selectionEnd: fim } = texto;
        texto.value = dia.note;
        if (document.activeElement === texto) texto.setSelectionRange(ini, fim);
        crescer(texto);
      }
      if (campos.includes('events')) mostrarEventos(dia.events);
      if (campos.includes('spotify_url')) mostrarMusica(dia.spotify_url);
      if (campos.includes('bg_image')) mostrarImagem(dia.bg_image);
    },
    mostrar(dia) {
      date = dia.date;
      texto.value = dia.note;
      crescer(texto);
      mostrarEventos(dia.events);
      mostrarMusica(dia.spotify_url);
      mostrarImagem(dia.bg_image);
    },
  };
}
