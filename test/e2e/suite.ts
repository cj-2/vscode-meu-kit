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

  await checkEsconder();
  await checkTema(exported);

  await vscode.workspace
    .getConfiguration('meuKit.testes')
    .update('enabled', false, vscode.ConfigurationTarget.Workspace);
  await until(
    () => Object.keys(workspaceExclude()).join() === userKeys.join(),
    'desligar o módulo restaura',
  );
  console.log(`meu-kit e2e OK (${multi ? 'multi-root' : 'pasta única'})`);
}

async function checkEsconder() {
  const git = () =>
    vscode.workspace.getConfiguration('explorer').inspect<boolean>('excludeGitIgnore')
      ?.workspaceValue;
  const multi = vscode.workspace.workspaceFile !== undefined;
  const folder = vscode.workspace.workspaceFolders![0];
  const inspectHere = <T>(section: string, key: string) => {
    const inspected = vscode.workspace.getConfiguration(section, folder.uri).inspect<T>(key);
    return multi ? inspected?.workspaceFolderValue : inspected?.workspaceValue;
  };
  const items = () => inspectHere<string[]>('meuKit.esconder', 'items');
  const exclude = () => inspectHere<Record<string, unknown>>('files', 'exclude') ?? {};
  const uri = (file: string) => vscode.Uri.joinPath(folder.uri, file);
  const added = ['lista.txt', 'app/[id]'];
  for (const file of ['lista.txt', 'sub/lista.txt', 'app/[id]/page.ts', 'app/i/page.ts']) {
    await vscode.workspace.fs.writeFile(uri(file), new Uint8Array());
  }
  const before = Object.keys(exclude()).sort();
  const testKeys = () => Object.keys(workspaceExclude()).filter((key) => key.startsWith('**/*'));
  const testsBefore = testKeys();
  assert.ok(testsBefore.length > 0, 'testes escondidos antes');

  assert.equal(git(), undefined);
  await vscode.commands.executeCommand('meuKit.esconder.add', uri(added[0]), added.map(uri));
  assert.deepEqual(items(), ['app/[id]', 'lista.txt'], 'lista gravada no projeto');
  assert.equal(await visible('**/lista.txt'), 2, 'visível até clicar');

  await vscode.commands.executeCommand('meuKit.esconder.hide');
  assert.equal(git(), true, 'esconder ignorados');
  await until(async () => (await visible('**/lista.txt')) === 1, 'só o item listado some');
  await until(async () => (await visible('app/**/page.ts')) === 1, 'colchetes são literais');
  assert.equal((await vscode.workspace.findFiles('app/i/page.ts')).length, 1);
  assert.deepEqual(testKeys(), testsBefore, 'não conflita com os testes');

  await vscode.commands.executeCommand('meuKit.esconder.show');
  assert.equal(git(), false, 'mostrar ignorados');
  assert.deepEqual(Object.keys(exclude()).sort(), before, 'só as entradas da lista saem');
  await until(async () => (await visible('**/lista.txt')) === 2, 'item volta');

  // Mostrar e esconder testes não mexe nos itens da lista.
  await vscode.commands.executeCommand('meuKit.esconder.hide');
  await vscode.commands.executeCommand('meuKit.testes.show');
  assert.ok('lista.txt' in exclude(), 'item continua escondido');
  await vscode.commands.executeCommand('meuKit.testes.hide');

  await vscode.commands.executeCommand('meuKit.esconder.remove', uri('lista.txt'));
  assert.deepEqual(items(), ['app/[id]']);
  assert.ok(!('lista.txt' in exclude()), 'removido volta a aparecer');

  await vscode.workspace
    .getConfiguration('meuKit.esconder')
    .update('enabled', false, vscode.ConfigurationTarget.Workspace);
  await until(
    () => git() === undefined && !('app/[[]id[]]' in exclude()),
    'desligar o módulo restaura',
  );
  assert.deepEqual(items(), ['app/[id]'], 'a lista é mantida');
  const commands = await vscode.commands.getCommands(true);
  assert.ok(!commands.includes('meuKit.esconder.hide'), 'comandos removidos');
}

async function checkTema(exported: { featureApi(id: string): unknown }) {
  const { item } = exported.featureApi('tema') as { item: vscode.StatusBarItem };
  const { Global, Workspace } = vscode.ConfigurationTarget;
  const set = (key: string, value: unknown, target = Global) => {
    const [section, name] = key.split('.');
    return vscode.workspace.getConfiguration(section).update(name, value, target);
  };
  const inspect = (section: string, key: string) =>
    vscode.workspace.getConfiguration(section).inspect(key)!;
  const light = () => vscode.window.activeColorTheme.kind === vscode.ColorThemeKind.Light;
  const dark = () => vscode.window.activeColorTheme.kind === vscode.ColorThemeKind.Dark;
  const toggle = () => vscode.commands.executeCommand('meuKit.tema.toggle');

  // Preferido claro escuro (Monokai) e, antes dos cliques, um tema claro escolhido por fora.
  await set('window.autoDetectColorScheme', false);
  await set('workbench.preferredLightColorTheme', 'Monokai');
  await set('workbench.preferredDarkColorTheme', 'Monokai');
  await set('workbench.colorTheme', 'Solarized Light');
  await until(light, 'troca feita por fora');
  await until(() => item.text.startsWith('\u2600'), 'ícone acompanha');

  await toggle();
  assert.ok(dark(), 'claro -> escuro');
  assert.equal(inspect('workbench', 'colorTheme').globalValue, 'Monokai');
  assert.equal(item.text, '\u263E');
  await toggle();
  assert.ok(light(), 'preferido claro inválido cai no embutido');

  await set('workbench.colorTheme', 'Solarized Light', Workspace);
  await toggle();
  assert.ok(dark(), 'vence o workspace');
  assert.equal(inspect('workbench', 'colorTheme').workspaceValue, 'Monokai');

  await set('workbench.colorTheme', undefined, Workspace);
  await set('window.autoDetectColorScheme', true);
  const wasLight = light();
  await toggle();
  assert.equal(light(), !wasLight, 'vence o autoDetectColorScheme');
  assert.equal(inspect('window', 'autoDetectColorScheme').globalValue, false);

  // Escolher os temas: o preferido claro escuro é trocado e o botão passa a usar a escolha.
  const select = (mode: string, name: string) =>
    vscode.commands.executeCommand('meuKit.tema.select', mode, name);
  const current = () => inspect('workbench', 'colorTheme').globalValue;
  await set('workbench.colorTheme', 'Monokai');
  await until(dark, 'tema escuro antes da escolha');
  await select('light', 'Solarized Light');
  assert.equal(inspect('workbench', 'preferredLightColorTheme').globalValue, 'Solarized Light');
  assert.ok(dark(), 'escolher o outro modo não troca o tema');
  await select('dark', 'Solarized Dark');
  await until(() => current() === 'Solarized Dark', 'modo em uso aplica na hora');
  await toggle();
  assert.equal(current(), 'Solarized Light');
  await toggle();
  assert.equal(current(), 'Solarized Dark');
  await set('workbench.preferredDarkColorTheme', 'Monokai', Workspace);
  await select('dark', 'Abyss');
  assert.equal(inspect('workbench', 'preferredDarkColorTheme').workspaceValue, 'Abyss');
  await set('workbench.preferredDarkColorTheme', undefined, Workspace);
  await set('workbench.colorTheme', undefined, Workspace);

  for (const key of ['preferredLightColorTheme', 'preferredDarkColorTheme', 'colorTheme']) {
    await set(`workbench.${key}`, undefined);
  }
  await set('window.autoDetectColorScheme', undefined);
}
