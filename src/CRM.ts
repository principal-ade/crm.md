/**
 * CRM - Main entry point for the CRM.md library
 *
 * This class provides the high-level API for managing sales pipelines
 * and partnerships using Git-native storage.
 */

import type { FileSystemAdapter, GitAdapter } from './pure-core/abstractions/filesystem.js';
import { OpportunityStore } from './pure-core/stores/OpportunityStore.js';
import type {
  Opportunity,
  OpportunityCard,
  PipelineType,
  Stage,
  GitOperationResult,
  CrmConfig,
} from './pure-core/types/index.js';

export class CRM {
  private readonly opportunityStore: OpportunityStore;

  constructor(
    private readonly repositoryRoot: string,
    private readonly fs: FileSystemAdapter,
    private readonly git: GitAdapter
  ) {
    // Ensure repository is initialized
    if (!this.git.isRepository(repositoryRoot)) {
      throw new Error(
        `Not a git repository: ${repositoryRoot}. Run 'git init' or use CRM.init() first.`
      );
    }

    this.opportunityStore = new OpportunityStore(repositoryRoot, fs, git);
  }

  /**
   * Initialize a new CRM repository
   *
   * @param repositoryRoot - Path to repository
   * @param fs - Filesystem adapter
   * @param git - Git adapter
   * @param config - Initial CRM configuration
   * @returns CRM instance
   */
  static init(
    repositoryRoot: string,
    fs: FileSystemAdapter,
    git: GitAdapter,
    config?: Partial<CrmConfig>
  ): CRM {
    // Ensure directory exists
    if (!fs.exists(repositoryRoot)) {
      fs.mkdir(repositoryRoot);
    }

    // Initialize git repository if needed
    if (!git.isRepository(repositoryRoot)) {
      git.init(repositoryRoot);
    }

    // Create .crmrc.json configuration file
    const defaultConfig: CrmConfig = {
      version: '1.0.0',
      pipelines: [
        {
          type: 'sales',
          stages: ['prospecting', 'qualification', 'discovery', 'proposal', 'negotiation', 'closed-won', 'closed-lost'],
          defaultOwners: [],
          valueFormat: 'k',
        },
        {
          type: 'partnership',
          stages: ['initial-contact', 'evaluation', 'negotiation', 'active-partner', 'inactive', 'terminated'],
          defaultOwners: [],
          valueFormat: 'k',
        },
      ],
      defaultPipelineType: 'sales',
      owners: [],
      ...config,
    };

    const configPath = fs.join(repositoryRoot, '.crmrc.json');
    fs.writeFile(configPath, JSON.stringify(defaultConfig, null, 2));

    // Create initial commit
    git.add(repositoryRoot, ['.crmrc.json']);
    git.commit(repositoryRoot, 'Initial commit: CRM.md initialization');

    return new CRM(repositoryRoot, fs, git);
  }

  /**
   * Get all opportunities (metadata only, for Kanban board)
   */
  listOpportunities(): OpportunityCard[] {
    return this.opportunityStore.listOpportunities();
  }

  /**
   * Get a single opportunity by ID (with full content)
   */
  getOpportunity(opportunityId: string): Opportunity | null {
    return this.opportunityStore.getOpportunity(opportunityId);
  }

  /**
   * Create a new opportunity
   */
  createOpportunity(options: {
    pipelineType: PipelineType;
    owner: string;
    stage: Stage;
    value: number;
    probability: number;
    shortName: string;
    contactEmail?: string;
    content?: string;
  }): GitOperationResult {
    return this.opportunityStore.createOpportunity(options);
  }

  /**
   * Move an opportunity to a different stage or owner
   */
  moveOpportunity(options: {
    opportunityId: string;
    toStage?: Stage;
    toOwner?: string;
  }): GitOperationResult {
    return this.opportunityStore.moveOpportunity(options);
  }

  /**
   * Update opportunity metadata (value, probability, name)
   */
  updateOpportunityMetadata(
    opportunityId: string,
    updates: {
      value?: number;
      probability?: number;
      shortName?: string;
    }
  ): GitOperationResult {
    return this.opportunityStore.updateOpportunityMetadata(opportunityId, updates);
  }

  /**
   * Update opportunity content (notes, logs)
   */
  updateOpportunityContent(
    opportunityId: string,
    updates: {
      content?: string;
      metadata?: Record<string, unknown>;
    }
  ): GitOperationResult {
    return this.opportunityStore.updateOpportunityContent(opportunityId, updates);
  }

  /**
   * Delete an opportunity
   */
  deleteOpportunity(opportunityId: string): GitOperationResult {
    return this.opportunityStore.deleteOpportunity(opportunityId);
  }

  /**
   * Filter opportunities by criteria
   */
  filterOpportunities(filters: {
    pipelineType?: PipelineType;
    owner?: string;
    stage?: Stage;
    minValue?: number;
    maxValue?: number;
    minProbability?: number;
    maxProbability?: number;
  }): OpportunityCard[] {
    return this.opportunityStore.filterOpportunities(filters);
  }

  /**
   * Get repository statistics
   */
  getStats(): {
    totalOpportunities: number;
    totalValue: number;
    weightedValue: number;
    byPipeline: Record<PipelineType, number>;
    byStage: Record<string, number>;
    byOwner: Record<string, number>;
  } {
    const opportunities = this.listOpportunities();

    const stats = {
      totalOpportunities: opportunities.length,
      totalValue: 0,
      weightedValue: 0,
      byPipeline: {} as Record<PipelineType, number>,
      byStage: {} as Record<string, number>,
      byOwner: {} as Record<string, number>,
    };

    for (const opp of opportunities) {
      stats.totalValue += opp.value;
      stats.weightedValue += opp.value * (opp.probability / 100);

      stats.byPipeline[opp.pipelineType] = (stats.byPipeline[opp.pipelineType] || 0) + 1;
      stats.byStage[opp.stage] = (stats.byStage[opp.stage] || 0) + 1;
      stats.byOwner[opp.owner] = (stats.byOwner[opp.owner] || 0) + 1;
    }

    return stats;
  }

  /**
   * Read CRM configuration
   */
  getConfig(): CrmConfig {
    const configPath = this.fs.join(this.repositoryRoot, '.crmrc.json');
    if (!this.fs.exists(configPath)) {
      throw new Error('.crmrc.json not found. Initialize repository first.');
    }

    const configContent = this.fs.readFile(configPath);
    return JSON.parse(configContent) as CrmConfig;
  }

  /**
   * Get repository root
   */
  getRepositoryRoot(): string {
    return this.repositoryRoot;
  }
}
