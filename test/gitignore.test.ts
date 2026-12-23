import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordToggle, restoreValue } from '../src/features/gitignore/state';

test('vários cliques mantêm o valor original', () => {
  let record = recordToggle(undefined, undefined, true);
  record = recordToggle(record, true, false);
  record = recordToggle(record, false, true);
  assert.deepEqual(restoreValue(record, true), { value: undefined });
});

test('restaura um valor que o usuário já tinha', () => {
  assert.deepEqual(restoreValue(recordToggle(undefined, true, false), false), { value: true });
});

test('edição manual depois do clique não é desfeita', () => {
  const record = recordToggle(undefined, undefined, true);
  assert.equal(restoreValue(record, false), undefined);
  assert.equal(recordToggle(record, false, true).previous, false);
});

test('sem clique, nada a restaurar', () => {
  assert.equal(restoreValue(undefined, true), undefined);
});
