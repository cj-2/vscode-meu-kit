import * as vscode from 'vscode';
import type { ActiveFeature, Feature } from '../../core/feature';
import { recordToggle, restoreValue, type ToggleRecord } from './state';

const SETTING = 'explorer.excludeGitIgnore';
const RECORD_KEY = 'gitignore.toggle';

const workspaceValue = () =>
  vscode.workspace.getConfiguration('explorer').inspect<boolean>('excludeGitIgnore')
    ?.workspaceValue;

/** Em multi-root cada pasta pode ter o seu valor; basta uma escondendo para contar. */
function isHidden(): boolean {
  const scopes = vscode.workspace.workspaceFolders?.map((folder) => folder.uri) ?? [undefined];
  return scopes.some((scope) =>
    vscode.workspace.getConfiguration('explorer', scope).get('excludeGitIgnore', false),
  );
}

function write(value: boolean | undefined): Thenable<void> {
  return vscode.workspace
    .getConfiguration('explorer')
    .update('excludeGitIgnore', value, vscode.ConfigurationTarget.Workspace);
}

function updateIcon(): Thenable<unknown> {
  return vscode.commands.executeCommand('setContext', 'meuKit.gitignore.hidden', isHidden());
}

async function setHidden(context: vscode.ExtensionContext, hidden: boolean): Promise<void> {
  if (!vscode.workspace.workspaceFolders?.length) {
    void vscode.window.showInformationMessage('meu-kit: abra uma pasta primeiro.');
    return;
  }
  const record = recordToggle(
    context.workspaceState.get<ToggleRecord>(RECORD_KEY),
    workspaceValue(),
    hidden,
  );
  await write(hidden);
  await context.workspaceState.update(RECORD_KEY, record);
  await updateIcon();
  if (isHidden() !== hidden) {
    void vscode.window.showWarningMessage(
      `meu-kit: uma pasta do workspace define ${SETTING} por conta própria e prevalece.`,
    );
  }
}

function activate(context: vscode.ExtensionContext): ActiveFeature {
  void updateIcon();
  return vscode.Disposable.from(
    vscode.commands.registerCommand('meuKit.gitignore.hide', () => setHidden(context, true)),
    vscode.commands.registerCommand('meuKit.gitignore.show', () => setHidden(context, false)),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration(SETTING)) {
        void updateIcon();
      }
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => void updateIcon()),
  );
}

async function cleanup(context: vscode.ExtensionContext): Promise<void> {
  const record = context.workspaceState.get<ToggleRecord>(RECORD_KEY);
  if (!record || !vscode.workspace.workspaceFolders?.length) {
    return;
  }
  const restore = restoreValue(record, workspaceValue());
  if (restore) {
    await write(restore.value);
  }
  await context.workspaceState.update(RECORD_KEY, undefined);
}

export const gitignore: Feature = { id: 'gitignore', activate, cleanup };
