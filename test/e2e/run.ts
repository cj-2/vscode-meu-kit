import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { runTests } from '@vscode/test-electron';

/** Abre um VS Code de verdade (cópia baixada, perfil isolado) sobre um workspace descartável. */
async function main() {
  const root = mkdtempSync(path.join(tmpdir(), 'meu-kit-e2e-'));
  const write = (file: string, content = '') => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  };
  write('um/.vscode/settings.json', '{ "files.exclude": { "**/secreto": true } }');
  write('um/src/a.test.ts');
  write('um/src/a.ts');
  write('um/src/Audit.java');
  write('um/src/FooIT.java');
  write('um/node_modules/x/x.test.js');
  write('dois/pkg/b_test.go');
  write(
    'multi.code-workspace',
    JSON.stringify({ folders: [{ path: 'um' }, { path: 'dois' }] }),
  );

  const extensionDevelopmentPath = path.resolve(__dirname, '../../..');
  try {
    for (const target of ['um', 'multi.code-workspace']) {
      // Cada cenário parte do mesmo settings.json.
      write('um/.vscode/settings.json', '{ "files.exclude": { "**/secreto": true } }');
      await runTests({
        extensionDevelopmentPath,
        extensionTestsPath: path.join(__dirname, 'suite'),
        launchArgs: [path.join(root, target), '--disable-extensions', '--profile-temp'],
      });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
