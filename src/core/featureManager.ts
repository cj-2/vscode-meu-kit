import * as vscode from 'vscode';
import type { ActiveFeature, Feature } from './feature';

export class FeatureManager implements vscode.Disposable {
  private readonly active = new Map<string, ActiveFeature>();
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly features: readonly Feature[],
  ) {}

  /** Liga ou desliga cada módulo conforme as configurações. Chamadas são enfileiradas. */
  sync(): Promise<void> {
    this.queue = this.queue.then(async () => {
      for (const feature of this.features) {
        try {
          await this.syncOne(feature);
        } catch (error) {
          console.error(`meu-kit: módulo "${feature.id}"`, error);
          void vscode.window.showErrorMessage(`meu-kit: falha no módulo "${feature.id}": ${error}`);
        }
      }
    });
    return this.queue;
  }

  api(id: string): unknown {
    return this.active.get(id)?.api;
  }

  private async syncOne(feature: Feature): Promise<void> {
    const enabled = vscode.workspace.getConfiguration(`meuKit.${feature.id}`).get('enabled', true);
    const current = this.active.get(feature.id);
    if (enabled) {
      if (!current) {
        this.active.set(feature.id, feature.activate(this.context));
      }
      return;
    }
    current?.dispose();
    this.active.delete(feature.id);
    await feature.cleanup?.(this.context);
  }

  dispose(): void {
    for (const feature of this.active.values()) {
      feature.dispose();
    }
    this.active.clear();
  }
}
