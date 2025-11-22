# CRM.md Core Library

**Git-native sales pipeline and partnership management library**

CRM.md is a platform-agnostic TypeScript library that manages sales pipelines and strategic partnerships using Git as the source of truth. Unlike traditional CRM systems that rely on external databases, CRM.md stores all pipeline data as Markdown files within a Git repository, providing:

- **Immutable Audit Trail**: Every change is a Git commit
- **Version Control**: Full history of all opportunity changes
- **High Performance**: File-tree metadata enables fast Kanban board rendering without reading file contents
- **Platform Agnostic**: Pure-core architecture works across Node.js, browsers, and other JavaScript runtimes

## Installation

```bash
npm install @principal-ai/crm-core-library
```

## Quick Start

### Node.js Usage

```typescript
import { CRM } from '@principal-ai/crm-core-library';
import { NodeFileSystemAdapter, NodeGitAdapter } from '@principal-ai/crm-core-library/node';

// Initialize adapters
const fs = new NodeFileSystemAdapter();
const git = new NodeGitAdapter();

// Initialize a new CRM repository
const crm = CRM.init('/path/to/repo', fs, git);

// Or open an existing repository
// const crm = new CRM('/path/to/repo', fs, git);

// Create an opportunity
const result = crm.createOpportunity({
  pipelineType: 'sales',
  owner: 'Jane Smith',
  stage: 'prospecting',
  value: 45000,
  probability: 70,
  shortName: 'AcmeCorp_Q4_Premium',
  contactEmail: 'john.doe@acmecorp.com',
});

console.log(result.message); // "Created opportunity S001"

// List all opportunities (fast - no file reads)
const opportunities = crm.listOpportunities();
console.log(opportunities);
// [
//   {
//     id: 'S001',
//     pipelineType: 'sales',
//     owner: 'jane-smith',
//     stage: 'prospecting',
//     value: 45000,
//     probability: 70,
//     shortName: 'AcmeCorp_Q4_Premium',
//     filePath: 'pipeline/sales/jane-smith/prospecting/S001--45k--70--AcmeCorp_Q4_Premium.md'
//   }
// ]

// Get full opportunity details (includes file content)
const opportunity = crm.getOpportunity('S001');
console.log(opportunity?.content);

// Move to next stage
crm.moveOpportunity({
  opportunityId: 'S001',
  toStage: 'negotiation',
});

// Update value/probability
crm.updateOpportunityMetadata('S001', {
  value: 50000,
  probability: 80,
});

// Update notes
crm.updateOpportunityContent('S001', {
  content: `## 📝 Acme Corp - Q4 Sales Opportunity Log

### 2025-11-21: Negotiation Progress
* Increased deal size to $50k
* Probability up to 80% after successful demo
`,
});

// Get statistics
const stats = crm.getStats();
console.log(stats);
// {
//   totalOpportunities: 1,
//   totalValue: 50000,
//   weightedValue: 40000,
//   byPipeline: { sales: 1 },
//   byStage: { negotiation: 1 },
//   byOwner: { 'jane-smith': 1 }
// }
```

### Browser/Client-Side Usage (Types Only)

```typescript
// Import only types for client-side code
import type { Opportunity, OpportunityCard, CrmConfig } from '@principal-ai/crm-core-library/types';

// Use types in your React/Vue/etc components
interface Props {
  opportunities: OpportunityCard[];
}
```

## Architecture

### File Structure Convention

CRM.md uses a strict file path and naming convention to embed metadata directly in the filesystem:

```
/pipeline/[TYPE]/[OWNER]/[STAGE]/[FILENAME].md
```

**Path Segments:**
- `[TYPE]`: Pipeline type (`sales`, `partnership`, `marketing`)
- `[OWNER]`: Owner slug (e.g., `jane-smith`)
- `[STAGE]`: Current stage (e.g., `prospecting`, `negotiation`, `closed-won`)

**Filename Format:**
```
[ID]--[VALUE]--[PROBABILITY]--[SHORT_NAME].md
```

**Example:**
```
/pipeline/sales/jane-smith/negotiation/S001--45k--70--AcmeCorp_Q4_Premium.md
```

This allows the UI to render Kanban boards by only reading the Git file tree, without opening individual files!

### Markdown File Format

Each opportunity is a Markdown file with YAML front matter:

```markdown
---
last_updated: 2025-11-21T10:30:00Z
created_date: 2025-11-01
contact_email: john.doe@acmecorp.com
---

## 📝 Acme Corp - Q4 Sales Opportunity Log

### 2025-11-21: Negotiation Call Review
* Discussed timeline and delivery schedule.
* Client requested 10% discount due to budget approval cycle.

### 2025-11-18: Discovery
* Initial contact with John Doe (CTO).
* Strong interest in premium feature set.
```

### Pure-Core Architecture

The library follows the pure-core pattern:

