/**
 * Basic usage example for CRM.md core library
 *
 * This example demonstrates:
 * 1. Initializing a CRM repository
 * 2. Creating opportunities
 * 3. Moving opportunities through stages
 * 4. Updating metadata and content
 * 5. Filtering and statistics
 */

import { CRM } from '../src/index.js';
import { NodeFileSystemAdapter, NodeGitAdapter } from '../src/node.js';
import * as path from 'node:path';
import * as os from 'node:os';
import * as fs from 'node:fs';

async function main() {
  console.log('=== CRM.md Basic Usage Example ===\n');

  // Create a temporary directory for this example
  const tempDir = path.join(os.tmpdir(), `crm-example-${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });
  console.log(`Using repository: ${tempDir}\n`);

  // Initialize adapters
  const fsAdapter = new NodeFileSystemAdapter();
  const gitAdapter = new NodeGitAdapter();

  // Initialize CRM repository
  console.log('1. Initializing CRM repository...');
  const crm = CRM.init(tempDir, fsAdapter, gitAdapter, {
    owners: [
      { name: 'Jane Smith', slug: 'jane-smith', email: 'jane@company.com' },
      { name: 'John Doe', slug: 'john-doe', email: 'john@company.com' },
    ],
  });
  console.log('✓ Repository initialized\n');

  // Create some sales opportunities
  console.log('2. Creating sales opportunities...');

  const result1 = crm.createOpportunity({
    pipelineType: 'sales',
    owner: 'Jane Smith',
    stage: 'prospecting',
    value: 45000,
    probability: 30,
    shortName: 'AcmeCorp_Q4_Premium',
    contactEmail: 'john.doe@acmecorp.com',
    content: `## 📝 Acme Corp - Q4 Premium Package

### 2025-11-20: Initial Contact
* Met John Doe (CTO) at TechConf 2025
* Discussed needs for premium package
* Budget confirmed for Q4

### Next Steps
* [ ] Send proposal by Nov 25
* [ ] Schedule demo for Dec 1
* [ ] Follow up with pricing`,
  });
  console.log(`✓ ${result1.message}`);

  const result2 = crm.createOpportunity({
    pipelineType: 'sales',
    owner: 'John Doe',
    stage: 'discovery',
    value: 120000,
    probability: 50,
    shortName: 'BigCo_Enterprise_License',
    contactEmail: 'sarah@bigco.com',
    content: `## 📝 BigCo - Enterprise License Deal

### 2025-11-18: Discovery Call
* 500+ users across 3 offices
* Current solution: legacy on-prem
* Pain points: scalability, mobile access
* Timeline: Q1 2026 deployment

### Technical Requirements
* SSO integration (SAML)
* Custom reporting
* API access
* 99.9% SLA

### Next Steps
* [ ] Technical deep-dive scheduled Dec 5
* [ ] Prepare custom demo environment
* [ ] Pricing proposal with volume discount`,
  });
  console.log(`✓ ${result2.message}`);

  const result3 = crm.createOpportunity({
    pipelineType: 'partnership',
    owner: 'Jane Smith',
    stage: 'initial-contact',
    value: 500000,
    probability: 40,
    shortName: 'TechPartner_Integration',
    contactEmail: 'partnerships@techpartner.com',
  });
  console.log(`✓ ${result3.message}\n`);

  // List all opportunities
  console.log('3. Listing all opportunities...');
  const allOpportunities = crm.listOpportunities();
  console.log(`Total opportunities: ${allOpportunities.length}`);
  allOpportunities.forEach(opp => {
    console.log(`  - ${opp.id}: ${opp.shortName} (${opp.stage}) - $${opp.value.toLocaleString()} @ ${opp.probability}%`);
  });
  console.log();

  // Filter by pipeline
  console.log('4. Filtering sales opportunities...');
  const salesOpps = crm.filterOpportunities({ pipelineType: 'sales' });
  console.log(`Sales opportunities: ${salesOpps.length}`);
  salesOpps.forEach(opp => {
    console.log(`  - ${opp.id}: ${opp.shortName}`);
  });
  console.log();

  // Move opportunity to next stage
  console.log('5. Moving S001 to negotiation stage...');
  const moveResult = crm.moveOpportunity({
    opportunityId: 'S001',
    toStage: 'negotiation',
  });
  console.log(`✓ ${moveResult.message}\n`);

  // Update metadata (increase value and probability)
  console.log('6. Updating S001 metadata (value increased, probability up)...');
  const updateResult = crm.updateOpportunityMetadata('S001', {
    value: 50000,
    probability: 70,
  });
  console.log(`✓ ${updateResult.message}\n`);

  // Update content
  console.log('7. Adding notes to S001...');
  const opportunity = crm.getOpportunity('S001');
  if (opportunity) {
    const updatedContent = opportunity.content + `\n\n### 2025-11-21: Negotiation Update
* Client approved increased scope to $50k
* Probability increased to 70%
* Legal review in progress
* Expected close: Dec 15`;

    crm.updateOpportunityContent('S001', {
      content: updatedContent,
    });
    console.log('✓ Notes updated\n');
  }

  // Get statistics
  console.log('8. Repository statistics:');
  const stats = crm.getStats();
  console.log(`   Total opportunities: ${stats.totalOpportunities}`);
  console.log(`   Total pipeline value: $${stats.totalValue.toLocaleString()}`);
  console.log(`   Weighted value: $${stats.weightedValue.toLocaleString()}`);
  console.log('\n   By pipeline:');
  Object.entries(stats.byPipeline).forEach(([type, count]) => {
    console.log(`     - ${type}: ${count}`);
  });
  console.log('\n   By stage:');
  Object.entries(stats.byStage).forEach(([stage, count]) => {
    console.log(`     - ${stage}: ${count}`);
  });
  console.log('\n   By owner:');
  Object.entries(stats.byOwner).forEach(([owner, count]) => {
    console.log(`     - ${owner}: ${count}`);
  });
  console.log();

  // Show Git history
  console.log('9. Git commit history:');
  const gitLog = gitAdapter['exec'](tempDir, 'git log --oneline');
  console.log(gitLog);

  // Show file structure
  console.log('10. Repository structure:');
  const tree = gitAdapter['exec'](tempDir, 'git ls-tree -r --name-only HEAD');
  console.log(tree);

  console.log(`\n✓ Example complete! Repository created at: ${tempDir}`);
  console.log('  You can explore the files and Git history manually.');
}

main().catch(console.error);
