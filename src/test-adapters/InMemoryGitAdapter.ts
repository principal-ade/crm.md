/**
 * In-memory implementation of GitAdapter for testing
 * Simulates Git operations without actually using Git
 */

import type { GitAdapter } from '../pure-core/abstractions/filesystem.js';
import type { FileSystemAdapter } from '../pure-core/abstractions/filesystem.js';

interface Commit {
  hash: string;
  message: string;
  timestamp: Date;
  files: Map<string, string>; // Snapshot of files at commit time
}

export class InMemoryGitAdapter implements GitAdapter {
  private repositories = new Map<string, Repository>();
  private commitCounter = 1;

  constructor(private readonly fs: FileSystemAdapter) {}

  init(path: string): void {
    this.repositories.set(path, {
      root: path,
      commits: [],
      staged: new Set(),
    });
  }

  isRepository(path: string): boolean {
    return this.repositories.has(path) || this.findRepository(path) !== null;
  }

  getRepositoryRoot(path: string): string | null {
    if (this.repositories.has(path)) {
      return path;
    }
    return this.findRepository(path);
  }

  add(path: string, files: string[]): void {
    const repo = this.getRepo(path);
    for (const file of files) {
      repo.staged.add(file);
    }
  }

  commit(path: string, message: string): string {
    const repo = this.getRepo(path);

    // Create commit hash
    const hash = this.generateCommitHash();

    // Create snapshot of current files
    const snapshot = new Map<string, string>();
    for (const file of repo.staged) {
      const fullPath = this.fs.join(path, file);
      try {
        if (this.fs.exists(fullPath)) {
          const content = this.fs.readFile(fullPath);
          snapshot.set(file, content);
        }
      } catch {
        // File might be deleted, skip it
      }
    }

    // Create commit
    const commit: Commit = {
      hash,
      message,
      timestamp: new Date(),
      files: snapshot,
    };

    repo.commits.push(commit);
    repo.staged.clear();

    return hash;
  }

  mv(path: string, from: string, to: string): void {
    const repo = this.getRepo(path);

    const fromPath = this.fs.join(path, from);
    const toPath = this.fs.join(path, to);

    // Read file content
    const content = this.fs.readFile(fromPath);

    // Write to new location
    this.fs.writeFile(toPath, content);

    // Delete old file
    this.fs.deleteFile(fromPath);

    // Stage both operations
    repo.staged.add(from); // Deletion
    repo.staged.add(to); // Addition
  }

  listFiles(path: string, treeish: string = 'HEAD'): string[] {
    const repo = this.getRepo(path);

    if (repo.commits.length === 0) {
      return [];
    }

    // Get the latest commit (or specified treeish)
    const commit = treeish === 'HEAD' ? repo.commits[repo.commits.length - 1] : this.findCommit(repo, treeish);

    if (!commit) {
      return [];
    }

    return Array.from(commit.files.keys());
  }

  status(path: string): {
    modified: string[];
    added: string[];
    deleted: string[];
    untracked: string[];
  } {
    const repo = this.getRepo(path);

    const lastCommit = repo.commits.length > 0 ? repo.commits[repo.commits.length - 1] : null;
    const committedFiles = lastCommit ? new Set(lastCommit.files.keys()) : new Set<string>();

    const modified: string[] = [];
    const added: string[] = [];
    const deleted: string[] = [];
    const untracked: string[] = [];

    // Check all files in filesystem
    const allFiles = this.getAllFilesInRepo(path);

    for (const file of allFiles) {
      const fullPath = this.fs.join(path, file);

      if (!this.fs.exists(fullPath)) {
        if (committedFiles.has(file)) {
          deleted.push(file);
        }
        continue;
      }

      const currentContent = this.fs.readFile(fullPath);

      if (!committedFiles.has(file)) {
        untracked.push(file);
      } else {
        const committedContent = lastCommit?.files.get(file);
        if (committedContent !== currentContent) {
          modified.push(file);
        }
      }
    }

    // Check for deleted files
    for (const file of committedFiles) {
      const fullPath = this.fs.join(path, file);
      if (!this.fs.exists(fullPath) && !deleted.includes(file)) {
        deleted.push(file);
      }
    }

    return { modified, added, deleted, untracked };
  }

  /**
   * Find repository root by checking parent directories
   */
  private findRepository(path: string): string | null {
    for (const [repoPath] of this.repositories) {
      if (path.startsWith(repoPath)) {
        return repoPath;
      }
    }
    return null;
  }

  /**
   * Get repository instance
   */
  private getRepo(path: string): Repository {
    const repoPath = this.getRepositoryRoot(path);
    if (!repoPath) {
      throw new Error(`Not a git repository: ${path}`);
    }
    return this.repositories.get(repoPath)!;
  }

  /**
   * Generate a commit hash (simple incrementing hex)
   */
  private generateCommitHash(): string {
    const hash = this.commitCounter.toString(16).padStart(7, '0');
    this.commitCounter++;
    return hash;
  }

  /**
   * Find commit by hash or reference
   */
  private findCommit(repo: Repository, treeish: string): Commit | null {
    if (treeish === 'HEAD') {
      return repo.commits[repo.commits.length - 1] || null;
    }

    return repo.commits.find(c => c.hash === treeish) || null;
  }

  /**
   * Get all files in repository (recursive directory walk)
   */
  private getAllFilesInRepo(repoPath: string): string[] {
    const files: string[] = [];

    const walk = (dir: string, prefix: string = '') => {
      try {
        const entries = this.fs.readdir(dir);
        for (const entry of entries) {
          const fullPath = this.fs.join(dir, entry);
          const relativePath = prefix ? `${prefix}/${entry}` : entry;

          if (this.fs.isDirectory(fullPath)) {
            walk(fullPath, relativePath);
          } else {
            files.push(relativePath);
          }
        }
      } catch {
        // Directory doesn't exist or can't be read
      }
    };

    walk(repoPath);
    return files;
  }
}

interface Repository {
  root: string;
  commits: Commit[];
  staged: Set<string>;
}
