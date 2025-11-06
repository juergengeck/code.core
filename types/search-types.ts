/**
 * Search and indexing types for code.core
 * Codebase indexing and search abstractions
 */

/**
 * Symbol type
 */
export type SymbolType =
    | 'class'
    | 'function'
    | 'method'
    | 'interface'
    | 'type'
    | 'const'
    | 'let'
    | 'var'
    | 'enum'
    | 'namespace'
    | 'import'
    | 'export';

/**
 * Symbol location
 */
export interface SymbolLocation {
    symbol: string;
    type: SymbolType;
    filePath: string;
    line: number;
    column?: number;
    endLine?: number;
    endColumn?: number;
}

/**
 * Import reference
 */
export interface ImportReference {
    importedModule: string;
    importedSymbols: string[];
    filePath: string;
    line: number;
    isTypeImport: boolean;
    isDynamicImport: boolean;
}

/**
 * Export location
 */
export interface ExportLocation {
    symbol: string;
    filePath: string;
    line: number;
    isDefault: boolean;
    isReexport: boolean;
}

/**
 * File metadata for indexing
 */
export interface FileMetadata {
    path: string;
    size: number;
    mtime: number;
    language: string;
    symbols: string[];          // Symbol names defined in file
    imports: string[];          // Module names imported
    exports: string[];          // Symbol names exported
    lineCount: number;
}

/**
 * Codebase index
 */
export interface CodeIndex {
    workspaceRoot: string;
    files: Map<string, FileMetadata>;           // path → metadata
    symbols: Map<string, SymbolLocation[]>;     // symbol name → locations
    imports: Map<string, ImportReference[]>;    // module → import sites
    exports: Map<string, ExportLocation>;       // symbol → export location
    lastIndexed: number;                        // timestamp
    version: number;                            // index schema version
}

/**
 * Search options
 */
export interface SearchOptions {
    pattern?: string;               // Search pattern (can be regex)
    fileGlob?: string;              // File pattern filter
    caseSensitive?: boolean;
    wholeWord?: boolean;
    maxResults?: number;
    includeContext?: boolean;       // Include surrounding lines
    contextLines?: number;          // Number of context lines
}

/**
 * Search result
 */
export interface SearchResult {
    filePath: string;
    line: number;
    column: number;
    lineText: string;
    beforeContext?: string[];
    afterContext?: string[];
    matchLength?: number;
}

/**
 * Symbol search result
 */
export interface SymbolSearchResult {
    symbol: string;
    type: SymbolType;
    locations: SymbolLocation[];
}

/**
 * File search result
 */
export interface FileSearchResult {
    path: string;
    name: string;
    directory: string;
    size: number;
    mtime: number;
}

/**
 * Index statistics
 */
export interface IndexStats {
    totalFiles: number;
    totalSymbols: number;
    totalImports: number;
    totalExports: number;
    indexSize: number;          // bytes
    lastIndexed: number;
    indexDuration?: number;     // ms
}

/**
 * Indexing progress callback
 */
export interface IndexingProgress {
    filesIndexed: number;
    totalFiles: number;
    currentFile: string;
    percentage: number;
}

export type IndexingProgressCallback = (progress: IndexingProgress) => void;
