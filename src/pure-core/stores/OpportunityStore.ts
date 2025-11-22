/**
 * OpportunityStore - Core store for managing sales/partnership opportunities
 *
 * This store uses the file tree metadata (path + filename) for fast Kanban board rendering
 * and only reads file contents when needed for detailed views.
 */

import type { FileSystemAdapter, GitAdapter } from '../abstractions/filesystem.js';
import type {
  Opportunity,
  OpportunityCard,
  OpportunityMetadata,
  PipelineType,
  Stage,
  GitOperationResult,
} from '../types/index.js';
import {
  parseFilePath,
  parseFilename,
  buildFilePath,
  generateNextId,
  slugify,
} from '../utils/pathParser.js';
import {
  parseMarkdown,
  generateMarkdown,
  generateDefaultContent,
} from '../utils/markdownParser.js';

export class OpportunityStore {
  constructor(
    private readonly repositoryRoot: string,
    private readonly fs: FileSystemAdapter,
    private readonly git: GitAdapter
  ) {}

  /**
   * List all opportunities as cards (metadata only, no file reads)
   * This uses git ls-tree for maximum performance
   *
   * @returns Array of opportunity cards
   */
  listOpportunities(): OpportunityCard[] {
    const files = this.git.listFiles(this.repositoryRoot);
    const opportunityFiles = files.filter(f => f.startsWith('pipeline/') && f.endsWith('.md'));

    return opportunityFiles.map(filePath => {
      try {
        const pathData = parseFilePath(filePath);
        const fileData = parseFilename(pathData.filename);

        return {
          id: fileData.id,
          pipelineType: pathData.pipelineType,
          owner: pathData.owner,
          stage: pathData.stage,
          value: fileData.value,
          probability: fileData.probability,
          shortName: fileData.shortName,
          filePath: filePath,
        };
      } catch (error) {
        console.warn(`Skipping invalid opportunity file: ${filePath}`, error);
        return null;
      }
    }).filter((card): card is OpportunityCard => card !== null);
  }

  /**
   * Get a single opportunity by ID (includes file content)
   *
   * @param opportunityId - Opportunity ID
   * @returns Full opportunity object or null if not found
   */
  getOpportunity(opportunityId: string): Opportunity | null {
    const cards = this.listOpportunities();
    const card = cards.find(c => c.id === opportunityId);

    if (!card) {
      return null;
    }

    // Read file content
    const fullPath = this.fs.join(this.repositoryRoot, card.filePath);
    const fileContent = this.fs.readFile(fullPath);
    const { metadata, content } = parseMarkdown(fileContent);

    return {
      id: card.id,
      pipelineType: card.pipelineType,
      owner: card.owner,
      stage: card.stage,
      value: card.value,
      probability: card.probability,
      shortName: card.shortName,
      filePath: card.filePath,
      metadata,
      content,
    };
  }

