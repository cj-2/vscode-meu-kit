import * as vscode from 'vscode';
import type { ActiveFeature, Feature } from '../../core/feature';
import { chooseTheme, preferredKey, type Mode, type ThemeContribution } from './themes';

const COMMAND = 'meuKit.tema.toggle';
const AUTO = 'autoDetectColorScheme';
const WARNED_KEY = 'tema.rejected';
const APPLY_TIMEOUT_MS = 5_000;

const activeMode = (): Mode => {
  const { kind } = vscode.window.activeColorTheme;
  return kind === vscode.ColorThemeKind.Light || kind === vscode.ColorThemeKind.HighContrastLight
    ? 'light'
    : 'dark';
};

const isHighContrast = () => {
  const { kind } = vscode.window.activeColorTheme;
  return (
    kind === vscode.ColorThemeKind.HighContrast ||
    kind === vscode.ColorThemeKind.HighContrastLight
  );
};

const installedThemes = (): ThemeContribution[] =>
  vscode.extensions.all.flatMap((extension) => extension.packageJSON.contributes?.themes ?? []);

/** Grava no usuário e, se o workspace definir a mesma chave, também nele (senão ele vence). */
async function write(section: string, key: string, value: unknown): Promise<boolean> {
  const config = () => vscode.workspace.getConfiguration(section);
  const overridden = config().inspect(key)?.workspaceValue !== undefined;
  await config().update(key, value, vscode.ConfigurationTarget.Global);
  if (overridden) {
    await config().update(key, value, vscode.ConfigurationTarget.Workspace);
  }
  return overridden;
}

/** A troca é aplicada depois da gravação; espera o VS Code confirmar. */
function applied(mode: Mode): Promise<boolean> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      listener.dispose();
      resolve(activeMode() === mode);
    };
    const listener = vscode.window.onDidChangeActiveColorTheme(() => {
      if (activeMode() === mode) {
        done();
      }
    });
    const timer = setTimeout(done, APPLY_TIMEOUT_MS);
    if (activeMode() === mode) {
      done();
    }
  });
}

async function followSystemAgain(): Promise<void> {
  await write('window', AUTO, true);
}

async function toggle(context: vscode.ExtensionContext): Promise<void> {
  const mode: Mode = activeMode() === 'light' ? 'dark' : 'light';
  const highContrast = isHighContrast();
  const key = preferredKey(mode, highContrast);
  const theme = chooseTheme(
    vscode.workspace.getConfiguration('workbench').get<string>(key),
    installedThemes(),
    mode,
    highContrast,
  );
  const notes: string[] = [];

  if (await write('workbench', 'colorTheme', theme.name)) {
    notes.push('O workspace definia workbench.colorTheme: atualizei também as configurações dele.');
  }
  // Seguindo o sistema, o VS Code ignora workbench.colorTheme.
  const following = vscode.workspace.getConfiguration('window').get(AUTO, false);
  if (following) {
    await write('window', AUTO, false);
    notes.push('Desliguei window.autoDetectColorScheme (seguir o tema do sistema).');
  }
  if (theme.rejected && context.globalState.get(`${WARNED_KEY}.${key}`) !== theme.rejected) {
    await context.globalState.update(`${WARNED_KEY}.${key}`, theme.rejected);
    notes.push(
      `"${theme.rejected}" (workbench.${key}) não é um tema ${mode === 'light' ? 'claro' : 'escuro'} instalado: usei "${theme.name}".`,
    );
  }

  if (!(await applied(mode))) {
    void vscode.window.showWarningMessage(
      `meu-kit: gravei o tema "${theme.name}", mas o VS Code não mudou. Confira as configurações de tema.`,
    );
  }
  if (notes.length > 0) {
    const restore = following ? ['Voltar a seguir o sistema'] : [];
    // Sem await: o comando não pode ficar preso esperando a notificação ser fechada.
    void vscode.window
      .showInformationMessage(`meu-kit: ${notes.join(' ')}`, ...restore)
      .then((choice) => (choice ? followSystemAgain() : undefined))
      .then(undefined, report);
  }
}

function report(error: unknown): void {
  console.error('meu-kit: tema', error);
  void vscode.window.showErrorMessage(`meu-kit (tema): ${error}`);
}

function activate(context: vscode.ExtensionContext): ActiveFeature {
  const item = vscode.window.createStatusBarItem('meuKit.tema', vscode.StatusBarAlignment.Right, 0);
  item.name = 'Tema claro/escuro';
  item.command = COMMAND;

  const render = () => {
    const light = activeMode() === 'light';
    // Não há codicon de sol nem de lua.
    item.text = light ? '\u2600\uFE0E' : '\u263E';
    item.tooltip = light
      ? 'Tema claro. Clique para mudar para o escuro.'
      : 'Tema escuro. Clique para mudar para o claro.';
    item.accessibilityInformation = { label: item.tooltip, role: 'button' };
  };
  render();
  item.show();

  let queue: Promise<void> = Promise.resolve();
  const disposables = vscode.Disposable.from(
    item,
    vscode.window.onDidChangeActiveColorTheme(render),
    vscode.commands.registerCommand(COMMAND, () => {
      queue = queue.then(() => toggle(context)).catch(report);
      return queue;
    }),
  );

  return { api: { item }, dispose: () => disposables.dispose() };
}

export const tema: Feature = { id: 'tema', activate };
