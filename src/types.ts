/**
 * Type-only entry point for @principal-ai/crm-core-library
 *
 * For use in browser/client-side code where you only need TypeScript types
 * without importing implementation code
 */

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

// Adapter types
export type {
  FileSystemAdapter,
  GitAdapter,
} from './pure-core/abstractions/filesystem.js';

// Utility types
export type { ParsedMarkdown } from './pure-core/utils/markdownParser.js';
