import { isDeepStrictEqual } from 'node:util';
import * as vscode from 'vscode';
import { applyExcludes, type Excludes } from './excludes';

export interface ExcludeOwner {
  /** Chave do workspaceState com as entradas que pertencem a este dono. */
  stateKey: string;
  /** Grava no settings.json desta pasta; sem ela, no escopo do workspace. */
  folder?: vscode.Uri;
}

// Fila única: todos os módulos leem e regravam o mesmo objeto files.exclude.
let queue: Promise<void> = Promise.resolve();

export function managedExcludes(context: vscode.ExtensionContext, stateKey: string): string[] {
  return context.workspaceState.get<string[]>(stateKey, []);
}

/**
 * Deixa no files.exclude exatamente `desired()` entre as entradas do dono, sem tocar nas demais.
 * `desired` é avaliado na hora de escrever e pode devolver undefined para não mexer em nada.
 */
export function syncExcludes(
  context: vscode.ExtensionContext,
  { stateKey, folder }: ExcludeOwner,
  desired: () => string[] | undefined,
): Promise<void> {
  const next = queue.then(async () => {
    const globs = desired();
    if (!globs || !vscode.workspace.workspaceFolders?.length) {
      return;
    }
    const config = vscode.workspace.getConfiguration('files', folder);
    const inspected = config.inspect<Excludes>('exclude');
    const current = folder ? inspected?.workspaceFolderValue : inspected?.workspaceValue;
    const result = applyExcludes(current, managedExcludes(context, stateKey), globs);
    if (!isDeepStrictEqual(current ?? {}, result.value ?? {})) {
      await config.update(
        'exclude',
        result.value,
        folder
          ? vscode.ConfigurationTarget.WorkspaceFolder
          : vscode.ConfigurationTarget.Workspace,
      );
    }
    await context.workspaceState.update(stateKey, result.managed);
  });
  queue = next.catch(() => {});
  return next;
}
