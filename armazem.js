import { dataValida } from './datas.js';
import { limparCampos, lerArquivo, notaValida } from './validacao.js';

const VAZIO = { rating: null, spotify_url: '', bg_image: '', note: '', events: [] };
export const CHAVE = 'folhinha:v1';

/** Adaptador padrão. Para usar um banco, escreva outro com os mesmos dois métodos. */
export function adaptadorLocal(storage) {
  return {
    ler() {
      const bruto = storage.getItem(CHAVE);
      if (!bruto) return {};
      try {
        const obj = JSON.parse(bruto);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj;
      } catch { /* cai na cópia de segurança abaixo */ }
      storage.setItem(`${CHAVE}:ilegivel`, bruto);
      return {};
    },
    gravar(edicoes) { storage.setItem(CHAVE, JSON.stringify(edicoes)); },
  };
}

/**
 * base: Map de dias vindos do repositório. hoje: função que devolve YYYY-MM-DD.
 * As edições guardam apenas os campos alterados e ficam por cima da base.
 */
export function criarArmazem({ base, adaptador, hoje }) {
  let edicoes = {};
  let aoAlterar = () => {};

  function recarregar() {
    edicoes = {};
    for (const [date, campos] of Object.entries(adaptador.ler())) {
      if (dataValida(date)) edicoes[date] = limparCampos(campos);
    }
  }
  recarregar();

  const bruto = (date) => ({ date, ...VAZIO, ...base.get(date), ...edicoes[date] });
  const podeDarNota = (date) => date <= hoje();

  return {
    recarregar,
    podeDarNota,

    dia(date) {
      const d = bruto(date);
      if (!podeDarNota(date)) d.rating = null;
      return structuredClone(d);
    },

    /** Grava os campos alterados. Lança erro se a data, a nota ou a gravação falhar. */
    alterar(date, campos) {
      if (!dataValida(date)) throw new RangeError('Data fora do calendário.');
      if ('rating' in campos) {
        if (!notaValida(campos.rating)) throw new RangeError('A nota vai de 1 a 5.');
        if (!podeDarNota(date)) throw new RangeError('Este dia ainda não chegou.');
      }
      const limpos = limparCampos(campos);
      edicoes[date] = { ...edicoes[date], ...limpos };
      adaptador.gravar(edicoes);
      aoAlterar(date, Object.keys(limpos));
    },

    // ---- usado pela sincronia ----
    edicoes: () => structuredClone(edicoes),
    /** Avisa cada edição feita neste aparelho: fn(date, nomesDosCampos). */
    observar(fn) { aoAlterar = fn; },
    /** Aceita campos vindos de outro aparelho, sem avisar o observador. */
    receber(novidades) {
      const novas = { ...edicoes };
      for (const [date, campos] of Object.entries(novidades)) {
        if (dataValida(date)) novas[date] = { ...novas[date], ...limparCampos(campos) };
      }
      adaptador.gravar(novas);
      edicoes = novas;
    },
    esvaziar() { edicoes = {}; adaptador.gravar(edicoes); },

    exportar() {
      const datas = [...new Set([...base.keys(), ...Object.keys(edicoes)])].sort();
      return { dias: datas.map(bruto) };
    },

    /** Os dias do arquivo substituem os mesmos dias daqui; os outros ficam como estão. */
    importar(conteudo) {
      const { dias, recusados } = lerArquivo(conteudo);
      const novas = { ...edicoes };
      for (const [date, campos] of dias) novas[date] = { ...VAZIO, ...campos };
      adaptador.gravar(novas);
      edicoes = novas;
      for (const date of dias.keys()) aoAlterar(date, Object.keys(VAZIO));
      return { recebidos: dias.size, recusados };
    },
  };
}
