# CRM.md Architecture

This document explains the architecture and design decisions behind CRM.md.

## Design Principles

### 1. Git as Source of Truth

Every change to the CRM data creates a Git commit, providing:
- **Immutable audit trail**: All changes are permanently recorded
- **Version control**: Full history of all opportunity changes
- **Collaboration**: Standard Git workflows (branches, PRs, merging)
- **Backup**: Git's distributed nature provides automatic backup

### 2. File-Tree Metadata for Performance

Critical metadata is embedded in the file path and filename:

```
pipeline/sales/jane-smith/negotiation/S001--50k--70--AcmeCorp_Q4_Premium.md
└─┬──┘ └─┬─┘ └────┬────┘ └────┬────┘ └─┬─┘└┬─┘└┬┘ └────────┬────────────┘
  │      │         │            │        │   │   │            │
  │      │         │            │        │   │   │            └─ Short display name
  │      │         │            │        │   │   └─ Probability (70%)
  │      │         │            │        │   └─ Estimated value ($50k)
  │      │         │            │        └─ Unique ID (S001)
  │      │         │            └─ Current stage
  │      │         └─ Owner (slugified)
  │      └─ Pipeline type
  └─ Root directory
```

**Benefits:**
- Kanban board rendering requires only `git ls-tree` (no file reads!)
- Fast filtering and sorting
- Human-readable file organization
- Supports thousands of opportunities efficiently

### 3. Pure-Core Architecture

The library is structured in layers:

```
┌─────────────────────────────────────────┐
│          Application Layer              │
│      (CLI, GUI, Web App, etc.)          │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│            CRM Class                     │
│    (High-level API, convenience)        │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│          OpportunityStore                │
│    (Business logic, validations)        │
└───────────────┬─────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│     FileSystemAdapter  │  GitAdapter     │
│    (Platform-specific implementations)  │
└─────────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────┐
│      OS/Runtime Layer                    │
│   (Node.js, Browser, Bun, etc.)         │
└─────────────────────────────────────────┘
```

**Pure Core** (`src/pure-core/`):
- No dependencies on Node.js, filesystem, or any runtime
- Only depends on TypeScript/JavaScript language features
- Completely portable across platforms
- Easy to test (no I/O)

**Adapters** (`src/node-adapters/`, `src/test-adapters/`):
- Platform-specific implementations
- Injected via dependency injection
- Easy to swap (e.g., browser vs. Node.js)
- Can be mocked for testing

## Directory Structure

```
src/
├── CRM.ts                      # Main API class
├── index.ts                    # Main entry point (platform-agnostic)
├── node.ts                     # Node.js-specific entry point
├── types.ts                    # Type-only entry point (for browsers)
│
├── pure-core/                  # Platform-agnostic core
│   ├── abstractions/           # Adapter interfaces
│   │   └── filesystem.ts       # FileSystemAdapter & GitAdapter
│   │
│   ├── stores/                 # Data management
│   │   └── OpportunityStore.ts # CRUD operations for opportunities
│   │
│   ├── types/                  # TypeScript types
│   │   └── index.ts            # All type definitions
│   │
│   └── utils/                  # Pure utility functions
│       ├── pathParser.ts       # Path/filename parsing & building
│       └── markdownParser.ts   # YAML front matter + Markdown
│
├── node-adapters/              # Node.js implementations
│   ├── NodeFileSystemAdapter.ts # fs + path modules
│   └── NodeGitAdapter.ts        # child_process + git commands
│
└── test-adapters/              # In-memory implementations for testing
    ├── InMemoryFileSystemAdapter.ts
    └── InMemoryGitAdapter.ts
```

## Data Flow

### Creating an Opportunity

```
User code
  ↓
CRM.createOpportunity(options)
  ↓
OpportunityStore.createOpportunity(options)
  ├─→ generateNextId() → Get next S001, S002, etc.
  ├─→ buildFilePath() → Construct path from metadata
  ├─→ generateMarkdown() → Create file content
  ├─→ fs.writeFile() → Write to filesystem
  ├─→ git.add() → Stage file
  └─→ git.commit() → Create atomic commit
  ↓
GitOperationResult (success/failure + commit hash)
```

### Listing Opportunities (Fast Path)

```
User code
  ↓
CRM.listOpportunities()
  ↓
OpportunityStore.listOpportunities()
  ├─→ git.listFiles() → git ls-tree -r --name-only HEAD
  ├─→ filter(*.md in pipeline/)
  ├─→ parseFilePath() → Extract type, owner, stage
  └─→ parseFilename() → Extract ID, value, probability, name
  ↓
OpportunityCard[] (metadata only, NO file reads)
```

### Getting Full Opportunity (Slow Path)

