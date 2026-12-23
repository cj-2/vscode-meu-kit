/** Entrada de files.exclude que casa exatamente com o caminho (relativo à pasta, com '/'). */
export function toGlob(path: string): string {
  return path.replace(/[*?[\]{}]/g, '[$&]');
}

export function addItems(items: readonly string[], added: readonly string[]): string[] {
  return [...new Set([...items, ...added])].sort();
}

export function removeItems(items: readonly string[], removed: readonly string[]): string[] {
  return items.filter((item) => !removed.includes(item));
}
