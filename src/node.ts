/**
 * Node.js-specific entry point for @principal-ai/crm-core-library
 *
 * Exports Node.js adapters for filesystem and Git operations
 */

// Node.js adapters
export { NodeFileSystemAdapter } from './node-adapters/NodeFileSystemAdapter.js';
export { NodeGitAdapter } from './node-adapters/NodeGitAdapter.js';

// Re-export adapter interfaces for convenience
export type {
  FileSystemAdapter,
  GitAdapter,
} from './pure-core/abstractions/filesystem.js';
