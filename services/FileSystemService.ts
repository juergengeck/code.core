/**
 * File system service
 * High-level file operations with validation and security
 */

import type {
    FileSystemAdapter,
    FileEntry,
    FileStats,
    FileEdit,
    FileTreeNode,
    GlobOptions,
    FileEncoding
} from '../types/file-types.js';
import { FileSystemError, SecurityError, ValidationError } from '../types/file-types.js';
import { validatePathWithinWorkspace, normalizePath, joinPath, basename, dirname } from '../utils/path-utils.js';
import { matchGlobs, shouldExclude, shouldInclude, DEFAULT_EXCLUDE_PATTERNS } from '../utils/glob-matcher.js';
import { DiffGenerator } from './DiffGenerator.js';

/**
 * File system service with security and validation
 */
export class FileSystemService {
    private diffGenerator: DiffGenerator;

    constructor(
        private fsAdapter: FileSystemAdapter,
        private workspaceRoot: string
    ) {
        this.diffGenerator = new DiffGenerator();
    }

    /**
     * Read file content
     */
    async readFile(path: string, encoding: FileEncoding = 'utf-8'): Promise<string | Buffer> {
        const validatedPath = this.validatePath(path);

        try {
            return await this.fsAdapter.readFile(validatedPath, encoding);
        } catch (error) {
            throw new FileSystemError(
                `Failed to read file: ${error instanceof Error ? error.message : String(error)}`,
                'READ_ERROR',
                path
            );
        }
    }

    /**
     * Write file content (atomic write via temp file)
     */
    async writeFile(path: string, content: string | Buffer, createDirs: boolean = true): Promise<void> {
        const validatedPath = this.validatePath(path);

        try {
            // Create parent directories if needed
            if (createDirs) {
                const parentDir = dirname(validatedPath);
                if (parentDir !== '.' && !(await this.fsAdapter.exists(parentDir))) {
                    await this.fsAdapter.mkdir(parentDir, true);
                }
            }

            // Write to temp file first
            const tempPath = validatedPath + '.tmp';
            await this.fsAdapter.writeFile(tempPath, content);

            // Rename to final path (atomic on most systems)
            await this.fsAdapter.rename(tempPath, validatedPath);
        } catch (error) {
            throw new FileSystemError(
                `Failed to write file: ${error instanceof Error ? error.message : String(error)}`,
                'WRITE_ERROR',
                path
            );
        }
    }

    /**
     * Edit file by replacing string
     */
    async editFile(path: string, edit: FileEdit): Promise<void> {
        const content = await this.readFile(path, 'utf-8');

        if (typeof content !== 'string') {
            throw new ValidationError('Cannot edit binary file');
        }

        const newContent = this.diffGenerator.replaceString(
            content,
            edit.oldString,
            edit.newString,
            edit.replaceAll
        );

        await this.writeFile(path, newContent, false);
    }

    /**
     * Apply multiple edits atomically
     */
    async applyEdits(path: string, edits: FileEdit[]): Promise<void> {
        const content = await this.readFile(path, 'utf-8');

        if (typeof content !== 'string') {
            throw new ValidationError('Cannot edit binary file');
        }

        const newContent = this.diffGenerator.applyEdits(content, edits);

        await this.writeFile(path, newContent, false);
    }

    /**
     * Delete file
     */
    async deleteFile(path: string): Promise<void> {
        const validatedPath = this.validatePath(path);

        try {
            await this.fsAdapter.deleteFile(validatedPath);
        } catch (error) {
            throw new FileSystemError(
                `Failed to delete file: ${error instanceof Error ? error.message : String(error)}`,
                'DELETE_ERROR',
                path
            );
        }
    }

    /**
     * Check if file exists
     */
    async exists(path: string): Promise<boolean> {
        const validatedPath = this.validatePath(path);

        try {
            return await this.fsAdapter.exists(validatedPath);
        } catch (error) {
            return false;
        }
    }

    /**
     * Get file stats
     */
    async stat(path: string): Promise<FileStats> {
        const validatedPath = this.validatePath(path);

        try {
            return await this.fsAdapter.stat(validatedPath);
        } catch (error) {
            throw new FileSystemError(
                `Failed to stat file: ${error instanceof Error ? error.message : String(error)}`,
                'STAT_ERROR',
                path
            );
        }
    }

    /**
     * List directory contents
     */
    async readDir(path: string = '.'): Promise<FileEntry[]> {
        const validatedPath = this.validatePath(path);

        try {
            return await this.fsAdapter.readDir(validatedPath);
        } catch (error) {
            throw new FileSystemError(
                `Failed to read directory: ${error instanceof Error ? error.message : String(error)}`,
                'READDIR_ERROR',
                path
            );
        }
    }

