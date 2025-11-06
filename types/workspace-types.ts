/**
 * Workspace types for code.core
 * Workspace and project management abstractions
 */

/**
 * Workspace configuration
 */
export interface WorkspaceConfig {
    rootPath: string;
    name: string;
    language?: string;
    frameworks?: string[];
    exclude?: string[];      // Patterns to exclude from indexing
    include?: string[];      // Patterns to include
    maxFileSize?: number;    // Max file size to index (bytes)
}

/**
 * Workspace metadata
 */
export interface WorkspaceMetadata {
    name: string;
    rootPath: string;
    createdAt: number;
    lastIndexed?: number;
    fileCount?: number;
    totalSize?: number;
    languages?: LanguageStats[];
}

/**
 * Language statistics
 */
export interface LanguageStats {
    language: string;
    fileCount: number;
    lineCount: number;
    totalSize: number;
}

/**
 * Workspace statistics
 */
export interface WorkspaceStats {
    totalFiles: number;
    totalSize: number;
    totalLines: number;
    languages: Map<string, number>;  // language -> file count
    lastScanned: number;
}

/**
 * Project structure info
 */
export interface ProjectInfo {
    hasPackageJson: boolean;
    hasGitRepo: boolean;
    hasSrcDirectory: boolean;
    hasTestDirectory: boolean;
    packageManager?: 'npm' | 'yarn' | 'pnpm';
    buildTool?: string;
    testFramework?: string;
}
