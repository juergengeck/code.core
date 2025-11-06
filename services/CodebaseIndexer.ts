/**
 * Codebase indexer service
 * Builds and maintains searchable index of codebase
 */

import type {
    CodeIndex,
    FileMetadata,
    SymbolLocation,
    ImportReference,
    ExportLocation,
    SymbolType,
    IndexStats,
    IndexingProgress,
    IndexingProgressCallback
} from '../types/search-types.js';
import type { FileSystemService } from './FileSystemService.js';
import {
    detectLanguage,
    getLanguagePatterns,
    DEFAULT_EXCLUDE_PATTERNS
} from '../utils/glob-matcher.js';
import { basename } from '../utils/path-utils.js';

/**
 * Symbol extraction patterns for different languages
 */
const SYMBOL_PATTERNS: Record<string, Record<string, RegExp>> = {
    typescript: {
        class: /\bclass\s+(\w+)/g,
        function: /\bfunction\s+(\w+)/g,
        const: /\bconst\s+(\w+)\s*=/g,
        let: /\blet\s+(\w+)\s*=/g,
        interface: /\binterface\s+(\w+)/g,
        type: /\btype\s+(\w+)\s*=/g,
        enum: /\benum\s+(\w+)/g,
        import: /import\s+(?:{[^}]*}|[^from]*)\s+from\s+['"]([^'"]+)['"]/g,
        export: /export\s+(?:default\s+)?(?:class|function|const|interface|type|enum)\s+(\w+)/g,
        exportDefault: /export\s+default\s+(\w+)/g
    },
    javascript: {
        class: /\bclass\s+(\w+)/g,
        function: /\bfunction\s+(\w+)/g,
        const: /\bconst\s+(\w+)\s*=/g,
        let: /\blet\s+(\w+)\s*=/g,
        var: /\bvar\s+(\w+)\s*=/g,
        import: /import\s+(?:{[^}]*}|[^from]*)\s+from\s+['"]([^'"]+)['"]/g,
        export: /export\s+(?:default\s+)?(?:class|function|const)\s+(\w+)/g
    },
    python: {
        class: /\bclass\s+(\w+)/g,
        function: /\bdef\s+(\w+)/g,
        import: /\bfrom\s+(\S+)\s+import/g,
        importSimple: /\bimport\s+(\w+)/g
    }
};

/**
 * Codebase indexer
 */
export class CodebaseIndexer {
    private index: CodeIndex;

    constructor(
        private fsService: FileSystemService,
        workspaceRoot: string
    ) {
        this.index = {
            workspaceRoot,
            files: new Map(),
            symbols: new Map(),
            imports: new Map(),
            exports: new Map(),
            lastIndexed: 0,
            version: 1
        };
    }

    /**
     * Index entire workspace
     */
    async indexWorkspace(
        onProgress?: IndexingProgressCallback,
        excludePatterns: string[] = DEFAULT_EXCLUDE_PATTERNS
    ): Promise<CodeIndex> {
        const startTime = Date.now();

        // Get all files
        const allFiles = await this.fsService.listFiles({
            maxDepth: 10,
            exclude: excludePatterns
        });

        // Filter to code files only
        const codeFiles = allFiles.filter(file => {
            const lang = detectLanguage(file.name);
            return lang !== null;
        });

        let filesIndexed = 0;
        const totalFiles = codeFiles.length;

        // Index each file
        for (const file of codeFiles) {
            try {
                await this.indexFile(file.path);

                filesIndexed++;

                if (onProgress) {
                    onProgress({
                        filesIndexed,
                        totalFiles,
                        currentFile: file.path,
                        percentage: (filesIndexed / totalFiles) * 100
                    });
                }
            } catch (error) {
                // Skip files we can't index
                console.warn(`Failed to index ${file.path}:`, error);
            }
        }

        this.index.lastIndexed = Date.now();

        return this.index;
    }

