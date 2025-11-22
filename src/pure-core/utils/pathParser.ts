/**
 * Utilities for parsing file paths and names according to the CRM.md convention
 *
 * Path structure: /pipeline/[TYPE]/[OWNER]/[STAGE]/[FILENAME].md
 * Filename structure: [ID]--[VALUE]--[PROBABILITY]--[SHORT_NAME].md
 */

import type { ParsedPath, ParsedFilename, PipelineType, Stage } from '../types/index.js';

/**
 * Parse a file path to extract metadata
 *
 * @param filePath - Full file path (e.g., "/pipeline/sales/jane-smith/negotiation/S001--45k--70--AcmeCorp_Q4_Premium.md")
 * @returns Parsed path components
 */
export function parseFilePath(filePath: string): ParsedPath {
  // Normalize path separators
  const normalizedPath = filePath.replace(/\\/g, '/');

  // Remove leading/trailing slashes
  const trimmedPath = normalizedPath.replace(/^\/+|\/+$/g, '');

  // Split into segments
  const segments = trimmedPath.split('/');

  // Expected format: pipeline/[TYPE]/[OWNER]/[STAGE]/[FILENAME].md
  if (segments.length < 5) {
    throw new Error(`Invalid path format: ${filePath}. Expected: /pipeline/[TYPE]/[OWNER]/[STAGE]/[FILENAME].md`);
  }

  if (segments[0] !== 'pipeline') {
    throw new Error(`Invalid path format: ${filePath}. Must start with /pipeline/`);
  }

  const pipelineType = segments[1] as PipelineType;
  const owner = segments[2];
  const stage = segments[3] as Stage;
  const filename = segments.slice(4).join('/'); // In case filename has slashes

  return {
    pipelineType,
    owner,
    stage,
    filename,
  };
}

/**
 * Parse a filename to extract metadata
 *
 * @param filename - Filename (e.g., "S001--45k--70--AcmeCorp_Q4_Premium.md")
 * @returns Parsed filename components
 */
export function parseFilename(filename: string): ParsedFilename {
  // Remove .md extension if present
  const nameWithoutExt = filename.replace(/\.md$/, '');

  // Split by double dash
  const parts = nameWithoutExt.split('--');

  if (parts.length !== 4) {
    throw new Error(`Invalid filename format: ${filename}. Expected: [ID]--[VALUE]--[PROBABILITY]--[SHORT_NAME].md`);
  }

  const [id, valueStr, probabilityStr, shortName] = parts;

  // Parse value (supports k, M suffixes)
  const value = parseValue(valueStr);

  // Parse probability (must be 0-100)
  const probability = parseInt(probabilityStr, 10);
  if (isNaN(probability) || probability < 0 || probability > 100) {
    throw new Error(`Invalid probability: ${probabilityStr}. Must be 0-100`);
  }

  return {
    id,
    value,
    probability,
    shortName,
  };
}

/**
 * Parse value string to number
 * Supports formats: 45k, 1.2M, 45000
 *
 * @param valueStr - Value string (e.g., "45k", "1.2M", "45000")
 * @returns Numeric value
 */
export function parseValue(valueStr: string): number {
  const normalized = valueStr.trim().toLowerCase();

  // Check for 'k' suffix (thousands)
  if (normalized.endsWith('k')) {
    const num = parseFloat(normalized.slice(0, -1));
    if (isNaN(num)) {
      throw new Error(`Invalid value format: ${valueStr}`);
    }
    return num * 1000;
  }

  // Check for 'm' suffix (millions)
  if (normalized.endsWith('m')) {
    const num = parseFloat(normalized.slice(0, -1));
    if (isNaN(num)) {
      throw new Error(`Invalid value format: ${valueStr}`);
    }
    return num * 1000000;
  }

  // Parse as plain number
  const num = parseFloat(normalized);
  if (isNaN(num)) {
    throw new Error(`Invalid value format: ${valueStr}`);
  }

  return num;
}

/**
 * Format a numeric value to string with suffix
 *
 * @param value - Numeric value
 * @param format - Format preference ('k', 'M', or 'number')
 * @returns Formatted string (e.g., "45k", "1.2M", "45000")
 */
export function formatValue(value: number, format: 'k' | 'M' | 'number' = 'k'): string {
  if (format === 'number') {
    return value.toString();
  }

  if (format === 'M') {
    return `${(value / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  }

  // Default to 'k'
  return `${(value / 1000).toFixed(0)}k`;
}

/**
 * Build a file path from components
 *
 * @param pipelineType - Pipeline type
 * @param owner - Owner slug
 * @param stage - Stage name
 * @param id - Opportunity ID
 * @param value - Numeric value
 * @param probability - Probability (0-100)
 * @param shortName - Short name
 * @returns Full file path
 */
export function buildFilePath(
  pipelineType: PipelineType,
  owner: string,
  stage: Stage,
  id: string,
  value: number,
  probability: number,
  shortName: string
): string {
  const filename = buildFilename(id, value, probability, shortName);
  return `pipeline/${pipelineType}/${owner}/${stage}/${filename}`;
}

/**
 * Build a filename from components
 *
 * @param id - Opportunity ID
 * @param value - Numeric value
 * @param probability - Probability (0-100)
 * @param shortName - Short name
 * @returns Filename
 */
export function buildFilename(
  id: string,
  value: number,
  probability: number,
  shortName: string
): string {
  const valueStr = formatValue(value);
  return `${id}--${valueStr}--${probability}--${shortName}.md`;
}

/**
 * Slugify a name for use in paths
 *
 * @param name - Name to slugify (e.g., "Jane Smith")
 * @returns Slugified name (e.g., "jane-smith")
 */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '') // Remove non-word chars except spaces and hyphens
    .replace(/[\s_]+/g, '-') // Replace spaces and underscores with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, ''); // Remove leading/trailing hyphens
}

/**
 * Generate the next opportunity ID
 *
 * @param pipelineType - Pipeline type
 * @param existingIds - Array of existing IDs
 * @returns Next ID (e.g., "S001", "P005")
 */
export function generateNextId(pipelineType: PipelineType, existingIds: string[]): string {
  const prefix = pipelineType === 'sales' ? 'S' : pipelineType === 'partnership' ? 'P' : 'M';

  // Extract numbers from existing IDs with this prefix
  const numbers = existingIds
    .filter(id => id.startsWith(prefix))
    .map(id => parseInt(id.slice(1), 10))
    .filter(num => !isNaN(num));

  // Find the max and add 1
  const maxNum = numbers.length > 0 ? Math.max(...numbers) : 0;
  const nextNum = maxNum + 1;

  // Pad with zeros (e.g., S001)
  return `${prefix}${nextNum.toString().padStart(3, '0')}`;
}
