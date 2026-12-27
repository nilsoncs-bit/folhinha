import { PRIMEIRO_DIA, descrever, somarDias } from './datas.js';

const NOMES = ['', 'difícil', 'pesado', 'comum', 'bom', 'memorável'];
const SETA = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 5C11 11 18 17 27 27M28 12C27 17 27 22 27.400 27.500C22 27 17 27 12 28.500"/></svg>';
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

function canto(date, classe, rotulo, dia) {
  const d = descrever(date);
  return `<button type="button" class="canto ${classe}" data-ir="${date}" aria-label="${rotulo}, ${d.curta}">
    <span class="vao"${dia.rating ? ` data-nota="${dia.rating}"` : ''}><b>${d.dia}</b></span><span class="aba">${SETA}</span></button>`;
}

/** Monta o elemento da folha. Só entram no HTML textos nossos; a imagem vai por propriedade. */
export function montarFolha(dia, { armazem, abertura, hoje, aoFalharFoto }) {
  const d = descrever(dia.date);
  const aberta = armazem.podeDarNota(dia.date);
  const el = document.createElement('article');
  el.className = `folha${d.vermelho ? ' vermelho' : ''}`;
  if (dia.rating) el.dataset.nota = dia.rating;

  const contagem = d.faltam === 0 ? 'último dia do ano' : `dia ${d.decorridos}, ${d.faltam === 1 ? 'falta 1' : `faltam ${d.faltam}`}`;
  const trava = aberta ? (dia.rating ? `Um dia ${NOMES[dia.rating]}.` : 'Que nota teve o dia?')
    : `A nota abre em ${d.curta}.`;
  const voltar = dia.date === abertura ? ''
    : ` <button type="button" data-ir="${abertura}">Ir para ${abertura === hoje ? 'hoje' : descrever(abertura).curta}</button>`;

  el.innerHTML = `
    <div class="topo"><p class="mes">${d.mes}</p><p class="ano">${d.ano}, ${contagem}</p></div>
    <h1 class="numeral" aria-label="${d.semana}, ${d.curta} de ${d.ano}">${d.dia}</h1>
    <div class="pe">
      <p class="semana">${d.semana}</p>
      ${d.feriado ? `<p class="miudo">${d.feriado}</p>` : ''}
      <div class="notas${aberta ? '' : ' travado'}" role="group" aria-label="Nota do dia">
        ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-nota="${n}" aria-pressed="${dia.rating === n}" aria-label="${n}, ${NOMES[n]}" title="${NOMES[n]}"${aberta ? '' : ' disabled'}>${n}</button>`).join('')}
      </div>
      <p class="miudo">${trava}${voltar}</p>
    </div>
    ${dia.date > PRIMEIRO_DIA ? canto(somarDias(dia.date, -1), 'volta', 'Voltar um dia', armazem.dia(somarDias(dia.date, -1))) : ''}
    ${canto(somarDias(dia.date, 1), 'avanca', 'Avançar um dia', armazem.dia(somarDias(dia.date, 1)))}`;

  if (dia.bg_image) {
    const foto = new Image();
    foto.className = 'foto';
    foto.alt = '';
    foto.referrerPolicy = 'no-referrer';
    foto.onerror = () => { foto.remove(); el.classList.remove('com-foto'); aoFalharFoto(dia.date); };
    foto.src = dia.bg_image;
    el.classList.add('com-foto');
    el.prepend(foto);
  }
  return el;
}

// ---- virar a folha: a dobra é a reta x + y = c, que varre a folha de um canto ao outro ----

/** Parte do retângulo em que x + y >= c (lado 1) ou <= c (lado -1). */
function recortar(L, A, c, lado) {
  const cantos = [[0, 0], [L, 0], [L, A], [0, A]];
  const dist = ([x, y]) => lado * (x + y - c);
  const saida = [];
  cantos.forEach((p, i) => {
    const q = cantos[(i + 1) % 4], dp = dist(p), dq = dist(q);
    if (dp >= 0) saida.push(p);
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
      const t = dp / (dp - dq);
      saida.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  });
  return saida;
}
const poligono = (pts) => `polygon(${pts.length ? pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',') : '0 0'})`;

let encerrar = () => {};

/** Troca a folha do bloco. sentido: 1 avança, -1 volta, 0 troca sem movimento. */
export function trocarFolha(bloco, nova, sentido) {
  encerrar();
  const velha = bloco.firstElementChild;
  if (!velha || !sentido || semMovimento.matches) { bloco.replaceChildren(nova); return; }

  const { clientWidth: L, clientHeight: A } = bloco;
  const dobra = velha.querySelector(sentido > 0 ? '.avanca' : '.volta')?.offsetWidth ?? 0;
  const verso = document.createElement('div');
  verso.className = 'verso';
  velha.classList.add('descolando');
  velha.inert = true;
  bloco.prepend(nova);
  bloco.append(verso);

  let quadro, inicio;
  encerrar = () => { cancelAnimationFrame(quadro); velha.remove(); verso.remove(); encerrar = () => {}; };
  const passo = (agora) => {
    inicio ??= agora;
    const t = Math.min((agora - inicio) / 560, 1);
    const andou = dobra + (L + A - dobra) * (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
    const c = sentido > 0 ? L + A - andou : andou;
    velha.style.clipPath = poligono(recortar(L, A, c, -sentido));
    verso.style.clipPath = poligono(recortar(L, A, c, sentido).map(([x, y]) => [c - y, c - x]));
    if (t < 1) quadro = requestAnimationFrame(passo); else encerrar();
  };
  passo(performance.now());
}