    /**
     * List files recursively with glob filtering
     */
    async listFiles(options: GlobOptions = {}): Promise<FileEntry[]> {
        const {
            pattern = '**/*',
            exclude = DEFAULT_EXCLUDE_PATTERNS,
            includeHidden = false,
            maxDepth = Infinity,
            followSymlinks = false
        } = options;

        const results: FileEntry[] = [];

        const traverse = async (dirPath: string, depth: number): Promise<void> => {
            if (depth > maxDepth) return;

            try {
                const entries = await this.readDir(dirPath);

                for (const entry of entries) {
                    // Skip hidden files unless requested
                    if (!includeHidden && entry.name.startsWith('.')) {
                        continue;
                    }

                    const relativePath = dirPath === '.' ? entry.name : joinPath(dirPath, entry.name);

                    // Check exclusions
                    if (shouldExclude(relativePath, exclude)) {
                        continue;
                    }

                    // Handle symlinks
                    if (entry.isSymbolicLink && !followSymlinks) {
                        continue;
                    }

                    if (entry.isDirectory) {
                        // Recurse into directory
                        await traverse(relativePath, depth + 1);
                    } else if (entry.isFile) {
                        // Check if matches pattern
                        if (matchGlobs(relativePath, [pattern])) {
                            results.push({
                                ...entry,
                                path: relativePath
                            });
                        }
                    }
                }
            } catch (error) {
                // Skip directories we can't read
                console.warn(`Skipping directory ${dirPath}:`, error);
            }
        };

        await traverse('.', 0);

        return results;
    }

    /**
     * Get directory tree structure
     */
    async getFileTree(
        path: string = '.',
        maxDepth: number = 3,
        exclude: string[] = DEFAULT_EXCLUDE_PATTERNS
    ): Promise<FileTreeNode> {
        const validatedPath = this.validatePath(path);
        const stats = await this.stat(validatedPath);

        const node: FileTreeNode = {
            name: basename(validatedPath),
            path: validatedPath,
            isDirectory: stats.isDirectory,
            size: stats.size,
            mtime: stats.mtime
        };

        if (stats.isDirectory && maxDepth > 0) {
            const entries = await this.readDir(validatedPath);
            node.children = [];

            for (const entry of entries) {
                // Skip hidden and excluded
                if (entry.name.startsWith('.')) continue;

                const childPath = joinPath(validatedPath, entry.name);

                if (shouldExclude(childPath, exclude)) {
                    continue;
                }

                try {
                    const childNode = await this.getFileTree(childPath, maxDepth - 1, exclude);
                    node.children.push(childNode);
                } catch (error) {
                    // Skip files we can't access
                    continue;
                }
            }

            // Sort: directories first, then by name
            node.children.sort((a, b) => {
                if (a.isDirectory !== b.isDirectory) {
                    return a.isDirectory ? -1 : 1;
                }
                return a.name.localeCompare(b.name);
            });
        }

        return node;
    }

    /**
     * Create directory
     */
    async mkdir(path: string, recursive: boolean = true): Promise<void> {
        const validatedPath = this.validatePath(path);

        try {
            await this.fsAdapter.mkdir(validatedPath, recursive);
        } catch (error) {
            throw new FileSystemError(
                `Failed to create directory: ${error instanceof Error ? error.message : String(error)}`,
                'MKDIR_ERROR',
                path
            );
        }
    }

    /**
     * Remove directory
     */
    async rmdir(path: string, recursive: boolean = false): Promise<void> {
        const validatedPath = this.validatePath(path);

        try {
            await this.fsAdapter.rmdir(validatedPath, recursive);
        } catch (error) {
            throw new FileSystemError(
                `Failed to remove directory: ${error instanceof Error ? error.message : String(error)}`,
                'RMDIR_ERROR',
                path
            );
        }
    }

    /**
     * Rename/move file
     */
    async rename(oldPath: string, newPath: string): Promise<void> {
        const validatedOldPath = this.validatePath(oldPath);
        const validatedNewPath = this.validatePath(newPath);

        try {
            await this.fsAdapter.rename(validatedOldPath, validatedNewPath);
        } catch (error) {
            throw new FileSystemError(
                `Failed to rename file: ${error instanceof Error ? error.message : String(error)}`,
                'RENAME_ERROR',
                oldPath
            );
        }
    }

    /**
     * Validate path is within workspace
     */
    private validatePath(path: string): string {
        try {
            return validatePathWithinWorkspace(path, this.workspaceRoot);
        } catch (error) {
            if (error instanceof SecurityError) {
                throw error;
            }
            throw new ValidationError(`Invalid path: ${path}`);
        }
    }

    /**
     * Get workspace root
     */
    getWorkspaceRoot(): string {
        return this.workspaceRoot;
    }

    /**
     * Set workspace root
     */
    async setWorkspaceRoot(path: string): Promise<void> {
        // Validate new workspace root exists
        try {
            await this.fsAdapter.setWorkspaceRoot(path);
            this.workspaceRoot = normalizePath(path);
        } catch (error) {
            throw new FileSystemError(
                `Failed to set workspace root: ${error instanceof Error ? error.message : String(error)}`,
                'WORKSPACE_ERROR',
                path
            );
        }
    }
}
