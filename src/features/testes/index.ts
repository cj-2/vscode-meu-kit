import * as vscode from 'vscode';
import type { ActiveFeature, Feature } from '../../core/feature';
import { managedExcludes, syncExcludes } from '../../core/filesExclude';
import { excludeGlobs, type TestPatterns } from './patterns';
import { TestTreeProvider } from './provider';


const SECTION = 'meuKit.testes';
/** Escolha feita pelos botões da view; prevalece sobre a configuração. */
const HIDDEN_KEY = 'testes.hidden';
const OWNER = { stateKey: 'testes.managedExcludes' };

function readPatterns(): TestPatterns {
  const config = vscode.workspace.getConfiguration(SECTION);
  return {
    filePatterns: config.get<string[]>('filePatterns', []),
    folderNames: config.get<string[]>('folderNames', []),
    ignoredFolders: config.get<string[]>('ignoredFolders', []),
  };
}

function activate(context: vscode.ExtensionContext): ActiveFeature {
  const provider = new TestTreeProvider();
  const view = vscode.window.createTreeView(SECTION, {
    treeDataProvider: provider,
    showCollapseAll: true,
  });
  view.message = 'Procurando testes…';

  let disposed = false;
  let timer: NodeJS.Timeout | undefined;
  let queue: Promise<void> = Promise.resolve();

  const isHidden = () =>
    context.workspaceState.get<boolean>(HIDDEN_KEY) ??
    vscode.workspace.getConfiguration(SECTION).get('hideInExplorer', true);

  async function update(): Promise<void> {
    if (disposed) {
      return;
    }
    const patterns = readPatterns();
    await provider.refresh(patterns);
    if (disposed) {
      return;
    }
    view.message = provider.fileCount === 0 ? 'Nenhum arquivo de teste encontrado.' : undefined;
    await vscode.commands.executeCommand('setContext', 'meuKit.testes.hidden', isHidden());
    await syncExcludes(context, OWNER, () => {
      if (disposed) {
        return undefined;
      }
      if (!isHidden()) {
        return [];
      }
      // Projeto sem nenhum teste não ganha um .vscode/settings.json à toa.
      const relevant = provider.fileCount > 0 || managedExcludes(context, OWNER.stateKey).length > 0;
      return relevant ? excludeGlobs(patterns) : undefined;
    });
  }

  function refresh(): Promise<void> {
    queue = queue.then(update).catch((error) => {
      console.error('meu-kit: testes', error);
      void vscode.window.showErrorMessage(`meu-kit (testes): ${error}`);
    });
    return queue;
  }

  function scheduleRefresh(): void {
    clearTimeout(timer);
    timer = setTimeout(() => void refresh(), 300);
  }

  function onFileEvent(uri: vscode.Uri): void {
    const ignored = new Set(readPatterns().ignoredFolders);
    const relative = vscode.workspace.asRelativePath(uri, false);
    // Mudanças dentro de pastas ignoradas (builds, instalações) não afetam a view.
    if (!relative.split('/').slice(0, -1).some((segment) => ignored.has(segment))) {
      scheduleRefresh();
    }
  }

  async function setHidden(hidden: boolean): Promise<void> {
    await context.workspaceState.update(HIDDEN_KEY, hidden);
    await refresh();
  }

  // Renomear e mover chegam como remoção + criação; apagar uma pasta gera um único evento.
  const watcher = vscode.workspace.createFileSystemWatcher('**/*', false, true, false);

  const disposables = vscode.Disposable.from(
    view,
    watcher,
    watcher.onDidCreate(onFileEvent),
    watcher.onDidDelete(onFileEvent),
    vscode.workspace.onDidChangeWorkspaceFolders(scheduleRefresh),
    vscode.workspace.onDidChangeConfiguration(async (event) => {
      if (event.affectsConfiguration(`${SECTION}.hideInExplorer`)) {
        await context.workspaceState.update(HIDDEN_KEY, undefined);
      }
      if (event.affectsConfiguration(SECTION)) {
        scheduleRefresh();
      }
    }),
    vscode.commands.registerCommand('meuKit.testes.show', () => setHidden(false)),
    vscode.commands.registerCommand('meuKit.testes.hide', () => setHidden(true)),
    vscode.commands.registerCommand('meuKit.testes.refresh', refresh),
  );

  void refresh();

  return {
    api: { provider, refresh },
    dispose() {
      disposed = true;
      clearTimeout(timer);
      disposables.dispose();
    },
  };
}

export const testes: Feature = {
  id: 'testes',
  activate,
  cleanup: (context) => syncExcludes(context, OWNER, () => []),
};
