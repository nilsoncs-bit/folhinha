import test from 'node:test';
import assert from 'node:assert/strict';
import { criarArmazem, adaptadorLocal } from '../public/js/armazem.js';
import { criarSincronia, juntar } from '../public/js/sincronia.js';

const D = '2027-01-05';
function banco() {
  const linhas = new Map(); let relogio = 0;
  return {
    linhas,
    subir(novas) {
      for (const l of novas) {
        const vazia = { rating: null, spotify_url: null, bg_image: null, note: null, events: null };
        linhas.set(l.date, { ...vazia, ...linhas.get(l.date), ...l, updated_at: String(++relogio).padStart(6, '0') });
      }
    },
    baixar: (cursor) => structuredClone([...linhas.values()].filter((l) => !cursor || l.updated_at >= cursor)
      .sort((a, b) => a.updated_at.localeCompare(b.updated_at))),
  };
}
function aparelho(db) {
  const m = new Map();
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const armazem = criarArmazem({ base: new Map(), adaptador: adaptadorLocal(storage), hoje: () => D });
  const nuvem = { sessao: () => ({ usuario: 'eu' }), sair: async () => {}, subir: async (l) => db.subir(l), baixar: async (c) => db.baixar(c) };
  const s = criarSincronia({ armazem, nuvem, storage });
  armazem.observar(s.anotar);
  return { armazem, nuvem, ...s };
}

test('primeiro encontro junta os dois diários', async () => {
  const db = banco(), a = aparelho(db), b = aparelho(db);
  a.armazem.alterar(D, { note: 'um', events: [{ text: 'x' }] });
  b.armazem.alterar(D, { note: 'dois', events: [{ text: 'x' }, { text: 'y' }] });
  await a.sincronizar(); await b.sincronizar(); await a.sincronizar();
  assert.equal(a.armazem.dia(D).note, 'um\n\ndois');
  assert.deepEqual(a.armazem.dia(D), b.armazem.dia(D));
  assert.equal(a.armazem.dia(D).events.length, 2);
  assert.equal(juntar('note', 'um', 'um e mais'), 'um e mais');
});

test('nota apagada chega ao outro aparelho', async () => {
  const db = banco(), a = aparelho(db), b = aparelho(db);
  a.armazem.alterar(D, { rating: 4 });
  await a.sincronizar(); await b.sincronizar();
  assert.equal(b.armazem.dia(D).rating, 4);
  b.armazem.alterar(D, { rating: null });
  await b.sincronizar(); await a.sincronizar();
  assert.equal(a.armazem.dia(D).rating, null);
});

test('edição durante o envio continua pendente e não é engolida', async () => {
  const db = banco(), a = aparelho(db);
  await a.sincronizar();
  a.armazem.alterar(D, { note: 'v1' });
  const original = a.nuvem.subir;
  a.nuvem.subir = async (l) => { a.nuvem.subir = original; await original(l); a.armazem.alterar(D, { note: 'v2' }); };
  await a.sincronizar();
  assert.equal(a.armazem.dia(D).note, 'v2');
  assert.equal(db.linhas.get(D).note, 'v2');
  assert.equal(a.pendentes(), 0);
});

test('falha de rede mantém tudo pendente', async () => {
  const db = banco(), a = aparelho(db);
  await a.sincronizar();
  a.armazem.alterar(D, { note: 'offline' });
  const original = a.nuvem.subir;
  a.nuvem.subir = async () => { throw new TypeError('rede'); };
  await assert.rejects(a.sincronizar());
  assert.equal(a.pendentes(), 1);
  a.nuvem.subir = original;
  await a.sincronizar();
  assert.equal(db.linhas.get(D).note, 'offline');
});
