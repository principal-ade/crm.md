/**
 * Main entry point for @principal-ai/crm-core-library
 *
 * Exports platform-agnostic core functionality
 */

// Main CRM class
export { CRM } from './CRM.js';

// Stores
export { OpportunityStore } from './pure-core/stores/OpportunityStore.js';

// Types
export type {
  PipelineType,
  SalesStage,
  PartnershipStage,
  Stage,
  Opportunity,
  OpportunityMetadata,
  ParsedPath,
  ParsedFilename,
  OpportunityCard,
  PipelineConfig,
  CrmConfig,
  OwnerConfig,
  GitOperationResult,
  MoveOperation,
  UpdateOperation,
} from './pure-core/types/index.js';

// Abstractions
export type {
  FileSystemAdapter,
  GitAdapter,
} from './pure-core/abstractions/filesystem.js';

// Utilities
export {
  parseFilePath,
  parseFilename,
  parseValue,
  formatValue,
  buildFilePath,
  buildFilename,
  slugify,
  generateNextId,
} from './pure-core/utils/pathParser.js';

export {
  parseMarkdown,
  generateMarkdown,
  generateDefaultContent,
} from './pure-core/utils/markdownParser.js';

export type { ParsedMarkdown } from './pure-core/utils/markdownParser.js';

// Test adapters (for testing)
export { InMemoryFileSystemAdapter } from './test-adapters/InMemoryFileSystemAdapter.js';
export { InMemoryGitAdapter } from './test-adapters/InMemoryGitAdapter.js';
