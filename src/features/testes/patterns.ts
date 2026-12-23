export interface TestPatterns {
  filePatterns: readonly string[];
  folderNames: readonly string[];
  ignoredFolders: readonly string[];
}

export function globToRegExp(glob: string): RegExp {
  let source = '';
  let braces = 0;
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i];
    if (char === '*') {
      if (glob[i + 1] !== '*') {
        source += '[^/]*';
      } else if (glob[i + 2] === '/') {
        source += '(?:.*/)?';
        i += 2;
      } else {
        source += '.*';
        i += 1;
      }
    } else if (char === '?') {
      source += '[^/]';
    } else if (char === '{') {
      braces++;
      source += '(?:';
    } else if (char === '}' && braces > 0) {
      braces--;
      source += ')';
    } else if (char === ',' && braces > 0) {
      source += '|';
    } else {
      source += char.replace(/[.+^$()|[\]\\{}]/, '\\$&');
    }
  }
  return new RegExp(`^${source}$`);
}

export interface Matcher {
  isIgnoredFolder(name: string): boolean;
  isTestFolder(name: string): boolean;
  /** `relativePath` usa '/' e é relativo à pasta do workspace. */
  isTestFile(relativePath: string): boolean;
}

export function createMatcher(patterns: TestPatterns): Matcher {
  const ignored = new Set(patterns.ignoredFolders);
  const testFolders = new Set(patterns.folderNames);
  const files = patterns.filePatterns.map((pattern) => ({
    regExp: globToRegExp(pattern),
    wholePath: pattern.includes('/'),
  }));
  return {
    isIgnoredFolder: (name) => ignored.has(name),
    isTestFolder: (name) => testFolders.has(name),
    isTestFile(relativePath) {
      const segments = relativePath.split('/');
      const name = segments.pop()!;
      return (
        segments.some((segment) => testFolders.has(segment)) ||
        files.some((file) => file.regExp.test(file.wholePath ? relativePath : name))
      );
    },
  };
}

/** Entradas de files.exclude equivalentes aos padrões de teste. */
export function excludeGlobs(patterns: TestPatterns): string[] {
  return [
    ...patterns.filePatterns.map((pattern) => (pattern.includes('/') ? pattern : `**/${pattern}`)),
    ...patterns.folderNames.map((name) => `**/${name}`),
  ];
}