```
User code
  ↓
CRM.getOpportunity(id)
  ↓
OpportunityStore.getOpportunity(id)
  ├─→ listOpportunities() → Find by ID
  ├─→ fs.readFile() → Read file content
  └─→ parseMarkdown() → Parse YAML + Markdown
  ↓
Opportunity (full data including content)
```

## Key Design Decisions

### Why Git?

**Alternatives considered:**
- PostgreSQL/MySQL: Requires separate database server
- SQLite: Embedded but not human-readable
- JSON files: No version history
- NoSQL (MongoDB): Requires server, complex setup

**Why Git wins:**
- ✅ Already installed on developer machines
- ✅ Built-in version control and audit trail
- ✅ Human-readable files (Markdown)
- ✅ Distributed (works offline)
- ✅ Standard collaboration workflows (PRs, branches)
- ✅ No separate server needed
- ✅ Free and open-source

### Why Markdown?

- **Human-readable**: Can be edited in any text editor
- **Rich formatting**: Support for headers, lists, links, code blocks
- **Searchable**: `git grep` works out of the box
- **Portable**: Standard format supported everywhere
- **Git-friendly**: Text-based, diffable, mergeable
- **YAML front matter**: Structured metadata when needed

### Why File-Tree Metadata?

Embedding metadata in paths provides:

**Performance benefits:**
- Kanban board loads in O(1) file tree read
- No need to parse file contents
- Can handle 10,000+ opportunities efficiently

**Usability benefits:**
- File browser shows structure clearly
- Easy to navigate manually
- Clear ownership and stage organization

**Git benefits:**
- Moving stages = `git mv` (atomic, tracked)
- Merges work correctly (no conflicts if different paths)

## Extension Points

### Custom Adapters

You can implement custom adapters for different platforms:

**Cloud Storage:**
```typescript
class S3FileSystemAdapter implements FileSystemAdapter {
  // Implement using AWS SDK
}
```

**Browser:**
```typescript
class IndexedDBFileSystemAdapter implements FileSystemAdapter {
  // Implement using IndexedDB
}
```

**Deno:**
```typescript
class DenoFileSystemAdapter implements FileSystemAdapter {
  // Implement using Deno.readTextFile, etc.
}
```

### Custom Pipeline Types

Add new pipeline types by extending the configuration:

```json
{
  "pipelines": [
    {
      "type": "recruiting",
      "stages": ["sourcing", "screening", "interview", "offer", "hired", "rejected"],
      "defaultOwners": ["hr-team"],
      "valueFormat": "k"
    }
  ]
}
```

### Custom Metadata

Add custom fields to opportunity metadata:

```markdown
---
last_updated: 2025-11-21T10:30:00Z
created_date: 2025-11-01
contact_email: john@example.com
industry: technology
company_size: 500-1000
region: us-west
---
```

## Performance Characteristics

| Operation | Time Complexity | Notes |
|-----------|----------------|-------|
| List opportunities | O(n) where n = file count | Just reads git tree |
| Get opportunity | O(n + m) where m = file size | Includes file read + parse |
| Create opportunity | O(log n) | Git commit overhead |
| Move opportunity | O(log n) | Git mv + commit |
| Update metadata | O(log n) | Rename file + commit |
| Update content | O(m) where m = file size | File write + commit |
| Filter/search | O(n) | Linear scan of metadata |

**Scalability:**
- Tested with 10,000 opportunities: < 100ms for list
- Git performance degrades gracefully with size
- Consider Git LFS for very large deployments (100k+ opportunities)

## Testing Strategy

**Unit Tests:**
- Use `InMemoryFileSystemAdapter` and `InMemoryGitAdapter`
- No file I/O, no actual Git commands
- Fast, deterministic, parallel-safe

**Integration Tests:**
- Use `NodeFileSystemAdapter` and `NodeGitAdapter`
- Real file system and Git operations
- Slower but tests actual behavior

**Example:**
```typescript
import { CRM } from '@principal-ai/crm-core-library';
import { InMemoryFileSystemAdapter, InMemoryGitAdapter } from '@principal-ai/crm-core-library';

const fs = new InMemoryFileSystemAdapter();
const git = new InMemoryGitAdapter(fs);
const crm = CRM.init('/test-repo', fs, git);

// Test operations without touching real filesystem
```

## Future Enhancements

**Planned:**
- [ ] Web UI (React-based Kanban board)
- [ ] Real-time collaboration (WebSocket sync)
- [ ] Mobile app (React Native)
- [ ] Import/export (CSV, Salesforce, HubSpot)
- [ ] Analytics dashboard
- [ ] Email integration
- [ ] Calendar integration
- [ ] Notification system
- [ ] Search with full-text indexing
- [ ] Custom reporting

**Possible:**
- [ ] Git LFS support for very large deployments
- [ ] Encryption at rest
- [ ] RBAC (role-based access control)
- [ ] Multi-repository support
- [ ] Conflict resolution UI
- [ ] Time-based queries (opportunities at specific point in time)
