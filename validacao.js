import { dataValida } from './datas.js';

export const notaValida = (n) => n === null || (Number.isInteger(n) && n >= 1 && n <= 5);

/** Aceita 9h, 9h30, 9:30, 930 e 0930. Devolve HH:MM, '' se vazio ou null se não der para entender. */
export function lerHora(texto) {
  const t = String(texto ?? '').trim().toLowerCase();
  if (!t) return '';
  const m = t.match(/^(\d{1,2})\s*(?:[h:.]\s*(\d{2})?)?$/) ?? t.match(/^(\d{1,2})(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2] ?? 0);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export const mostrarHora = (hhmm) =>
  hhmm ? `${Number(hhmm.slice(0, 2))}h${hhmm.slice(3) === '00' ? '' : hhmm.slice(3)}` : '';

const ID = '[A-Za-z0-9]{22}';
const TIPOS = 'track|episode|album|playlist';

/** Link do Spotify, URI spotify:track:… ou só o ID da faixa. Devolve { tipo, id } ou null. */
export function lerSpotify(entrada) {
  const t = String(entrada ?? '').trim();
  if (new RegExp(`^${ID}$`).test(t)) return { tipo: 'track', id: t };
  const m = t.match(new RegExp(`^spotify:(${TIPOS}):(${ID})$`))
    ?? t.match(new RegExp(`^(?:https?://)?open\\.spotify\\.com/(?:intl-[a-z-]+/)?(?:embed/)?(${TIPOS})/(${ID})(?:[/?#].*)?$`, 'i'));
  return m && { tipo: m[1].toLowerCase(), id: m[2] };
}

/** URL https, ou arquivo da pasta /images. Devolve o endereço pronto para usar ou null. */
export function lerImagem(entrada) {
  const t = String(entrada ?? '').trim();
  if (/^https:\/\//i.test(t)) {
    try { return new URL(t).href; } catch { return null; }
  }
  const m = t.match(/^(?:\/?images\/)?([^/\\:?#]+\.(?:jpe?g|png|webp|avif|gif))$/i);
  return m && `/images/${m[1]}`;
}

function limparEventos(lista) {
  if (!Array.isArray(lista)) return [];
  const eventos = lista.flatMap((e) => {
    const text = String((typeof e === 'string' ? e : e?.text) ?? '').trim();
    if (!text) return [];
    const time = lerHora(e?.time);
    return [time ? { time, text } : { text }];
  });
  // Com horário primeiro, em ordem; os sem horário seguem na ordem em que foram escritos.
  return eventos.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
}

const LIMPEZA = {
  rating: (v) => (notaValida(v) ? v : null),
  spotify_url: (v) => (lerSpotify(v) ? String(v).trim() : ''),
  bg_image: (v) => lerImagem(v) ?? '',
  note: (v) => (typeof v === 'string' ? v : ''),
  events: limparEventos,
};

/** Limpa só os campos presentes, descartando os desconhecidos. */
export function limparCampos(obj) {
  const limpo = {};
  for (const [campo, limpar] of Object.entries(LIMPEZA)) {
    if (obj && Object.hasOwn(obj, campo)) limpo[campo] = limpar(obj[campo]);
  }
  return limpo;
}

/** Lê o formato de dias.json. Devolve { dias: Map, recusados }. */
export function lerArquivo(conteudo) {
  if (!Array.isArray(conteudo?.dias)) throw new Error('O arquivo não tem a lista "dias".');
  const dias = new Map();
  let recusados = 0;
  for (const d of conteudo.dias) {
    if (dataValida(d?.date)) dias.set(d.date, limparCampos(d));
    else recusados++;
  }
  return { dias, recusados };
}