```
src/
├── pure-core/              # Platform-agnostic business logic
│   ├── abstractions/       # Adapter interfaces
│   ├── stores/             # Data management
│   ├── types/              # TypeScript types
│   └── utils/              # Pure functions
├── node-adapters/          # Node.js implementations
├── test-adapters/          # In-memory test implementations
└── index.ts                # Main entry point
```

**Benefits:**
- ✅ Platform independence (works in Node.js, browsers, Deno, etc.)
- ✅ Easy testing with in-memory adapters
- ✅ Clean separation of concerns
- ✅ Extensible (add cloud storage, browser IndexedDB, etc.)

## API Reference

### CRM Class

**Constructor:**
```typescript
new CRM(repositoryRoot: string, fs: FileSystemAdapter, git: GitAdapter)
```

**Static Methods:**
```typescript
CRM.init(repositoryRoot, fs, git, config?) → CRM
```

**Instance Methods:**

- `listOpportunities()` → `OpportunityCard[]` - List all (metadata only, fast)
- `getOpportunity(id)` → `Opportunity | null` - Get full opportunity details
- `createOpportunity(options)` → `GitOperationResult` - Create new opportunity
- `moveOpportunity(options)` → `GitOperationResult` - Move to different stage/owner
- `updateOpportunityMetadata(id, updates)` → `GitOperationResult` - Update value/probability
- `updateOpportunityContent(id, updates)` → `GitOperationResult` - Update notes/content
- `deleteOpportunity(id)` → `GitOperationResult` - Delete opportunity
- `filterOpportunities(filters)` → `OpportunityCard[]` - Filter by criteria
- `getStats()` → Statistics object
- `getConfig()` → `CrmConfig` - Read .crmrc.json
- `getRepositoryRoot()` → `string` - Get repository path

### Adapters

**FileSystemAdapter Interface:**
- `exists(path)`, `readFile(path)`, `writeFile(path, content)`
- `mkdir(path)`, `readdir(path)`, `isDirectory(path)`
- `join(...paths)`, `dirname(path)`, `basename(path)`
- `glob(pattern, options)` - Find files matching pattern

**GitAdapter Interface:**
- `init(path)`, `isRepository(path)`, `getRepositoryRoot(path)`
- `add(path, files)`, `commit(path, message)`, `mv(path, from, to)`
- `listFiles(path, treeish?)` - Get file tree (git ls-tree)
- `status(path)` - Get repository status

**Implementations:**
- `NodeFileSystemAdapter` - Node.js implementation
- `NodeGitAdapter` - Node.js git via child_process
- `InMemoryFileSystemAdapter` - In-memory for testing
- `InMemoryGitAdapter` - In-memory for testing

### Types

See [src/pure-core/types/index.ts](src/pure-core/types/index.ts) for full type definitions:

- `Opportunity` - Full opportunity with content
- `OpportunityCard` - Metadata only (for Kanban)
- `PipelineType` - `'sales' | 'partnership' | 'marketing'`
- `Stage` - Pipeline stage (configurable)
- `CrmConfig` - Repository configuration
- `GitOperationResult` - Result of Git operations

### Utilities

**Path Parsing:**
```typescript
import { parseFilePath, parseFilename, buildFilePath, slugify } from '@principal-ai/crm-core-library';

parseFilePath('/pipeline/sales/jane-smith/negotiation/S001--45k--70--Acme.md')
// { pipelineType: 'sales', owner: 'jane-smith', stage: 'negotiation', filename: '...' }

parseFilename('S001--45k--70--AcmeCorp.md')
// { id: 'S001', value: 45000, probability: 70, shortName: 'AcmeCorp' }

slugify('Jane Smith') // 'jane-smith'
```

**Markdown Parsing:**
```typescript
import { parseMarkdown, generateMarkdown } from '@principal-ai/crm-core-library';

const { metadata, content } = parseMarkdown(fileContent);
const markdown = generateMarkdown(metadata, content);
```

## Configuration

Repository configuration is stored in `.crmrc.json`:

```json
{
  "version": "1.0.0",
  "pipelines": [
    {
      "type": "sales",
      "stages": ["prospecting", "qualification", "discovery", "proposal", "negotiation", "closed-won", "closed-lost"],
      "defaultOwners": ["jane-smith", "john-doe"],
      "valueFormat": "k"
    },
    {
      "type": "partnership",
      "stages": ["initial-contact", "evaluation", "negotiation", "active-partner", "inactive", "terminated"],
      "defaultOwners": [],
      "valueFormat": "k"
    }
  ],
  "defaultPipelineType": "sales",
  "owners": [
    { "name": "Jane Smith", "slug": "jane-smith", "email": "jane@company.com" },
    { "name": "John Doe", "slug": "john-doe", "email": "john@company.com" }
  ]
}
```

## Development

### Build

```bash
bun install
bun run build
```

### Testing

```bash
bun test
```

### Example

See [examples/basic-usage.ts](examples/basic-usage.ts) for a complete example.

## License

MIT

## Related Projects

- **alexandria-core-library** - Unified context management for AI assistants
- **crm-cli** _(coming soon)_ - CLI wrapper for CRM.md

---

**Built with ❤️ by Principal AI**
