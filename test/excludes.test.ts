import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyExcludes, restoreExcludes } from '../src/features/testes/excludes';

const desired = ['**/*.test.ts', '**/__tests__'];

test('adiciona preservando as entradas do usuário', () => {
  const user = { '**/.git': true, '**/x': { when: '$(basename).ts' } };
  const result = applyExcludes(user, [], desired);
  assert.deepEqual(result.value, { ...user, '**/*.test.ts': true, '**/__tests__': true });
  assert.deepEqual(result.managed, desired);
  assert.deepEqual(restoreExcludes(result.value, result.managed), { value: user, managed: [] });
});

test('não assume como sua uma entrada que o usuário já tinha', () => {
  for (const own of [true, false]) {
    const result = applyExcludes({ '**/__tests__': own }, [], desired);
    assert.deepEqual(result.managed, ['**/*.test.ts']);
    assert.deepEqual(restoreExcludes(result.value, result.managed).value, { '**/__tests__': own });
  }
});

test('reaplicar não muda nada', () => {
  const first = applyExcludes(undefined, [], desired);
  assert.deepEqual(applyExcludes(first.value, first.managed, desired), first);
});

test('entrada gerenciada que o usuário mudou para false passa a ser dele', () => {
  const result = applyExcludes({ '**/__tests__': false }, ['**/__tests__'], desired);
  assert.equal(result.value!['**/__tests__'], false);
  assert.ok(!result.managed.includes('**/__tests__'));
});

test('padrão que deixou de ser desejado é removido', () => {
  const result = applyExcludes({ a: true, b: true }, ['a'], ['c']);
  assert.deepEqual(result, { value: { b: true, c: true }, managed: ['c'] });
});

test('sem nada sobrando, a configuração é removida', () => {
  const applied = applyExcludes(undefined, [], desired);
  assert.equal(restoreExcludes(applied.value, applied.managed).value, undefined);
});