    /**
     * Index a single file
     */
    async indexFile(filePath: string): Promise<FileMetadata> {
        const content = await this.fsService.readFile(filePath, 'utf-8');

        if (typeof content !== 'string') {
            throw new Error('Cannot index binary file');
        }

        const stats = await this.fsService.stat(filePath);
        const language = detectLanguage(basename(filePath));

        if (!language) {
            throw new Error('Unknown file type');
        }

        // Extract symbols, imports, exports
        const symbols = this.extractSymbols(content, language, filePath);
        const imports = this.extractImports(content, language, filePath);
        const exports = this.extractExports(content, language, filePath);

        // Count lines
        const lineCount = content.split('\n').length;

        // Create file metadata
        const metadata: FileMetadata = {
            path: filePath,
            size: stats.size,
            mtime: stats.mtime,
            language,
            symbols: symbols.map(s => s.symbol),
            imports: imports.map(i => i.importedModule),
            exports: exports.map(e => e.symbol),
            lineCount
        };

        // Update index
        this.index.files.set(filePath, metadata);

        // Update symbol index
        for (const symbolLoc of symbols) {
            const existing = this.index.symbols.get(symbolLoc.symbol) || [];
            existing.push(symbolLoc);
            this.index.symbols.set(symbolLoc.symbol, existing);
        }

        // Update import index
        for (const importRef of imports) {
            const existing = this.index.imports.get(importRef.importedModule) || [];
            existing.push(importRef);
            this.index.imports.set(importRef.importedModule, existing);
        }

        // Update export index
        for (const exportLoc of exports) {
            this.index.exports.set(exportLoc.symbol, exportLoc);
        }

        return metadata;
    }

    /**
     * Update index for changed file
     */
    async updateFile(filePath: string): Promise<void> {
        // Remove old entries
        this.removeFile(filePath);

        // Re-index file
        await this.indexFile(filePath);
    }

    /**
     * Remove file from index
     */
    removeFile(filePath: string): void {
        const metadata = this.index.files.get(filePath);

        if (!metadata) return;

        // Remove from file map
        this.index.files.delete(filePath);

        // Remove symbols
        for (const symbolName of metadata.symbols) {
            const locations = this.index.symbols.get(symbolName);
            if (locations) {
                const filtered = locations.filter(loc => loc.filePath !== filePath);
                if (filtered.length === 0) {
                    this.index.symbols.delete(symbolName);
                } else {
                    this.index.symbols.set(symbolName, filtered);
                }
            }
        }

        // Remove imports
        for (const moduleName of metadata.imports) {
            const refs = this.index.imports.get(moduleName);
            if (refs) {
                const filtered = refs.filter(ref => ref.filePath !== filePath);
                if (filtered.length === 0) {
                    this.index.imports.delete(moduleName);
                } else {
                    this.index.imports.set(moduleName, filtered);
                }
            }
        }

        // Remove exports
        for (const symbolName of metadata.exports) {
            const exportLoc = this.index.exports.get(symbolName);
            if (exportLoc && exportLoc.filePath === filePath) {
                this.index.exports.delete(symbolName);
            }
        }
    }

    /**
     * Get index
     */
    getIndex(): CodeIndex {
        return this.index;
    }

    /**
     * Load index
     */
    loadIndex(index: CodeIndex): void {
        this.index = index;
    }

    /**
     * Get index statistics
     */
    getStats(): IndexStats {
        const indexData = JSON.stringify({
            files: Array.from(this.index.files.entries()),
            symbols: Array.from(this.index.symbols.entries()),
            imports: Array.from(this.index.imports.entries()),
            exports: Array.from(this.index.exports.entries())
        });

        return {
            totalFiles: this.index.files.size,
            totalSymbols: this.index.symbols.size,
            totalImports: this.index.imports.size,
            totalExports: this.index.exports.size,
            indexSize: indexData.length,
            lastIndexed: this.index.lastIndexed
        };
    }

    /**
     * Extract symbols from content
     */
    private extractSymbols(content: string, language: string, filePath: string): SymbolLocation[] {
        const symbols: SymbolLocation[] = [];
        const patterns = SYMBOL_PATTERNS[language];

        if (!patterns) return symbols;

        const lines = content.split('\n');

        for (const [typeName, pattern] of Object.entries(patterns)) {
            if (typeName === 'import' || typeName === 'export' || typeName === 'exportDefault') {
                continue;
            }

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                let match: RegExpExecArray | null;

                pattern.lastIndex = 0;

                while ((match = pattern.exec(line)) !== null) {
                    const symbol = match[1];
                    if (symbol) {
                        symbols.push({
                            symbol,
                            type: typeName as SymbolType,
                            filePath,
                            line: i + 1,
                            column: match.index
                        });
                    }
                }
            }
        }

