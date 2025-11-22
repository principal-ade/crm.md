/**
 * Node.js implementation of GitAdapter
 * Uses child_process to execute git commands
 */

import { execSync } from 'node:child_process';
import * as path from 'node:path';
import * as fs from 'node:fs';
import type { GitAdapter } from '../pure-core/abstractions/filesystem.js';

export class NodeGitAdapter implements GitAdapter {
  init(repoPath: string): void {
    this.exec(repoPath, 'git init');
  }

  isRepository(repoPath: string): boolean {
    try {
      this.exec(repoPath, 'git rev-parse --git-dir', true);
      return true;
    } catch {
      return false;
    }
  }

  getRepositoryRoot(searchPath: string): string | null {
    try {
      const result = this.exec(searchPath, 'git rev-parse --show-toplevel');
      return result.trim();
    } catch {
      return null;
    }
  }

  add(repoPath: string, files: string[]): void {
    if (files.length === 0) return;

    // Add files one by one to handle deletions properly
    for (const file of files) {
      try {
        // Check if file exists
        const fullPath = path.resolve(repoPath, file);
        if (fs.existsSync(fullPath)) {
          this.exec(repoPath, `git add "${file}"`);
        } else {
          // File was deleted, use git rm
          this.exec(repoPath, `git rm "${file}"`);
        }
      } catch (error) {
        console.warn(`Failed to add file ${file}:`, error);
      }
    }
  }

  commit(repoPath: string, message: string): string {
    // Escape message for shell
    const escapedMessage = message.replace(/"/g, '\\"');
    const result = this.exec(repoPath, `git commit -m "${escapedMessage}"`);

    // Extract commit hash
    const hashMatch = result.match(/\[[\w-]+\s+([a-f0-9]+)\]/);
    if (hashMatch) {
      return hashMatch[1];
    }

    // Fallback: get HEAD commit hash
    return this.exec(repoPath, 'git rev-parse HEAD').trim();
  }

  mv(repoPath: string, from: string, to: string): void {
    // Create target directory if needed
    const toDir = path.dirname(path.resolve(repoPath, to));
    if (!fs.existsSync(toDir)) {
      fs.mkdirSync(toDir, { recursive: true });
    }

    this.exec(repoPath, `git mv "${from}" "${to}"`);
  }

  listFiles(repoPath: string, treeish: string = 'HEAD'): string[] {
    try {
      // Try to list files from git tree
      const result = this.exec(repoPath, `git ls-tree -r --name-only ${treeish}`);
      return result.split('\n').filter(line => line.trim().length > 0);
    } catch {
      // If git ls-tree fails (e.g., no commits yet), return empty array
      return [];
    }
  }

  status(repoPath: string): {
    modified: string[];
    added: string[];
    deleted: string[];
    untracked: string[];
  } {
    try {
      const result = this.exec(repoPath, 'git status --porcelain');
      const lines = result.split('\n').filter(line => line.trim().length > 0);

      const modified: string[] = [];
      const added: string[] = [];
      const deleted: string[] = [];
      const untracked: string[] = [];

      for (const line of lines) {
        const status = line.substring(0, 2);
        const file = line.substring(3);

        if (status === '??') {
          untracked.push(file);
        } else if (status.includes('M')) {
          modified.push(file);
        } else if (status.includes('A')) {
          added.push(file);
        } else if (status.includes('D')) {
          deleted.push(file);
        }
      }

      return { modified, added, deleted, untracked };
    } catch {
      return { modified: [], added: [], deleted: [], untracked: [] };
    }
  }

  /**
   * Execute a git command
   */
  private exec(cwd: string, command: string, silent: boolean = false): string {
    try {
      return execSync(command, {
        cwd,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (error) {
      // For some commands like status, we want to return stdout even on error
      if (error instanceof Error && 'stdout' in error) {
        const stdout = (error as any).stdout;
        if (stdout) {
          return stdout;
        }
      }
      // Re-throw the error (with optional logging)
      if (!silent) {
        console.error(`Git command failed: ${command}`, error);
      }
      throw error;
    }
  }
}
