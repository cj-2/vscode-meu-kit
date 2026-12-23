import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addItems, removeItems, toGlob } from '../src/features/esconder/list';
import { recordToggle, restoreValue } from '../src/features/esconder/state';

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

test('lista sem repetição e remoção só do que foi pedido', () => {
  const items = addItems(['b'], ['a/c', 'b']);
  assert.deepEqual(items, ['a/c', 'b']);
  assert.deepEqual(removeItems(items, ['b', 'x']), ['a/c']);
});

test('caracteres de glob no caminho são tratados literalmente', () => {
  for (const path of ['app/[id]/page.tsx', 'a{1,2}.txt', 'normal/file.ts']) {
    const regExp = globToRegExpWithClasses(toGlob(path));
    assert.ok(regExp.test(path), path);
  }
  assert.equal(toGlob('app/[id]'), 'app/[[]id[]]');
});

/** Só o necessário para conferir o escape: `[x]` é o caractere x. */
function globToRegExpWithClasses(glob: string): RegExp {
  const source = glob.replace(/\[(.)\]|[.+^$()|\\]/g, (match, char) =>
    char === undefined ? `\\${match}` : `\\${char}`,
  );
  return new RegExp(`^${source}$`);
}
