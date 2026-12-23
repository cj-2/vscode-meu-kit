import assert from 'node:assert/strict';
import * as vscode from 'vscode';
import type { TestTreeProvider, Item } from '../../src/features/testes/provider';

async function until(check: () => boolean | Promise<boolean>, what: string) {
  const deadline = Date.now() + 20_000;
  while (!(await check())) {
    assert.ok(Date.now() < deadline, `tempo esgotado: ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

function files(items: Item[]): string[] {
  return items.flatMap((item) =>
    item.isDirectory ? files(item.children) : [vscode.workspace.asRelativePath(item.uri, false)],
  );
}

const workspaceExclude = () =>
  vscode.workspace.getConfiguration('files').inspect<Record<string, unknown>>('exclude')
    ?.workspaceValue ?? {};

const visible = async (glob: string) => (await vscode.workspace.findFiles(glob)).length;

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('carlosjunior.meu-kit')!;
  const exported = await extension.activate();
  const { provider } = exported.featureApi('testes') as { provider: TestTreeProvider };
  const multi = vscode.workspace.workspaceFolders!.length > 1;
  const listed = () => files(provider.getChildren()).sort();
  const base = multi
    ? ['pkg/b_test.go', 'src/FooIT.java', 'src/a.test.ts']
    : ['src/FooIT.java', 'src/a.test.ts'];
  // No cenário multi-root, o exclude do usuário fica na pasta, não no workspace.
  const userKeys = multi ? [] : ['**/secreto'];

  await until(() => listed().join() === base.join(), `view inicial: ${listed()}`);
  await until(() => '**/*IT.java' in workspaceExclude(), 'exclude aplicado');
  for (const key of userKeys) {
    assert.equal(workspaceExclude()[key], true, 'entrada do usuário preservada');
  }
  await until(async () => (await visible('**/a.test.ts')) === 0, 'teste escondido');
  assert.equal(await visible('**/Audit.java'), 1, '*IT.java não pode esconder Audit.java');
  await vscode.commands.executeCommand('meuKit.testes.refresh');
  assert.deepEqual(listed(), base, 'view continua vendo arquivos escondidos');

  const folder = vscode.workspace.workspaceFolders![0].uri;
  const created = vscode.Uri.joinPath(folder, 'novo/__tests__/c.ts');
  const renamed = vscode.Uri.joinPath(folder, 'novo/c.spec.ts');
  await vscode.workspace.fs.writeFile(created, new Uint8Array());
  await until(() => listed().includes('novo/__tests__/c.ts'), 'criação');
  await vscode.workspace.fs.rename(created, renamed);
  await until(
    () => listed().includes('novo/c.spec.ts') && !listed().includes('novo/__tests__/c.ts'),
    'renomeação',
  );
  await vscode.workspace.fs.delete(vscode.Uri.joinPath(folder, 'novo'), { recursive: true });
  await until(() => listed().join() === base.join(), 'remoção de pasta');

  await vscode.commands.executeCommand('meuKit.testes.show');
  assert.deepEqual(Object.keys(workspaceExclude()), userKeys, 'mostrar restaura');
  await vscode.commands.executeCommand('meuKit.testes.hide');
  assert.ok('**/__tests__' in workspaceExclude(), 'esconder reaplica');

  await checkGitignore();

  await vscode.workspace
    .getConfiguration('meuKit.testes')
    .update('enabled', false, vscode.ConfigurationTarget.Workspace);
  await until(
    () => Object.keys(workspaceExclude()).join() === userKeys.join(),
    'desligar o módulo restaura',
  );
  console.log(`meu-kit e2e OK (${multi ? 'multi-root' : 'pasta única'})`);
}

async function checkGitignore() {
  const value = () =>
    vscode.workspace.getConfiguration('explorer').inspect<boolean>('excludeGitIgnore')
      ?.workspaceValue;
  assert.equal(value(), undefined);
  await vscode.commands.executeCommand('meuKit.gitignore.hide');
  assert.equal(value(), true, 'esconder ignorados');
  await vscode.commands.executeCommand('meuKit.gitignore.show');
  assert.equal(value(), false, 'mostrar ignorados');
  await vscode.workspace
    .getConfiguration('meuKit.gitignore')
    .update('enabled', false, vscode.ConfigurationTarget.Workspace);
  await until(() => value() === undefined, 'desligar o módulo gitignore restaura');
  const commands = await vscode.commands.getCommands(true);
  assert.ok(!commands.includes('meuKit.gitignore.hide'), 'comandos removidos');
}
