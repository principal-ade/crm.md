/**
 * Platform-agnostic filesystem interface
 * Implementations can be Node.js-based, in-memory (for testing), or browser-based
 */

export interface FileSystemAdapter {
  /**
   * Check if a file or directory exists
   */
  exists(path: string): boolean;

  /**
   * Read file contents as string
   */
  readFile(path: string): string;

  /**
   * Write content to file (creates directories if needed)
   */
  writeFile(path: string, content: string): void;

  /**
   * Delete a file
   */
  deleteFile(path: string): void;

  /**
   * Create a directory (recursive)
   */
  mkdir(path: string): void;

  /**
   * Read directory contents (returns file/dir names)
   */
  readdir(path: string): string[];

  /**
   * Check if path is a directory
   */
  isDirectory(path: string): boolean;

  /**
   * Join path segments
   */
  join(...paths: string[]): string;

  /**
   * Get directory name from path
   */
  dirname(path: string): string;

  /**
   * Get base name from path
   */
  basename(path: string, ext?: string): string;

  /**
   * Resolve relative path to absolute
   */
  resolve(...paths: string[]): string;

  /**
   * Get relative path from one path to another
   */
  relative(from: string, to: string): string;

  /**
   * Recursively list all files matching a pattern
   * Returns absolute paths
   */
  glob(pattern: string, options?: { cwd?: string; ignore?: string[] }): string[];
}

/**
 * Git operations interface
 * Abstracts Git commands for platform independence
 */
export interface GitAdapter {
  /**
   * Initialize a git repository
   */
  init(path: string): void;

  /**
   * Check if directory is a git repository
   */
  isRepository(path: string): boolean;

  /**
   * Get the root directory of the git repository
   */
  getRepositoryRoot(path: string): string | null;

  /**
   * Add files to staging area
   */
  add(path: string, files: string[]): void;

  /**
   * Create a commit
   */
  commit(path: string, message: string): string; // Returns commit hash

  /**
   * Move/rename a file in git
   */
  mv(path: string, from: string, to: string): void;

  /**
   * Get the file tree (git ls-tree)
   * Returns list of file paths relative to repository root
   */
  listFiles(path: string, treeish?: string): string[];

  /**
   * Get git status
   */
  status(path: string): {
    modified: string[];
    added: string[];
    deleted: string[];
    untracked: string[];
  };
}