        return symbols;
    }

    /**
     * Extract imports from content
     */
    private extractImports(content: string, language: string, filePath: string): ImportReference[] {
        const imports: ImportReference[] = [];
        const patterns = SYMBOL_PATTERNS[language];

        if (!patterns) return imports;

        const lines = content.split('\n');

        const importPattern = patterns.import || patterns.importSimple;
        if (!importPattern) return imports;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            let match: RegExpExecArray | null;

            importPattern.lastIndex = 0;

            while ((match = importPattern.exec(line)) !== null) {
                const moduleName = match[1];
                if (moduleName) {
                    // Extract imported symbols (simplified)
                    const symbolsMatch = line.match(/import\s+{([^}]+)}/);
                    const importedSymbols = symbolsMatch
                        ? symbolsMatch[1].split(',').map(s => s.trim())
                        : [];

                    imports.push({
                        importedModule: moduleName,
                        importedSymbols,
                        filePath,
                        line: i + 1,
                        isTypeImport: line.includes('import type'),
                        isDynamicImport: line.includes('import(')
                    });
                }
            }
        }

        return imports;
    }

    /**
     * Extract exports from content
     */
    private extractExports(content: string, language: string, filePath: string): ExportLocation[] {
        const exports: ExportLocation[] = [];
        const patterns = SYMBOL_PATTERNS[language];

        if (!patterns) return exports;

        const lines = content.split('\n');

        const exportPattern = patterns.export;
        const exportDefaultPattern = patterns.exportDefault;

        if (exportPattern) {
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                let match: RegExpExecArray | null;

                exportPattern.lastIndex = 0;

                while ((match = exportPattern.exec(line)) !== null) {
                    const symbol = match[1];
                    if (symbol) {
                        exports.push({
                            symbol,
                            filePath,
                            line: i + 1,
                            isDefault: line.includes('export default'),
                            isReexport: line.includes('from')
                        });
                    }
                }
            }
        }

        if (exportDefaultPattern) {
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];
                let match: RegExpExecArray | null;

                exportDefaultPattern.lastIndex = 0;

                while ((match = exportDefaultPattern.exec(line)) !== null) {
                    const symbol = match[1];
                    if (symbol) {
                        exports.push({
                            symbol,
                            filePath,
                            line: i + 1,
                            isDefault: true,
                            isReexport: false
                        });
                    }
                }
            }
        }

        return exports;
    }

    /**
     * Find files by subjects (for AI memory integration)
     */
    async findFilesBySubjects(subjects: string[]): Promise<string[]> {
        const relevantFiles = new Set<string>();

        for (const subject of subjects) {
            // Search for symbols matching subject
            for (const [symbolName, locations] of this.index.symbols.entries()) {
                if (symbolName.toLowerCase().includes(subject.toLowerCase())) {
                    locations.forEach(loc => relevantFiles.add(loc.filePath));
                }
            }

            // Search in file names
            for (const filePath of this.index.files.keys()) {
                if (filePath.toLowerCase().includes(subject.toLowerCase())) {
                    relevantFiles.add(filePath);
                }
            }
        }

        return Array.from(relevantFiles);
    }

    /**
     * Get recently modified files
     */
    getRecentFiles(limit: number = 10): string[] {
        const files = Array.from(this.index.files.entries())
            .sort((a, b) => b[1].mtime - a[1].mtime)
            .slice(0, limit)
            .map(([path]) => path);

        return files;
    }

    /**
     * Get largest files
     */
    getLargestFiles(limit: number = 10): Array<{ path: string; size: number }> {
        return Array.from(this.index.files.entries())
            .sort((a, b) => b[1].size - a[1].size)
            .slice(0, limit)
            .map(([path, metadata]) => ({ path, size: metadata.size }));
    }
}
