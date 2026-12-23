import { isDeepStrictEqual } from 'node:util';
import * as vscode from 'vscode';
import { applyExcludes, type Excludes, type ExcludesResult } from './excludes';

const MANAGED_KEY = 'testes.managedExcludes';
let queue: Promise<void> = Promise.resolve();

export function managedExcludes(context: vscode.ExtensionContext): string[] {
  return context.workspaceState.get<string[]>(MANAGED_KEY, []);
}

/**
 * Deixa no files.exclude do workspace exatamente `desired()` entre as entradas da extensão.
 * As escritas são enfileiradas; `desired` é avaliado na hora de escrever e pode devolver
 * undefined para não mexer em nada.
 */
export function syncExcludes(
  context: vscode.ExtensionContext,
  desired: () => string[] | undefined,
): Promise<void> {
  const next = queue.then(async () => {
    const globs = desired();
    if (!globs || !vscode.workspace.workspaceFolders?.length) {
      return;
    }
    const config = vscode.workspace.getConfiguration('files');
    const current = config.inspect<Excludes>('exclude')?.workspaceValue;
    const result: ExcludesResult = applyExcludes(current, managedExcludes(context), globs);
    if (!isDeepStrictEqual(current ?? {}, result.value ?? {})) {
      await config.update('exclude', result.value, vscode.ConfigurationTarget.Workspace);
    }
    await context.workspaceState.update(MANAGED_KEY, result.managed);
  });
  queue = next.catch(() => {});
  return next;
}
