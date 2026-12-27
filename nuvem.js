// Conversa com o Supabase por fetch, sem biblioteca. Não conhece a tela nem o armazém.

const SESSAO = 'folhinha:sessao';
const POR_PAGINA = 1000;

export class SemSessao extends Error {}
export class LoginRecusado extends Error {}

export function criarNuvem({ url, chave, storage, buscar = (...a) => fetch(...a) }) {
  const raiz = url.replace(/\/+$/, '');
  const sessao = () => JSON.parse(storage.getItem(SESSAO) ?? 'null');

  async function autenticar(tipo, corpo) {
    const r = await buscar(`${raiz}/auth/v1/token?grant_type=${tipo}`, {
      method: 'POST', headers: { apikey: chave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
    });
    if (r.status === 400 || r.status === 401 || r.status === 403) return null;
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}`);
    const s = await r.json();
    const nova = {
      token: s.access_token, renovar: s.refresh_token,
      vence: Date.now() + s.expires_in * 1000, usuario: s.user.id, email: s.user.email,
    };
    storage.setItem(SESSAO, JSON.stringify(nova));
    return nova;
  }

  async function token(forcar = false) {
    let s = sessao();
    if (!s) throw new SemSessao();
    if (forcar || s.vence - Date.now() < 60_000) {
      s = await autenticar('refresh_token', { refresh_token: s.renovar });
      if (!s) { storage.removeItem(SESSAO); throw new SemSessao(); }
    }
    return s.token;
  }

  async function pedir(caminho, opcoes = {}, repetir = true) {
    const r = await buscar(`${raiz}/rest/v1/${caminho}`, {
      ...opcoes,
      headers: { apikey: chave, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...opcoes.headers },
    });
    if (r.status === 401 && repetir) { await token(true); return pedir(caminho, opcoes, false); }
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}: ${await r.text()}`);
    return r;
  }

  return {
    sessao,

    async entrar(email, senha) {
      const s = await autenticar('password', { email, password: senha });
      if (!s) throw new LoginRecusado();
      return s;
    },

    async sair() {
      try {
        await buscar(`${raiz}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: chave, Authorization: `Bearer ${await token()}` } });
      } catch { /* sem conexão: basta esquecer aqui */ }
      storage.removeItem(SESSAO);
    },

    /** Linhas mudadas desde o cursor (inclusive), da mais antiga para a mais nova. */
    async baixar(cursor) {
      const linhas = [];
      const filtro = cursor ? `&updated_at=gte.${encodeURIComponent(cursor)}` : '';
      for (;;) {
        const r = await pedir(`dias?select=date,rating,spotify_url,bg_image,note,events,updated_at&order=updated_at,date&limit=${POR_PAGINA}&offset=${linhas.length}${filtro}`);
        const pagina = await r.json();
        linhas.push(...pagina);
        if (pagina.length < POR_PAGINA) return linhas;
      }
    },

    /** Grava só as colunas presentes; as outras ficam como estão no banco. */
    async subir(linhas) {
      // O PostgREST exige as mesmas colunas em todas as linhas de um pedido.
      const grupos = new Map();
      for (const l of linhas) {
        const forma = Object.keys(l).sort().join();
        grupos.set(forma, [...(grupos.get(forma) ?? []), l]);
      }
      for (const grupo of grupos.values()) {
        await pedir('dias?on_conflict=user_id,date', {
          method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(grupo),
        });
      }
    },
  };
}
