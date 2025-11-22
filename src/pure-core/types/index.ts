/**
 * Core types for CRM.md
 * Based on the file path and naming convention from the design document
 */

/**
 * Pipeline types supported by the system
 */
export type PipelineType = 'sales' | 'partnership' | 'marketing';

/**
 * Common sales pipeline stages
 */
export type SalesStage =
  | 'prospecting'
  | 'qualification'
  | 'discovery'
  | 'proposal'
  | 'negotiation'
  | 'closed-won'
  | 'closed-lost';

/**
 * Common partnership pipeline stages
 */
export type PartnershipStage =
  | 'initial-contact'
  | 'evaluation'
  | 'negotiation'
  | 'active-partner'
  | 'inactive'
  | 'terminated';

/**
 * Union of all stage types
 */
export type Stage = SalesStage | PartnershipStage | string;

/**
 * Core opportunity data structure
 * This represents the complete opportunity with all metadata
 */
export interface Opportunity {
  /** Unique identifier (e.g., S001, P005) */
  id: string;

  /** Pipeline type this opportunity belongs to */
  pipelineType: PipelineType;

  /** Current owner (slugified name, e.g., jane-smith) */
  owner: string;

  /** Current stage in the pipeline */
  stage: Stage;

  /** Estimated value (numeric, e.g., 45000 for 45k) */
  value: number;

  /** Probability percentage (0-100) */
  probability: number;

  /** Short display name (e.g., AcmeCorp_Q4_Premium) */
  shortName: string;

  /** Full path to the markdown file */
  filePath: string;

  /** YAML front matter metadata */
  metadata: OpportunityMetadata;

  /** Markdown body content (notes, logs) */
  content: string;
}

/**
 * YAML front matter metadata
 */
export interface OpportunityMetadata {
  /** Timestamp of last update */
  last_updated: string;

  /** Date when opportunity was created */
  created_date: string;

  /** Contact email */
  contact_email?: string;

  /** Reason for loss (only if stage is closed-lost) */
  lost_reason?: string;

  /** Additional custom metadata */
  [key: string]: unknown;
}

/**
 * Parsed file path components
 * Extracted from: /pipeline/[TYPE]/[OWNER]/[STAGE]/[FILENAME].md
 */
export interface ParsedPath {
  pipelineType: PipelineType;
  owner: string;
  stage: Stage;
  filename: string;
}

/**
 * Parsed filename components
 * Extracted from: [ID]--[VALUE]--[PROBABILITY]--[SHORT_NAME].md
 */
export interface ParsedFilename {
  id: string;
  value: number;
  probability: number;
  shortName: string;
}

/**
 * Minimal opportunity data for Kanban board rendering
 * This is what can be derived from file path and name alone
 */
export interface OpportunityCard {
  id: string;
  pipelineType: PipelineType;
  owner: string;
  stage: Stage;
  value: number;
  probability: number;
  shortName: string;
  filePath: string;
}

/**
 * Pipeline configuration
 */
export interface PipelineConfig {
  type: PipelineType;
  stages: Stage[];
  defaultOwners: string[];
  valueFormat?: 'k' | 'M' | 'number';
}

/**
 * Repository configuration (.crmrc.json)
 */
export interface CrmConfig {
  version: string;
  pipelines: PipelineConfig[];
  defaultPipelineType?: PipelineType;
  owners?: OwnerConfig[];
}

/**
 * Owner configuration
 */
export interface OwnerConfig {
  name: string;
  slug: string;
  email?: string;
}

/**
 * Git operation result
 */
export interface GitOperationResult {
  success: boolean;
  message: string;
  commitHash?: string;
  error?: string;
}

/**
 * Move operation details
 */
export interface MoveOperation {
  opportunityId: string;
  fromPath: string;
  toPath: string;
  fromStage: Stage;
  toStage: Stage;
  commitMessage: string;
}

/**
 * Update operation details
 */
export interface UpdateOperation {
  opportunityId: string;
  path: string;
  changes: Partial<Opportunity>;
  commitMessage: string;
}
