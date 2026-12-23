import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatcher } from '../src/features/testes/patterns';
import { findTestFiles, type DirEntry } from '../src/features/testes/scan';
import { buildTree, type TreeNode } from '../src/features/testes/tree';

const shape = (nodes: TreeNode[]): unknown[] =>
  nodes.map((node) => (node.isDirectory ? [node.name, shape(node.children)] : node.name));

test('monta a hierarquia com pastas antes dos arquivos', () => {
  const tree = buildTree(['z.test.ts', 'src/b/c.test.ts', 'src/a.test.ts', 'src/b/a.test.ts']);
  assert.deepEqual(shape(tree), [
    ['src', [['b', ['a.test.ts', 'c.test.ts']], 'a.test.ts']],
    'z.test.ts',
  ]);
  assert.equal(tree[0].children[0].children[0].path, 'src/b/a.test.ts');
});

test('árvore vazia', () => {
  assert.deepEqual(buildTree([]), []);
});

test('varredura poda ignoradas e links de pasta, e tolera erro de leitura', async () => {
  const dir = (name: string, isSymlink = false): DirEntry => ({ name, isDirectory: true, isSymlink });
  const file = (name: string): DirEntry => ({ name, isDirectory: false, isSymlink: false });
  const fs: Record<string, DirEntry[]> = {
    '': [dir('src'), dir('node_modules'), dir('link', true), dir('sumiu'), file('a.test.ts')],
    src: [file('main.ts'), file('main.spec.ts')],
  };
  const read: string[] = [];
  const matcher = createMatcher({
    filePatterns: ['*.test.ts', '*.spec.ts'],
    folderNames: [],
    ignoredFolders: ['node_modules'],
  });
  const found = await findTestFiles(async (path) => {
    read.push(path);
    if (!fs[path]) {
      throw new Error('não existe');
    }
    return fs[path];
  }, matcher);
  assert.deepEqual(found, ['a.test.ts', 'src/main.spec.ts']);
  assert.deepEqual(read.sort(), ['', 'src', 'sumiu']);
});
