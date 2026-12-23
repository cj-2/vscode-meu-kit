export type Excludes = Record<string, unknown>;

export interface ExcludesResult {
  /** Novo valor de files.exclude no workspace; undefined remove a configuração. */
  value: Excludes | undefined;
  /** Chaves que pertencem à extensão. */
  managed: string[];
}

/** Acrescenta os padrões desejados sem tocar nas entradas do usuário. */
export function applyExcludes(
  current: Excludes | undefined,
  managed: readonly string[],
  desired: readonly string[],
): ExcludesResult {
  const value: Excludes = { ...current };
  const owned = new Set<string>();
  for (const key of managed) {
    // Se o usuário mudou o valor (ex.: para false), a entrada passa a ser dele.
    if (value[key] !== true) {
      continue;
    }
    if (desired.includes(key)) {
      owned.add(key);
    } else {
      delete value[key];
    }
  }
  for (const key of desired) {
    if (!(key in value)) {
      value[key] = true;
      owned.add(key);
    }
  }
  return { value: orUndefined(value), managed: [...owned] };
}

/** Remove apenas o que a extensão adicionou. */
export function restoreExcludes(
  current: Excludes | undefined,
  managed: readonly string[],
): ExcludesResult {
  return applyExcludes(current, managed, []);
}

function orUndefined(value: Excludes): Excludes | undefined {
  return Object.keys(value).length > 0 ? value : undefined;
}
