export type Mode = 'light' | 'dark';

/** Entrada de `contributes.themes` de uma extensão. */
export interface ThemeContribution {
  id?: string;
  label: string;
  uiTheme?: string;
}

/** Chave de `workbench` com o tema preferido de cada modo. */
export function preferredKey(mode: Mode, highContrast: boolean): string {
  if (highContrast) {
    return mode === 'light'
      ? 'preferredHighContrastLightColorTheme'
      : 'preferredHighContrastColorTheme';
  }
  return mode === 'light' ? 'preferredLightColorTheme' : 'preferredDarkColorTheme';
}

/** Temas embutidos, do mais novo ao mais antigo (os "2026" não existem em todo VS Code). */
function builtIn(mode: Mode, highContrast: boolean): string[] {
  if (highContrast) {
    return [mode === 'light' ? 'Default High Contrast Light' : 'Default High Contrast'];
  }
  return mode === 'light' ? ['Light 2026', 'Light Modern'] : ['Dark 2026', 'Dark Modern'];
}

function modeOf(theme: ThemeContribution): Mode {
  return theme.uiTheme === 'vs' || theme.uiTheme === 'hc-light' ? 'light' : 'dark';
}

/** Temas instalados de um modo, para o seletor (alto contraste fica de fora). */
export function themeOptions(
  installed: readonly ThemeContribution[],
  mode: Mode,
): { name: string; label: string }[] {
  const options = new Map<string, string>();
  for (const theme of installed) {
    if (!theme.uiTheme?.startsWith('hc') && modeOf(theme) === mode) {
      options.set(theme.id ?? theme.label, theme.label);
    }
  }
  return [...options]
    .map(([name, label]) => ({ name, label }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Escolhe o tema a gravar. O preferido só vale se estiver instalado e for do modo pedido;
 * senão a troca não mudaria nada, e entra um embutido (`rejected` diz qual foi recusado).
 */
export function chooseTheme(
  preferred: string | undefined,
  installed: readonly ThemeContribution[],
  mode: Mode,
  highContrast: boolean,
): { name: string; rejected?: string } {
  const find = (name: string) => installed.find((theme) => (theme.id ?? theme.label) === name);
  const wanted = preferred ? find(preferred) : undefined;
  if (preferred && wanted && modeOf(wanted) === mode) {
    return { name: preferred };
  }
  const fallbacks = builtIn(mode, highContrast);
  const name = fallbacks.find((candidate) => find(candidate)) ?? fallbacks[fallbacks.length - 1];
  return preferred ? { name, rejected: preferred } : { name };
}
