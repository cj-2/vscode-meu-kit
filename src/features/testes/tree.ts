export interface TreeNode {
  name: string;
  /** Caminho relativo à pasta do workspace, com '/'. */
  path: string;
  isDirectory: boolean;
  children: TreeNode[];
}

export function buildTree(paths: readonly string[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', isDirectory: true, children: [] };
  const directories = new Map<string, TreeNode>([['', root]]);
  for (const filePath of paths) {
    const segments = filePath.split('/');
    let parent = root;
    segments.forEach((name, index) => {
      const path = segments.slice(0, index + 1).join('/');
      if (index === segments.length - 1) {
        parent.children.push({ name, path, isDirectory: false, children: [] });
        return;
      }
      let directory = directories.get(path);
      if (!directory) {
        directory = { name, path, isDirectory: true, children: [] };
        directories.set(path, directory);
        parent.children.push(directory);
      }
      parent = directory;
    });
  }
  sort(root);
  return root.children;
}

function sort(node: TreeNode): void {
  node.children.sort(
    (a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name),
  );
  node.children.forEach(sort);
}
