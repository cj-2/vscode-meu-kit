import * as path from 'node:path';
import * as vscode from 'vscode';
import type { ActiveFeature, Feature } from '../../core/feature';
import { syncExcludes, type ExcludeOwner } from '../../core/filesExclude';
import { addItems, removeItems, toGlob } from './list';
import { recordToggle, restoreValue, type ToggleRecord } from './state';

const SECTION = 'meuKit.esconder';
const GIT_SETTING = 'explorer.excludeGitIgnore';
/** Mantém o nome da versão 0.2.0 para não perder o valor anterior já guardado. */
const RECORD_KEY = 'gitignore.toggle';
const MANAGED_KEY = 'esconder.managedExcludes';

const folders = () => vscode.workspace.workspaceFolders ?? [];
/** Com .code-workspace, cada projeto guarda a própria lista no settings.json da pasta. */
const perFolder = () => vscode.workspace.workspaceFile !== undefined;

function owner(folder: vscode.WorkspaceFolder): ExcludeOwner {
  return perFolder()
    ? { stateKey: `${MANAGED_KEY}:${folder.uri}`, folder: folder.uri }
    : { stateKey: MANAGED_KEY };
}

function readItems(folder: vscode.WorkspaceFolder): string[] {
  const inspected = vscode.workspace
    .getConfiguration(SECTION, folder.uri)
    .inspect<string[]>('items');
  return (perFolder() ? inspected?.workspaceFolderValue : inspected?.workspaceValue) ?? [];
}

function writeItems(folder: vscode.WorkspaceFolder, items: string[]): Thenable<void> {
  return vscode.workspace
    .getConfiguration(SECTION, folder.uri)
    .update(
      'items',
      items.length > 0 ? items : undefined,
      perFolder()
        ? vscode.ConfigurationTarget.WorkspaceFolder
        : vscode.ConfigurationTarget.Workspace,
    );
}

const gitValue = () =>
  vscode.workspace.getConfiguration('explorer').inspect<boolean>('excludeGitIgnore')
    ?.workspaceValue;

/** O valor do workspace manda; sem ele, vale o que estiver em efeito em alguma pasta. */
function isHidden(): boolean {
  return (
    gitValue() ??
    folders().some((folder) =>
      vscode.workspace.getConfiguration('explorer', folder.uri).get('excludeGitIgnore', false),
    )
  );
}

function writeGit(value: boolean | undefined): Thenable<void> {
  return vscode.workspace
    .getConfiguration('explorer')
    .update('excludeGitIgnore', value, vscode.ConfigurationTarget.Workspace);
}

/** Agrupa os recursos do Explorer por pasta, ignorando as raízes e o que está fora. */
function byFolder(uris: readonly vscode.Uri[]): Map<vscode.WorkspaceFolder, string[]> {
  const grouped = new Map<vscode.WorkspaceFolder, string[]>();
  for (const uri of uris) {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    const relative = folder && path.posix.relative(folder.uri.path, uri.path);
    if (folder && relative) {
      grouped.set(folder, [...(grouped.get(folder) ?? []), relative]);
    }
  }
  return grouped;
}

