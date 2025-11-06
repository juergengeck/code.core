/**
 * File system types for code.core
 * Platform-agnostic file system abstractions
 */

/**
 * File entry from directory listing
 */
export interface FileEntry {
    name: string;
    path: string;
    isDirectory: boolean;
    isFile: boolean;
    isSymbolicLink: boolean;
    size: number;
    mtime: number; // Modification time (Unix timestamp)
}

/**
 * File statistics
 */
export interface FileStats {
    size: number;
    mtime: number;
    ctime: number; // Creation time (Unix timestamp)
    isDirectory: boolean;
    isFile: boolean;
    isSymbolicLink: boolean;
}

/**
 * File encoding options
 */
export type FileEncoding = 'utf-8' | 'base64' | 'binary';

/**
 * Platform-agnostic file system adapter
 *
 * Platform implementations (Electron, React Native, Browser) must provide
 * an implementation of this interface.
 */
export interface FileSystemAdapter {
    // Read operations
    readFile(path: string, encoding?: FileEncoding): Promise<string | Buffer>;
    readDir(path: string): Promise<FileEntry[]>;
    stat(path: string): Promise<FileStats>;
    exists(path: string): Promise<boolean>;

    // Write operations
    writeFile(path: string, content: string | Buffer): Promise<void>;
    deleteFile(path: string): Promise<void>;
    rename(oldPath: string, newPath: string): Promise<void>;

    // Directory operations
    mkdir(path: string, recursive?: boolean): Promise<void>;
    rmdir(path: string, recursive?: boolean): Promise<void>;

    // Workspace operations
    getWorkspaceRoot(): Promise<string | null>;
    setWorkspaceRoot(path: string): Promise<void>;
}

/**
 * File operation result
 */
export interface FileOperationResult {
    success: boolean;
    path?: string;
    error?: string;
    content?: string | Buffer;
}

/**
 * Edit operation for file
 */
export interface FileEdit {
    oldString: string;
    newString: string;
    replaceAll?: boolean;
}

/**
 * Multiple file edits (atomic)
 */
export interface FileEditBatch {
    path: string;
    edits: FileEdit[];
}

/**
 * File tree node for directory structure
 */
export interface FileTreeNode {
    name: string;
    path: string;
    isDirectory: boolean;
    children?: FileTreeNode[];
    size?: number;
    mtime?: number;
}

/**
 * Glob options for file listing
 */
export interface GlobOptions {
    pattern?: string;
    exclude?: string[];
    includeHidden?: boolean;
    maxDepth?: number;
    followSymlinks?: boolean;
}

/**
 * Error types for file operations
 */
export class FileSystemError extends Error {
    constructor(
        message: string,
        public code: string,
        public path?: string
    ) {
        super(message);
        this.name = 'FileSystemError';
    }
}

export class SecurityError extends Error {
    constructor(
        message: string,
        public path?: string
    ) {
        super(message);
        this.name = 'SecurityError';
    }
}

export class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ValidationError';
    }
}
