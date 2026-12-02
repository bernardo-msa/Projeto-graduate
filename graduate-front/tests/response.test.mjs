import test from 'node:test';
import assert from 'node:assert/strict';
import { unwrapApiResponse, isApiEnvelope } from '../src/services/response.ts';

test('extrai data somente de envelope completo', () => {
  const body = { statusCode: 200, timestamp: '2026-12-02T09:00:00.000Z', path: '/graduate/api/v1/alunos', data: [{ id: '1' }] };
  assert.equal(isApiEnvelope(body), true);
  assert.deepEqual(unwrapApiResponse(body), [{ id: '1' }]);
});

test('preserva objetos de domínio com campo data e respostas legadas', () => {
  const body = { data: '2026-12-02', titulo: 'Atendimento' };
  assert.equal(isApiEnvelope(body), false);
  assert.equal(unwrapApiResponse(body), body);
});

test('preserva valores nulos e listas legadas', () => {
  assert.equal(unwrapApiResponse(null), null);
  const arr = [1, 2];
  assert.equal(unwrapApiResponse(arr), arr);
});