function activate(context: vscode.ExtensionContext): ActiveFeature {
  let disposed = false;
  let queue: Promise<void> = Promise.resolve();

  async function update(): Promise<void> {
    if (disposed) {
      return;
    }
    const hidden = isHidden();
    await vscode.commands.executeCommand('setContext', `${SECTION}.hidden`, hidden);
    await vscode.commands.executeCommand(
      'setContext',
      `${SECTION}.paths`,
      folders().flatMap((folder) =>
        readItems(folder).map((item) => vscode.Uri.joinPath(folder.uri, item).fsPath),
      ),
    );
    for (const folder of folders()) {
      await syncExcludes(context, owner(folder), () => {
        if (disposed) {
          return undefined;
        }
        return hidden ? readItems(folder).map(toGlob) : [];
      });
    }
  }

  function report(error: unknown): void {
    console.error('meu-kit: esconder', error);
    void vscode.window.showErrorMessage(`meu-kit (esconder): ${error}`);
  }

  function refresh(): Promise<void> {
    queue = queue.then(update).catch(report);
    return queue;
  }

  async function setHidden(hidden: boolean): Promise<void> {
    if (folders().length === 0) {
      void vscode.window.showInformationMessage('meu-kit: abra uma pasta primeiro.');
      return;
    }
    const record = recordToggle(
      context.workspaceState.get<ToggleRecord>(RECORD_KEY),
      gitValue(),
      hidden,
    );
    await writeGit(hidden);
    await context.workspaceState.update(RECORD_KEY, record);
    await refresh();
    const overridden = folders().some(
      (folder) =>
        vscode.workspace.getConfiguration('explorer', folder.uri).get('excludeGitIgnore') !== hidden,
    );
    if (overridden) {
      void vscode.window.showWarningMessage(
        `meu-kit: uma pasta do workspace define ${GIT_SETTING} por conta própria e prevalece.`,
      );
    }
  }

  async function add(uri?: vscode.Uri, selected?: vscode.Uri[]): Promise<void> {
    const grouped = byFolder(selected ?? (uri ? [uri] : []));
    for (const [folder, relative] of grouped) {
      await writeItems(folder, addItems(readItems(folder), relative));
    }
    await refresh();
    if (grouped.size > 0 && !isHidden()) {
      // Sem await: o comando não pode ficar preso esperando a notificação ser fechada.
      void vscode.window
        .showInformationMessage('meu-kit: adicionado à lista de esconder.', 'Esconder agora')
        .then((choice) => (choice ? setHidden(true) : undefined))
        .then(undefined, report);
    }
  }

  async function pickItems(): Promise<Map<vscode.WorkspaceFolder, string[]>> {
    const entries = folders().flatMap((folder) =>
      readItems(folder).map((item) => ({
        label: item,
        description: folders().length > 1 ? folder.name : undefined,
        folder,
      })),
    );
    if (entries.length === 0) {
      void vscode.window.showInformationMessage('meu-kit: a lista de esconder está vazia.');
      return new Map();
    }
    const picked = await vscode.window.showQuickPick(entries, {
      canPickMany: true,
      placeHolder: 'Marque os itens para tirar da lista de esconder',
    });
    const grouped = new Map<vscode.WorkspaceFolder, string[]>();
    for (const { folder, label } of picked ?? []) {
      grouped.set(folder, [...(grouped.get(folder) ?? []), label]);
    }
    return grouped;
  }

  /** Com recursos (botão direito) remove-os; sem argumentos (paleta) pergunta quais. */
  async function remove(uri?: vscode.Uri, selected?: vscode.Uri[]): Promise<void> {
    const grouped = uri ? byFolder(selected ?? [uri]) : await pickItems();
    for (const [folder, relative] of grouped) {
      await writeItems(folder, removeItems(readItems(folder), relative));
    }
    await refresh();
  }

  const disposables = vscode.Disposable.from(
    vscode.commands.registerCommand(`${SECTION}.hide`, () => setHidden(true)),
    vscode.commands.registerCommand(`${SECTION}.show`, () => setHidden(false)),
    vscode.commands.registerCommand(`${SECTION}.add`, add),
    vscode.commands.registerCommand(`${SECTION}.remove`, remove),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (
        event.affectsConfiguration(GIT_SETTING) ||
        event.affectsConfiguration(`${SECTION}.items`)
      ) {
        void refresh();
      }
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => void refresh()),
  );

  void refresh();

  return {
    dispose() {
      disposed = true;
      disposables.dispose();
    },
  };
}

/** Desfaz o que foi escondido; a lista continua nas configurações. */
async function cleanup(context: vscode.ExtensionContext): Promise<void> {
  if (folders().length === 0) {
    return;
  }
  for (const folder of folders()) {
    await syncExcludes(context, owner(folder), () => []);
  }
  const record = context.workspaceState.get<ToggleRecord>(RECORD_KEY);
  if (!record) {
    return;
  }
  const restore = restoreValue(record, gitValue());
  if (restore) {
    await writeGit(restore.value);
  }
  await context.workspaceState.update(RECORD_KEY, undefined);
}

/** Até a 0.2.0 o módulo se chamava `gitignore`: leva o liga/desliga para o nome novo. */
async function migrate(): Promise<void> {
  const legacy = vscode.workspace.getConfiguration('meuKit.gitignore');
  const current = vscode.workspace.getConfiguration(SECTION);
  const old = legacy.inspect<boolean>('enabled');
  const now = current.inspect<boolean>('enabled');
  for (const [target, value, existing] of [
    [vscode.ConfigurationTarget.Global, old?.globalValue, now?.globalValue],
    [vscode.ConfigurationTarget.Workspace, old?.workspaceValue, now?.workspaceValue],
  ] as const) {
    if (value !== undefined) {
      if (existing === undefined) {
        await current.update('enabled', value, target);
      }
      await legacy.update('enabled', undefined, target);
    }
  }
}

export const esconder: Feature = { id: 'esconder', activate, cleanup, migrate };
