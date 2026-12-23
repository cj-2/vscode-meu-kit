import type * as vscode from 'vscode';

export interface ActiveFeature extends vscode.Disposable {
  /** Opcional: o que o módulo expõe para fora (usado pelos testes de ponta a ponta). */
  api?: unknown;
}

export interface Feature {
  /** Nome do módulo; a chave `meuKit.<id>.enabled` liga e desliga. */
  id: string;
  /** Opcional: converte configurações de versões anteriores, antes de ligar os módulos. */
  migrate?(): Promise<void>;
  activate(context: vscode.ExtensionContext): ActiveFeature;
  /**
   * Desfaz efeitos persistentes (ex.: configurações gravadas) quando o módulo está desligado.
   * Também roda na inicialização, então precisa ser idempotente.
   */
  cleanup?(context: vscode.ExtensionContext): Promise<void>;
}
