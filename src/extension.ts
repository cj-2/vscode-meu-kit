import * as vscode from 'vscode';
import { FeatureManager } from './core/featureManager';
import { features } from './features';

export async function activate(context: vscode.ExtensionContext) {
  const manager = new FeatureManager(context, features);
  context.subscriptions.push(
    manager,
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (features.some((feature) => event.affectsConfiguration(`meuKit.${feature.id}.enabled`))) {
        void manager.sync();
      }
    }),
  );
  await manager.sync();
  return { featureApi: (id: string) => manager.api(id) };
}
