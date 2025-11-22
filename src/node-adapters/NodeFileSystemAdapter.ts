/**
 * Node.js implementation of FileSystemAdapter
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import type { FileSystemAdapter } from '../pure-core/abstractions/filesystem.js';

export class NodeFileSystemAdapter implements FileSystemAdapter {
  exists(filePath: string): boolean {
    return fs.existsSync(filePath);
  }

  readFile(filePath: string): string {
    return fs.readFileSync(filePath, 'utf-8');
  }

  writeFile(filePath: string, content: string): void {
    // Create directory if it doesn't exist
    const dir = path.dirname(filePath);
    if (!this.exists(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, content, 'utf-8');
  }

  deleteFile(filePath: string): void {
    if (this.exists(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  mkdir(dirPath: string): void {
    fs.mkdirSync(dirPath, { recursive: true });
  }

  readdir(dirPath: string): string[] {
    if (!this.exists(dirPath)) {
      return [];
    }
    return fs.readdirSync(dirPath);
  }

  isDirectory(filePath: string): boolean {
    if (!this.exists(filePath)) {
      return false;
    }
    return fs.statSync(filePath).isDirectory();
  }

  join(...paths: string[]): string {
    return path.join(...paths);
  }

  dirname(filePath: string): string {
    return path.dirname(filePath);
  }

  basename(filePath: string, ext?: string): string {
    return path.basename(filePath, ext);
  }

  resolve(...paths: string[]): string {
    return path.resolve(...paths);
  }

  relative(from: string, to: string): string {
    return path.relative(from, to);
  }

  glob(pattern: string, options?: { cwd?: string; ignore?: string[] }): string[] {
    // Import globby dynamically (peer dependency)
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { globbySync } = require('globby');
      const results = globbySync(pattern, {
        cwd: options?.cwd || process.cwd(),
        ignore: options?.ignore || [],
        absolute: true,
      });
      return results;
    } catch (error) {
      console.warn('globby not available, using fallback glob implementation');
      return this.fallbackGlob(pattern, options?.cwd || process.cwd());
    }
  }

  /**
   * Fallback glob implementation using fs.readdirSync (basic, non-recursive)
   */
  private fallbackGlob(pattern: string, cwd: string): string[] {
    // Very basic glob - just handles * in filename
    const dir = path.dirname(pattern);
    const filename = path.basename(pattern);
    const fullDir = path.resolve(cwd, dir);

    if (!this.exists(fullDir) || !this.isDirectory(fullDir)) {
      return [];
    }

    const files = fs.readdirSync(fullDir, { recursive: true, withFileTypes: true });
    const regex = new RegExp('^' + filename.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');

    return files
      .filter(dirent => dirent.isFile() && regex.test(dirent.name))
      .map(dirent => path.join(dirent.path || '', dirent.name));
  }
}
