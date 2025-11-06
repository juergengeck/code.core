/**
 * Code search service
 * Search through code using indexed data and file system
 */

import type {
    SearchOptions,
    SearchResult,
    SymbolSearchResult,
    FileSearchResult,
    CodeIndex,
    SymbolLocation
} from '../types/search-types.js';
import type { FileSystemService } from './FileSystemService.js';
import { matchGlobs, shouldExclude } from '../utils/glob-matcher.js';
import { basename, dirname } from '../utils/path-utils.js';

/**
 * Code search service
 */
export class CodeSearchService {
    constructor(
        private fsService: FileSystemService,
        private index: CodeIndex | null = null
    ) {}

    /**
     * Set code index
     */
    setIndex(index: CodeIndex): void {
        this.index = index;
    }

    /**
     * Search for text pattern in files
     */
    async searchText(pattern: string, options: SearchOptions = {}): Promise<SearchResult[]> {
        const {
            fileGlob = '**/*',
            caseSensitive = false,
            wholeWord = false,
            maxResults = 100,
            includeContext = false,
            contextLines = 3
        } = options;

        const results: SearchResult[] = [];
        const regex = this.buildRegex(pattern, caseSensitive, wholeWord);

        // Get files to search
        const files = await this.fsService.listFiles({
            pattern: fileGlob,
            maxDepth: 10
        });

        for (const file of files) {
            if (results.length >= maxResults) break;

            try {
                const content = await this.fsService.readFile(file.path, 'utf-8');
                if (typeof content !== 'string') continue;

                const fileResults = this.searchInContent(
                    content,
                    regex,
                    file.path,
                    includeContext,
                    contextLines
                );

                results.push(...fileResults);

                if (results.length >= maxResults) {
                    results.splice(maxResults);
                    break;
                }
            } catch (error) {
                // Skip files we can't read
                continue;
            }
        }

        return results;
    }

    /**
     * Search for symbol definition
     */
    async findDefinition(symbol: string): Promise<SymbolLocation[]> {
        if (!this.index) {
            // Fall back to text search
            return this.findDefinitionBySearch(symbol);
        }

        const locations = this.index.symbols.get(symbol);
        return locations || [];
    }

    /**
     * Search for symbol references
     */
    async findReferences(symbol: string): Promise<SearchResult[]> {
        // Search for all occurrences of symbol
        return this.searchText(`\\b${symbol}\\b`, {
            caseSensitive: true,
            wholeWord: true,
            includeContext: true,
            contextLines: 2
        });
    }

    /**
     * Find files by name pattern
     */
    async findFiles(pattern: string): Promise<FileSearchResult[]> {
        const files = await this.fsService.listFiles({
            pattern,
            maxDepth: 10
        });

        return files.map(file => ({
            path: file.path,
            name: basename(file.path),
            directory: dirname(file.path),
            size: file.size,
            mtime: file.mtime
        }));
    }

    /**
     * Search for imports of a module
     */
    async findImports(moduleName: string): Promise<SearchResult[]> {
        // Search for import statements
        const importPattern = `import\\s+.*from\\s+['"]${moduleName}['"]`;

        return this.searchText(importPattern, {
            caseSensitive: false,
            includeContext: true,
            contextLines: 1
        });
    }

    /**
     * Find all symbols in index
     */
    getAllSymbols(): SymbolSearchResult[] {
        if (!this.index) return [];

        const results: SymbolSearchResult[] = [];

        for (const [symbol, locations] of this.index.symbols.entries()) {
            if (locations.length > 0) {
                results.push({
                    symbol,
                    type: locations[0].type,
                    locations
                });
            }
        }

        return results.sort((a, b) => a.symbol.localeCompare(b.symbol));
    }

    /**
     * Search symbols by pattern
     */
    searchSymbols(pattern: string, caseSensitive: boolean = false): SymbolSearchResult[] {
        if (!this.index) return [];

        const regex = new RegExp(pattern, caseSensitive ? '' : 'i');
        const results: SymbolSearchResult[] = [];

        for (const [symbol, locations] of this.index.symbols.entries()) {
            if (regex.test(symbol) && locations.length > 0) {
                results.push({
                    symbol,
                    type: locations[0].type,
                    locations
                });
            }
        }

        return results;
    }

    /**
     * Get symbols defined in a file
     */
    getFileSymbols(filePath: string): SymbolLocation[] {
        if (!this.index) return [];

        const symbols: SymbolLocation[] = [];

        for (const locations of this.index.symbols.values()) {
            for (const location of locations) {
                if (location.filePath === filePath) {
                    symbols.push(location);
                }
            }
        }

        return symbols.sort((a, b) => a.line - b.line);
    }

