import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatcher, excludeGlobs, globToRegExp } from '../src/features/testes/patterns';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const pkg = JSON.parse(readFileSync(path.resolve(__dirname, '../../package.json'), 'utf8'));

const properties = pkg.contributes.configuration[0].properties;
const defaults = {
  filePatterns: properties['meuKit.testes.filePatterns'].default,
  folderNames: properties['meuKit.testes.folderNames'].default,
  ignoredFolders: properties['meuKit.testes.ignoredFolders'].default,
};
const matcher = createMatcher(defaults);

test('reconhece os padrões padrão', () => {
  for (const path of [
    'a.test.ts',
    'src/b.spec.jsx',
    'c.test.mjs',
    'src/FooTest.java',
    'FooTests.java',
    'FooIT.java',
    'pkg/x_test.go',
    'test_x.py',
    'x_test.py',
    'src/__tests__/helper.ts',
    '__tests__/deep/er/data.json',
  ]) {
    assert.ok(matcher.isTestFile(path), path);
  }
});

test('não marca arquivos comuns como teste', () => {
  for (const path of [
    'test.ts',
    'appsettings.test.json',
    'Audit.java',
    'Testing.java',
    'contest.py',
    'latest_test.rs',
    'src/test/Helper.java',
    '__tests__',
  ]) {
    assert.ok(!matcher.isTestFile(path), path);
  }
});

test('globs: **, ?, chaves, caminho e caracteres especiais', () => {
  assert.ok(globToRegExp('**/e2e/*.ts').test('e2e/a.ts'));
  assert.ok(globToRegExp('**/e2e/*.ts').test('a/b/e2e/a.ts'));
  assert.ok(!globToRegExp('e2e/*.ts').test('e2e/sub/a.ts'));
  assert.ok(globToRegExp('e2e/**').test('e2e/sub/a.ts'));
  assert.ok(globToRegExp('a?.{x,y}').test('ab.y'));
  assert.ok(!globToRegExp('a.b+(c)').test('aXb+(c)'));
  assert.ok(globToRegExp('a.b+(c)').test('a.b+(c)'));
  const custom = createMatcher({ ...defaults, filePatterns: ['e2e/**/*.ts'] });
  assert.ok(custom.isTestFile('e2e/x/a.ts'));
  assert.ok(!custom.isTestFile('src/e2e/a.ts'));
});

test('pastas ignoradas', () => {
  for (const name of ['node_modules', 'build', 'dist', 'target']) {
    assert.ok(matcher.isIgnoredFolder(name), name);
  }
  assert.ok(!matcher.isIgnoredFolder('src'));
});

test('globs de files.exclude', () => {
  assert.deepEqual(
    excludeGlobs({ filePatterns: ['*Test.java', 'e2e/**'], folderNames: ['__tests__'], ignoredFolders: [] }),
    ['**/*Test.java', 'e2e/**', '**/__tests__'],
  );
});
