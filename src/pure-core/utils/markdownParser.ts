/**
 * Utilities for parsing and generating Markdown files with YAML front matter
 */

import type { OpportunityMetadata } from '../types/index.js';

export interface ParsedMarkdown {
  metadata: OpportunityMetadata;
  content: string;
}

/**
 * Parse a markdown file with YAML front matter
 *
 * @param fileContent - Full file content
 * @returns Parsed metadata and content
 */
export function parseMarkdown(fileContent: string): ParsedMarkdown {
  const trimmed = fileContent.trim();

  // Check for YAML front matter (starts and ends with ---)
  if (!trimmed.startsWith('---')) {
    return {
      metadata: {
        last_updated: new Date().toISOString(),
        created_date: new Date().toISOString(),
      },
      content: fileContent,
    };
  }

  // Find the closing ---
  const endOfFrontMatter = trimmed.indexOf('\n---', 3);
  if (endOfFrontMatter === -1) {
    throw new Error('Invalid YAML front matter: missing closing ---');
  }

  // Extract YAML and content
  const yamlContent = trimmed.slice(4, endOfFrontMatter);
  const content = trimmed.slice(endOfFrontMatter + 4).trim();

  // Parse YAML (simple parser, assumes key: value format)
  const metadata = parseSimpleYaml(yamlContent);

  return {
    metadata: {
      last_updated: new Date().toISOString(),
      created_date: new Date().toISOString(),
      ...metadata,
    },
    content,
  };
}

/**
 * Simple YAML parser for key: value pairs
 * Note: This is a simplified parser. For production, consider using a library like 'yaml'
 */
function parseSimpleYaml(yamlContent: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const lines = yamlContent.split('\n');

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine || trimmedLine.startsWith('#')) {
      continue;
    }

    const colonIndex = trimmedLine.indexOf(':');
    if (colonIndex === -1) {
      continue;
    }

    const key = trimmedLine.slice(0, colonIndex).trim();
    let value: unknown = trimmedLine.slice(colonIndex + 1).trim();

    // Try to parse as JSON value
    if (value === 'true') {
      value = true;
    } else if (value === 'false') {
      value = false;
    } else if (value === 'null' || value === '') {
      value = null;
    } else if (!isNaN(Number(value))) {
      value = Number(value);
    } else if (
      (value as string).startsWith('"') && (value as string).endsWith('"') ||
      (value as string).startsWith("'") && (value as string).endsWith("'")
    ) {
      value = (value as string).slice(1, -1);
    }

    result[key] = value;
  }

  return result;
}

/**
 * Generate markdown content with YAML front matter
 *
 * @param metadata - Metadata object
 * @param content - Markdown content
 * @returns Complete markdown file content
 */
export function generateMarkdown(metadata: OpportunityMetadata, content: string): string {
  const yaml = generateSimpleYaml(metadata);
  return `---\n${yaml}\n---\n\n${content}`;
}

/**
 * Generate simple YAML from object
 */
function generateSimpleYaml(obj: Record<string, unknown>): string {
  const lines: string[] = [];

  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) {
      lines.push(`${key}:`);
    } else if (typeof value === 'string') {
      // Escape strings with special characters
      if (value.includes(':') || value.includes('#') || value.includes('\n')) {
        lines.push(`${key}: "${value.replace(/"/g, '\\"')}"`);
      } else {
        lines.push(`${key}: ${value}`);
      }
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      lines.push(`${key}: ${value}`);
    } else if (Array.isArray(value)) {
      lines.push(`${key}:`);
      for (const item of value) {
        lines.push(`  - ${item}`);
      }
    } else if (typeof value === 'object') {
      lines.push(`${key}:`);
      const nested = generateSimpleYaml(value as Record<string, unknown>);
      lines.push(nested.split('\n').map(line => `  ${line}`).join('\n'));
    }
  }

  return lines.join('\n');
}

/**
 * Generate default opportunity content template
 *
 * @param shortName - Short name of the opportunity
 * @param contactEmail - Optional contact email
 * @returns Default markdown content
 */
export function generateDefaultContent(shortName: string, contactEmail?: string): string {
  const displayName = shortName.replace(/_/g, ' ');
  const contact = contactEmail ? `\n* Contact: ${contactEmail}` : '';

  return `## 📝 ${displayName} - Opportunity Log
${contact}

### Initial Notes
* Created: ${new Date().toISOString().split('T')[0]}
* Status: Active

### Next Steps
* [ ] TODO: Add action items
`;
}
