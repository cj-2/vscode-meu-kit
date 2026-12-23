import type { Matcher } from './patterns';

export interface DirEntry {
  name: string;
  isDirectory: boolean;
  isSymlink: boolean;
}

/** `relativeDir` é '' na raiz. */
export type ReadDir = (relativeDir: string) => Promise<DirEntry[]>;

/**
 * Percorre a pasta sem usar findFiles: assim o files.exclude (que o próprio módulo escreve)
 * não esconde os testes da view, e as pastas ignoradas nem são lidas.
 */
export async function findTestFiles(readDir: ReadDir, matcher: Matcher): Promise<string[]> {
  const found: string[] = [];
  let pending = [''];
  while (pending.length > 0) {
    const batch = pending.splice(0, 32);
    await Promise.all(
      batch.map(async (dir) => {
        let entries: DirEntry[];
        try {
          entries = await readDir(dir);
        } catch {
          return; // pasta removida durante a varredura ou sem permissão
        }
        for (const entry of entries) {
          const path = dir ? `${dir}/${entry.name}` : entry.name;
          if (entry.isDirectory) {
            // links para pastas não são seguidos, para evitar ciclos
            if (!entry.isSymlink && !matcher.isIgnoredFolder(entry.name)) {
              pending.push(path);
            }
          } else if (matcher.isTestFile(path)) {
            found.push(path);
          }
        }
      }),
    );
  }
  return found.sort();
}
