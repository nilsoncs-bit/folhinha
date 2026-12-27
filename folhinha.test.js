import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { hojeLocal, dataValida, somarDias, diaDeAbertura, descrever } from '../public/js/datas.js';
import { lerHora, lerSpotify, lerImagem, lerArquivo } from '../public/js/validacao.js';
import { criarArmazem, adaptadorLocal, CHAVE } from '../public/js/armazem.js';

function memoria(inicial = {}) {
  const m = new Map(Object.entries(inicial));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}
const novo = (hoje, storage = memoria(), dias = []) => criarArmazem({
  base: lerArquivo({ dias }).dias, adaptador: adaptadorLocal(storage), hoje: () => hoje,
});

test('hoje segue o fuso local, não UTC', () => {
  const url = new URL('../public/js/datas.js', import.meta.url).href;
  const rodar = (TZ, instante) => execFileSync(process.execPath, ['--input-type=module', '-e',
    `import {hojeLocal} from ${JSON.stringify(url)}; process.stdout.write(hojeLocal(new Date('${instante}')))`],
  { env: { ...process.env, TZ } }).toString();
  assert.equal(rodar('America/Sao_Paulo', '2027-01-02T01:30:00Z'), '2027-01-01');
  assert.equal(rodar('Asia/Tokyo', '2027-01-01T16:00:00Z'), '2027-01-02');
});

test('abre em hoje, mas nunca antes de 2027', () => {
  assert.equal(diaDeAbertura('2026-12-27'), '2027-01-01');
  assert.equal(diaDeAbertura('2027-01-01'), '2027-01-01');
  assert.equal(diaDeAbertura('2027-08-15'), '2027-08-15');
});

test('soma dias em viradas e em ano bissexto', () => {
  assert.equal(somarDias('2027-12-31', 1), '2028-01-01');
  assert.equal(somarDias('2028-02-28', 1), '2028-02-29');
  assert.equal(somarDias('2027-03-01', -1), '2027-02-28');
});

test('recusa datas inválidas', () => {
  for (const d of ['2027-02-29', '2027-13-01', '2026-12-31', '2027-1-1', '', null]) assert.equal(dataValida(d), false);
  assert.equal(dataValida('2028-02-29'), true);
});

test('domingos e feriados em vermelho', () => {
  assert.equal(descrever('2027-01-01').semana, 'sexta-feira');
  assert.equal(descrever('2027-01-03').vermelho, true);
  assert.equal(descrever('2027-01-04').vermelho, false);
  assert.equal(descrever('2027-03-26').feriado, 'Sexta-feira Santa');
  assert.equal(descrever('2028-12-31').faltam, 0);
});

test('nota: trava no futuro, libera no dia e depois', () => {
  const a = novo('2027-01-05');
  assert.throws(() => a.alterar('2027-01-06', { rating: 3 }));
  a.alterar('2027-01-05', { rating: 3 });
  a.alterar('2027-01-04', { rating: 1 });
  assert.equal(a.dia('2027-01-05').rating, 3);
  for (const r of [0, 6, 2.5, '3']) assert.throws(() => a.alterar('2027-01-05', { rating: r }));
});

test('dia futuro aceita o resto e esconde nota vinda do arquivo', () => {
  const a = novo('2026-12-27', memoria(), [{ date: '2027-01-01', rating: 5 }]);
  a.alterar('2027-01-01', { note: 'plano', events: [{ text: 'festa' }] });
  assert.equal(a.dia('2027-01-01').rating, null);
  assert.equal(a.dia('2027-01-01').note, 'plano');
  assert.equal(a.exportar().dias[0].rating, 5);
});

test('edição por campo sobrevive à recarga; exportar e importar fecham a volta', () => {
  const s = memoria();
  const base = [{ date: '2027-01-01', note: 'base', spotify_url: '4u7EnebtmKWzUH433cf5Qv' }];
  novo('2027-02-01', s, base).alterar('2027-01-01', { note: 'minha' });
  const a = novo('2027-02-01', s, base);
  assert.equal(a.dia('2027-01-01').note, 'minha');
  assert.equal(a.dia('2027-01-01').spotify_url, '4u7EnebtmKWzUH433cf5Qv');
  const b = novo('2027-02-01');
  assert.deepEqual(b.importar(a.exportar()), { recebidos: 1, recusados: 0 });
  assert.deepEqual(b.exportar(), a.exportar());
  assert.throws(() => b.importar({ qualquer: 1 }));
});

test('dados ilegíveis são preservados à parte', () => {
  const s = memoria({ [CHAVE]: '{quebrado' });
  novo('2027-01-01', s).alterar('2027-01-01', { note: 'x' });
  assert.equal(s.getItem(`${CHAVE}:ilegivel`), '{quebrado');
});

test('horas, Spotify e imagem', () => {
  assert.deepEqual(['9h', '9h30', '9:30', '930', '0930', '23'].map(lerHora), ['09:00', '09:30', '09:30', '09:30', '09:30', '23:00']);
  assert.deepEqual(['25h', '9h75', 'cedo'].map(lerHora), [null, null, null]);
  const id = '4u7EnebtmKWzUH433cf5Qv';
  for (const t of [id, `spotify:track:${id}`, `https://open.spotify.com/intl-pt/track/${id}?si=abc`]) assert.deepEqual(lerSpotify(t), { tipo: 'track', id });
  for (const t of [`https://malicioso.com/track/${id}`, 'https://open.spotify.com/track/curto', '']) assert.equal(lerSpotify(t), null);
  assert.equal(lerImagem('mar.jpg'), '/images/mar.jpg');
  assert.equal(lerImagem('javascript:alert(1)'), null);
  assert.equal(lerImagem('http://x.com/a.jpg'), null);
});

test('dias.json do repositório é válido', () => {
  const j = JSON.parse(readFileSync(new URL('../public/data/dias.json', import.meta.url)));
  assert.equal(lerArquivo(j).recusados, 0);
});