  /**
   * Create a new opportunity
   *
   * @param options - Opportunity creation options
   * @returns Git operation result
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
    try {
      // Generate next ID
      const existingCards = this.listOpportunities();
      const existingIds = existingCards.map(c => c.id);
      const id = generateNextId(options.pipelineType, existingIds);

      // Build file path
      const ownerSlug = slugify(options.owner);
      const filePath = buildFilePath(
        options.pipelineType,
        ownerSlug,
        options.stage,
        id,
        options.value,
        options.probability,
        options.shortName
      );

      // Create metadata
      const metadata: OpportunityMetadata = {
        last_updated: new Date().toISOString(),
        created_date: new Date().toISOString(),
      };

      if (options.contactEmail) {
        metadata.contact_email = options.contactEmail;
      }

      // Generate content
      const content = options.content || generateDefaultContent(options.shortName, options.contactEmail);

      // Generate markdown file
      const markdownContent = generateMarkdown(metadata, content);

      // Write file
      const fullPath = this.fs.join(this.repositoryRoot, filePath);
      this.fs.writeFile(fullPath, markdownContent);

      // Git add and commit
      this.git.add(this.repositoryRoot, [filePath]);
      const commitHash = this.git.commit(
        this.repositoryRoot,
        `CREATE: ${id} - ${options.shortName} (${options.pipelineType})`
      );

      return {
        success: true,
        message: `Created opportunity ${id}`,
        commitHash,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to create opportunity',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Move an opportunity to a different stage or owner
   * Uses git mv for atomic operation with history
   *
   * @param options - Move operation options
   * @returns Git operation result
   */
  moveOpportunity(options: {
    opportunityId: string;
    toStage?: Stage;
    toOwner?: string;
  }): GitOperationResult {
    try {
      const opportunity = this.getOpportunity(options.opportunityId);
      if (!opportunity) {
        return {
          success: false,
          message: `Opportunity ${options.opportunityId} not found`,
        };
      }

      const newStage = options.toStage || opportunity.stage;
      const newOwner = options.toOwner ? slugify(options.toOwner) : opportunity.owner;

      // Build new path
      const newFilePath = buildFilePath(
        opportunity.pipelineType,
        newOwner,
        newStage,
        opportunity.id,
        opportunity.value,
        opportunity.probability,
        opportunity.shortName
      );

      if (newFilePath === opportunity.filePath) {
        return {
          success: false,
          message: 'No changes to make',
        };
      }

      // Execute git mv
      this.git.mv(this.repositoryRoot, opportunity.filePath, newFilePath);

      // Commit
      const commitHash = this.git.commit(
        this.repositoryRoot,
        `MOVED: ${opportunity.id} from ${opportunity.stage} to ${newStage}`
      );

      return {
        success: true,
        message: `Moved ${opportunity.id} to ${newStage}`,
        commitHash,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to move opportunity',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Update opportunity metadata (value, probability, short name)
   * This requires renaming the file
   *
   * @param opportunityId - Opportunity ID
   * @param updates - Fields to update
   * @returns Git operation result
   */
  updateOpportunityMetadata(
    opportunityId: string,
    updates: {
      value?: number;
      probability?: number;
      shortName?: string;
    }
  ): GitOperationResult {
    try {
      const opportunity = this.getOpportunity(opportunityId);
      if (!opportunity) {
        return {
          success: false,
          message: `Opportunity ${opportunityId} not found`,
        };
      }

      const newValue = updates.value ?? opportunity.value;
      const newProbability = updates.probability ?? opportunity.probability;
      const newShortName = updates.shortName ?? opportunity.shortName;

      // Build new filepath
      const newFilePath = buildFilePath(
        opportunity.pipelineType,
        opportunity.owner,
        opportunity.stage,
        opportunity.id,
        newValue,
        newProbability,
        newShortName
      );

      if (newFilePath === opportunity.filePath) {
        return {
          success: false,
          message: 'No changes to make',
        };
      }

      // Execute git mv
      this.git.mv(this.repositoryRoot, opportunity.filePath, newFilePath);

      // Commit
      const changes = [];
      if (updates.value) changes.push(`value: ${updates.value}`);
      if (updates.probability !== undefined) changes.push(`probability: ${updates.probability}%`);
      if (updates.shortName) changes.push(`name: ${updates.shortName}`);

      const commitHash = this.git.commit(
        this.repositoryRoot,
        `EDIT: ${opportunity.id} - Updated ${changes.join(', ')}`
      );

      return {
        success: true,
        message: `Updated ${opportunity.id}`,
        commitHash,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to update opportunity metadata',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Update opportunity content (notes, metadata fields)
   * This modifies the file content without renaming
   *
   * @param opportunityId - Opportunity ID
   * @param updates - Content/metadata updates
   * @returns Git operation result
   */
  updateOpportunityContent(
    opportunityId: string,
    updates: {
      content?: string;
      metadata?: Partial<OpportunityMetadata>;
    }
  ): GitOperationResult {
    try {
      const opportunity = this.getOpportunity(opportunityId);
      if (!opportunity) {
        return {
          success: false,
          message: `Opportunity ${opportunityId} not found`,
        };
      }

      // Merge updates
      const newMetadata: OpportunityMetadata = {
        ...opportunity.metadata,
        ...updates.metadata,
        last_updated: new Date().toISOString(),
      };

      const newContent = updates.content ?? opportunity.content;

      // Generate new markdown
      const markdownContent = generateMarkdown(newMetadata, newContent);

      // Write file
      const fullPath = this.fs.join(this.repositoryRoot, opportunity.filePath);
      this.fs.writeFile(fullPath, markdownContent);

      // Git add and commit
      this.git.add(this.repositoryRoot, [opportunity.filePath]);
      const commitHash = this.git.commit(
        this.repositoryRoot,
        `UPDATE: ${opportunity.id} - Updated content/metadata`
      );

      return {
        success: true,
        message: `Updated ${opportunity.id}`,
        commitHash,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to update opportunity content',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Delete an opportunity
   *
   * @param opportunityId - Opportunity ID
   * @returns Git operation result
   */
  deleteOpportunity(opportunityId: string): GitOperationResult {
    try {
      const opportunity = this.getOpportunity(opportunityId);
      if (!opportunity) {
        return {
          success: false,
          message: `Opportunity ${opportunityId} not found`,
        };
      }

      // Delete file
      const fullPath = this.fs.join(this.repositoryRoot, opportunity.filePath);
      this.fs.deleteFile(fullPath);

      // Git add and commit
      this.git.add(this.repositoryRoot, [opportunity.filePath]);
      const commitHash = this.git.commit(
        this.repositoryRoot,
        `DELETE: ${opportunity.id} - ${opportunity.shortName}`
      );

      return {
        success: true,
        message: `Deleted ${opportunity.id}`,
        commitHash,
      };
    } catch (error) {
      return {
        success: false,
        message: 'Failed to delete opportunity',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Filter opportunities by criteria
   *
   * @param filters - Filter criteria
   * @returns Filtered opportunity cards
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
    let cards = this.listOpportunities();

    if (filters.pipelineType) {
      cards = cards.filter(c => c.pipelineType === filters.pipelineType);
    }

    if (filters.owner) {
      const ownerSlug = slugify(filters.owner);
      cards = cards.filter(c => c.owner === ownerSlug);
    }

    if (filters.stage) {
      cards = cards.filter(c => c.stage === filters.stage);
    }

    if (filters.minValue !== undefined) {
      cards = cards.filter(c => c.value >= filters.minValue!);
    }

    if (filters.maxValue !== undefined) {
      cards = cards.filter(c => c.value <= filters.maxValue!);
    }

    if (filters.minProbability !== undefined) {
      cards = cards.filter(c => c.probability >= filters.minProbability!);
    }

    if (filters.maxProbability !== undefined) {
      cards = cards.filter(c => c.probability <= filters.maxProbability!);
    }

    return cards;
  }
}
