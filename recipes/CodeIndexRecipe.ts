/**
 * Code Index Recipe
 * ONE.core recipe for storing codebase index data
 *
 * This enables:
 * - Persistence of code index across sessions
 * - Cross-device sync of code context
 * - AI memory of codebase structure
 */

import type { Recipe } from '@refinio/one.core';

/**
 * Code Index Recipe
 *
 * Stores the searchable index of a codebase including:
 * - File metadata (paths, sizes, modification times)
 * - Symbol locations (classes, functions, etc.)
 * - Import/export relationships
 * - Indexing statistics
 */
export const CodeIndexRecipe: Recipe = {
    $type$: 'CodeIndex',
    workspaceRoot: 'string',           // Workspace root path
    version: 'number',                  // Index schema version
    lastIndexed: 'number',              // Timestamp of last indexing
    indexData: 'string',                // JSON serialized index data
    fileCount: 'number',                // Number of files indexed
    symbolCount: 'number',              // Number of symbols found
    indexSize: 'number'                 // Size of index in bytes
};

/**
 * Workspace Metadata Recipe
 *
 * Stores workspace configuration and metadata:
 * - Workspace settings
 * - Language preferences
 * - Project structure info
 */
export const WorkspaceMetadataRecipe: Recipe = {
    $type$: 'WorkspaceMetadata',
    name: 'string',                     // Workspace name
    rootPath: 'string',                 // Workspace root path
    createdAt: 'number',                // Creation timestamp
    language: 'string?',                // Primary language
    frameworks: 'string[]?',            // Detected frameworks
    excludePatterns: 'string[]?',       // Patterns to exclude from indexing
    includePatterns: 'string[]?',       // Patterns to include in indexing
    maxFileSize: 'number?'              // Max file size to index (bytes)
};

/**
 * Code File Metadata Recipe
 *
 * Stores metadata about individual code files:
 * - File path and basic stats
 * - Extracted symbols
 * - Import/export information
 * - Language and line count
 */
export const CodeFileMetadataRecipe: Recipe = {
    $type$: 'CodeFileMetadata',
    path: 'string',                     // File path relative to workspace
    size: 'number',                     // File size in bytes
    mtime: 'number',                    // Modification timestamp
    language: 'string',                 // Programming language
    symbols: 'string[]',                // Symbol names defined in file
    imports: 'string[]',                // Module names imported
    exports: 'string[]',                // Symbol names exported
    lineCount: 'number'                 // Number of lines
};

/**
 * Code Search Result Recipe
 *
 * Stores search results for AI memory:
 * - Query that was searched
 * - Results found
 * - Relevance scores
 * - Timestamp
 *
 * This allows the AI to remember previous searches and improve suggestions.
 */
export const CodeSearchResultRecipe: Recipe = {
    $type$: 'CodeSearchResult',
    query: 'string',                    // Search query
    timestamp: 'number',                // When search was performed
    resultCount: 'number',              // Number of results
    resultPaths: 'string[]',            // File paths in results
    topicId: 'string?'                  // Associated conversation topic
};

/**
 * Code Conversation Context Recipe
 *
 * Links code files to conversation topics for AI memory:
 * - Which files were discussed in which topics
 * - Subjects extracted from conversations
 * - File relevance scores
 *
 * This enables the AI to remember "we discussed authentication in these files"
 * and suggest relevant files when authentication is mentioned again.
 */
export const CodeConversationContextRecipe: Recipe = {
    $type$: 'CodeConversationContext',
    topicId: 'string',                  // Conversation topic ID
    filePaths: 'string[]',              // Files discussed in this topic
    subjects: 'string[]',               // Subjects extracted (e.g., "authentication")
    timestamp: 'number',                // When this context was created
    relevanceScores: 'string'           // JSON map of file -> relevance score
};
