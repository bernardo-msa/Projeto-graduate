import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithSession } from '../src/services/session.ts';

const ok = () => new Response(JSON.stringify({ ok: true }), { status: 200 });
const unauthorized = () => new Response('Unauthorized', { status: 401 });

test('anexa token de autenticação e preserva cabeçalhos', async () => {
  let observed;
  const response = await fetchWithSession('/alunos', { headers: { Accept: 'application/json' } },
    { accessToken: 'valid', expiresAt: 2_000_000_000, renew: async () => 'new' },
    async (_url, options) => { observed = options.headers; return ok(); }, () => 0);
  assert.equal(response.status, 200);
  assert.equal(observed.get('Authorization'), 'Bearer valid');
  assert.equal(observed.get('Accept'), 'application/json');
});

test('renova token que vai expirar antes da requisição', async () => {
  let used;
  let calls = 0;
  await fetchWithSession('/alunos', {}, {
    accessToken: 'old', expiresAt: 100, renew: async () => { calls++; return 'new'; },
  }, async (_url, options) => { used = options.headers.get('Authorization'); return ok(); }, () => 90_000);
  assert.equal(calls, 1);
  assert.equal(used, 'Bearer new');
});

test('em GET com 401 renova e repete uma vez', async () => {
  const used = [];
  let renewals = 0;
  const res = await fetchWithSession('/alunos', { method: 'GET' }, {
    accessToken: 'old', expiresAt: 2_000_000_000, renew: async () => { renewals++; return 'new'; },
  }, async (_url, options) => {
    used.push(options.headers.get('Authorization'));
    return used.length === 1 ? unauthorized() : ok();
  }, () => 0);
  assert.equal(res.status, 200);
  assert.deepEqual(used, ['Bearer old', 'Bearer new']);
  assert.equal(renewals, 1);
});

test('POST com 401 não repete operação de escrita', async () => {
  let calls = 0;
  let renewals = 0;
  const res = await fetchWithSession('/alunos', { method: 'POST', body: '{}' }, {
    accessToken: 'old', expiresAt: 2_000_000_000, renew: async () => { renewals++; return 'new'; },
  }, async () => { calls++; return unauthorized(); }, () => 0);
  assert.equal(res.status, 401);
  assert.equal(calls, 1);
  assert.equal(renewals, 0);
});

test('em GET com nova credencial inválida, não tenta indefinidamente', async () => {
  let calls = 0;
  const res = await fetchWithSession('/alunos', {}, {
    accessToken: 'old', expiresAt: 2_000_000_000, renew: async () => 'new',
  }, async () => { calls++; return unauthorized(); }, () => 0);
  assert.equal(res.status, 401);
  assert.equal(calls, 2);
});

test('renovações simultâneas compartilham uma única promessa', async () => {
  let calls = 0;
  const session = {
    accessToken: 'old', expiresAt: 100,
    renew: async () => { calls++; await new Promise((r) => setTimeout(r, 5)); return 'new'; },
  };
  const used = [];
  await Promise.all(Array.from({ length: 4 }, () =>
    fetchWithSession('/alunos', {}, session, async (_url, init) => {
      used.push(init.headers.get('Authorization')); return ok();
    }, () => 90_000)));
  assert.equal(calls, 1);
  assert.deepEqual(used, ['Bearer new', 'Bearer new', 'Bearer new', 'Bearer new']);
});

test('sem credencial nem renovação, retorna erro de sessão', async () => {
  await assert.rejects(() => fetchWithSession('/alunos', {},
    { renew: async () => undefined }, async () => ok()), /Sessão expirada/);
});
