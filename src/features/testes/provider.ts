import * as vscode from 'vscode';
import { createMatcher, type TestPatterns } from './patterns';
import { findTestFiles } from './scan';
import { buildTree, type TreeNode } from './tree';

export interface Item {
  uri: vscode.Uri;
  name: string;
  isDirectory: boolean;
  children: Item[];
}

export class TestTreeProvider implements vscode.TreeDataProvider<Item> {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  private roots: Item[] = [];
  fileCount = 0;

  async refresh(patterns: TestPatterns): Promise<void> {
    const matcher = createMatcher(patterns);
    const folders = vscode.workspace.workspaceFolders ?? [];
    let count = 0;
    const perFolder = await Promise.all(
      folders.map(async (folder) => {
        const paths = await findTestFiles(async (dir) => {
          const uri = dir ? vscode.Uri.joinPath(folder.uri, dir) : folder.uri;
          const entries = await vscode.workspace.fs.readDirectory(uri);
          return entries.map(([name, type]) => ({
            name,
            isDirectory: (type & vscode.FileType.Directory) !== 0,
            isSymlink: (type & vscode.FileType.SymbolicLink) !== 0,
          }));
        }, matcher);
        count += paths.length;
        return { folder, items: toItems(folder.uri, buildTree(paths)) };
      }),
    );
    this.fileCount = count;
    this.roots =
      perFolder.length === 1
        ? perFolder[0].items
        : perFolder
            .filter(({ items }) => items.length > 0)
            .map(({ folder, items }) => ({
              uri: folder.uri,
              name: folder.name,
              isDirectory: true,
              children: items,
            }));
    this.changed.fire();
  }

  getChildren(item?: Item): Item[] {
    return item ? item.children : this.roots;
  }

  getTreeItem(item: Item): vscode.TreeItem {
    const treeItem = new vscode.TreeItem(
      item.uri,
      item.isDirectory
        ? vscode.TreeItemCollapsibleState.Expanded
        : vscode.TreeItemCollapsibleState.None,
    );
    treeItem.id = item.uri.toString();
    treeItem.label = item.name;
    if (!item.isDirectory) {
      treeItem.command = { command: 'vscode.open', title: 'Abrir', arguments: [item.uri] };
    }
    return treeItem;
  }
}

function toItems(base: vscode.Uri, nodes: TreeNode[]): Item[] {
  return nodes.map((node) => ({
    uri: vscode.Uri.joinPath(base, node.path),
    name: node.name,
    isDirectory: node.isDirectory,
    children: toItems(base, node.children),
  }));
}
