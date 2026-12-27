// Une o armazém deste aparelho à nuvem, campo por campo.
// Um campo editado aqui fica "pendente" até a nuvem confirmar, e enquanto isso a versão
// de fora não o substitui. Entre dois aparelhos, vale a última versão que chegou.

const ESTADO = 'folhinha:sync'; // { dono, cursor, pendentes: { data: { campo: marca } } }

const paraNuvem = (campo, v) => (campo === 'rating' && v === null ? 0 : v);
function daNuvem({ date, updated_at, ...colunas }) {
  const campos = {};
  for (const [c, v] of Object.entries(colunas)) if (v !== null) campos[c] = c === 'rating' && v === 0 ? null : v;
  return campos;
}

/** Primeiro encontro de dois diários já escritos: junta os textos em vez de escolher um. */
export function juntar(campo, aqui, la) {
  if (campo === 'note') {
    if (la.includes(aqui)) return la;
    return aqui.includes(la) ? aqui : `${la}\n\n${aqui}`;
  }
  if (campo === 'events') {
    const chaves = new Set(la.map((e) => `${e.time ?? ''}|${e.text}`));
    return [...la, ...aqui.filter((e) => !chaves.has(`${e.time ?? ''}|${e.text}`))];
  }
  return la || aqui;
}

/** aplicar(fn) executa fn, que muda o armazém, e deixa a tela se atualizar. */
export function criarSincronia({ armazem, nuvem, storage, aplicar = (fn) => fn(), trancar = (fn) => fn() }) {
  const ler = () => ({ dono: null, cursor: null, pendentes: {}, ...JSON.parse(storage.getItem(ESTADO) ?? '{}') });
  const gravar = (e) => storage.setItem(ESTADO, JSON.stringify(e));
  let n = 0;

  function marcar(estado, date, campos) {
    estado.pendentes[date] ??= {};
    for (const c of campos) estado.pendentes[date][c] = `${Date.now()}-${n++}-${Math.random()}`;
  }

  function receber(linhas, usuario) {
    const estado = ler();
    const primeira = !estado.dono;
    if (primeira) {
      for (const [date, campos] of Object.entries(armazem.edicoes())) marcar(estado, date, Object.keys(campos));
    }
    const novidades = {};
    for (const linha of linhas) {
      const campos = daNuvem(linha), meus = estado.pendentes[linha.date] ?? {};
      for (const c of Object.keys(campos)) {
        if (!meus[c]) continue;
        if (primeira) campos[c] = juntar(c, armazem.edicoes()[linha.date][c], campos[c]);
        else delete campos[c];
      }
      novidades[linha.date] = campos;
      estado.cursor = linha.updated_at;
    }
    estado.dono = usuario;
    aplicar(() => armazem.receber(novidades));
    gravar(estado);
  }

  async function subir() {
    const enviados = structuredClone(ler().pendentes), edicoes = armazem.edicoes();
    const linhas = Object.entries(enviados).map(([date, campos]) => ({
      date, ...Object.fromEntries(Object.keys(campos).map((c) => [c, paraNuvem(c, edicoes[date]?.[c] ?? null)])),
    }));
    if (!linhas.length) return;
    await nuvem.subir(linhas);
    const estado = ler(); // pode ter havido edição durante o envio
    for (const [date, campos] of Object.entries(enviados)) {
      for (const [c, marca] of Object.entries(campos)) {
        if (estado.pendentes[date]?.[c] === marca) delete estado.pendentes[date][c];
      }
      if (estado.pendentes[date] && !Object.keys(estado.pendentes[date]).length) delete estado.pendentes[date];
    }
    gravar(estado);
  }

  return {
    temDono: () => ler().dono !== null,
    pendentes: () => Object.keys(ler().pendentes).length,

    /** O armazém chama a cada edição feita aqui. */
    anotar(date, campos) {
      const estado = ler();
      if (!estado.dono) return; // no primeiro encontro tudo o que há aqui é enviado
      marcar(estado, date, campos);
      gravar(estado);
    },

    /** Recusa a conta se o aparelho guarda o diário de outra. */
    aceita: (usuario) => { const { dono } = ler(); return !dono || dono === usuario; },

    sincronizar: () => trancar(async () => {
      if (!nuvem.sessao()) return;
      const { usuario } = nuvem.sessao();
      if (ler().dono) await subir();
      receber(await nuvem.baixar(ler().cursor), usuario);
      await subir();
    }),

    async esquecer() {
      await nuvem.sair();
      storage.removeItem(ESTADO);
      aplicar(() => armazem.esvaziar());
    },
  };
}
