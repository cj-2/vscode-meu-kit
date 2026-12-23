/** O que o módulo lembra para devolver o workspace como estava. */
export interface ToggleRecord {
  /** Valor do workspace antes do primeiro clique; ausente se não havia. */
  previous?: boolean;
  /** Último valor gravado pela extensão. */
  written: boolean;
}

/** Calcula o registro após gravar `target` no lugar de `current`. */
export function recordToggle(
  record: ToggleRecord | undefined,
  current: boolean | undefined,
  target: boolean,
): ToggleRecord {
  // Se o usuário editou o valor depois do último clique, o "antes" passa a ser o dele.
  const previous = record && record.written === current ? record.previous : current;
  return { previous, written: target };
}

/** Indica se é preciso gravar algo ao desligar o módulo, e o quê (undefined remove). */
export function restoreValue(
  record: ToggleRecord | undefined,
  current: boolean | undefined,
): { value: boolean | undefined } | undefined {
  return record && record.written === current ? { value: record.previous } : undefined;
}
