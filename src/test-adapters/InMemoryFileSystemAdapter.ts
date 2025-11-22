/**
 * In-memory implementation of FileSystemAdapter for testing
 */

import type { FileSystemAdapter } from '../pure-core/abstractions/filesystem.js';

export class InMemoryFileSystemAdapter implements FileSystemAdapter {
  private files = new Map<string, string>();
  private directories = new Set<string>();

  constructor() {
    // Root directory always exists
    this.directories.add('/');
  }

  exists(path: string): boolean {
    const normalized = this.normalize(path);
    return this.files.has(normalized) || this.directories.has(normalized);
  }

  readFile(path: string): string {
    const normalized = this.normalize(path);
    const content = this.files.get(normalized);
    if (content === undefined) {
      throw new Error(`ENOENT: no such file or directory, open '${path}'`);
    }
    return content;
  }

  writeFile(path: string, content: string): void {
    const normalized = this.normalize(path);

    // Create parent directories
    const dir = this.dirname(normalized);
    this.mkdir(dir);

    this.files.set(normalized, content);
  }

  deleteFile(path: string): void {
    const normalized = this.normalize(path);
    this.files.delete(normalized);
  }

  mkdir(path: string): void {
    const normalized = this.normalize(path);
    const parts = normalized.split('/').filter(Boolean);

    let current = '/';
    this.directories.add(current);

    for (const part of parts) {
      current = current === '/' ? `/${part}` : `${current}/${part}`;
      this.directories.add(current);
    }
  }

  readdir(path: string): string[] {
    const normalized = this.normalize(path);

    if (!this.directories.has(normalized)) {
      throw new Error(`ENOENT: no such file or directory, scandir '${path}'`);
    }

    const entries = new Set<string>();
    const prefix = normalized === '/' ? '/' : `${normalized}/`;

    // Check files
    for (const filePath of this.files.keys()) {
      if (filePath.startsWith(prefix)) {
        const relativePath = filePath.slice(prefix.length);
        const parts = relativePath.split('/');
        if (parts.length > 0 && parts[0]) {
          entries.add(parts[0]);
        }
      }
    }

    // Check directories
    for (const dirPath of this.directories) {
      if (dirPath !== normalized && dirPath.startsWith(prefix)) {
        const relativePath = dirPath.slice(prefix.length);
        const parts = relativePath.split('/');
        if (parts.length > 0 && parts[0]) {
          entries.add(parts[0]);
        }
      }
    }

    return Array.from(entries);
  }

  isDirectory(path: string): boolean {
    const normalized = this.normalize(path);
    return this.directories.has(normalized);
  }

  join(...paths: string[]): string {
    const joined = paths
      .filter(Boolean)
      .join('/')
      .replace(/\/+/g, '/');
    return this.normalize(joined);
  }

  dirname(path: string): string {
    const normalized = this.normalize(path);
    const lastSlash = normalized.lastIndexOf('/');
    if (lastSlash <= 0) {
      return '/';
    }
    return normalized.slice(0, lastSlash);
  }

  basename(path: string, ext?: string): string {
    const normalized = this.normalize(path);
    const lastSlash = normalized.lastIndexOf('/');
    let base = lastSlash >= 0 ? normalized.slice(lastSlash + 1) : normalized;

    if (ext && base.endsWith(ext)) {
      base = base.slice(0, -ext.length);
    }

    return base;
  }

  resolve(...paths: string[]): string {
    return this.join(...paths);
  }

  relative(from: string, to: string): string {
    const fromNorm = this.normalize(from);
    const toNorm = this.normalize(to);

    const fromParts = fromNorm.split('/').filter(Boolean);
    const toParts = toNorm.split('/').filter(Boolean);

    // Find common prefix
    let commonLength = 0;
    while (
      commonLength < fromParts.length &&
      commonLength < toParts.length &&
      fromParts[commonLength] === toParts[commonLength]
    ) {
      commonLength++;
    }

    // Build relative path
    const upLevels = fromParts.length - commonLength;
    const relativeParts = [
      ...Array(upLevels).fill('..'),
      ...toParts.slice(commonLength),
    ];

    return relativeParts.join('/') || '.';
  }

  glob(pattern: string, options?: { cwd?: string; ignore?: string[] }): string[] {
    const cwd = options?.cwd ? this.normalize(options.cwd) : '/';
    const ignore = options?.ignore || [];

    // Simple glob: just match * and **
    const regex = new RegExp(
      '^' +
        pattern
          .replace(/\./g, '\\.')
          .replace(/\*\*/g, '@@DOUBLESTAR@@')
          .replace(/\*/g, '[^/]*')
          .replace(/@@DOUBLESTAR@@/g, '.*')
          .replace(/\?/g, '.') +
        '$'
    );

    const results: string[] = [];

    for (const filePath of this.files.keys()) {
      let relativePath = filePath;
      if (cwd !== '/') {
        relativePath = this.relative(cwd, filePath);
      }

      // Check if matches pattern
      if (regex.test(relativePath)) {
        // Check ignore patterns
        const shouldIgnore = ignore.some(ignorePattern => {
          const ignoreRegex = new RegExp(
            '^' +
              ignorePattern
                .replace(/\./g, '\\.')
                .replace(/\*/g, '.*')
                .replace(/\?/g, '.') +
              '$'
          );
          return ignoreRegex.test(relativePath);
        });

        if (!shouldIgnore) {
          results.push(filePath);
        }
      }
    }

    return results;
  }

  /**
   * Normalize path (remove .. and ., handle leading /)
   */
  private normalize(path: string): string {
    if (!path) return '/';

    const isAbsolute = path.startsWith('/');
    const parts = path.split('/').filter(part => part && part !== '.');

    const normalized: string[] = [];
    for (const part of parts) {
      if (part === '..') {
        normalized.pop();
      } else {
        normalized.push(part);
      }
    }

    const result = (isAbsolute ? '/' : '') + normalized.join('/');
    return result || '/';
  }

  /**
   * Get all files (for debugging)
   */
  getAllFiles(): string[] {
    return Array.from(this.files.keys());
  }

  /**
   * Clear all files and directories
   */
  clear(): void {
    this.files.clear();
    this.directories.clear();
    this.directories.add('/');
  }
}
