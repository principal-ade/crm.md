#!/usr/bin/env node

/**
 * Generate JSON schema from TypeScript types
 * Used for .crmrc.json validation in editors
 */

import { execSync } from 'child_process';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

try {
  console.log('Generating JSON schema for CrmConfig...');

  // Generate schema using typescript-json-schema
  const schemaJson = execSync(
    `npx typescript-json-schema tsconfig.json CrmConfig --required --noExtraProps --out schema/crmrc.json`,
    {
      cwd: projectRoot,
      encoding: 'utf-8',
    }
  );

  console.log('Schema generated successfully at schema/crmrc.json');

  // Also create a .crmrc.schema.json file with $schema reference for autocomplete
  const schemaRef = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $ref: './crmrc.json',
  };

  mkdirSync(join(projectRoot, 'schema'), { recursive: true });
  writeFileSync(
    join(projectRoot, 'schema', '.crmrc.schema.json'),
    JSON.stringify(schemaRef, null, 2),
    'utf-8'
  );

  console.log('Done!');
} catch (error) {
  console.error('Failed to generate schema:', error.message);
  console.log('Skipping schema generation (typescript-json-schema might not be installed)');
  process.exit(0); // Don't fail the build
}
