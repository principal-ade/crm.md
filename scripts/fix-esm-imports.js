#!/usr/bin/env node

/**
 * Fix ESM imports by adding .js extensions
 * Required for proper ESM module resolution
 *
 * Converts: import { foo } from './bar'
 * To:       import { foo } from './bar.js'
 */

import { readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';

function fixImports(filePath) {
  const content = readFileSync(filePath, 'utf-8');

  // Regular expressions to match import/export statements
  const importRegex = /from\s+['"](\.[^'"]+)['"]/g;
  const dynamicImportRegex = /import\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g;

  let modified = content;
  let hasChanges = false;

  // Fix static imports
  modified = modified.replace(importRegex, (match, importPath) => {
    // Skip if already has .js extension
    if (importPath.endsWith('.js')) {
      return match;
    }

    // Skip if it's a directory import (ends with /)
    if (importPath.endsWith('/')) {
      return match;
    }

    hasChanges = true;
    return match.replace(importPath, `${importPath}.js`);
  });

  // Fix dynamic imports
  modified = modified.replace(dynamicImportRegex, (match, importPath) => {
    // Skip if already has .js extension
    if (importPath.endsWith('.js')) {
      return match;
    }

    // Skip if it's a directory import
    if (importPath.endsWith('/')) {
      return match;
    }

    hasChanges = true;
    return match.replace(importPath, `${importPath}.js`);
  });

  if (hasChanges) {
    writeFileSync(filePath, modified, 'utf-8');
    console.log(`Fixed imports in: ${filePath}`);
  }
}

function processDirectory(dirPath) {
  const entries = readdirSync(dirPath);

  for (const entry of entries) {
    const fullPath = join(dirPath, entry);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (extname(fullPath) === '.js') {
      fixImports(fullPath);
    }
  }
}

// Process dist directory
const distDir = join(process.cwd(), 'dist');
console.log('Fixing ESM imports in dist/...');
processDirectory(distDir);
console.log('Done!');
