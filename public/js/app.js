import { dataExiste, dataValida, descrever, diaDeAbertura, hojeLocal, somarDias } from './datas.js';
import { lerArquivo } from './validacao.js';
import { adaptadorLocal, CHAVE, criarArmazem } from './armazem.js';
import { montarFolha, trocarFolha } from './folha.js';
import { criarCaderno } from './caderno.js';
import { ligarConta } from './conta.js';

const $ = (s) => document.querySelector(s);
const bloco = $('#bloco'), aviso = $('#aviso');

// ?hoje=2027-01-05 finge outra data, para testar a trava. Sem o parâmetro vale o relógio.
const fingido = new URLSearchParams(location.search).get('hoje');
const hoje = () => (dataExiste(fingido) ? fingido : hojeLocal());

function avisar(texto, { erro = false, acao } = {}) {
  aviso.textContent = texto;
  aviso.classList.toggle('erro', erro);
  if (acao) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: acao[0] });
    b.onclick = () => { avisar(''); acao[1](); };
    aviso.append(' ', b);
  }
}

async function lerBase() {
  try {
    const r = await fetch('/data/dias.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    return lerArquivo(await r.json()).dias;
  } catch (e) {
    console.error('dias.json', e);
    avisar('Não consegui ler o arquivo dias.json. Suas anotações deste navegador continuam aqui.', { erro: true });
    return new Map();
  }
}

const base = await lerBase();
const armazem = criarArmazem({ base, adaptador: adaptadorLocal(localStorage), hoje });
let diaDeHoje = hoje();
let atual = diaDeAbertura(diaDeHoje);

function salvar(date, campos) {
  try {
    armazem.alterar(date, campos);
    return true;
  } catch (e) {
    avisar(e instanceof RangeError ? e.message
      : 'O navegador não deixou guardar. Baixe uma cópia antes de fechar a página.', { erro: true });
    return false;
  }
}

const caderno = criarCaderno({ salvar, avisar, aoMudarImagem: () => mostrarFolha(0) });

let retrato = '';
const retratoDaFolha = () => JSON.stringify([-1, 0, 1].map((n) => {
  const d = armazem.dia(somarDias(atual, n));
  return [d.date, d.rating, n === 0 && d.bg_image];
}));

function mostrarFolha(sentido) {
  retrato = retratoDaFolha();
  trocarFolha(bloco, montarFolha(armazem.dia(atual), {
    armazem, hoje: diaDeHoje, abertura: diaDeAbertura(diaDeHoje),
    aoFalharFoto: (date) => { if (date === atual) avisar('A imagem deste dia não abriu. Confira o endereço.', { erro: true }); },
  }), sentido);
}

function mostrarDia(sentido) {
  mostrarFolha(sentido);
  caderno.mostrar(armazem.dia(atual));
  document.title = `${descrever(atual).curta} de ${atual.slice(0, 4)}`;
}

function irPara(date) {
  if (!dataValida(date) || date === atual) return;
  const sentido = date > atual ? 1 : -1;
  const foco = bloco.contains(document.activeElement);
  atual = date;
  avisar('');
  mostrarDia(sentido);
  if (foco) {
    const alvo = bloco.firstElementChild;
    (alvo.querySelector(sentido > 0 ? '.avanca' : '.volta') ?? alvo.querySelector('.avanca')).focus({ preventScroll: true });
  }
}

bloco.addEventListener('click', (e) => {
  const ir = e.target.closest('[data-ir]');
  if (ir) { irPara(ir.dataset.ir); return; }
  const nota = e.target.closest('.notas button');
  if (!nota) return;
  const n = Number(nota.dataset.nota);
  // Tocar de novo na mesma nota apaga.
  if (salvar(atual, { rating: armazem.dia(atual).rating === n ? null : n })) {
    mostrarFolha(0);
    bloco.querySelector(`.notas [data-nota="${n}"]`).focus({ preventScroll: true });
  }
});

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowRight') irPara(somarDias(atual, 1));
  if (e.key === 'ArrowLeft') irPara(somarDias(atual, -1));
});

// Arrastar a folha com o dedo.
let toque = null;
bloco.addEventListener('pointerdown', (e) => { toque = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null; });
bloco.addEventListener('pointercancel', () => { toque = null; });
bloco.addEventListener('pointerup', (e) => {
  if (!toque) return;
  const dx = e.clientX - toque[0], dy = e.clientY - toque[1];
  toque = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) irPara(somarDias(atual, dx < 0 ? 1 : -1));
});

// Virou a meia-noite com a página aberta: acompanha o dia, sem interromper quem está escrevendo.
function conferirRelogio() {
  if (hoje() === diaDeHoje) return;
  const estavaNaAbertura = atual === diaDeAbertura(diaDeHoje);
  const escrevendo = document.activeElement?.closest('#caderno');
  diaDeHoje = hoje();
  if (estavaNaAbertura && !escrevendo && atual !== diaDeAbertura(diaDeHoje)) irPara(diaDeAbertura(diaDeHoje));
  else mostrarFolha(0);
}
setInterval(conferirRelogio, 20_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) conferirRelogio(); });

// Outra aba gravou.
addEventListener('storage', (e) => {
  if (e.key === null || e.key === CHAVE) aplicar(() => armazem.recarregar());
});

/** Muda o armazém e redesenha apenas o que mudou no dia aberto. */
function aplicar(mudar) {
  const antes = armazem.dia(atual);
  mudar();
  const depois = armazem.dia(atual);
  const campos = Object.keys(depois).filter((c) => JSON.stringify(antes[c]) !== JSON.stringify(depois[c]));
  if (campos.length) caderno.atualizar(depois, campos);
  // As notas dos vizinhos aparecem nas dobras, então a folha se redesenha se algo nela mudou.
  const nova = retratoDaFolha();
  if (nova !== retrato) mostrarFolha(0);
}

$('#baixar').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(armazem.exportar(), null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: 'dias.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('#restaurar').onclick = () => $('#arquivo').click();
$('#arquivo').onchange = async (e) => {
  const [arquivo] = e.target.files;
  e.target.value = '';
  if (!arquivo || !confirm('Os dias que estão no arquivo vão substituir os mesmos dias daqui. Continuar?')) return;
  try {
    const { recebidos, recusados } = armazem.importar(JSON.parse(await arquivo.text()));
    mostrarDia(0);
    avisar(`${recebidos} dias restaurados${recusados ? `, ${recusados} ignorados por data inválida` : ''}.`);
  } catch (erro) {
    avisar(erro instanceof DOMException ? 'O arquivo não coube no espaço deste navegador.'
      : 'Esse arquivo não parece uma cópia da folhinha.', { erro: true });
  }
};

mostrarDia(0);
ligarConta({ armazem, aplicar, avisar });
if (dataExiste(fingido)) avisar(`Teste: fingindo que hoje é ${descrever(fingido).curta} de ${fingido.slice(0, 4)}.`);
