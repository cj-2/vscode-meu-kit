import * as vscode from 'vscode';
import type { ActiveFeature, Feature } from '../../core/feature';
import {
  chooseTheme,
  preferredKey,
  themeOptions,
  type Mode,
  type ThemeContribution,
} from './themes';

const COMMAND = 'meuKit.tema.toggle';
const SELECT = 'meuKit.tema.select';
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

const modeName = (mode: Mode) => (mode === 'light' ? 'claro' : 'escuro');

const preferred = (mode: Mode) =>
  vscode.workspace.getConfiguration('workbench').get<string>(preferredKey(mode, false));

async function pickMode(): Promise<Mode | undefined> {
  const installed = installedThemes();
  const items = (['light', 'dark'] as const).map((mode) => {
    const current = preferred(mode);
    const valid = themeOptions(installed, mode).find((option) => option.name === current);
    return {
      mode,
      label: `Tema ${modeName(mode)}`,
      description: valid?.label ?? `${current} (não é um tema ${modeName(mode)} instalado)`,
    };
  });
  const picked = await vscode.window.showQuickPick(items, {
    title: 'meu-kit: temas do botão',
    placeHolder: 'Qual tema você quer escolher?',
  });
  return picked?.mode;
}

async function pickTheme(mode: Mode): Promise<string | undefined> {
  const current = preferred(mode);
  const items = themeOptions(installedThemes(), mode)
    .map(({ name, label }) => ({ name, label, description: name === current ? 'atual' : undefined }))
    // O atual vem primeiro, já selecionado.
    .sort((a, b) => Number(b.name === current) - Number(a.name === current));
  const picked = await vscode.window.showQuickPick(items, {
    title: `meu-kit: tema ${modeName(mode)}`,
    placeHolder: `Tema usado no modo ${modeName(mode)}`,
  });
  return picked?.name;
}

/** Grava o preferido e, se o modo dele já está em uso, aplica na hora. */
async function save(mode: Mode, name: string): Promise<void> {
  const overridden = await write('workbench', preferredKey(mode, false), name);
  // Seguindo o sistema, o próprio VS Code aplica o preferido; não desliga isso aqui.
  const following = vscode.workspace.getConfiguration('window').get(AUTO, false);
  if (!following && !isHighContrast() && activeMode() === mode) {
    await write('workbench', 'colorTheme', name);
  }
  const note = overridden ? ' (também nas configurações do workspace, que definiam essa chave)' : '';
  void vscode.window.showInformationMessage(
    `meu-kit: tema ${modeName(mode)} agora é "${name}"${note}.`,
  );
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
    const hint = light
      ? 'Tema claro. Clique para mudar para o escuro.'
      : 'Tema escuro. Clique para mudar para o claro.';
    const tooltip = new vscode.MarkdownString(
      `${hint}\n\n[Escolher temas claro e escuro](command:${SELECT})`,
    );
    tooltip.isTrusted = { enabledCommands: [SELECT] };
    item.tooltip = tooltip;
    item.accessibilityInformation = { label: hint, role: 'button' };
  };
  render();
  item.show();

  let queue: Promise<void> = Promise.resolve();
  const enqueue = (task: () => Promise<void>) => {
    queue = queue.then(task).catch(report);
    return queue;
  };

  /** Sem argumentos pergunta o modo e o tema. */
  async function select(mode?: Mode, name?: string): Promise<void> {
    const chosenMode = mode ?? (await pickMode());
    const chosen = chosenMode && (name ?? (await pickTheme(chosenMode)));
    if (chosenMode && chosen) {
      await enqueue(() => save(chosenMode, chosen));
    }
  }

  const disposables = vscode.Disposable.from(
    item,
    vscode.window.onDidChangeActiveColorTheme(render),
    vscode.commands.registerCommand(COMMAND, () => enqueue(() => toggle(context))),
    vscode.commands.registerCommand(SELECT, (mode?: Mode, name?: string) =>
      select(mode, name).catch(report),
    ),
  );

  return { api: { item }, dispose: () => disposables.dispose() };
}

export const tema: Feature = { id: 'tema', activate };