    /**
     * Find files that reference a symbol
     */
    findFilesUsingSymbol(symbol: string): string[] {
        if (!this.index) return [];

        const locations = this.index.symbols.get(symbol);
        if (!locations) return [];

        const files = new Set<string>();
        for (const location of locations) {
            files.add(location.filePath);
        }

        return Array.from(files);
    }

    /**
     * Search for definition by text search (fallback when no index)
     */
    private async findDefinitionBySearch(symbol: string): Promise<SymbolLocation[]> {
        const patterns = [
            `class\\s+${symbol}\\b`,
            `function\\s+${symbol}\\b`,
            `const\\s+${symbol}\\s*=`,
            `interface\\s+${symbol}\\b`,
            `type\\s+${symbol}\\s*=`,
            `enum\\s+${symbol}\\b`
        ];

        const locations: SymbolLocation[] = [];

        for (const pattern of patterns) {
            const results = await this.searchText(pattern, {
                caseSensitive: true,
                wholeWord: false,
                maxResults: 10
            });

            for (const result of results) {
                locations.push({
                    symbol,
                    type: this.detectSymbolType(result.lineText),
                    filePath: result.filePath,
                    line: result.line,
                    column: result.column
                });
            }
        }

        return locations;
    }

    /**
     * Search within content
     */
    private searchInContent(
        content: string,
        regex: RegExp,
        filePath: string,
        includeContext: boolean,
        contextLines: number
    ): SearchResult[] {
        const results: SearchResult[] = [];
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const match = regex.exec(line);

            if (match) {
                const result: SearchResult = {
                    filePath,
                    line: i + 1,
                    column: match.index,
                    lineText: line,
                    matchLength: match[0].length
                };

                if (includeContext) {
                    result.beforeContext = this.getContextLines(lines, i, -contextLines);
                    result.afterContext = this.getContextLines(lines, i, contextLines);
                }

                results.push(result);

                // Reset regex for next search
                regex.lastIndex = 0;
            }
        }

        return results;
    }

    /**
     * Get context lines around a line
     */
    private getContextLines(
        lines: string[],
        lineIndex: number,
        count: number
    ): string[] {
        if (count < 0) {
            // Before context
            const start = Math.max(0, lineIndex + count);
            return lines.slice(start, lineIndex);
        } else {
            // After context
            const end = Math.min(lines.length, lineIndex + count + 1);
            return lines.slice(lineIndex + 1, end);
        }
    }

    /**
     * Build regex from pattern
     */
    private buildRegex(pattern: string, caseSensitive: boolean, wholeWord: boolean): RegExp {
        let regexPattern = pattern;

        if (wholeWord) {
            regexPattern = `\\b${regexPattern}\\b`;
        }

        const flags = caseSensitive ? 'g' : 'gi';

        try {
            return new RegExp(regexPattern, flags);
        } catch (error) {
            // If pattern is invalid regex, escape it and use as literal
            const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(escaped, flags);
        }
    }

    /**
     * Detect symbol type from line text
     */
    private detectSymbolType(lineText: string): any {
        if (/\bclass\b/.test(lineText)) return 'class';
        if (/\bfunction\b/.test(lineText)) return 'function';
        if (/\binterface\b/.test(lineText)) return 'interface';
        if (/\btype\b/.test(lineText)) return 'type';
        if (/\benum\b/.test(lineText)) return 'enum';
        if (/\bconst\b/.test(lineText)) return 'const';
        return 'const';
    }

    /**
     * Calculate search relevance score
     */
    calculateRelevance(result: SearchResult, query: string): number {
        let score = 1.0;

        // Exact match gets higher score
        if (result.lineText.includes(query)) {
            score += 0.5;
        }

        // Match at start of line gets higher score
        if (result.lineText.trim().startsWith(query)) {
            score += 0.3;
        }

        // Shorter lines get higher score (less noise)
        score += Math.max(0, 1.0 - result.lineText.length / 200);

        // File name relevance
        const fileName = basename(result.filePath);
        if (fileName.toLowerCase().includes(query.toLowerCase())) {
            score += 0.2;
        }

        return score;
    }

    /**
     * Sort results by relevance
     */
    sortByRelevance(results: SearchResult[], query: string): SearchResult[] {
        return results.sort((a, b) => {
            const scoreA = this.calculateRelevance(a, query);
            const scoreB = this.calculateRelevance(b, query);
            return scoreB - scoreA;
        });
    }
}
